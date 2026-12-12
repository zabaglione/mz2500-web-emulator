"""Bundle only the verified BOOTH release of KITSUNE, never a test disk."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT.parent / "games/kitsune"
RELEASE = GAME / "release/KITSUNE_MZ2500.zip"
DISK = ROOT / "web/dist/kitsune.d88"
SHA256 = "519ddc370fc6e67c76f98d153dab480312ecfc46eb486866e5d837ca2a5763d3"


def verify(data: bytes) -> None:
    if sha256(data).hexdigest() != SHA256:
        raise SystemExit("KITSUNE disk does not match the approved BOOTH release")


def bundle() -> None:
    if RELEASE.is_file():
        with ZipFile(RELEASE) as archive:
            data = archive.read("KITSUNE.d88")
    elif (GAME / "tools/build.py").is_file():
        subprocess.run([sys.executable, "tools/build.py"], cwd=GAME, check=True)
        data = (GAME / "build/kitsune.d88").read_bytes()
    elif DISK.is_file():
        # The standalone emulator checkout includes the audited image only.
        data = DISK.read_bytes()
    else:
        raise SystemExit("Missing KITSUNE release disk")
    verify(data)
    DISK.write_bytes(data)


if __name__ == "__main__":
    bundle()
