import os
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

from tools.package_source import SOURCE_FILES, build_archive


class SourceBundleTests(unittest.TestCase):
    def test_only_distributed_files_are_included_reproducibly(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for name in SOURCE_FILES:
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(name, encoding="utf-8")
            (root / ".openai").mkdir()
            (root / ".openai/hosting.json").write_text("local project configuration")
            (root / ".env").write_text("private configuration")
            (root / "dist/custom.zip").write_bytes(b"another archive")

            bundle = build_archive(root)
            original = bundle.read_bytes()
            os.utime(root / "dist/index.html", (1_000_000_000, 1_000_000_000))
            self.assertEqual(build_archive(root).read_bytes(), original)
            with ZipFile(bundle) as archive:
                expected = [f"nurungji/{name}" for name in sorted(SOURCE_FILES)]
                self.assertEqual(archive.namelist(), expected)
                self.assertEqual(archive.read("nurungji/README.md"), b"README.md")


if __name__ == "__main__":
    unittest.main()
