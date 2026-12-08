// Round 2, the spine: time in the store, the one path per chapter, the tick
// rule, today's session and the simulator's gate.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };

// A record written before the review ladder existed, loaded when the store starts.
const OLD_T = new Date(2026, 0, 10, 12).getTime();
mem['learn-poker:v1'] = JSON.stringify({
  v: 1, updatedAt: OLD_T, days: { '2026-01-10': { n: 6, c: 5 } },
  open: { hands: { 'CO:K9s': { n: 3, c: 3, b: 3, t: OLD_T }, 'UTG:ATo': { n: 2, c: 0, b: 0, m: '2026-01-10', t: OLD_T } }, paint: { 'chart:UTG': { n: 1, best: 1, last: 1, t: OLD_T } } },
  guide: { done: { 'open-first': { n: 1, c: 1, b: 1, t: OLD_T } } },
  sim: { leaks: { loose: { n: 4, c: 0, b: 0, t: OLD_T } } },
});

const store = await import('../js/store.js');
const { tick, TICK_RULE, TICK_ANSWERS, TICK_RIGHT } = await import('../js/trend.js');
const { CHAPTERS, pathOf, sideDrills, nextSteps, afterLesson, chapterState, currentChapter, drillHref } = await import('../js/chapters.js');
const today = await import('../js/today.js');
const { kindsReady, chaptersReady } = await import('../js/deal.js');
const { address, parseAddress } = await import('../js/nav.js');

let now = new Date(2026, 0, 12, 10);
store.setClock(() => new Date(now));
const day = (n) => { now = new Date(2026, 0, n, 10); };
const item = (key) => store.stat('table', 'seats', key);
const answer = (key, ok) => store.record('table', 'seats', key, ok);

test('an old record still loads, and joins the ladder as right on one day at most', () => {
  const old = store.stat('open', 'hands', 'CO:K9s');
  assert.equal(old.n, 3);
  assert.equal(store.isKnown(old), false, 'three in a row on one day is not two separate days');
  assert.equal(store.ladder(old).due, '2026-01-11');
  assert.equal(store.isDue(old), true);
  assert.equal(store.stat('open', 'paint', 'chart:UTG').best, 1, 'painted charts are left alone');
  assert.ok(store.stat('guide', 'done', 'open-first'));
  assert.deepEqual(store.leakCounts(), { loose: 4 }, 'leaks the simulator kept are still counted');
});

test('right answers climb 1, 3, 7, 16, 35 days, one step a day', () => {
  day(12);
  answer('6:CO', true);
  assert.equal(item('6:CO').d, '2026-01-13');
  answer('6:CO', true);
  assert.equal(item('6:CO').d, '2026-01-13', 'a second right answer the same day does not move it');
  assert.equal(store.isKnown(item('6:CO')), false);
  const gaps = [];
  let at = 13;
  for (let i = 0; i < 5; i++) {
    day(at);
    answer('6:CO', true);
    gaps.push(store.daysBetween(store.todayKey(), item('6:CO').d));
    at += gaps[gaps.length - 1];
  }
  assert.deepEqual(gaps, [3, 7, 16, 35, 35]);
  assert.equal(store.isKnown(item('6:CO')), true);
});

test('a miss sends an item back to the next day, and it is not known again that day', () => {
  day(12);
  answer('6:BB', true);
  day(13);
  answer('6:BB', true);
  assert.equal(store.isKnown(item('6:BB')), true, 'right on two separate days');
  answer('6:BB', false);
  assert.equal(store.isKnown(item('6:BB')), false);
  assert.equal(item('6:BB').d, '2026-01-14');
  answer('6:BB', true);
  answer('6:BB', true);
  assert.equal(item('6:BB').g, 0, 'right again on the day of the miss does not count');
  assert.equal(item('6:BB').b, 0, 'the older field says the same');
  day(14);
  answer('6:BB', true);
  day(15);
  answer('6:BB', true);
  assert.equal(store.isKnown(item('6:BB')), true);
});

test('the day streak needs ten answers a day', () => {
  day(20);
  for (let i = 0; i < 9; i++) answer(`5:SB`, true);
  assert.equal(store.dayStreak(), 0);
  answer('5:SB', true);
  assert.equal(store.dayStreak(), 1);
});

test('a drill is ticked at 16 of its last 20 answers, and the text says the same', () => {
  assert.match(TICK_RULE, new RegExp(`${TICK_RIGHT} of your last ${TICK_ANSWERS}`));
  assert.equal(tick({ r: '9'.repeat(12) }).ticked, false, 'twelve answers are not enough');
  assert.equal(tick({ r: '9'.repeat(16) + '0000' }).ticked, true);
  assert.equal(tick({ r: '9'.repeat(15) + '00000' }).ticked, false);
  assert.equal(tick({ r: '0'.repeat(30) + '9'.repeat(20) }).ticked, true, 'only the last twenty count');
});

test('every chapter has one path that starts with a lesson, and every step can be opened', () => {
  for (const c of CHAPTERS) {
    const path = pathOf(c);
    assert.ok(path.length >= 2, c.id);
    assert.equal(path[0].kind, 'lesson', `${c.id} starts with a lesson`);
    for (const l of c.lessons) assert.ok(path.some((s) => s.kind === 'lesson' && s.id === l.id), `${l.id} is on the path`);
    const seen = new Set();
    for (const s of path) {
      assert.ok(!seen.has(s.href), `${c.id}: ${s.href} is on the path once`);
      seen.add(s.href);
      if (s.kind === 'drill') {
        assert.ok(c.drills.some((d) => d.route === s.route), `${s.route} is one of the chapter's drills`);
        assert.equal(s.href, drillHref(s.route, s.filter));
        // Read the table: the whole spot (post-flop basics) keeps a history of its own.
        assert.ok(s.log.startsWith(s.baseLog) || (c.id === 'flop' && s.log === 'flop/read'), s.log);
      }
    }
    for (const d of sideDrills(c)) assert.ok(!path.some((s) => s.route === d.route));
  }
});

test('every "next" follows the path', () => {
  for (const c of CHAPTERS) {
    const path = pathOf(c);
    path.forEach((s, i) => {
      const after = path[i + 1];
      if (s.kind === 'lesson') {
        const next = afterLesson(c, s.lesson);
        if (after) assert.equal(next.route, after.href, `${s.id} leads to ${after.href}`);
      }
    });
    // After a round on a path step, the next row is a later step of the same path (nothing is done yet in these chapters).
    const drills = path.filter((s) => s.kind === 'drill');
    for (const s of drills) {
      const [next] = nextSteps(s.baseLog, { filter: s.filter });
      assert.ok(next && next.route, `${s.href} has a next`);
    }
  }
  const c = CHAPTERS[2];
  const path = pathOf(c);
  const at = path.findIndex((s) => s.kind === 'drill');
  const [next] = nextSteps(path[at].baseLog, { filter: path[at].filter });
  const open = path.slice(at + 1).find((s) => !(s.kind === 'lesson' && store.stat('guide', 'done', s.id)));
  assert.equal(next.route, open.href);
});

test('a filter travels in the address', () => {
  assert.equal(address('open-drill', 'UTG'), 'open-drill/UTG');
  assert.equal(address('open-drill', 'ALL'), 'open-drill');
  assert.deepEqual(parseAddress('#open-drill/UTG'), { route: 'open-drill', filter: 'UTG' });
  assert.deepEqual(parseAddress('#home'), { route: 'home', filter: null });
});

test('a drill opened on a filter keeps that filter\'s own history', () => {
  store.setLogContext({ log: 'open/drill', filter: 'UTG' });
  store.logAnswer('open/drill', 1);
  store.setLogContext(null);
  store.logAnswer('open/drill', 0);
  assert.equal(store.logOf('open/drill@UTG').r, '9');
  assert.equal(store.logOf('open/drill').r.slice(-2), '90');
});

test('today\'s session: reviews first, then new items from the chapter being learned', () => {
  day(21);
  // The old record has two opening hands overdue; the seat items above are due or not by their own dates.
  const due = today.dueItems();
  assert.ok(due.some((d) => d.key === 'CO:K9s'), 'the old hand is due');
  assert.ok(due.every((d) => store.isDue(d.item)));
  for (let i = 1; i < due.length; i++) assert.ok(due[i - 1].due <= due[i].due, 'longest overdue first');
  const p = today.plan();
  assert.equal(p.kind, 'today');
  assert.equal(p.review, Math.min(due.length, today.REVIEWS));
  assert.ok(p.total <= today.SESSION);
  const spots = today.buildSession();
  assert.equal(spots.length, p.total);
  assert.equal(new Set(spots.map((s) => `${s.topic}/${s.bucket}/${s.key}`)).size, spots.length, 'no item twice');
  assert.equal(spots.filter((s) => s.session.kind === 'review').length, p.review);
  for (const s of spots) {
    assert.ok(s.topic && s.bucket && s.key && Array.isArray(s.options) && Array.isArray(s.correct), 'a spot the drill runner can ask');
    assert.ok(s.session.logs.length >= 1);
  }
  assert.match(today.planWords(p), /to review|due for review/);
});

test('answering what is due clears it, so the count on the home page is one a session can reach', () => {
  day(21);
  const before = today.dueCount();
  for (const s of today.buildSession().filter((x) => x.session.kind === 'review')) store.record(s.topic, s.bucket, s.key, true);
  assert.equal(today.dueCount(), Math.max(0, before - today.REVIEWS));
});

test('every source can deal a new spot, and rebuild one by its key', () => {
  for (const c of CHAPTERS) {
    for (const d of c.drills) {
      const src = today.sourceFor(d.route);
      if (!src) continue;
      assert.equal(src.log, d.log, `${d.route} logs where its drill logs`);
      // The item this drill deals most often: one that is certain to come up again.
      const dealt = Array.from({ length: 60 }, () => src.fresh(null, new Set()));
      assert.ok(dealt.every((x) => x && x.key), `${d.route} deals`);
      const count = (k) => dealt.filter((x) => x.key === k).length;
      const top = dealt.sort((x, y) => count(y.key) - count(x.key)).slice(0, 8);
      const again = top.map((x) => src.find(x.key)).find(Boolean);
      assert.ok(again && top.some((x) => x.key === again.key), `${d.route} finds a spot again by its key`);
    }
  }
});

test('the simulator deals only from chapters that have been started', () => {
  // Since round 3 the unit is the lesson: see test/r3-logic.test.mjs for the hands themselves.
  assert.equal(kindsReady(() => false).length, 0);
  assert.deepEqual(kindsReady((id) => id === 'open-first').map((k) => k.id), ['open']);
  const two = kindsReady((id) => id === 'open-first' || id === 'limp-raise');
  assert.deepEqual(two.map((k) => k.id), ['open', 'limp']);
  assert.deepEqual(chaptersReady((id) => id === 'limp-raise').map((c) => c.id), ['limp']);
  assert.equal(kindsReady(() => true).length, 8);
});

test('the chapter being learned is the one worked on last', () => {
  // The old record read a lesson of chapter 2 and nothing of chapter 1 has been read.
  const c = currentChapter();
  assert.ok(c && !chapterState(c).complete);
});
