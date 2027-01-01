"""Bundle only the verified, free MZRADIUS disk (no practice menu)."""
import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

DISK = Path(__file__).resolve().parents[1] / "web/dist/MZRADIUS.d88"
SHA256 = "0a11cf07fda8a0828d0141367ea3d69cee18315dd619d2cbf17846e4b7c33217"


def verify(data: bytes) -> None:
    if len(data) != 697008 or sha256(data).hexdigest() != SHA256:
        raise SystemExit("Expected the MZRADIUS V1.0.0 free disk")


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
    print("MZRADIUS V1.0.0 free disk SHA-256 OK")
