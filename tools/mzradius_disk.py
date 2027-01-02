"""Bundle only the verified, free MZRADIUS disk (no practice menu)."""
import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

DISK = Path(__file__).resolve().parents[1] / "web/dist/MZRADIUS.d88"
VERSION = "V1.0.0-r1"
SHA256 = "983a4feb3a5626404ad515789cb2fa4ae9531f65fbc555950c8465ccfa1e3497"


def verify(data: bytes) -> None:
    if len(data) != 697008 or sha256(data).hexdigest() != SHA256:
        raise SystemExit(f"Expected the MZRADIUS {VERSION} free disk")


def bundle(archive: Path | None = None) -> None:
    # Both editions call the disk MZRADIUS.d88. Never take the nearest
    # build output or write to dist before checking the uncompressed bytes.
    if archive is None:
        verify(DISK.read_bytes())
        return
    with ZipFile(archive) as release:
        if sorted(release.namelist()) != ["MZRADIUS-Player.pdf", DISK.name]:
            raise SystemExit("Expected the MZRADIUS free BOOTH ZIP")
        data = release.read(DISK.name)
    verify(data)
    DISK.parent.mkdir(exist_ok=True)
    DISK.write_bytes(data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, nargs="?", help="Free BOOTH ZIP. Omit to verify the bundled disk.")
    bundle(parser.parse_args().archive)
    print(f"MZRADIUS {VERSION} free disk SHA-256 OK")
