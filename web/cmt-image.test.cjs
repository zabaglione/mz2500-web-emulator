'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(__dirname + '/emulator.js', 'utf8');
const helpers = source.slice(source.indexOf('function isWavTape('), source.indexOf('function mountCmtMedia('));
const ctx = vm.createContext({});
vm.runInContext(helpers, ctx);
const tape = Buffer.alloc(130);
tape[0] = 1; tape[0x12] = 2; tape[128] = 0xA5; tape[129] = 0x5A;
const wave = Buffer.alloc(44); wave.write('RIFF'); wave.write('WAVE', 8);
assert.equal(ctx.tapeImageError(tape), null);
assert.equal(ctx.tapeImageError(Buffer.concat([tape, tape])), null);
assert.equal(ctx.tapeImageError(wave), null);
assert.equal(ctx.detectTapeKind(wave), 'wav');
assert.equal(ctx.wavTapeName('example.MTI'), 'example.wav');
assert.match(ctx.tapeImageError(Buffer.alloc(0)), /EMPTY/);
assert.match(ctx.tapeImageError(tape.subarray(0, 127)), /TRUNCATED MZT HEADER/);
assert.match(ctx.tapeImageError(tape.subarray(0, 129)), /TRUNCATED MZT DATA/);
const mz20 = Buffer.from(tape); mz20.write('mz20');
assert.match(ctx.tapeImageError(mz20), /MZ20 CONTAINER NOT SUPPORTED/);
const patched = Buffer.from(wave); patched[0] = 0x36;
assert.match(ctx.tapeImageError(patched), /PATCHED MTI NOT SUPPORTED/);
assert.match(ctx.tapeImageError(Buffer.concat([tape, wave])), /MTW NOT SUPPORTED/);
assert.match(ctx.tapeImageError(Buffer.alloc(128)), /NONZERO DATA SIZE/);

// Rejected file selections must preserve both the active image and storage,
// including when the machine is powered off.
const handler = source.slice(source.indexOf('cmtFileEl.addEventListener("change"'), source.indexOf('\ncmtInsertEl.addEventListener'));
(async () => {
  for (const powered of [false, true]) {
    for (const bytes of [mz20, patched, Buffer.concat([tape, wave]), tape.subarray(0, 129)]) {
      let change;
      const previous = { name: 'previous.mzt', bytes: tape };
      const events = {mounted: 0, saved: 0};
      const state = vm.createContext({Module: powered ? {} : null, Uint8Array,
        cmtFileEl: { files: [{name: 'candidate', arrayBuffer: async () => bytes}],
          addEventListener(_, fn) { change = fn; } },
        cmtMedia: previous, statusEl: {},
        tapeImageError: ctx.tapeImageError, detectTapeKind: ctx.detectTapeKind,
        mountCmtMedia() { events.mounted++; return true; },
        saveCmtToStore() { events.saved++; }, refreshCmtUi() {} });
      vm.runInContext(handler, state); await change();
      assert.equal(state.cmtMedia, previous);
      assert.deepEqual(events, {mounted: 0, saved: 0});
      assert.match(state.statusEl.textContent, /^CMT:/);
    }
  }
  console.log('PASS CMT format validation and rejected-media preservation');
})().catch(error => { console.error(error); process.exitCode = 1; });
