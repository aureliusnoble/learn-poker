// The history list in js/nav.js, against a browser history kept here: a link
// to a page already visited goes back to it, and a page reloaded in the middle
// of the history does not lose its place. Each "reload" is a fresh copy of the
// module over the same history entries.
import test from 'node:test';
import assert from 'node:assert/strict';

/** A browser's session history, a location and the two listeners nav.js uses. */
function browser() {
  const entries = [{ hash: '', state: null }];
  let at = 0;
  let listeners = { hashchange: [], click: [] };
  let loads = 0;
  const fire = () => listeners.hashchange.forEach((fn) => fn());
  globalThis.location = {
    get hash() { return entries[at].hash; },
    set hash(v) {
      const hash = `#${String(v).replace(/^#/, '')}`;
      if (hash === entries[at].hash) return;
      entries.splice(at + 1, entries.length, { hash, state: null });
      at += 1;
      fire();
    },
  };
  globalThis.history = {
    get state() { return entries[at].state; },
    replaceState(state, _title, url) {
      entries[at].state = state;
      if (url) entries[at].hash = url;
    },
    go(n) {
      assert.ok(at + n >= 0 && at + n < entries.length, `history.go(${n}) leaves the app`);
      at += n;
      fire();
    },
  };
  globalThis.window = { addEventListener: (name, fn) => listeners[name].push(fn), dispatchEvent: () => fire() };
  globalThis.document = { addEventListener: (name, fn) => listeners[name].push(fn) };
  globalThis.HashChangeEvent = class {};
  const api = {
    /** Loads the page afresh on the entry it is on: a new module, the same history. */
    async load() {
      listeners = { hashchange: [], click: [] };
      loads += 1;
      const nav = await import(`../js/nav.js?load=${Math.random()}-${loads}`);
      nav.watchHistory();
      return nav;
    },
    /** A tap on a link to `route`, as the page's click listener and then the browser take it. */
    tap(route) {
      const e = { target: { closest: () => ({ getAttribute: () => `#${route}` }) }, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
      listeners.click.forEach((fn) => fn(e));
      if (!e.defaultPrevented) globalThis.location.hash = route;
    },
    back: () => globalThis.history.go(-1),
    forward: () => globalThis.history.go(1),
    /** The history as routes, with the entry the page is on in brackets. */
    trail: () => entries.map((e, i) => (i === at ? `[${e.hash.slice(1) || 'home'}]` : e.hash.slice(1) || 'home')).join(' '),
  };
  return api;
}

test('a link to a page behind goes back to it, and a new page goes on top', async () => {
  const b = browser();
  await b.load();
  b.tap('chapters');
  b.tap('ch-flop');
  b.tap('f-hand');
  assert.equal(b.trail(), 'home chapters ch-flop [f-hand]');
  // "Up" to the chapter is a step back, not a fourth entry.
  b.tap('ch-flop');
  assert.equal(b.trail(), 'home chapters [ch-flop] f-hand');
  b.tap('f-learn');
  assert.equal(b.trail(), 'home chapters ch-flop [f-learn]');
  b.back();
  b.tap('f-hand');
  assert.equal(b.trail(), 'home chapters ch-flop [f-hand]');
  b.tap('home');
  assert.equal(b.trail(), '[home] chapters ch-flop f-hand');
});

test('after a reload inside a drill or a lesson, back and the same item again opens the item', async () => {
  for (const [chapter, item] of [['ch-flop', 'f-hand'], ['ch-flop', 'learn-f-role'], ['ch-open', 'open-drill'], ['ch-open', 'learn-open-1']]) {
    const b = browser();
    await b.load();
    b.tap(chapter);
    b.tap(item);
    await b.load();
    b.back();
    assert.equal(b.trail(), `home [${chapter}] ${item}`);
    b.tap(item);
    assert.equal(b.trail(), `home ${chapter} [${item}]`, `${item}: the tap opens the item, not home`);
    // And from there the chapter is one step back.
    b.tap(chapter);
    assert.equal(b.trail(), `home [${chapter}] ${item}`);
  }
});

test('after a reload: a different item, and two steps back, keep their place', async () => {
  const b = browser();
  await b.load();
  b.tap('ch-flop');
  b.tap('f-hand');
  await b.load();
  b.back();
  b.tap('f-river');
  assert.equal(b.trail(), 'home ch-flop [f-river]');
  await b.load();
  b.back();
  b.back();
  assert.equal(b.trail(), '[home] ch-flop f-river');
  b.forward();
  b.forward();
  b.tap('ch-flop');
  assert.equal(b.trail(), 'home [ch-flop] f-river');
  b.tap('home');
  assert.equal(b.trail(), '[home] ch-flop f-river');
  b.tap('ch-flop');
  assert.equal(b.trail(), 'home [ch-flop]');
});

test('a reload on a page with pages ahead of it: forward, back, and the same item again', async () => {
  const b = browser();
  await b.load();
  b.tap('ch-flop');
  b.tap('f-hand');
  b.back();
  await b.load();
  b.forward();
  assert.equal(b.trail(), 'home ch-flop [f-hand]');
  b.back();
  b.tap('f-hand');
  assert.equal(b.trail(), 'home ch-flop [f-hand]');
});
