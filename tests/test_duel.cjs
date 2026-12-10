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
    this.style = { setProperty(key, value) { this[key] = String(value); },
                   removeProperty(key) { delete this[key]; } };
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
  getBoundingClientRect() {
    return { x: 0, y: 0, left: 0, top: 0, width: 640, height: 360, right: 640, bottom: 360 };
  }
  contains(node) { return node === this || this.children.includes(node); }
  click() { if (!this.disabled) this.dispatchEvent(new Event('click', { cancelable: true })); }
}

function visit(hash = '', entropy = 0x759132af, language = 'ko', reduceMotion = false) {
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
    matchMedia: query => Object.assign(new EventTarget(), { matches: reduceMotion && query.includes('reduced-motion') }),
  };
  Object.assign(window, browser);
  const context = vm.createContext({ window, ...browser });
  for (const [, script] of html.matchAll(/<script\b[^>]*\bsrc=["'](duel(?:-classic)?\.js)["']/g)) {
    vm.runInContext(fs.readFileSync(path.join(dist, script), 'utf8'), context, { filename: 'dist/' + script });
  }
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
  assert.match(link.hash, /^#duel=[12]\.\d+\.\d+\.\d+$/);
  const [version, seed, hits, value] = link.hash.slice('#duel='.length).split('.').map(Number);
  return { hash: link.hash, version, seed, hits, ...(version === 1 ? { ms: value } : { points: value }) };
}

test('a classic invite and reply reproduce their original five cues and reaction scores', async () => {
  const host = visit('#duel=1.4294967295.5.175');
  assert.equal(host.state(), 'idle');
  assert.equal(host.document.activeElement, host.document.body);
  host.clock.advance(60000);
  assert.equal(host.state(), 'idle');
  const timings = [100, 300, 50, 120, 200];
  const cues = play(host, timings);
  // Recorded from the originally published v1 controller (f2550d9), before chase mode.
  assert.deepEqual(cues.map(c => [c.sinceStart, c.left, c.top]), [
    [2306, '28%', '50%'], [6255, '75%', '43%'], [9967, '48%', '26%'],
    [13956, '76%', '28%'], [17365, '67%', '40%'],
  ]);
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
  for (const hash of ['#duel=9.7.3.125', '#duel=2.7.0.51', '#duel=2.7.1.200', '#duel=1.4294967296.0.0', '#duel=1.7.6.0',
                      '#duel=1.7.0.10', '#duel=1.7.1.1001', '#duel=1.invalid.1.21']) {
    const page = visit(hash);
    assert.equal(page.state(), 'idle');
    assert.match(page.id('status').textContent, /읽을 수 없어/);
    assert.equal(page.clock.tasks.size, 0);
    page.id('start').click();
    assert.equal(page.state(), 'chase');
    page.clock.until(() => page.state() === 'result', 35000);
    const record = await copiedInvite(page);
    assert.deepEqual([record.version, record.hits, record.points], [2, 0, 0]);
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

function position(page, name) {
  const style = page.id(name).style;
  return [parseFloat(style.left), parseFloat(style.top)];
}

function swat(page, input) {
  const field = page.id('field');
  if (input === 'keyboard') {
    field.focus();
    page.key(field, ' ');
    return;
  }
  const [x, y] = input === 'outside' ? [0, 0] : position(page, 'gate');
  const bounds = field.getBoundingClientRect();
  field.dispatchEvent(Object.assign(new Event('pointerdown', { cancelable: true }), {
    clientX: bounds.left + bounds.width * x / 100,
    clientY: bounds.top + bounds.height * y / 100,
    button: 0, isPrimary: true, pointerType: input === 'touch' ? 'touch' : 'mouse',
  }));
}

// Choose a crossing using its rendered center, as a player would. A reply can replay the exact
// same input instants, independent of its language, input device, or reduced-motion setting.
async function chase(page, strategies, input = 'keyboard', replayTimes) {
  page.id('start').click();
  assert.equal(page.id('field').dataset.rules, 'chase');
  const started = page.clock.now, actions = [], positions = new Set();
  let previous = '', round = 0, used = new Set(), crossings = [];
  while (page.state() !== 'result' && page.clock.now - started < 35000) {
    const state = page.state(), field = page.id('field'), crossing = field.dataset.window;
    if (previous === 'between' && state === 'chase') { round++; used = new Set(); }
    previous = state;
    if (state === 'chase' || state === 'open') {
      const fly = position(page, 'target'), gate = position(page, 'gate');
      assert.ok(fly.every(v => v >= 0 && v <= 100), 'Firefly left the playable field');
      if (round === 0) positions.add(fly.join(','));
      const now = page.clock.now - started;
      const marker = round + ':' + crossing;
      if (state === 'open' && !crossings.includes(marker)) crossings.push(marker);
      const centered = Math.hypot(fly[0] - gate[0], fly[1] - gate[1]) <= 1.3;
      const desired = strategies[round]?.includes(crossing);
      if (state === 'open' && desired && !used.has(crossing) &&
          (replayTimes ? replayTimes[actions.length] === now : centered)) {
        swat(page, input);
        used.add(crossing);
        actions.push(now);
      }
    }
    page.clock.advance(16);
  }
  assert.equal(page.state(), 'result');
  return { record: await copiedInvite(page), actions, positions, crossings };
}

test('new challenges share a v2 course with the same score on a reduced-motion keyboard replay', async () => {
  const strategies = Array.from({ length: 5 }, () => ['first', 'bonus']);
  const host = visit('', 42);
  assert.equal(host.state(), 'idle');
  assert.equal(host.document.activeElement, host.document.body);
  const first = await chase(host, strategies, 'touch');
  assert.deepEqual([first.record.version, first.record.seed, first.record.hits], [2, 42, 5]);
  assert.ok(first.positions.size > 20, 'Firefly should move between crossings');
  assert.equal(first.actions.length, 10, 'Both possible swats were exercised');
  const reply = visit(first.record.hash, 92, 'en', true);
  const next = await chase(reply, strategies, 'keyboard', first.actions);
  assert.deepEqual(next.actions, first.actions);
  assert.equal(next.record.hash, first.record.hash);
  assert.match(reply.id('headline').textContent, /tie/i);
});

test('saving a swat for the risky crossing scores more, and a missed fly resets the combo', async () => {
  const hash = '#duel=2.42.0.0';
  const risky = Array.from({ length: 5 }, () => ['risk']);
  const result = await chase(visit(hash), risky);
  const banked = await chase(visit(hash), Array.from({ length: 5 }, () => ['first', 'bonus']));
  assert.equal(result.record.hits, 5);
  assert.ok(result.record.points > banked.record.points);
  assert.ok(result.record.points <= 600);
  const single = [];
  for (let i = 0; i < 5; i++) {
    const one = await chase(visit(hash), risky.map((actions, j) => i === j ? actions : []));
    assert.equal(one.record.hits, 1);
    single.push(one.record.points);
  }
  assert.equal(result.record.points - single.reduce((a, b) => a + b, 0), 100, 'Five catches earn chain bonuses of 0, 10, 20, 30 and 40');
  const spaced = await chase(visit(hash), [risky[0], [], risky[2], [], risky[4]]);
  assert.equal(spaced.record.hits, 3);
  assert.equal(spaced.record.points, single[0] + single[2] + single[4], 'A missed fly breaks the chain');
});

test('off-target swats consume one chance, and recovery can still catch the same fly', async () => {
  const page = visit('#duel=2.42.0.0');
  page.id('start').click();
  page.clock.until(() => page.state() === 'open');
  swat(page, 'outside');
  assert.equal(page.id('field').dataset.feedback, 'miss');
  swat(page, 'outside'); // A tap immediately followed by another event cannot spend both chances.
  page.clock.until(() => page.state() === 'open' && page.id('field').dataset.window === 'rescue');
  swat(page, 'touch');
  assert.equal(page.id('field').dataset.feedback, 'caught');
  page.clock.until(() => page.state() === 'result', 30000);
  const record = await copiedInvite(page);
  assert.equal(record.hits, 1);
  assert.ok(record.points > 0 && record.points <= 70);
});

test('chase cancellation releases input and old animation frames cannot change a replay', () => {
  const page = visit();
  const field = page.id('field'), other = new Element(page.document);
  page.id('start').click();
  page.clock.until(() => page.state() === 'open');
  const queued = [...page.clock.tasks.values()].map(task => task.fn);
  assert.ok(queued.length);
  other.focus();
  assert.equal(page.key(other, ' ').defaultPrevented, false);
  assert.equal(page.key(field, ' ', { ctrlKey: true }).defaultPrevented, false);
  page.key(other, 'Escape');
  assert.equal(page.state(), 'cancelled');
  assert.equal(page.clock.tasks.size, 0);
  assert.equal(page.document.activeElement, other);
  page.id('start').click();
  const pending = page.clock.tasks.size;
  for (const callback of queued) callback(page.clock.now);
  assert.equal(page.clock.tasks.size, pending);
  assert.equal(page.state(), 'chase');
  page.document.hidden = true;
  page.document.dispatchEvent(new Event('visibilitychange'));
  page.clock.advance(30000);
  assert.equal(page.state(), 'cancelled');
  assert.equal(page.clock.tasks.size, 0);
  assert.equal(page.id('share').hidden, true);
});

test('reduced motion signals scoring precision without requiring the fly to move', () => {
  const page = visit('#duel=2.42.0.0', 42, 'en', true);
  page.id('start').click();
  assert.match(page.id('copy').textContent, /full ring/i);
  const field = page.id('field');
  page.clock.until(() => page.state() === 'open');
  const earlyCharge = Number(field.style['--gate-charge']);
  page.clock.until(() => page.id('status').textContent.includes('Dead center!'));
  assert.equal(page.state(), 'open');
  assert.ok(Number(field.style['--gate-charge']) > earlyCharge);
  swat(page, 'keyboard');
  assert.equal(field.dataset.feedback, 'caught');
});
