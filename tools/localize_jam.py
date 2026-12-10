"""Build the English and Japanese game jam editions from the Korean originals."""

import argparse
import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
CATALOG = ROOT / "tools" / "jam_strings.json"
LOCALES = ("en", "ja")


def translate(source, entries, locale, filename):
    index = LOCALES.index(locale) + 1
    replacements = {row[0]: row[index] for row in entries}
    if len(replacements) != len(entries):
        raise ValueError(f"{filename}: duplicate translation key")
    missing = [key for key in replacements if key not in source]
    if missing:
        raise ValueError(f"{filename}: source strings changed: {missing}")
    # Match complete phrases first and never translate a replacement twice.
    pattern = "|".join(re.escape(key) for key in sorted(replacements, key=len, reverse=True))
    return re.sub(pattern, lambda match: replacements[match.group()], source)


def localize(source, catalog, filename, locale):
    text = translate(source, catalog[filename], locale, filename)
    # The language picker always lists each language in its own script.
    untranslated = re.search(r"[가-힣]+", text.replace(">한국어</option>", "></option>"))
    if untranslated:
        raise ValueError(f"{filename}: missing {locale} text for {untranslated.group()!r}")
    if filename == "index.html":
        text = text.replace('<html lang="ko"', f'<html lang="{locale}"')
        for kind, asset in (
            ("src", "art/"), ("src", "language.js"), ("src", "cat.js"),
            ("href", "art/"), ("href", "style.css"), ("href", "language.css"),
            ("href", "nurungji-source.zip"),
        ):
            text = text.replace(f'{kind}="{asset}', f'{kind}="../{asset}')
        # Reflect the active locale even before the shared router initializes.
        text = text.replace(f'<option value="{locale}"', f'<option selected value="{locale}"')
    elif filename == "app.js":
        # Existing score keys include the full original packet. Localized default
        # titles must still point to scores saved on the Korean page before this release.
        default = re.search(r"  const original = (\{.*?\n  \});", source, re.S)[1]
        marker = "  const defaultTitle = "
        text = text.replace(marker, f"  const originalScoreId = encode({default});\n" + marker)
        text = text.replace("storageKey = 'nurungji-v1-' + encode(pack);",
                            "storageKey = 'nurungji-v1-' + (pack === original ? originalScoreId : encode(pack));")
    elif filename == "postcard.js":
        text = text.replace("Intl.Segmenter('ko')", f"Intl.Segmenter('{locale}')")
        text = text.replace("toLocaleString('ko-KR')", f"toLocaleString('{locale}')")
        if locale == "ja":
            text = text.replace('"Apple SD Gothic Neo"', '"Hiragino Sans","Yu Gothic","Meiryo","Noto Sans CJK JP","Apple SD Gothic Neo"')
    return text


def build(check=False):
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    for filename in ("index.html", "app.js", "stealth.js", "rhythm.js", "postcard.js"):
        source = (DIST / filename).read_text(encoding="utf-8")
        for locale in LOCALES:
            path = DIST / locale / filename
            text = localize(source, catalog, filename, locale)
            if check:
                if not path.is_file() or path.read_text(encoding="utf-8") != text:
                    raise SystemExit(f"Stale localized file: {path.relative_to(ROOT)}")
            else:
                path.parent.mkdir(exist_ok=True)
                path.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify the checked-in editions")
    build(parser.parse_args().check)
