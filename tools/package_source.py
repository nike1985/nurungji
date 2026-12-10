"""Build the public download from the files that ship with Nurungji."""

from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
SOURCE_FILES = (
    ".gitignore",
    ".gitattributes",
    "LICENSE",
    "README.md",
    "CONTRIBUTING.md",
    "media/nurungji-demo.gif",
    "README.en.md",
    "README.ja.md",
    "tools/jam_strings.json",
    "tools/localize_jam.py",
    "tools/site_strings.tsv",
    "tools/localize_pages.py",
    "dist/language.js",
    "dist/language.css",
    "desktop/UiLang.cs",
    "desktop/ActivityWords.cs",
    "desktop/Quickstart.en.txt",
    "desktop/Quickstart.ja.txt",
    "desktop/tests/UiLangTests.cs",
    "desktop/tests/test-locales.sh",
    "desktop/art-tools/duel-card.cjs",
    "tests/test_languages.cjs",
    "dist/index.html",
    "dist/jam.html",
    "media/nurungji-desktop.gif",
    "dist/nurungji-desktop.mp4",
    "dist/art/nurungji-desktop.png",
    "dist/art/nurungji-menu-ko.png",
    "dist/art/nurungji-menu-en.png",
    "dist/art/nurungji-menu-ja.png",
    "dist/style.css",
    "dist/app.js",
    "dist/cat.js",
    "dist/postcard.js",
    "dist/rhythm.js",
    "dist/stealth.js",
    "dist/art/icon.png",
    "dist/art/midnight-kitchen.webp",
    "dist/art/social.jpg",
    "dist/art/guest-card.jpg",
    "desktop/art-tools/guest-card.cjs",
    "tools/create_jam.py",
    "tools/package_source.py",
    "tools/package_desktop.py",
    "dist/guest.html",
    "dist/guest.css",
    "dist/guest.js",
    "dist/guest-play.js",
    "tests/test_guest.cjs",
    "dist/duel.html",
    "dist/duel.css",
    "dist/duel.js",
    "dist/duel-classic.js",
    "dist/duel-sound.js",
    "dist/art/duel-card.jpg",
    "tests/test_duel.cjs",
    "dist/desktop.html",
    "dist/nurungji-demo.mp4",
    "dist/desktop.css",
    "dist/desk-preview.js",
    "desktop/Resident.cs",
    "desktop/Settings.cs",
    "desktop/Activities.cs",
    "desktop/CatArt.cs",
    "desktop/BugHunt.cs",
    "desktop/HuntRules.cs",
    "desktop/app.manifest",
    "desktop/build.sh",
    "desktop/build.cmd",
    "desktop/사용법.txt",
    "desktop/Art/kitten.png",
    "desktop/Art/kitten.ico",
    "desktop/art-tools/README.md",
    "desktop/art-tools/icon.test.cjs",
    "desktop/art-tools/package.json",
    "desktop/art-tools/package-lock.json",
    "desktop/art-tools/generate.cjs",
    "desktop/tests/ResidentStateTests.cs",
    "desktop/tests/PetInteractionTests.cs",
    "desktop/tests/HuntRulesTests.cs",
    "desktop/tests/ActivityFlowTests.cs",
    "tests/test_create_jam.py",
    "tests/test_lobby.cjs",
    "tests/test_package_source.py",
) + tuple(
    f"dist/{locale}/{name}"
    for locale in ("en", "ja")
    for name in ("index.html", "jam.html", "desktop.html", "guest.html", "duel.html",
                 "app.js", "postcard.js", "rhythm.js", "stealth.js")
)


def build_archive(project: Path) -> Path:
    project = project.resolve()
    target = project / "dist" / "nurungji-source.zip"
    # Read only the manifest, including when the project has local credentials
    # or a download from a previous build next to the public assets.
    contents = {}
    for name in sorted(SOURCE_FILES):
        path = project / name
        if path.resolve() != path or not path.is_file():
            raise ValueError(f"Expected a regular source file: {name}")
        contents[name] = path.read_bytes()

    with NamedTemporaryFile(dir=target.parent, suffix=".tmp", delete=False) as output:
        tmp = Path(output.name)
    try:
        with ZipFile(tmp, "w") as bundle:
            for name, data in contents.items():
                # Fixed metadata and stored entries make the bytes independent
                # of file mtimes, permission masks, OS and compressor versions.
                entry = ZipInfo(f"nurungji/{name}", (1980, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                bundle.writestr(entry, data)
        tmp.chmod(0o644)
        tmp.replace(target)
    finally:
        tmp.unlink(missing_ok=True)
    return target


if __name__ == "__main__":
    print(build_archive(ROOT))
