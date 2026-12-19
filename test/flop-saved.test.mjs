// Post-flop basics: progress saved by the published version of the chapter
// loads without error. Its drills that are gone leave nothing behind; a drill
// that is kept keeps its history; and no item of the old drills comes up in
// today's practice. Every key and history below is one that version wrote: a
// few from each bucket of a state saved by playing it in a browser.
import test from 'node:test';
import assert from 'node:assert/strict';

const DAY = 86400000;
const now = Date.now();
const day = (ago) => {
  const d = new Date(now - ago * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** An item answered right once, three days ago, and due two days ago. */
const item = () => ({ n: 2, c: 1, t: now - 3 * DAY, g: 1, b: 1, r: day(3), d: day(2) });
const twenty = (right = 20) => ({ d: { [day(3)]: [20, right] }, s: [[Math.round((now - 3 * DAY) / 1000), 20, right]], r: '9'.repeat(right) + '0'.repeat(20 - right) });
const keyed = (...keys) => Object.fromEntries(keys.map((k) => [k, item()]));

const OLD = {
  v: 1,
  updatedAt: now - 3 * DAY,
  days: { [day(3)]: { n: 180, c: 160, f: 24 } },
  leaks: {},
  log: {
    all: twenty(),
    'flop/table': twenty(), 'flop/table@role': twenty(), 'flop/read': twenty(),
    'flop/texture': twenty(), 'flop/texture@flop': twenty(), 'flop/texture@turn': twenty(),
    'flop/hand': twenty(10), 'flop/hand@flop': twenty(), 'flop/hand@river': twenty(4),
    'flop/size': twenty(), 'flop/bluff': twenty(), 'flop/spr': twenty(), 'flop/facts': twenty(),
  },
  flop: {
    table: keyed('who:you-check', 'bet:him-cbet', 'read:3b-him-cbet'),
    texture: keyed('wet:suited', 'dry:high', 'turn:flush'),
    hand: keyed('strong:toppair', 'weak:nothing', 'river:sdv:pocket', 'river:none:missed', 'river:strong:set', 'book:88'),
    size: keyed('bet:value', 'price:half'),
    bluff: keyed('read:nit', 'size:elastic', 'be:half'),
    spr: keyed('spr:low:toppair', 'spr:medium:top2', 'spr:high:nut'),
    facts: keyed('donk', 'be-1', 'price-12', 'funnel'),
    time: {},
  },
  guide: { done: keyed('f-role', 'f-texture', 'f-hands', 'f-size', 'f-showdown', 'f-range', 'f-bluff', 'f-stacks') },
};

const mem = { 'learn-poker:v1': JSON.stringify(OLD) };
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const session = {};
globalThis.sessionStorage = { getItem: (k) => (k in session ? session[k] : null), setItem: (k, v) => { session[k] = String(v); }, removeItem: (k) => { delete session[k]; } };

const F = await import('../js/flop.js');
const store = await import('../js/store.js');
const { CHAPTERS, pathOf, chapterState } = await import('../js/chapters.js');
const { dueItems, nextDue, missedMost, buildSession, plan } = await import('../js/today.js');
const { sourceFor } = await import('../js/sources.js');
const { tick } = await import('../js/trend.js');

const chapter = CHAPTERS.find((c) => c.id === 'flop');

test('the old state loads: what is kept is kept, and the drills that are gone leave nothing to trip on', () => {
  assert.equal(store.storageMode(), 'browser');
  // The items of drills that are kept are still there; a bucket of a drill that is gone is not read.
  assert.ok(store.stat('flop', 'hand', 'strong:toppair'));
  assert.ok(store.stat('flop', 'texture', 'turn:flush'));
  for (const bucket of F.BUCKETS) assert.ok(store.bucketOf('flop', bucket), bucket);
  assert.deepEqual(Object.keys(store.bucketOf('flop', 'three')), []);
  assert.deepEqual(Object.keys(store.bucketOf('flop', 'commit')), []);
  // Every lesson is still read, and the two drills that are kept keep their ticks.
  const state = chapterState(chapter);
  assert.equal(state.lessonsDone, 8);
  const done = Object.fromEntries(state.steps.filter((s) => s.step.kind === 'drill').map((s) => [s.step.route, s.state.done]));
  assert.deepEqual(done, { 'f-texture': true, 'f-hand': true, 'f-three': false, 'f-river': false, 'f-commit': false });
  // The next stop is the first new drill.
  assert.equal(state.next.route, 'f-three');
  assert.equal(state.complete, false);
});

test('how strong is your hand: the tick earned on the flop\'s hands is kept, and the two pages read one history', () => {
  // The published version kept two histories: flop hands alone (20 of 20 here), and flop and river hands
  // together (10 of 20). The path's tick was earned on the first, and it stands.
  const stop = pathOf(chapter).find((s) => s.kind === 'drill' && s.route === 'f-hand');
  const drill = chapter.drills.find((d) => d.route === 'f-hand');
  assert.equal(stop.log, 'flop/hand@flop');
  // The chapter page reads the stop's history, the progress page the drill's (js/topicprogress.js): the same one.
  assert.equal(drill.log, stop.log);
  assert.equal(sourceFor('f-hand').log, stop.log);
  assert.deepEqual([tick(store.logOf(stop.log)).ticked, tick(store.logOf(drill.log)).ticked], [true, true]);
  assert.equal(tick(store.logOf('flop/hand')).ticked, false, 'the mixed history would not have ticked it');
});

test('no stale item in today\'s practice: only keys a drill deals today are due, missed or planned', () => {
  const due = dueItems('flop');
  const keys = due.map((d) => `${d.source.bucket}/${d.key}`).sort();
  // Kept: the three texture items, the two flop hands, the read on a nit (Will he fold? still deals it) and the one fact.
  assert.deepEqual(keys, ['bluff/read:nit', 'facts/donk', 'hand/strong:toppair', 'hand/weak:nothing', 'texture/dry:high', 'texture/turn:flush', 'texture/wet:suited']);
  for (const d of due) {
    assert.ok(d.source.has(d.key), d.key);
    const spot = d.source.find(d.key);
    assert.ok(spot && (spot.key || spot.id), d.key);
  }
  for (const m of missedMost(50, 'flop')) assert.ok(m.source.has(m.key), m.key);
  // Building a session, and the plan and the next due day, do not throw on the old keys.
  const built = buildSession();
  assert.ok(built);
  assert.ok(plan());
  nextDue();
  // Each old key under a kept bucket is refused by its source.
  for (const [route, key] of [['f-hand', 'river:sdv:pocket'], ['f-hand', 'river:none:missed'], ['f-hand', 'river:strong:set'], ['f-hand', 'book:88'], ['f-bluff', 'size:elastic'], ['f-bluff', 'be:half'], ['facts-flop', 'be-1'], ['facts-flop', 'price-12'], ['facts-flop', 'funnel']]) {
    assert.equal(sourceFor(route).has(key), false, `${route}: ${key}`);
  }
  // And the two that are kept are still dealt.
  assert.equal(sourceFor('f-bluff').has('read:nit'), true);
  assert.equal(sourceFor('facts-flop').has('donk'), true);
});

test('a new answer on top of the old state is saved, and the saved state loads again', () => {
  const spot = F.handSpot('strong:toppair');
  store.record('flop', 'hand', spot.key, true);
  // The drill page writes the drill's one history: the flop's.
  store.logAnswer([sourceFor('f-hand').log], 1);
  store.record('flop', 'three', 'draw', true);
  store.logAnswer(['flop/three'], 1);
  const saved = JSON.parse(mem['learn-poker:v1']);
  assert.equal(saved.v, 1);
  assert.equal(saved.flop.three.draw.n, 1);
  assert.equal(saved.flop.hand['strong:toppair'].n, 3);
  assert.equal(saved.log['flop/hand@flop'].r.length, 21);
  assert.equal(saved.log['flop/hand'].r.length, 20, 'the mixed history is left as it was');
  // The path still reads.
  assert.equal(pathOf(chapter).length, 13);
  // Post-flop basics is the same at every count.
  for (const n of [2, 3, 4, 5, 6]) assert.equal(pathOf(chapter, n).length, 13, `${n} players`);
  assert.equal(chapterState(chapter).next.route, 'f-three');
});
