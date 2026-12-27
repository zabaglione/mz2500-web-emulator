#!/usr/bin/env bash
# Build the WASM core with Emscripten and assemble web/dist (self-contained
# static site: html/js/css + wasm + the game D88 built from this repo).
set -euo pipefail
cd "$(dirname "$0")/.."

command -v emcmake >/dev/null || { echo "emscripten not found (brew install emscripten)"; exit 1; }
echo "emscripten: $(emcc --version | head -1)"

emcmake cmake --fresh -B build/wasm -DCMAKE_BUILD_TYPE=Release >/dev/null
cmake --build build/wasm -j

mkdir -p web/dist
cp build/wasm/mz2500w.js build/wasm/mz2500w.wasm web/dist/
cp web/index.html web/hardware.js web/emulator.js web/audio-worklet.js web/style.css \
   web/cpm-system.js web/cpm-system.json web/dist/
# cache busting: stamp every asset URL so browsers can never mix versions
BUILD_ID="$(date +%Y%m%d%H%M%S)"
sed -i '' "s/__BUILD__/${BUILD_ID}/g" web/dist/index.html
echo "build id: ${BUILD_ID}"
# bundled disk = the free NEKO CAN RUN demo (W1 only). Always rebuild it when
# the game tree is present. A standalone public checkout uses its committed,
# audited dist copy so an ignored build cache can never replace the release.
# The full game is never bundled; it ships separately (BOOTH).
if [ -f ../games/neko_can_run/tools/make_d88.py ]; then
    python3 ../games/neko_can_run/tools/make_d88.py --demo --output build/neko_can_run_demo.d88
elif [ -f web/dist/neko_can_run_demo.d88 ]; then
    cp web/dist/neko_can_run_demo.d88 build/neko_can_run_demo.d88
else
    echo "no demo disk available"; exit 1
fi
rm -f web/dist/neko_can_run.d88
cp build/neko_can_run_demo.d88 web/dist/
# The full KITSUNE game is free. Distribute only the pinned release disk.
python3 tools/kitsune_disk.py
# Standalone checkouts already include the pinned disk.
if [ -f ../games/tide_shift/build/TIDE_SHIFT.d88 ]; then
  cp ../games/tide_shift/build/TIDE_SHIFT.d88 web/dist/TIDE_SHIFT.d88
fi
if [ -f ../games/vesperbane/build/vesperbane.d88 ]; then
  cp ../games/vesperbane/build/vesperbane.d88 web/dist/VESPERBANE.d88
fi
# Bundled CP/M Plus disk: use the standalone CP/M project only.
# Never fall back to the obsolete monorepo CP/M 2.2 build.
CPM_HDD_SOURCE="${CPM_HDD_SOURCE:-}"
if [ -z "$CPM_HDD_SOURCE" ]; then
    for candidate in ../../cpm-mz2500/build/cpm.hdd ../cpm-mz2500/build/cpm.hdd; do
        if [ -f "$candidate" ]; then CPM_HDD_SOURCE="$candidate"; break; fi
    done
fi
if [ -n "$CPM_HDD_SOURCE" ]; then
    gzip -9 -n -c "$CPM_HDD_SOURCE" > build/cpm.hdd.gz
elif [ -f web/dist/cpm.hdd.gz ]; then
    cp web/dist/cpm.hdd.gz build/cpm.hdd.gz
else
    echo "no CP/M hard disk available"; exit 1
fi
cp build/cpm.hdd.gz web/dist/
CPM_MIGRATION_SOURCE="${CPM_MIGRATION_SOURCE:-}"
if [ -z "$CPM_MIGRATION_SOURCE" ] && [ -n "$CPM_HDD_SOURCE" ]; then
    CPM_MIGRATION_SOURCE="$(dirname "$CPM_HDD_SOURCE")/mz2500-migration-kit.zip"
fi
if [ -n "$CPM_MIGRATION_SOURCE" ] && [ -f "$CPM_MIGRATION_SOURCE" ]; then
    cp "$CPM_MIGRATION_SOURCE" web/dist/mz2500-migration-kit.zip
elif [ ! -f web/dist/mz2500-migration-kit.zip ]; then
    echo "no CP/M migration kit available (run make migration in cpm-mz2500)"; exit 1
fi
echo "dist ready: web_emulator/web/dist"
