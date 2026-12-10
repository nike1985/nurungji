// Run with node --test tests/test_duel.cjs. Each visit loads the actual page controller in a new VM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const dist = path.join(__dirname, '..', 'dist');

class Clock {
  now = 0;
  next = 1;
  tasks = new Map();
  after = (fn, delay) => {
    const id = this.next++;
    this.tasks.set(id, { fn, at: this.now + Math.max(1, delay || 0) });
    return id;
  };
  cancel = id => this.tasks.delete(id);
  nextTask() {
    return [...this.tasks].sort((a, b) => a[1].at - b[1].at)[0];
  }
  advance(ms) {
    const end = this.now + ms;
    for (;;) {
      const task = this.nextTask();
      if (!task || task[1].at > end) break;
      this.now = task[1].at;
      this.tasks.delete(task[0]);
      task[1].fn(this.now);
    }
    this.now = end;
  }
  until(predicate, budget = 10000) {
    const deadline = this.now + budget;
    while (!predicate()) {
      const next = this.nextTask();
      assert.ok(next && next[1].at <= deadline, 'Expected a scheduled state transition');
      this.advance(next[1].at - this.now);
    }
  }
}

class Element extends EventTarget {
  constructor(document) {
    super();
    this.document = document;
    this.dataset = {};
    this.attributes = {};
    this.style = { setProperty(key, value) { this[key] = value; } };
    this.children = [];
    this.textContent = '';
    this.hidden = false;
    this.disabled = false;
  }
  focus() { this.document.activeElement = this; }
  select() { this.focus(); }
  setAttribute(key, value) { this.attributes[key] = String(value); }
  getAttribute(key) { return this.attributes[key] ?? null; }
  replaceChildren(...nodes) { this.children = nodes; this.textContent = nodes.map(n => n.textContent).join(''); }
  append(...nodes) { this.children.push(...nodes); }
  getContext() { return null; }
  contains(node) { return node === this || this.children.includes(node); }
  click() { if (!this.disabled) this.dispatchEvent(new Event('click', { cancelable: true })); }
}

function visit(hash = '', entropy = 0x759132af, language = 'ko') {
  const html = fs.readFileSync(path.join(dist, 'duel.html'), 'utf8');
  assert.match(html, /<script\b[^>]*\bsrc=["'][^"']*duel\.js["']/);
  const clock = new Clock(), document = new EventTarget(), window = new EventTarget();
  const ids = new Map();
  for (const match of html.matchAll(/<[a-z][^>]*\bid="([^"]+)"[^>]*>/gi)) {
    const element = new Element(document);
    element.id = match[1];
    element.hidden = /\shidden\b/.test(match[0]);
    element.disabled = /\sdisabled\b/.test(match[0]);
    ids.set(element.id, element);
  }
  document.body = new Element(document);
  document.documentElement = { lang: language };
  ids.get('duel-field').children.push(ids.get('duel-target'));
  document.activeElement = document.body;
  document.hidden = false;
  document.visibilityState = 'visible';
  document.createElement = () => new Element(document);
  document.getElementById = name => ids.get(name);
  const location = new URL('https://example.test/duel' + hash);
  const canonical = /<link\s+rel="canonical"\s+href="([^"]+)"/.exec(html);
  document.querySelector = key => key.startsWith('#') ? ids.get(key.slice(1)) : canonical && { href: canonical[1] };
  const copies = [];
  const browser = {
    document, location, URL, URLSearchParams, performance: { now: () => clock.now },
    crypto: { getRandomValues: array => { array.fill(entropy); return array; } },
    navigator: { clipboard: { writeText: async text => { copies.push(text); } } },
    requestAnimationFrame: fn => clock.after(fn, 16), cancelAnimationFrame: clock.cancel,
    setTimeout: clock.after, clearTimeout: clock.cancel, console,
    matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
  };
  Object.assign(window, browser);
  vm.runInNewContext(fs.readFileSync(path.join(dist, 'duel.js'), 'utf8'),
    { window, ...browser }, { filename: 'dist/duel.js' });
  const id = key => ids.get('duel-' + key);
  function key(target, keyName, modifiers = {}) {
    const event = new Event('keydown', { cancelable: true, bubbles: true });
    Object.defineProperties(event, { key: { value: keyName }, code: { value: keyName === ' ' ? 'Space' : keyName },
                                     target: { value: target } });
    Object.assign(event, modifiers);
    for (const node of [target, document, window]) {
      node.dispatchEvent(event);
      if (event.cancelBubble) break;
    }
    return event;
  }
  return { clock, document, window, id, key, copies, state: () => id('field').dataset.state };
}

// Observe the visible catch phase and the rendered position instead of generating a second
// copy of the controller's random algorithm. All intervals are virtual milliseconds.
function play(page, responses) {
  const cues = [];
  const beganAt = page.clock.now;
  assert.equal(responses.length, 5);
  page.id('start').click();
  for (const response of responses) {
    page.clock.until(() => page.state() === 'wait');
    const since = page.clock.now;
    if (response === 'early') {
      page.id('target').click();
      assert.ok(['between', 'result'].includes(page.state()));
      continue;
    }
    page.clock.until(() => page.state() === 'catch');
    const target = page.id('target');
    cues.push({ sinceStart: page.clock.now - beganAt, wait: page.clock.now - since,
                left: target.style.left, top: target.style.top });
    if (response === 'miss') {
      page.clock.advance(1001);
    } else if (typeof response === 'object') {
      page.clock.advance(response.after);
      page.id('field').focus();
      page.key(page.id('field'), ' ');
    } else {
      page.clock.advance(response);
      target.dispatchEvent(Object.assign(new Event('pointerdown'), { button: 0, isPrimary: true }));
      target.dispatchEvent(Object.assign(new Event('click'), { detail: 1 }));
    }
  }
  page.clock.until(() => page.state() === 'result');
  return cues;
}

async function copiedInvite(page) {
  page.id('share').click();
  await Promise.resolve();
  assert.ok(page.copies.length, 'The copy action wrote a challenge invitation');
  const link = new URL(page.copies.at(-1));
  assert.equal(link.protocol, 'https:');
  assert.match(link.hash, /^#duel=1\.\d+\.\d+\.\d+$/);
  const [version, seed, hits, ms] = link.hash.slice('#duel='.length).split('.').map(Number);
  return { hash: link.hash, version, seed, hits, ms };
}

test('fresh invite and reply reproduce all five cues; matching replies tie', async () => {
  const host = visit();
  assert.equal(host.state(), 'idle');
  assert.equal(host.document.activeElement, host.document.body);
  host.clock.advance(60000);
  assert.equal(host.state(), 'idle');
  const timings = [100, 300, 50, 120, 200];
  const cues = play(host, timings);
  assert.ok(cues.every(c => c.left && c.top && c.wait > 0));
  assert.ok(new Set(cues.map(c => [c.left, c.top].join(','))).size > 1, 'Five targets do not all occupy the same location');
  const invite = await copiedInvite(host);
  assert.equal(invite.hits, 5);
  assert.equal(invite.ms, 770);
  const opponent = visit(invite.hash, 0x22);
  assert.equal(opponent.state(), 'idle');
  assert.deepEqual(play(opponent, timings.map(after => ({ after }))), cues,
    'A keyboard player gets the same wait times and target coordinates');
  assert.match(opponent.id('results').textContent, /무승부|비겼|동점/);
  const reply = await copiedInvite(opponent);
  assert.equal(reply.hash, invite.hash);
});

test('early input and timeouts score zero; only valid reactions enter the invitation', async () => {
  const page = visit('#duel=1.29873.3.650');
  play(page, ['early', 'miss', 120, 180, 220]);
  const invite = await copiedInvite(page);
  assert.equal(invite.seed, 29873);
  assert.equal(invite.hits, 3);
  assert.equal(invite.ms, 520);
  assert.match(page.id('results').textContent, /^내가 이겼/);
  const next = visit(invite.hash, 0xffffffff);
  play(next, [1, 1, 'early', 'miss', 'early']);
  assert.match(next.id('results').textContent, /^친구가 이겼/);
});

test('Escape, hide and late callbacks cannot finish an abandoned duel', () => {
  const page = visit('#duel=1.42.1.360');
  const outsider = new Element(page.document);
  outsider.focus();
  assert.equal(page.key(outsider, ' ').defaultPrevented, false);
  assert.equal(page.key(page.id('field'), ' ', { ctrlKey: true }).defaultPrevented, false);
  assert.equal(page.document.activeElement, outsider);
  page.id('start').click();
  page.clock.until(() => page.state() === 'wait');
  const queued = [...page.clock.tasks.values()].map(task => task.fn);
  assert.ok(queued.length);
  outsider.focus();
  assert.equal(page.key(outsider, ' ').defaultPrevented, false);
  assert.equal(page.state(), 'wait');
  page.key(outsider, 'Escape');
  assert.equal(page.state(), 'cancelled');
  assert.equal(page.clock.tasks.size, 0);
  for (const callback of queued) callback(page.clock.now);
  assert.equal(page.state(), 'cancelled');
  assert.equal(page.clock.tasks.size, 0);
  page.id('start').click();
  page.clock.until(() => page.state() === 'wait');
  const active = page.clock.tasks.size;
  for (const callback of queued) callback(page.clock.now);
  assert.equal(page.state(), 'wait');
  assert.equal(page.clock.tasks.size, active);
  outsider.focus();
  page.clock.until(() => page.state() === 'catch');
  assert.equal(page.document.activeElement, outsider, 'A new cue stole focus from another control');
  page.document.hidden = true;
  page.document.visibilityState = 'hidden';
  page.document.dispatchEvent(new Event('visibilitychange'));
  page.clock.advance(60000);
  assert.equal(page.state(), 'cancelled');
  assert.equal(page.clock.tasks.size, 0);
  assert.equal(page.copies.length, 0);
});

test('malformed or out-of-range invitation data leaves a playable new duel', async () => {
  for (const hash of ['#duel=2.7.3.125', '#duel=1.4294967296.0.0', '#duel=1.7.6.0',
                      '#duel=1.7.0.10', '#duel=1.7.1.1001', '#duel=1.invalid.1.21']) {
    const page = visit(hash);
    assert.equal(page.state(), 'idle');
    assert.match(page.id('status').textContent, /링크를 읽을 수 없어/);
    assert.equal(page.clock.tasks.size, 0);
    play(page, ['miss', 'miss', 'miss', 'miss', 'miss']);
    const record = await copiedInvite(page);
    assert.equal(record.hits, 0);
    assert.equal(record.ms, 0);
    assert.notEqual(record.seed, 7, 'Invalid opponent data did not start a fresh challenge');
  }
});

test('early taps preserve the remaining schedule and an unavailable clipboard still yields a usable invitation', async () => {
  const hash = '#duel=1.0.0.0';
  const reference = visit(hash);
  const baseline = play(reference, [10, 20, 30, 40, 50]);
  const page = visit(hash);
  const observed = play(page, ['early', 'early', 30, 40, 50]);
  assert.deepEqual(observed, baseline.slice(2));
  page.window.navigator.clipboard.writeText = async () => { throw new Error('Clipboard unavailable'); };
  page.id('share').click();
  await new Promise(resolve => setImmediate(resolve));
  const link = page.id('link');
  assert.equal(link.hidden, false);
  assert.equal(new URL(link.value).hash, '#duel=1.0.3.120');
  assert.match(visit(new URL(link.value).hash).id('record').textContent, /3 \/ 5.*120 ms/);
});

test('timed completion leaves focus on the link a visitor tabbed to', () => {
  const page = visit();
  page.id('start').click();
  const unrelatedLink = new Element(page.document);
  unrelatedLink.focus();
  page.clock.advance(26000);
  assert.equal(page.state(), 'result');
  assert.equal(page.document.activeElement, unrelatedLink);
});

test('the same invitation compares scores in English and Japanese', async () => {
  const hash = '#duel=1.4294967295.5.175';
  for (const [language, title] of [['en-US', 'A tie!'], ['ja-JP', '引き分け！']]) {
    const page = visit(hash, 123, language);
    play(page, [35, 35, 35, 35, 35]);
    assert.equal(page.id('headline').textContent, title);
    assert.equal((await copiedInvite(page)).hash, hash);
  }
});
