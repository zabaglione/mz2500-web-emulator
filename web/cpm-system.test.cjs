"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const CpmSystem = require("./cpm-system.js");
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "cpm-system.json")));

async function main() {
  CpmSystem.validateManifest(manifest, manifest.hddSize, manifest.systemSha256);
  assert.equal(CpmSystem.SYSTEM_OFFSET, 8192);
  assert.equal(CpmSystem.SYSTEM_LENGTH, 40960);
  assert.equal(manifest.version, "v3.1.0");
  assert.equal("upgradeFrom" in manifest, false);
  assert.throws(() => CpmSystem.validateManifest(manifest, manifest.hddSize + 1,
    manifest.systemSha256));
  assert.throws(() => CpmSystem.validateManifest({...manifest, systemLength:20480},
    manifest.hddSize, manifest.systemSha256));
  assert.throws(() => CpmSystem.validateManifest(manifest, manifest.hddSize,"0".repeat(64)));

  const hash = await CpmSystem.sha256Hex(new Uint8Array());
  assert.equal(hash, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  console.log("CP/M system update tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
