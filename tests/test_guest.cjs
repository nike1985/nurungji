// Run with node --test tests/test_guest.cjs. The game scripts run unchanged in a fresh VM per visit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const dist = path.resolve(__dirname, '../dist');

// Advance a monotonic clock without waiting for real animations. Retain callbacks so a test
// can simulate a frame or timer already queued for delivery when a player presses Escape.
class Clock {
  now = 0;
  next = 1;
  active = new Map();
  schedule = (callback, delay, repeat = false) => {
    const id = this.next++;
    this.active.set(id, { callback, at: this.now + delay, delay, repeat });
    return id;
  };
  clear = id => this.active.delete(id);
  advance(ms) {
    const end = this.now + ms;
    let executions = 0;
    while (this.active.size) {
      const [id, task] = [...this.active].reduce((a, b) => a[1].at <= b[1].at ? a : b);
      if (task.at > end) break;
      assert.ok(++executions < 100000, 'Animation or timer never yields');
      this.now = task.at;
      if (task.repeat) task.at += task.delay;
      else this.active.delete(id);
      task.callback(this.now);
    }
    this.now = end;
  }
}

class Node extends EventTarget {
  constructor(tagName, document) {
    super();
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = document;
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.style = { setProperty(key, value) { this[key] = value; } };
    this.text = '';
    this.hidden = false;
    this.disabled = false;
  }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(''); }
  set textContent(value) { this.replaceChildren(); this.text = String(value); }
  append(...children) {
    for (const child of children) {
      child.parentNode = this;
      this.children.push(child);
    }
  }
  appendChild(child) { this.append(child); return child; }
  removeChild(child) {
    const index = this.children.indexOf(child);
    if (index < 0) throw new Error('Node is not a child');
    this.children.splice(index, 1);
    child.parentNode = null;
    return child;
  }
  replaceChildren(...children) {
    for (const child of this.children) child.parentNode = null;
    this.children = []; this.text = ''; this.append(...children);
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  getContext() { return null; } // jsdom-style canvas without a 2D drawing backend.
  getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 240 }; }
  focus() { this.ownerDocument.activeElement = this; }
  click() { if (!this.disabled) this.dispatchEvent(new Event('click', { cancelable: true })); }
  contains(node) { return node === this || this.children.some(child => child.contains(node)); }
  *descendants() { for (const child of this.children) { yield child; yield* child.descendants(); } }
  querySelector(selector) { return [...this.descendants()].find(el => el.tagName === selector.toUpperCase()) || null; }
}

function readPage(document, html) {
  const ids = new Map(), stack = [new Node('document', document)];
  const voidTags = new Set(['meta', 'link', 'img', 'br', 'input', 'hr', 'source']);
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<(\/?)([a-z][\w-]*)\b([^>]*)>|([^<]+)/gi)) {
    if (m[4]) { stack.at(-1).text += m[4]; continue; }
    if (!m[2]) continue;
    const tag = m[2].toLowerCase();
    if (m[1]) { if (stack.at(-1).tagName === tag.toUpperCase()) stack.pop(); continue; }
    const el = new Node(tag, document);
    for (const attr of m[3].matchAll(/([\w:-]+)(?:="([^"]*)"|='([^']*)')?/g)) {
      const name = attr[1], value = attr[2] ?? attr[3] ?? '';
      el.setAttribute(name, value);
      if (name === 'id') { ids.set(value, el); el.id = value; }
      if (name === 'class') el.className = value;
      if (name === 'hidden' || name === 'disabled') el[name] = true;
      if (name.startsWith('data-')) el.dataset[name.slice(5)] = value;
      if (name === 'width' || name === 'height') el[name] = Number(value);
    }
    stack.at(-1).append(el);
    if (tag === 'body') document.body = el;
    if (!voidTags.has(tag)) stack.push(el);
  }
  return ids;
}

function openGuest(random = 0) {
  const html = fs.readFileSync(path.join(dist, 'guest.html'), 'utf8');
  const clock = new Clock(), document = new EventTarget(), window = new EventTarget();
  const ids = readPage(document, html);
  document.hidden = false;
  document.visibilityState = 'visible';
  document.createElement = name => new Node(name, document);
  document.getElementById = id => ids.get(id) || null;
  document.querySelector = selector => ids.get(selector.replace(/^#/, '')) || null;
  const media = () => Object.assign(new EventTarget(), { matches: false });
  const math = Object.create(Math);
  math.random = () => random;
  const browser = {
    document, Math: math, performance: { now: () => clock.now },
    requestAnimationFrame: callback => clock.schedule(callback, 16),
    cancelAnimationFrame: clock.clear,
    setTimeout: (callback, ms = 0) => clock.schedule(callback, Math.max(1, ms)),
    setInterval: (callback, ms = 0) => clock.schedule(callback, Math.max(1, ms), true),
    clearTimeout: clock.clear, clearInterval: clock.clear,
    matchMedia: media, location: { href: 'https://example.test/guest.html' },
    navigator: {}, URL, console,
  };
  Object.assign(window, browser);
  const context = vm.createContext(Object.assign({ window }, browser));
  for (const m of html.matchAll(/<script\b[^>]*?\bsrc="([^"]+)"/g)) {
    const script = path.basename(m[1].split('?')[0]);
    if (script === 'cat.js') {
      // Rendering is orthogonal to timing and interaction. Avoid depending on a browser canvas.
      window.drawNurungjiCycle = window.drawNurungji = () => {};
      continue;
    }
    vm.runInContext(fs.readFileSync(path.join(dist, script), 'utf8'), context, { filename: 'dist/' + script });
  }
  function key(target, name) {
    const event = new Event('keydown', { bubbles: true, cancelable: true });
    Object.defineProperties(event, { key: { value: name }, code: { value: name === ' ' ? 'Space' : name }, target: { value: target } });
    for (let node = target; node; node = node.parentNode) {
      node.dispatchEvent(event);
      if (event.cancelBubble) return event;
    }
    document.dispatchEvent(event);
    if (!event.cancelBubble) window.dispatchEvent(event);
    return event;
  }
  const find = selector => [...document.body.descendants()].find(el => selector(el));
  const button = text => {
    const found = find(el => el.tagName === 'BUTTON' && el.textContent.trim().includes(text));
    assert.ok(found, 'Missing button: ' + text);
    return found;
  };
  const byClass = name => find(el => (el.className || '').split(/\s+/).includes(name));
  return { id: key => ids.get('guest-' + key), state: () => ids.get('guest-card').dataset.state,
           clock, window, document, key, button, byClass };
}

function wake(guest) {
  guest.id('start').click();
  assert.equal(guest.state(), 'sleep');
  guest.button('깨워').click();
  assert.equal(guest.state(), 'challenge');
  const challenge = guest.byClass('gp-challenge');
  assert.ok(challenge, 'A real play module mounted');
  return challenge.dataset.kind;
}

test('the invitation stays idle until the visitor clicks start', () => {
  const guest = openGuest();
  assert.equal(guest.state(), 'idle');
  assert.equal(guest.id('exit').hidden, true);
  assert.equal(guest.id('welcome').hidden, false);
  guest.clock.advance(120000);
  const input = guest.document.createElement('input');
  assert.equal(guest.key(input, ' ').defaultPrevented, false);
  assert.equal(guest.key(input, 'Escape').defaultPrevented, false);
  assert.equal(guest.state(), 'idle');
  assert.equal(guest.id('stage').children.length, 0);
  assert.equal(guest.clock.active.size, 0);
  guest.id('start').click();
  assert.equal(guest.state(), 'sleep');
  guest.clock.advance(6500);
  assert.equal(guest.state(), 'challenge');
  assert.equal(guest.id('exit').hidden, false);
});

test('Escape returns control to the visitor even if an old timer is delivered', () => {
  const guest = openGuest();
  guest.id('start').click();
  const stale = [...guest.clock.active.values()].map(t => t.callback);
  assert.ok(stale.length);
  guest.key(guest.document.body, 'Escape');
  assert.equal(guest.state(), 'ended');
  assert.equal(guest.id('welcome').hidden, false);
  assert.equal(guest.clock.active.size, 0);
  guest.id('start').click();
  const pending = guest.clock.active.size;
  for (const callback of stale) callback(guest.clock.now);
  assert.equal(guest.state(), 'sleep', 'Previous mount advanced the next visit');
  assert.equal(guest.clock.active.size, pending, 'Old animation scheduled a second frame chain');
  guest.id('exit').click();
  guest.clock.advance(120000);
  assert.equal(guest.state(), 'ended');
  assert.equal(guest.clock.active.size, 0);
});

test('a failed hunt retries the same challenge; the visitor explicitly confirms water', () => {
  const guest = openGuest(.95);
  assert.equal(wake(guest), 'hunt');
  const oldTarget = guest.byClass('gp-target');
  oldTarget.click();
  assert.equal(guest.state(), 'challenge', 'An early click caught the firefly');
  const outside = guest.document.createElement('input');
  assert.equal(guest.key(outside, ' ').defaultPrevented, false);
  guest.clock.advance(6000);
  assert.equal(guest.state(), 'mischief');
  oldTarget.click();
  assert.equal(guest.state(), 'mischief');
  guest.button('다시 도전').click();
  assert.equal(guest.byClass('gp-challenge').dataset.kind, 'hunt');
  guest.clock.advance(3600);
  assert.equal(guest.byClass('gp-challenge').dataset.phase, 'catch');
  guest.key(outside, ' ');
  assert.equal(guest.state(), 'challenge', 'Keys outside the board operated the game');
  guest.key(guest.byClass('gp-board'), ' ');
  assert.equal(guest.state(), 'stretch');
  assert.match(guest.id('line').textContent, /1\/3/);
  guest.button('다음 동작').click();
  assert.match(guest.id('line').textContent, /2\/3/);
  guest.button('다음 동작').click();
  assert.match(guest.id('line').textContent, /3\/3/);
  guest.button('물 마시러 가기').click();
  assert.equal(guest.state(), 'water');
  guest.clock.advance(60000);
  assert.equal(guest.state(), 'water');
  guest.button('물 마셨어요').click();
  assert.equal(guest.state(), 'farewell');
  assert.equal(guest.id('welcome').hidden, false);
  assert.equal(guest.clock.active.size, 0);
});

test('hidden visits pause, and returning from page cache requires a new start', () => {
  const guest = openGuest(.95);
  guest.id('start').click();
  guest.clock.advance(1500);
  guest.document.hidden = true;
  guest.document.visibilityState = 'hidden';
  guest.document.dispatchEvent(new Event('visibilitychange'));
  guest.clock.advance(60000);
  assert.equal(guest.state(), 'sleep');
  guest.document.hidden = false;
  guest.document.visibilityState = 'visible';
  guest.document.dispatchEvent(new Event('visibilitychange'));
  guest.clock.advance(4800);
  assert.equal(guest.state(), 'challenge');
  const oldTarget = guest.byClass('gp-target');
  const callbacks = [...guest.clock.active.values()].map(task => task.callback);
  guest.window.dispatchEvent(new Event('pagehide'));
  assert.equal(guest.clock.active.size, 0);
  guest.window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  for (const callback of callbacks) callback(guest.clock.now);
  oldTarget.click();
  assert.equal(guest.state(), 'idle');
  assert.equal(guest.clock.active.size, 0);
});

test('quiz clues stay available; wrong answers retry, and a correct answer starts stretching', () => {
  const guest = openGuest(0);
  assert.equal(wake(guest), 'quiz');
  assert.match(guest.byClass('gp-clue').textContent, /“야옹”은 두 번/);
  assert.match(guest.byClass('gp-question').textContent, /두 번/);
  guest.clock.advance(30000);
  assert.equal(guest.state(), 'challenge');
  const firstAnswer = guest.button('야옹');
  guest.button('딸랑').click();
  assert.equal(guest.state(), 'mischief');
  guest.clock.advance(3200);
  assert.equal(guest.byClass('gp-challenge').dataset.kind, 'quiz');
  firstAnswer.click();
  assert.equal(guest.state(), 'challenge', 'Detached answer resolved the retry');
  guest.button('야옹').click();
  assert.equal(guest.state(), 'stretch');
  guest.key(guest.document.body, 'Escape');
  assert.equal(guest.state(), 'ended');
  guest.clock.advance(30000);
  assert.equal(guest.clock.active.size, 0);
});

test('Escape during a catch releases board controls and rejects queued input and frames', () => {
  const guest = openGuest(.99);
  wake(guest); guest.clock.advance(3500);
  const board = guest.byClass('gp-board'), target = guest.byClass('gp-target');
  assert.equal(guest.byClass('gp-challenge').dataset.phase, 'catch');
  const callbacks = [...guest.clock.active.values()].map(task => task.callback);
  guest.key(board, 'Escape');
  assert.equal(guest.state(), 'ended');
  assert.equal(guest.key(board, ' ').defaultPrevented, false, 'Detached board still captures Space');
  for (const callback of callbacks) callback(guest.clock.now);
  target.click();
  assert.equal(guest.state(), 'ended');
  assert.equal(guest.clock.active.size, 0);
  assert.equal(guest.id('stage').children.length, 0);
});
