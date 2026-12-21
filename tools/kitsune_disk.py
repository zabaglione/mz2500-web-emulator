"""Bundle only the verified BOOTH release of KITSUNE, never a test disk."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT.parent / "games/kitsune"
RELEASE = GAME / "release/KITSUNE_MZ2500_V1.0.1.zip"
DISK = ROOT / "web/dist/KITSUNE.d88"
SHA256 = "2a3a870a205884752ee6bb1ea7b955878d10b4e7fb3c8ab0f7ba589b68bce3e1"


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
