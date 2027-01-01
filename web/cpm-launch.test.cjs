'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const zlib = require('node:zlib');
const CpmSystem = require('./cpm-system.js');
const manifest = require('./cpm-system.json');
const bundled = new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'dist/cpm.hdd.gz'))));
const source = fs.readFileSync(path.join(__dirname,'emulator.js'),'utf8');
const launch = source.slice(source.indexOf('function refreshLaunchers()'),source.indexOf('\nfunction pumpAudio()'));
async function scenario(kind, consent=true) {
  const saved=bundled.slice();
  saved[manifest.systemOffset+manifest.systemLength+1024] ^= 1;
  if(kind==='old') saved[manifest.systemOffset+1] ^= 1;
  let mounted=null, boots=0, prompts=0;
  const dialogs=[];
  const ctx={CpmSystem, console:{error(){}}, cpmHddPromise:null,
    sasiMedia:kind==='fresh'||kind==='bad' ? null : {name:kind==='foreign'?'other.hdd':'cpm.hdd',bytes:saved},
    CPM_HDD_NAME:'cpm.hdd', hardwarePanel:{selected:{id:"2531"}},
    gameLaunchers:Array.from({length:5},()=>({button:{},touch:{}})), cpmHddBtn:{setAttribute(){},removeAttribute(){}},
    bootModeEl:{},localStorage:{setItem(){}},statusEl:{},sasiTargetEl:{},
    ensurePowerOn:async()=>{},Module:{_emu_set_boot_mode(){}},
    document:{getElementById:()=>({checked:true})},
    window:{confirm:(message)=>{dialogs.push(message);prompts++;return consent;}},
    flushSasiPersist:async()=>{},fetchCpmHddImage:async()=>bundled.slice(),
    fetchCpmSystemManifest:async()=>kind==='bad'?{...manifest,hddSha256:'0'.repeat(64)}:manifest,
    mountSasiMedia:()=>{mounted=ctx.sasiMedia.bytes;return true;},
    drives:[],iplBoot:async opts=>{assert.equal(opts.hardwarePreset,'CP/M');boots++;},
    refreshHardwareControls(){ctx.refreshLaunchers();}};
  vm.createContext(ctx);vm.runInContext(launch,ctx);const pending=ctx.launchCpmHdd();
  assert(ctx.cpmHddBtn.disabled && ctx.gameLaunchers.every(g=>g.button.disabled && g.touch.disabled));
  await pending;
  assert.equal(ctx.cpmHddBtn.disabled,false);
  assert(ctx.gameLaunchers.every(g=>!g.button.disabled && !g.touch.disabled));
  if(kind==='bad'){assert.equal(boots,0);assert.equal(ctx.statusEl.textContent,'CP/M LAUNCH FAILED');}
  else if((kind==='old'||kind==='foreign')&&!consent){assert.equal(boots,0);assert.deepEqual(ctx.sasiMedia.bytes,saved);}
  else{assert.equal(boots,1);assert.deepEqual(mounted,kind==='same'?saved:bundled);}
  assert.equal(prompts,kind==='old'||kind==='foreign'?1:0);
  for(const message of dialogs){assert.match(message,/[交換入れ替え]/);assert.match(message,/Replace/);assert.match(message,/Save HDF/);}
}
(async()=>{await scenario('fresh');await scenario('same');await scenario('old');await scenario('old',false);await scenario('bad');await scenario('foreign');await scenario('foreign',false);console.log('CP/M launch tests passed (7 scenarios; Japanese and English dialogs)');})().catch(e=>{console.error(e);process.exitCode=1;});
