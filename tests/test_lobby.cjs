// Run with node tests/test_lobby.cjs [CLI-generated URL, #jam= fragment, or base64url packet].
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const dist = path.join(__dirname, '..', 'dist');

// Only the DOM operations used by the lobby. The actual game modules supply
// their own controls and call the same finish/cleanup contract as these fakes.
class Element extends EventTarget {
  constructor(document) {
    super();
    this.document = document;
    this.childNodes = [];
    this.attributes = {};
    this.dataset = {};
    this.classList = { toggle() {} };
    this.text = '';
  }
  cloneNode() { const copy = new Element(this.document); copy.text = this.text; return copy; }
  get textContent() { return this.text + this.childNodes.map(node => node.textContent).join(''); }
  set textContent(text) { this.text = text; this.childNodes = []; }
  append(...children) { this.childNodes.push(...children); }
  replaceChildren(...children) { this.text = ''; this.childNodes = children; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  querySelector(selector) { return this.childNodes.find(node => selector.split(', ').includes('.' + node.className)); }
  focus() { this.document.activeElement = this; }
  scrollIntoView() {}
  click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
}

function openLobby(hash = '', storage = new Map(), locale = 'ko') {
  const edition = locale === 'ko' ? dist : path.join(dist, locale);
  const code = fs.readFileSync(path.join(edition, 'app.js'), 'utf8');
  const html = fs.readFileSync(path.join(edition, 'index.html'), 'utf8');
  const document = {};
  const element = () => new Element(document);
  const ids = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(match => [match[1], element()]));
  const cards = Object.fromEntries([...html.matchAll(/data-game="([^"]+)"/g)].map(([, mode]) => {
    const card = element();
    card.dataset.game = mode;
    return [mode, card];
  }));
  document.createElement = element;
  document.getElementById = id => ids.get(id);
  document.querySelectorAll = selector => selector === '[data-game]' ? Object.values(cards) : [];
  const window = new EventTarget(), location = { hash };
  window.scrollTo = () => {};
  const mounts = [];
  window.NurungjiGames = {};
  for (const mode of Object.keys(cards)) {
    window.NurungjiGames[mode] = (root, api) => {
      const control = element();
      control.className = mode === 'stealth' ? 'ns-hold' : 'rh-tap';
      root.append(control);
      const record = { api, control, mode, cleaned: false };
      mounts.push(record);
      return () => { record.cleaned = true; };
    };
  }
  const localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  vm.runInNewContext(code, {
    window, document, localStorage, location, setTimeout: () => 1, clearTimeout() {},
    atob, btoa, TextEncoder, TextDecoder,
  }, { filename: 'dist/app.js' });
  return {
    document, cards, mounts, storage, id: document.getElementById,
    navigate(hash) { location.hash = hash; window.dispatchEvent(new Event('hashchange')); },
  };
}

const sample = {
  v: 1, seed: 273, prompt: '한밤중 달빛 주방',
  stealth: { title: '달빛 냄비', subject: '달빛 라면', accent: '#aaccaa', flavor: '국물도 조용조용.' },
  rhythm: { title: '별빛 박자', subject: '별빛 뚜껑', accent: '#eebb88', flavor: '별이 셋이면 톡.' },
  authors: { stealth: '별빛 모델 A', rhythm: '달빛 모델 B' },
};
const supplied = process.argv[2];
const packet = supplied ? supplied.split('#jam=').pop() : Buffer.from(JSON.stringify(sample)).toString('base64url');
const custom = JSON.parse(Buffer.from(packet, 'base64url').toString('utf8'));
const customHash = '#jam=' + packet;

function complete(lobby, mode, score) {
  lobby.cards[mode].click();
  const mounted = lobby.mounts.at(-1);
  assert.equal(mounted.mode, mode);
  assert.equal(lobby.document.activeElement, mounted.control, 'Keyboard focus moves into the game');
  mounted.api.finish({ score, won: true, detail: '테스트 결과' });
  assert.match(lobby.id('end').textContent, new RegExp(score + '점'));
  lobby.id('back').click();
  assert.ok(mounted.cleaned);
  return mounted;
}

test('default lobby unlocks the local vote only after both games finish', () => {
  const lobby = openLobby();
  assert.equal(lobby.id('title-a').textContent, '보글보글 눈치전');
  assert.equal(lobby.id('vote-a').disabled, true);
  complete(lobby, 'stealth', 65);
  assert.equal(lobby.id('vote-b').disabled, true);
  complete(lobby, 'rhythm', 70);
  assert.equal(lobby.id('reveal').hidden, true);
  lobby.id('vote-b').click();
  assert.equal(lobby.id('vote-b').attributes['aria-pressed'], 'true');
  assert.equal(lobby.id('reveal').childNodes.length, 2);
  const restored = openLobby('', lobby.storage);
  assert.equal(restored.id('vote-b').attributes['aria-pressed'], 'true');
  assert.equal(restored.id('reveal').hidden, false);
});

test('shared CLI packet preserves titles, settings, seed and blind model attribution', () => {
  const lobby = openLobby(customHash);
  assert.ok(custom.authors?.stealth && custom.authors?.rhythm, 'Provide a packet with both model authors');
  assert.equal(lobby.id('jamtitle').textContent, custom.prompt);
  for (const mode of ['stealth', 'rhythm']) {
    const game = complete(lobby, mode, 82);
    assert.equal(game.api.seed, custom.seed);
    for (const key of ['title', 'flavor', 'accent', 'subject']) assert.equal(game.api.settings[key], custom[mode][key]);
  }
  assert.equal(lobby.id('reveal').textContent, '');
  lobby.id('vote-a').click();
  const restored = openLobby(customHash, lobby.storage);
  assert.equal(restored.id('vote-a').attributes['aria-pressed'], 'true');
  for (const name of Object.values(custom.authors)) assert.ok(restored.id('reveal').textContent.includes(name));
  restored.navigate('');
  assert.equal(restored.id('vote-a').disabled, true, 'Votes belong to the exact jam');
});

test('hash navigation ignores a stale game result and safely falls back on bad input', () => {
  const lobby = openLobby();
  lobby.cards.stealth.click();
  const stale = lobby.mounts.at(-1);
  lobby.navigate(customHash);
  assert.ok(stale.cleaned);
  stale.api.finish({ score: 99, won: true, detail: '옛 판' });
  assert.equal(lobby.storage.size, 0);
  assert.equal(lobby.id('end').hidden, true);
  lobby.navigate('#jam=!malformed!');
  assert.equal(lobby.id('title-b').textContent, '냄비 뚜껑 비트');
  assert.ok(lobby.id('toast').textContent);
});

test('switching language keeps existing scores and votes and leaves shared authors and dialogue intact', () => {
  const korean = openLobby();
  complete(korean, 'stealth', 86);
  complete(korean, 'rhythm', 93);
  korean.id('vote-b').click();
  for (const [locale, title] of [['en', 'Pot-Lid Beat'], ['ja', '鍋ぶたビート']]) {
    const translated = openLobby('', korean.storage, locale);
    assert.equal(translated.id('title-b').textContent, title);
    assert.equal(translated.id('vote-b').attributes['aria-pressed'], 'true');
    translated.navigate(customHash);
    assert.equal(translated.id('jamtitle').textContent, custom.prompt);
    for (const mode of ['stealth', 'rhythm']) {
      translated.cards[mode].click();
      const game = translated.mounts.at(-1);
      assert.equal(game.api.settings.flavor, custom[mode].flavor);
      assert.equal(game.api.settings.title, custom[mode].title);
      assert.equal(game.api.settings.subject, custom[mode].subject);
      game.api.finish({score: 72, won: true, detail: 'OK'});
      assert.match(translated.id('end').textContent, locale === 'en' ? /72 pts/ : /72点/);
      translated.id('back').click();
    }
    translated.id('vote-a').click();
    for (const author of Object.values(custom.authors)) assert.ok(translated.id('reveal').textContent.includes(author));
  }
});
