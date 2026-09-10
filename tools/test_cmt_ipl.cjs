#!/usr/bin/env node
// Optional acceptance check: user-owned ROMs stay outside the test tree.
// Every tape byte is generated here; no ROM or tape image is written out.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const romDir = process.argv[2];
if (!romDir) {
  console.error('Usage: node tools/test_cmt_ipl.cjs ROM_DIR [WASM_JS]');
  process.exit(2);
}
const wasmPath = path.resolve(process.argv[3] || path.join(__dirname, '../build/wasm/mz2500w.js'));
const roms = [[0, 'ipl.rom'], [2, 'kanji.rom']].map(([kind, name]) =>
  [kind, fs.readFileSync(path.join(romDir, name))]);

function makeTape() {
  const bytes = Buffer.alloc(128 + 512);
  bytes[0] = 1;
  bytes.write('CMT TEST\r', 1);
  bytes.writeUInt16LE(512, 0x12);
  for (let i = 0; i < 512; ++i) bytes[128 + i] = (i * 73 + 19) & 255;
  // DI; LD A,5Ah; LD (8000h),A; JP 0006h.
  Buffer.from([0xF3, 0x3E, 0x5A, 0x32, 0, 0x80, 0xC3, 6, 0]).copy(bytes, 128);
  return bytes;
}

function pcmVariant(source, rate, bits, channels) {
  const sourceRate = source.readUInt32LE(24);
  const sourceFrames = source.readUInt32LE(40) / 2;
  const frames = Math.ceil(sourceFrames * rate / sourceRate);
  const stride = bits / 8 * channels;
  const wav = Buffer.alloc(44 + frames * stride);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(channels, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * stride, 28);
  wav.writeUInt16LE(stride, 32); wav.writeUInt16LE(bits, 34);
  wav.write('data', 36); wav.writeUInt32LE(frames * stride, 40);
  for (let i = 0; i < frames; ++i) {
    const sample = source.readInt16LE(44 + Math.min(sourceFrames - 1, Math.floor(i * sourceRate / rate)) * 2);
    if (bits === 8) wav[44 + i] = (sample >> 8) + 128;
    else {
      // A silent second channel exercises stereo downmixing.
      wav.writeInt16LE(sample, 44 + i * stride);
    }
  }
  return wav;
}

(async () => {
  const m = await require(wasmPath)({printErr() {}});
  const tape = makeTape();
  function transfer(bytes, fn) {
    const ptr = m._malloc(bytes.length);
    assert(ptr, 'WASM allocation failed');
    try { m.HEAPU8.set(bytes, ptr); return fn(ptr, bytes.length); }
    finally { m._free(ptr); }
  }
  for (const mode of [1, 2]) {
    for (const format of ['mzt', 'wav8-mono-22050', 'wav16-stereo-48000']) {
      m._emu_init(48000);
      for (const [kind, bytes] of roms) transfer(bytes, (p, n) => m._emu_set_rom(kind, p, n));
      // Insertion before changing MODE must yield the same valid waveform.
      assert.equal(transfer(tape, (p, n) => m._emu_cmt_insert_mzf(p, n)), 1);
      let image = tape;
      if (format !== 'mzt') {
        const size = m._emu_cmt_snapshot();
        const ptr = m._emu_cmt_data();
        const source = Buffer.from(m.HEAPU8.slice(ptr, ptr + size));
        image = format === 'wav8-mono-22050' ? pcmVariant(source, 22050, 8, 1) : pcmVariant(source, 48000, 16, 2);
      }
      // Boot without media, then insert it at the firmware's selection prompt.
      m._emu_cmt_eject();
      m._emu_set_boot_mode(mode);
      assert.equal(m._emu_boot_real_ipl(), 1);
      for (let frame = 0; frame < 1000; ++frame) m._emu_run_frame();
      assert.match(m.UTF8ToString(m._emu_screen_text()), /Press "F" or "C"/);
      assert.equal(transfer(image, (p, n) => format === 'mzt' ? m._emu_cmt_insert_mzf(p, n) : m._emu_cmt_insert_wav(p, n)), 1);
      m._emu_cmt_set_wp(1);
      assert.notEqual(m._emu_read_phys(0x8000), 0x5A);
      let completed = false;
      let frame = 0;
      for (; frame < 2400; ++frame) {
        if (frame === 0) m._emu_key(4, 3, 1);
        if (frame === 20) m._emu_key(4, 3, 0);
        m._emu_run_frame();
        if (m._emu_read_phys(0x8000) === 0x5A) { completed = true; break; }
      }
      assert(completed, `MZ mode ${mode}: ${format} did not execute`);
      for (let i = 0; i < 512; ++i) assert.equal(m._emu_read_phys(i), tape[128 + i], `payload byte ${i}`);
      assert.equal(m._emu_memory_compat_mode(), mode);
      console.log(`PASS MZ-${mode === 1 ? '2000' : '80B'} ${format}: 512 payload bytes, execution, ${frame + 1} frames after C`);
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
