"use strict";
const assert=require("node:assert/strict");
const h=require("./hardware.js");

assert.deepEqual(h.models.map(m=>m.id),["2511","2521","2531","2520","web"]);
assert.deepEqual(h.options.map(o=>o.ports),[[],[],[0xae],[0x98,0x99],[0xac,0xad],[0xa4,0xa5,0xa8,0xa9]]);
assert.deepEqual(h.options.filter(o=>o.slot).map(o=>o.board),["MZ-1E35","MZ-1R37","MZ-1E30"]);
assert.equal(h.used(h.RAM|h.VRAM|h.RGB),0);
const counts=[];
let launches=0;
for(const m of h.models){
  const seen=new Set();
  for(let mask=0;mask<=63;mask++){
    const state=h.resolve(m.id,mask);
    function check(s){
      assert.equal(s.id,m.id);
      assert.equal(s.mask & m.fixed,m.fixed);
      assert.equal(s.mask & m.blocked,0);
      assert(h.used(s.mask)<=(m.virtual?3:2));
      const ports=h.ports(s.mask);
      assert.equal(new Set(ports).size,ports.length);
      assert.deepEqual(h.resolve(s.id,s.mask),s);
    }
    check(state);
    seen.add(state.mask);
    for(const o of h.options){
      const toggle=h.change(state,o,!(state.mask&o.bit));
      check(toggle);
      const locked=h.restriction(m,state.mask,o);
      assert.equal(toggle.mask,locked?state.mask:state.mask^o.bit);
    }
    for(const prog of ["","NEKO CAN RUN","KITSUNE","TIDE SHIFT","VESPERBANE","MZRADIUS","CP/M"]){
      const boot=h.launch(state,prog);
      launches++;
      if(m.id==="2520" && ["NEKO CAN RUN","KITSUNE","TIDE SHIFT","VESPERBANE","MZRADIUS"].includes(prog)){
        assert.equal(boot,null);continue;
      }
      check(boot);
      if(prog==="CP/M")assert.equal(boot.mask&48,48);
      if(prog==="NEKO CAN RUN" || prog==="TIDE SHIFT" || prog==="VESPERBANE" || prog==="MZRADIUS")assert.equal(boot.mask&7,7);
      if(prog==="KITSUNE")assert.equal(boot.mask&6,6);
      if(!prog)assert.deepEqual(boot,state);
      if(m.virtual && state.mask===63)assert.equal(boot.mask,63);
    }
  }
  counts.push(seen.size);
  for(const value of [0,1,2])assert.equal(h.bootMode(m.id,value),m.id==="2520"?0:value);
  assert.equal(h.bootMode(m.id,17),0);
  const collision={bit:64,slot:true,ports:[0xa9]};
  assert.equal(h.restriction(m,h.SASI,collision),"I/O conflict");
}
assert.deepEqual(counts,[56,56,14,28,64]);
const memory=new Map();
const storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
assert.deepEqual(h.preferences(storage),{id:"2531",masks:{"2531":47},limited:false});
memory.set("mzw_hw_expgram","0");
memory.set("mzw_hw_emm","1");
assert.deepEqual(h.preferences(storage),{id:"2521",masks:{"2521":29},limited:true});
for (const masks of [{}, {web:-1}, {web:255}, {web:"63"}]){
  memory.set("mzw_hw_profiles_v1",JSON.stringify({id:"web",masks}));
  assert.equal(h.preferences(storage).id,"2521");
}
memory.set("mzw_hw_profiles_v1","not json");
assert.equal(h.preferences(storage).id,"2521");
memory.set("mzw_hw_profiles_v1",JSON.stringify({id:"2520",masks:{"2520":63,"2531":0,"2511":-1,"web":67}}));
const prefs=h.preferences(storage);
assert.deepEqual(prefs.masks,{"2520":43,"2531":3});
h.save(storage,h.resolve("web",63),prefs.masks);
const copy=h.preferences(storage);
assert.equal(copy.id,"web");
assert.deepEqual(copy.masks,{"2520":43,"2531":3,web:63});
assert.equal(memory.get("mzw_hw_expgram"),"0");
console.log(`PASS hardware profiles: 320 inputs, 1920 edits, ${launches} boots, slot and port limits, legacy storage`);
