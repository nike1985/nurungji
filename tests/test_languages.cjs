const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const dist = path.resolve(__dirname, '../dist');
const languageScript = new vm.Script(fs.readFileSync(path.join(dist, 'language.js'), 'utf8'));
const defaultRoot = 'https://example.test/games/nurungji/';
const preferenceKey = 'nurungji-language';

function openPage({
  root = defaultRoot, edition = 'ko', page = 'desktop', href, languages = ['en-US'],
  saved, storageBlocked = false, links = [], missingHTML = false
} = {}) {
  const folder = edition === 'ko' ? '' : edition + '/';
  // Read the actual document metadata and script URL, including locale subdirectories.
  const html = fs.readFileSync(path.join(dist, folder, page + '.html'), 'utf8');
  const tag = html.match(/<html\b[^>]*>/i)[0];
  const scriptSrc = html.match(/<script\b[^>]*?\bsrc="([^"]*language\.js[^"]*)"/i)[1];
  const location = {
    href: href || new URL(folder + page + '.html', root).href,
    replace(next) { this.destination = new URL(next, this.href); },
    assign(next) { this.destination = new URL(next, this.href); }
  };
  const entries = new Map(saved === undefined ? [] : [[preferenceKey, saved]]);
  const localStorage = {
    getItem(key) {
      if (storageBlocked) throw new Error('Storage unavailable');
      return entries.get(key) ?? null;
    },
    setItem(key, value) {
      if (storageBlocked) throw new Error('Storage unavailable');
      entries.set(key, value);
    }
  };
  const select = Object.assign(new EventTarget(), {
    children: [], replaceChildren() { this.children = []; }, append(el) { this.children.push(el); }
  });
  const anchors = links.map(({href, download = false}) => ({
    href: new URL(href, location.href).href,
    hasAttribute(name) { return name === 'download' && download; }
  }));
  const document = {
    documentElement: missingHTML ? undefined : {
      lang: tag.match(/\blang="([^"]+)"/)[1],
      dataset: {page: tag.match(/\bdata-page="([^"]+)"/)[1]}
    },
    currentScript: {src: new URL(scriptSrc, location.href).href},
    createElement: () => ({}),
    querySelectorAll(selector) {
      if (selector === '[data-languages]') return [select];
      if (selector === 'a[href]') return anchors;
      throw new Error('Unexpected selector ' + selector);
    }
  };
  const navigator = {languages, language: languages[0]};
  const context = {document, location, localStorage, navigator, URL};
  context.window = context;
  languageScript.runInNewContext(context);
  return {
    location, entries, anchors, select,
    switchTo(lang) { select.value = lang; select.dispatchEvent(new Event('change')); }
  };
}

test('the neutral edition picks the first supported browser language and falls back to English', () => {
  for (const [languages, edition] of [
    [['de-DE', 'ja-JP', 'en-US'], 'ja'], [['en-GB', 'ja-JP'], 'en'],
    [['pt-BR'], 'en'], [[], 'en'], [['ko-KR', 'ja-JP'], 'ko']
  ]) {
    const {location, entries} = openPage({languages});
    if (edition === 'ko') assert.equal(location.destination, undefined);
    else assert.equal(location.destination.href, new URL(edition + '/desktop.html', defaultRoot).href);
    assert.equal(entries.size, 0, 'Browser detection must leave the visitor’s preference unset');
  }
});

test('saved English, Japanese, or Korean takes precedence on the neutral edition', () => {
  for (const saved of ['en', 'ja', 'ko']) {
    const {location} = openPage({saved, languages: ['ja-JP'], page: 'guest'});
    if (saved === 'ko') assert.equal(location.destination, undefined);
    else assert.equal(location.destination.href, new URL(saved + '/guest.html', defaultRoot).href);
  }
  const invalid = openPage({saved: 'unknown', languages: ['ja']});
  assert.equal(invalid.location.destination.pathname, '/games/nurungji/ja/desktop.html');
});

test('a linked edition outranks the saved choice and browser, and ignores invalid language queries', () => {
  for (const edition of ['en', 'ja']) {
    const href = new URL(edition + '/duel.html?lang=unknown&invite=1#score', defaultRoot).href;
    const {location, entries, select} = openPage({href, edition, page: 'duel', saved: 'ko', languages: ['ko-KR']});
    assert.equal(location.destination, undefined);
    assert.equal(select.value, edition);
    assert.equal(entries.get(preferenceKey), 'ko');
  }
  const href = new URL('desktop.html?lang=fr&invite=1#download', defaultRoot).href;
  const {location} = openPage({href, page: 'desktop', saved:'ja'});
  assert.equal(location.destination.pathname, '/games/nurungji/ja/desktop.html');
  assert.equal(location.destination.searchParams.get('invite'), '1');
  assert.equal(location.destination.hash, '#download');
});

test('an explicit supported query overrides even a language-specific link and is remembered', () => {
  const href = new URL('ja/duel.html?lang=en&round=2#result', defaultRoot).href;
  const {location, entries} = openPage({href, edition: 'ja', page: 'duel', saved: 'ko', languages: ['ko']});
  assert.equal(location.destination.pathname, '/games/nurungji/en/duel.html');
  assert.equal(location.destination.searchParams.get('round'), '2');
  assert.equal(location.destination.hash, '#result');
  assert.equal(entries.get(preferenceKey), 'en');
});

test('manual switches keep the current query and challenge hash after the game updates the URL', () => {
  const guest = openPage({edition: 'ja', page: 'duel', saved: 'ko'});
  guest.location.href = new URL('ja/duel.html?round=3&name=A%26B#new-replay-9', defaultRoot).href;
  guest.switchTo('en');
  const next = guest.location.destination;
  assert.equal(next.pathname, '/games/nurungji/en/duel.html');
  assert.equal(next.searchParams.get('round'), '3');
  assert.equal(next.searchParams.get('name'), 'A&B');
  assert.equal(next.hash, '#new-replay-9');
  assert.equal(guest.entries.get(preferenceKey), 'en');
});

test('Korean language links and manual selections settle on Korean with storage blocked', () => {
  const options = {edition: 'en', page: 'duel', languages: ['en-US'], storageBlocked: true};
  const manual = openPage(options);
  manual.switchTo('ko');
  const shared = openPage({...options, href: new URL('en/duel.html?lang=ko#my-round', defaultRoot).href});
  for (const first of [manual, shared]) {
    const next = first.location.destination;
    assert.equal(next.pathname, '/games/nurungji/duel.html');
    assert.equal(next.searchParams.get('lang'), 'ko');
    const korean = openPage({...options, edition: 'ko', href: next.href});
    assert.equal(korean.location.destination, undefined);
    assert.equal(korean.select.value, 'ko');
  }
  assert.equal(shared.location.destination.hash, '#my-round');
});

test('explicit language follows packaged page links and leaves other targets intact', () => {
  for (const root of [defaultRoot, 'file:///tmp/shared%20game/nurungji/']) {
    const href = new URL('desktop.html?lang=ko', root).href;
    const local = ['guest.html?mode=invite#send', './', 'duel.html', 'index.html'];
    const others = [
      {href:'guest.html', download:true}, {href:'nurungji-source.zip', download:true},
      {href:'checksum.sha256'}, {href:'https://other.example/guest.html'},
      {href:'../other-site/guest.html'}, {href:'../other-site/'}, {href:'art/'},
      {href:'mailto:host@example.test'}
    ];
    const {anchors} = openPage({root, href, page: 'desktop', storageBlocked:true,
      links: [...local.map(href => ({href})), ...others]});
    local.forEach((value, i) => {
      const expected = new URL(value, href);
      expected.searchParams.set('lang', 'ko');
      assert.equal(anchors[i].href, expected.href);
    });
    others.forEach((link, i) => assert.equal(anchors[local.length + i].href, new URL(link.href, href).href));
    const intl = openPage({root, edition:'en', page:'desktop'});
    intl.switchTo('ja');
    assert.equal(intl.location.destination.pathname, new URL('ja/desktop.html', root).pathname);
    assert.equal(intl.location.destination.protocol, new URL(root).protocol);
  }
});

test('loading the script without an HTML root has no side effects', () => {
  const {location, entries, select} = openPage({missingHTML:true});
  assert.equal(location.destination, undefined);
  assert.equal(entries.size, 0);
  assert.equal(select.children.length, 0);
});

test('the home page offers the resident desktop cat and preserves previously shared jam links', () => {
  for (const edition of ['', 'en', 'ja']) {
    const html = fs.readFileSync(path.join(dist, edition, 'index.html'), 'utf8');
    assert.match(html, /data-page="desktop"/);
    assert.match(html, /href="(?:\.\.\/)?nurungji-windows-[\d.]+\.zip"/);
    const script = /<head>\s*<script>([\s\S]+?)<\/script>/.exec(html);
    assert.ok(script, 'legacy fragments must be handled before language detection');
    const query = '?lang=' + (edition || 'ko');
    for (const hash of ['', '#download', '#jam=YWI']) {
      let destination;
      vm.runInNewContext(script[1], {location: {
        hash, search:query, replace(url) { destination = url; },
      }});
      assert.equal(destination, hash.startsWith('#jam=') ? 'jam.html' + query + hash : undefined);
    }
    assert.match(fs.readFileSync(path.join(dist, edition, 'jam.html'), 'utf8'), /data-page="jam"/);
  }
});
