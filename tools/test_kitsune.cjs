// Local acceptance test for the pinned game release. Start a server on web/dist,
// then run node tools/test_kitsune.cjs http://127.0.0.1:8426/ with Playwright.
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '../build/kitsune-browser');
fs.mkdirSync(dir, {recursive:true});
const url = process.argv[2] || 'http://127.0.0.1:8426/';
const shot = (page, id, name) => page.locator(id).screenshot({path:path.join(dir,name+'.png')});

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1050}});
    const errors = [], loads = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', req => { if (/\.d88\?/.test(req.url())) loads.push(req.url()); });
    await page.goto(url);
    assert.equal(loads.length,0);
    for (const width of [320,390,1440]) {
      await page.setViewportSize({width,height:1050});
      if (width <= 720) {
        await shot(page,'#mobile-controls','panel-'+width);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        continue;
      }
      await shot(page,'.pocket-panel','panel-'+width);
      // Exclude the absolutely positioned tooltip from the label bounds.
      assert.deepEqual(await page.locator('.panel-toggle').evaluateAll(els => els.filter(el => {
        const rect=el.getBoundingClientRect(), range=document.createRange();
        range.selectNodeContents(el);
        const label=range.getBoundingClientRect();
        return rect.right>innerWidth || label.left < rect.left || label.right > rect.right;
      }).map(el=>el.id)),[]);
    }
    // Existing settings must not prevent the cold launch or be erased by it.
    await page.evaluate(() => {
      for (const key of ['mzw_hw_expgram','mzw_hw_mz1m10','mzw_hw_expram']) localStorage.setItem(key,'0');
      for (const key of ['mzw_key_tenkey','mzw_key_diag','mzw_real_ipl']) localStorage.setItem(key,'1');
      localStorage.setItem('mzw_boot_mode','2');
    });
    await page.reload();
    await page.click('#kitsune-btn');
    await page.waitForFunction(() => document.querySelector('#status').textContent === 'RUNNING' && (bundledTitle()==='KITSUNE'));
    assert.equal(loads.length,1);
    assert.equal(new URL(loads[0]).pathname.split('/').pop(), 'KITSUNE.d88');
    assert.deepEqual(await page.evaluate(() => [Module._emu_has_ipl(),Module._emu_has_kanji(),
      Module._emu_boot_mode(),Module._emu_disk_boot_profile(0),realIplEl.checked]),[0,0,0,1,true]);
    // Release symbols from kitsune.list: idle_time, mode, stage, camera, held, charge.
    await page.waitForFunction(() => {
      const idle=Module._emu_read_mem(0x7c7a)+256*Module._emu_read_mem(0x7c7b);
      return idle>300 && idle<545 && Module._emu_read_mem(0x66db)===0;
    },null,{timeout:65000});
    await shot(page,'#screen','title');
    console.log('Cold boot: title, no ROMs');
    await page.keyboard.down('Space');
    await page.waitForFunction(() => Module._emu_read_mem(0x66db)===11);
    await page.keyboard.up('Space');
    await shot(page,'#screen','map');
    await page.waitForFunction(() => Module._emu_read_mem(0x66db)===1 && Module._emu_read_mem(0x4aa0)===1,null,{timeout:45000});
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowUp');
    await page.keyboard.down('KeyZ');
    await page.waitForFunction(() => Module._emu_read_mem(0x66dc)===73 && Module._emu_read_mem(0x66eb)>0 && Module._emu_read_mem(0x6717)>0);
    await page.keyboard.up('ArrowUp');
    await page.waitForFunction(() => Module._emu_read_mem(0x6717)>=42);
    await shot(page,'#screen','play');
    await page.keyboard.up('KeyZ');
    await page.keyboard.up('ArrowRight');
    await page.waitForFunction(() => Module._emu_read_mem(0x6717)===0);
    await page.keyboard.down('Numpad4');
    await page.waitForFunction(() => Module._emu_read_mem(0x66dc)===32);
    await page.keyboard.up('Numpad4');
    assert.deepEqual(await page.evaluate(() => ['mzw_hw_expgram','mzw_hw_mz1m10','mzw_hw_expram'].map(k=>localStorage.getItem(k))),['0','0','0']);
    await shot(page,'#center-pane','game');
    console.log('Map and stage 1: Space, simultaneous arrows, Z charge/release, keypad');
    // A user's disk may even have the same filename. Origin, not name, controls persistence.
    await page.setInputFiles('#file0',{name:'KITSUNE.d88',mimeType:'application/octet-stream',
      buffer:fs.readFileSync(path.join(__dirname,'../web/dist/neko_can_run.d88'))});
    await page.waitForFunction(async () => (await loadDriveFromStore(0))?.name==='KITSUNE.d88');
    const stored = () => page.evaluate(async () => CpmSystem.sha256Hex((await loadDriveFromStore(0)).buffer));
    const original = await stored();
    for(const id of ['neko-btn','kitsune-btn']) {
      await page.click('#'+id);
      await page.waitForFunction(id => !document.getElementById(id).disabled && isBundledGame(0) &&
        (bundledTitle()==='KITSUNE')===(id==='kitsune-btn'),id);
      assert.equal(await page.textContent('#status'),'RUNNING');
      await page.click('#wp0');
      await page.evaluate(()=>persistDisk(0));
      assert.equal(await stored(),original);
    }
    await page.click('#ipl-btn');
    await page.waitForFunction(() => !drives[0]);
    assert.equal(await stored(),original);
    await page.reload();
    await page.click('#power');
    await page.waitForFunction(() => drives[0]?.origin==='user' && running);
    assert.equal(await stored(),original);
    assert.equal(await page.evaluate(()=>(bundledTitle()==='KITSUNE')),false);
    assert.deepEqual(errors,[]);
    console.log('Game switching, write protection, IPL and saved user disk: OK');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
