"""Bundle the public NEKO CAN RUN 2.0.0 disk, including world selection."""
import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT.parent / "games/neko_can_run/release/NEKO_CAN_RUN_FULL_2.0.0.zip"
DISK = ROOT / "web/dist/neko_can_run.d88"
SHA256 = "5d0a2ac70eeb772876f7238c134d576afd68dc9759689ae6dc7a31fbe0a2219d"


def verify(data: bytes) -> None:
    if sha256(data).hexdigest() != SHA256:
        raise SystemExit("NEKO CAN RUN disk does not match the approved 2.0.0 release")


def bundle(source: Path | None = None) -> None:
    if source is not None:
        data = source.read_bytes()
    elif RELEASE.is_file():
        with ZipFile(RELEASE) as archive:
            data = archive.read("NEKO_CAN_RUN_FULL/neko_can_run.d88")
    elif DISK.is_file():
        data = DISK.read_bytes()
    else:
        raise SystemExit("Missing NEKO CAN RUN release disk")
    verify(data)
    DISK.parent.mkdir(parents=True, exist_ok=True)
    DISK.write_bytes(data)
    DISK.with_name("neko_can_run_demo.d88").unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="verify and bundle this release D88")
    bundle(parser.parse_args().source)
