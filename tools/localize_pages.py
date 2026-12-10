"""Generate English and Japanese HTML from the Korean desktop, guest and duel pages."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SITE = "https://nurungji-midnight.sean53.chatgpt.site"
ROWS = [row.split("\t") for row in (ROOT / "tools/site_strings.tsv").read_text(encoding="utf-8").splitlines() if row]
if any(len(row) != 3 for row in ROWS):
    raise ValueError("Expected Korean, English and Japanese in each TSV row.")


def render(page, locale, column):
    source = (DIST / f"{page}.html").read_text(encoding="utf-8")
    source = source.replace('<html lang="ko"', f'<html lang="{locale}"')
    for row in sorted(ROWS, key=lambda r: len(r[0]), reverse=True):
        source = source.replace(row[0], row[column])
    source = re.sub(r'((?:href|src|poster)=")(art/|[^"/]+\.(?:js|css|zip|sha256|mp4)")', r'\1../\2', source)
    source = source.replace('href="./"', 'href="index.html"')
    source = source.replace(f'<option lang="{locale}" value="{locale}">',
                            f'<option lang="{locale}" value="{locale}" selected>')
    if page == "desktop":
        source = source.replace("art/nurungji-menu-ko.png", f"art/nurungji-menu-{locale}.png")
        source = source.replace("desktop/%EC%82%AC%EC%9A%A9%EB%B2%95.txt", f"desktop/Quickstart.{locale}.txt")
    # Each edition has its own search and social metadata. The separate share-url
    # and hreflang links are identical across all editions.
    neutral = SITE + ("/desktop.html" if page == "desktop" else f"/{page}")
    edition = f"{SITE}/{locale}/{page}.html"
    regional_locale = {"en": "en_US", "ja": "ja_JP"}[locale]
    source = source.replace(f'rel="canonical" href="{neutral}"', f'rel="canonical" href="{edition}"')
    source = source.replace(f'property="og:url" content="{neutral}"', f'property="og:url" content="{edition}"')
    source = source.replace('property="og:locale" content="ko_KR"', f'property="og:locale" content="{regional_locale}"')
    # The Korean nap card has lettering. The illustrated firefly card works in all languages.
    source = source.replace('/art/guest-card.jpg', '/art/duel-card.jpg')
    if re.search(r'[가-힣]', source.replace('<option lang="ko" value="ko">한국어</option>', '')):
        raise ValueError(f"Untranslated text on {locale}/{page}")
    out = DIST / locale / f"{page}.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(source, encoding="utf-8")


if __name__ == "__main__":
    for page in ("guest", "desktop", "duel"):
        for index, locale in enumerate(("en", "ja"), start=1):
            render(page, locale, index)

    # Root URLs show the desktop download immediately. Old game-jam shares
    # keep their complete query and hash when they move to the dedicated jam page.
    jam_redirect = "<script>if(location.hash.startsWith('#jam='))location.replace('jam.html'+location.search+location.hash)</script>"
    for directory in (DIST, DIST / "en", DIST / "ja"):
        desktop = (directory / "desktop.html").read_text(encoding="utf-8")
        (directory / "index.html").write_text(desktop.replace("<head>", "<head>" + jam_redirect, 1), encoding="utf-8")
