"""Package the standalone Windows executable, instructions and license for distribution."""

import argparse
import hashlib
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
NAME = "nurungji-windows-0.4.0"


def build(executable):
    binary = executable.read_bytes()
    if binary[:2] != b"MZ":
        raise ValueError("Build desktop/Nurungji.exe before packaging the Windows release.")
    files = {"Nurungji.exe": binary}
    for name in ("사용법.txt", "Quickstart.en.txt", "Quickstart.ja.txt"):
        text = (ROOT / "desktop" / name).read_text(encoding="utf-8")
        files[name] = text.replace("\n", "\r\n").encode("utf-8-sig")
    files["LICENSE.txt"] = (ROOT / "LICENSE").read_bytes()
    target = ROOT / "dist" / (NAME + ".zip")
    with NamedTemporaryFile(dir=target.parent, delete=False) as temp:
        temp_path = Path(temp.name)
    try:
        with ZipFile(temp_path, "w") as archive:
            for name, content in files.items():
                entry = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, content, compress_type=ZIP_DEFLATED)
        temp_path.chmod(0o644)
        temp_path.replace(target)
    finally:
        temp_path.unlink(missing_ok=True)
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    target.with_suffix(".sha256").write_text(f"{digest}  {target.name}\n", encoding="ascii")
    print(target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("executable", nargs="?", type=Path, default=ROOT / "desktop/build/Nurungji.exe")
    build(parser.parse_args().executable)
