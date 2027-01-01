// The six bit positions are the emu_set_hw_option ABI. The upper address
// byte is data for some devices, so reserve their full low-byte ranges.
const MzHardware = (() => {
  "use strict";
  const RAM=1, VRAM=2, RGB=4, ADPCM=8, EMM=16, SASI=32;
  const memory=RAM|VRAM, io=ADPCM|EMM|SASI, all=memory|RGB|io;
  const options=[
    ["expram",  "RAM",   "MZ-1R26", []],
    ["expgram", "VRAM",  "MZ-1R27", []],
    ["mz1m10",  "RGB",   "MZ-1M10", [0xae]],
    ["adpcm",   "ADPCM", "MZ-1E35", [0x98,0x99]],
    ["emm",     "EMM",   "MZ-1R37", [0xac,0xad]],
    ["sasi",    "HDD",   "MZ-1E30", [0xa4,0xa5,0xa8,0xa9]],
  ].map(([id,label,board,ports],kind)=>({
    id:"hw-"+id,key:"mzw_hw_"+id,kind,bit:1<<kind,label,board,ports,
    slot:!!(io & (1<<kind))
  }));
  // The MZ-1U09 is assumed present if an I/O card is fitted. MZ-1M10
  // consumes port AEh but uses its dedicated internal connector.
  const models=[
    {id:"2511", label:"MZ-2511", fixed:0,      blocked:0,   slots:2, drives:1},
    {id:"2521", label:"MZ-2521", fixed:0,      blocked:0,   slots:2, drives:2},
    {id:"2531", label:"MZ-2531", fixed:memory, blocked:0,   slots:2, drives:2},
    {id:"2520", label:"MZ-2520", fixed:0,      blocked:RGB, slots:2, drives:2},
    {id:"web",  label:"Web Emulator only", fixed:0, blocked:0, slots:3, virtual:true}
  ];
  const model=id=>models.find(m=>m.id===id) || models[2];
  const selected=mask=>options.filter(o=>mask&o.bit);
  const used=mask=>selected(mask&io).length;
  const ports=mask=>selected(mask).flatMap(o=>o.ports);
  function conflicts(mask,card) {
    const taken=ports(mask & ~card.bit);
    return card.ports.some(p=>taken.includes(p));
  }
  function restriction(m,mask,card) {
    if (m.fixed & card.bit) return "Built in";
    if (m.blocked & card.bit) return "Not supported";
    if (conflicts(mask,card)) return "I/O conflict";
    if (card.slot && !(mask&card.bit) && used(mask)>=m.slots) return "Slots full";
    return "";
  }
  const valid=n=>Number.isInteger(n) && n>=0 && n<=all;
  function resolve(id,requested,priority=0) {
    const m=model(id);
    const wanted=valid(requested)?requested:0;
    let mask=m.fixed;
    // Preserve boot media before EMM when importing an overfilled unit.
    // Explicit selections outrank old, implicit defaults.
    for (const preferred of [true,false]) {
      for(const bit of [RAM,VRAM,RGB,ADPCM,SASI,EMM]) {
        if (!(wanted&bit) || !!(priority&bit)!==preferred) continue;
        if (!restriction(m,mask,options[Math.log2(bit)])) mask|=bit;
      }
    }
    return {id:m.id,mask};
  }
  function change(config,card,on) {
    const {id,mask}=resolve(config.id,config.mask);
    if(restriction(model(id),mask,card))return {id,mask};
    return resolve(id,on?mask|card.bit:mask&~card.bit);
  }
  function launch(config,program="") {
    const base=resolve(config.id,config.mask);
    const need=({"NEKO CAN RUN":memory|RGB,"KITSUNE":VRAM|RGB,"VESPERBANE":memory|RGB,"TIDE SHIFT":memory|RGB,"MZRADIUS":memory|RGB,"CP/M":SASI|EMM})[program] || 0;
    const boot=resolve(base.id,base.mask|need,need);
    // A convenience button may fit an option temporarily. It cannot
    // silently change machines or enable an unsupported board.
    return (boot.mask&need)===need ? boot : null;
  }
  const bootMode=(id,value)=>id!=="2520" && ["1","2"].includes(String(value)) ? Number(value) : 0;
  const stock=id=>resolve(id,model(id).virtual ? all : 0);
  const key="mzw_hw_profiles_v1";
  function preferences(storage) {
    let data;
    try { data=JSON.parse(storage.getItem(key)); } catch { /* import legacy */ }
    const saved={};
    if(data && models.some(m=>m.id===data.id) && data.masks && valid(data.masks[data.id])){
      for(const m of models){
        const n=data.masks[m.id];
        if(valid(n))saved[m.id]=resolve(m.id,n).mask;
      }
      return {id:data.id,masks:saved,limited:false};
    }
    const explicit=options.filter(o=>["0","1"].includes(storage.getItem(o.key)));
    let mask=all,priority=0;
    for (const o of explicit){
      if(storage.getItem(o.key)==="0") mask&=~o.bit;
      else priority|=o.bit;
    }
    const id=(mask&memory)===memory ? "2531" : "2521";
    const safe=resolve(id,mask,priority);
    saved[id]=safe.mask;
    return {id,masks:saved,limited:explicit.length>0 && mask!==safe.mask};
  }
  function save(storage,config,masks) {
    const safe=resolve(config.id,config.mask);
    masks[safe.id]=safe.mask;
    storage.setItem(key,JSON.stringify({id:safe.id,masks}));
  }
  return {RAM,VRAM,RGB,ADPCM,EMM,SASI,all,models,options,model,selected,used,ports,
          conflicts,restriction,resolve,change,launch,bootMode,stock,preferences,save};
})();
if(typeof module!=="undefined" && module.exports)module.exports=MzHardware;

/** Keep the controls and the core on the same policy. Checkbox values
 * never serve as the source of truth when a disk (re)boots. */
function createHardwarePanel(storage,onSelection) {
  const h=MzHardware, prefs=h.preferences(storage);
  const el=id=>document.getElementById(id);
  const select=el("hw-model"), panel=el("hw-config"), badge=el("hw-badge");
  const mobile=el("hw-mobile"), dialog=el("hw-dialog");
  const rows=new Map();
  const recall=id=>h.resolve(id,prefs.masks[id] ?? h.stock(id).mask);
  let selected=recall(prefs.id), active=null;
  let temporary="", migrated=prefs.limited;
  for(const m of h.models)select.add(new Option(m.label,m.id));
  for(const o of h.options){
    const label=document.createElement("label");
    const checkbox=document.createElement("input");
    checkbox.type="checkbox";
    checkbox.id=o.id;
    const title=document.createElement("b"), info=document.createElement("small");
    const state=document.createElement("span");
    title.textContent=o.label;
    info.id=o.id+"-info";
    state.id=o.id+"-reason";
    checkbox.setAttribute("aria-describedby",info.id+" "+state.id);
    label.append(checkbox,title,state,info);
    el(o.slot?"hw-boards":"hw-internal").append(label);
    rows.set(o,{label,checkbox,info,state});
    checkbox.addEventListener("change",()=>choose(h.change(selected,o,checkbox.checked)));
  }
  const where=["+128 KB","+64 KB","4,096 colours","Y8950","640 KB","SASI"];
  const cards=config=>h.selected(config.mask).filter(o=>o.slot).map(o=>o.label);
  const describe=config=>[
    h.model(config.id).label,
    (config.mask&h.RAM?256:128)+"/"+(config.mask&h.VRAM?128:64)+" KB",
    ...(config.mask&h.RGB?["RGB"]:[]),...cards(config)
  ].join(" · ");
  function render(){
    const {id,mask}=selected, m=h.model(id), used=h.used(mask);
    select.value=id;
    const live=active||selected, current=h.model(live.id);
    const pending=!!active && (active.id!==id || active.mask!==mask);
    const label=current.virtual?"WEB ONLY":current.label;
    badge.textContent=label+(temporary?" · TEMP":pending?" · IPL":"");
    mobile.textContent=label+(temporary?" · TEMP":pending?" *":"");
    mobile.setAttribute("aria-label","Hardware configuration, "+current.label);
    badge.classList.toggle("hw-warn",!!current.virtual || pending);
    mobile.classList.toggle("hw-warn",!!current.virtual || pending);
    el("hw-virtual").hidden=!m.virtual;
    el("hw-stock").textContent=m.virtual?"All on":"Stock";
    el("hw-spec").textContent=m.virtual?"Independent memory, palette and board switches.":
      id==="2520"?"2 FDD · 2500 mode only · No CMT · 1 serial port":
      (m.drives===1?"1 FDD + optional FD2":"2 FDD")+" · CMT · 2500 / 2000 / 80B";
    el("hw-memory").textContent=(mask&h.RAM?256:128)+" + "+(mask&h.VRAM?128:64)+" KB";
    el("hw-unit").textContent=m.virtual?"Virtual I/O":"MZ-1U09";
    el("hw-slots").textContent=used+" / "+m.slots+" slots";
    el("hw-slots").classList.toggle("full",used===m.slots);
    for(const [o,{label,checkbox,info,state}] of rows){
      const reason=h.restriction(m,mask,o);
      const on=!!(mask&o.bit);
      checkbox.checked=on;
      checkbox.disabled=!!reason;
      state.textContent=reason || (on?"On":"Off");
      const ports=o.ports.map(p=>p.toString(16).toUpperCase()+"h").join("/");
      const memory=o.bit===h.RAM?"256 KB":"128 KB";
      info.textContent=(m.fixed&o.bit) ? memory+" onboard" :
        o.board+" · "+where[o.kind]+(ports?" · "+ports:"");
      label.classList.toggle("fitted",on);
      label.classList.toggle("locked",!!reason && !on);
    }
    const notes=[];
    if(migrated)notes.push("Previous setup exceeded two slots. Kept "+cards(selected).join(" and ")+".");
    if(!m.virtual && used===m.slots)notes.push("Remove a board to free a slot.");
    if(id==="2520")notes.push("MZ-1M10 requires a different model. NEKO CAN RUN, KITSUNE, VESPER, TIDE SHIFT and MZRADIUS need this board.");
    if(m.virtual)notes.push("I/O port conflicts are still blocked.");
    if(!notes.length)notes.push("RAM, VRAM and the palette use dedicated connectors.");
    el("hw-reason").textContent=notes.join(" ");
    el("hw-caution").hidden=!(mask&h.ADPCM);
    el("hw-audio").textContent=live.mask&h.ADPCM?"":"· OFF";
    el("hw-disk").textContent=live.mask&h.SASI?"":"· OFF";
    el("hw-choice").textContent=pending?"NEXT IPL":"MODEL";
    const status=el("hw-status");
    const now=active && (pending || temporary) ? (temporary?temporary+" · TEMP":"Active")+" · "+describe(active)+"\n" : "";
    status.textContent=now+(pending?"Press IPL to apply the setup below.":active?"Active · Changes apply on IPL.":"Applies at power on.");
    status.classList.toggle("pending",pending);
  }
  function choose(config,save=true){
    selected=h.resolve(config.id,config.mask);
    migrated=false;
    if(save)h.save(storage,selected,prefs.masks);
    render();
    onSelection(selected.id);
  }
  select.addEventListener("change",()=>choose(recall(select.value)));
  el("hw-stock").addEventListener("click",()=>choose(h.stock(selected.id)));
  // Move the same panel into the touch dialog. A second copy of the
  // checkboxes would let desktop and mobile disagree after a rotation.
  const anchor=panel.nextElementSibling;
  let wasOpen=false;
  mobile.addEventListener("click",()=>{
    wasOpen=panel.open;
    panel.open=true;
    dialog.append(panel);
    dialog.showModal();
  });
  dialog.addEventListener("close",()=>{
    panel.open=wasOpen;
    anchor.before(panel);
  });
  render();
  return {
    get selected(){return {...selected};},
    preview(id,mask){choose({id,mask},false);},
    activate(program){
      const boot=h.launch(selected,program);
      if(!boot)return null;
      temporary=boot.mask===selected.mask?"":program;
      active=boot;
      render();
      return {...active};
    }
  };
}
