// Round 4, workstream Q: the map of the course, base-first practice, and the
// hand that plays out before its question.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };

const store = await import('../js/store.js');
const { readSpot, actionStory, storySoFar, SEATS_BY_COUNT } = await import('../js/table.js');
const { CHAPTERS, chapterOf, pathOf, isBase, baseTicked, basesDone } = await import('../js/chapters.js');
const { MAP, MAP_ANSWERS, BASE_CHAPTERS, CHAPTER_LINE } = await import('../js/data/map.js');
const today = await import('../js/today.js');
const deal = await import('../js/deal.js');
const { watchMode, setWatchMode, WATCH_MS } = await import('../js/drill.js');
const { mapStanding } = await import('../js/chapter.js');

// ---- Living through days with the store's own clock

const real = new Date();
const at = (daysAgo) => { const d = new Date(real); d.setDate(d.getDate() - daysAgo); d.setHours(10, 0, 0, 0); return d; };
let now = at(0);
store.setClock(() => new Date(now));
const readLesson = (id) => store.record('guide', 'done', id, true, { countsToday: false });
/** Plays `n` answers of a path drill step, share `p` of them right, spread evenly. */
function play(step, n, p) {
  const src = today.sourceFor(step.route);
  const seen = new Set();
  for (let i = 0; i < n; i++) {
    const ok = Math.floor((i + 1) * p) > Math.floor(i * p);
    const spot = src ? src.fresh(step.filter, seen) : null;
    if (spot) { seen.add(spot.key); store.record(spot.topic, spot.bucket, spot.key, ok); }
    store.logAnswer(step.filter ? [step.baseLog, step.log] : [step.log], ok ? 1 : 0, now.getTime());
  }
}
const work = (chapters, n, p) => {
  for (const c of chapters) for (const s of pathOf(c)) { if (s.kind === 'lesson') readLesson(s.id); else play(s, n, p); }
};
const bases = CHAPTERS.filter((c) => isBase(c.id));
const later = CHAPTERS.filter((c) => !BASE_CHAPTERS.includes(c.id));
const baseCount = (session) => session.filter((x) => x.session.base).length;

// ---- The map

test('the map has two bases, and every row leads to a chapter or a lesson on its path', () => {
  const trunks = MAP.filter((r) => r.relation === 'base' && !r.under);
  assert.deepEqual(trunks.map((r) => r.id), ['open', 'raise']);
  for (const row of MAP) {
    const chapter = chapterOf(row.chapter);
    assert.ok(chapter, `${row.id}: chapter ${row.chapter}`);
    assert.ok(MAP_ANSWERS.some((a) => a.id === row.answer), `${row.id}: answer ${row.answer}`);
    assert.ok(['base', 'same', 'plus', 'instead'].includes(row.relation), `${row.id}: ${row.relation}`);
    // What hangs from a base hangs from one drawn before it.
    if (row.under) assert.ok(trunks.some((t) => t.id === row.under) && MAP.findIndex((r) => r.id === row.under) < MAP.indexOf(row), `${row.id} hangs from ${row.under}`);
    if (row.lesson) assert.ok(pathOf(chapter).some((s) => s.kind === 'lesson' && s.id === row.lesson), `${row.id}: lesson ${row.lesson}`);
    const st = mapStanding(row);
    assert.equal(st.href, row.lesson ? `learn-${row.lesson}` : chapter.route);
  }
  // The base chapters are the chapters of the base rows; chapter 1 lies under both and is no base.
  assert.deepEqual(CHAPTERS.filter((c) => isBase(c.id)).map((c) => c.id), ['open', 'threebet', 'coldcall']);
  for (const c of CHAPTERS) assert.ok(CHAPTER_LINE[c.id], `${c.id} has its line from the map`);
});

test('a map row shows nothing new: not started, the chapter list\'s score, or the tick', () => {
  for (const row of MAP) assert.deepEqual({ ...mapStanding(row), href: 0 }, { href: 0, text: 'Not started', done: false, quiet: true });
});

// ---- The play-out

test('the story builds one clause at a time and ends as the action line', () => {
  const spot = { players: 6, hero: { seat: 'BB', hand: 'AJs' }, action: [['CO', 'raise', 3], ['BTN', 'call']] };
  const info = readSpot(spot);
  const lines = info.frames.map((f, i) => storySoFar(spot, info, i).join(' '));
  assert.deepEqual(lines, [
    'UTG to act.',
    'MP to act.',
    'CO to act.',
    'CO raises to 3bb. BTN to act.',
    'CO raises to 3bb. BTN calls. SB to act.',
    'CO raises to 3bb. BTN calls. You are in the big blind, out of position against CO.',
  ]);
  // A fold the spot does not list is marked, so the story can count the actions it does list.
  assert.deepEqual(info.frames.slice(1).map((f) => !!f.step.auto), [true, true, false, false, true]);
});

test('a hand that goes on is told from your own raise, and the last line is always the action line', () => {
  const spot = { players: 6, hero: { seat: 'CO', hand: 'QJs' }, action: [['CO', 'raise', 3], ['BTN', 'raise', 9]] };
  const info = readSpot(spot);
  const mine = info.frames.map((f) => (f.step ? f.step.seat : null)).lastIndexOf('CO');
  assert.equal(storySoFar(spot, info, mine).join(' '), 'You raise to 3bb in the cutoff. BTN to act.');
  assert.equal(storySoFar(spot, info, mine + 1).join(' '), 'You raise to 3bb in the cutoff. BTN 3-bets to 9bb. SB to act.');
  for (const players of [4, 5, 6]) {
    for (const seat of SEATS_BY_COUNT[players]) {
      for (const action of [[], [[SEATS_BY_COUNT[players][0], 'limp']], [[SEATS_BY_COUNT[players][0], 'raise', 3]]]) {
        if (action.length && action[0][0] === seat) continue;
        const s = { players, hero: { seat, hand: '77' }, action };
        const i = readSpot(s);
        assert.deepEqual(storySoFar(s, i, i.frames.length - 1), actionStory(s, i));
        // Before the end, the line always says whose turn it is, and it is never yours twice.
        for (let k = 0; k < i.frames.length - 1; k++) assert.match(storySoFar(s, i, k).at(-1), / to act\.$/);
      }
    }
  }
});

test('the way of watching is remembered, and it plays at a readable pace', () => {
  assert.equal(watchMode(), 'step');
  setWatchMode('auto');
  assert.equal(watchMode(), 'auto');
  setWatchMode('step');
  assert.equal(watchMode(), 'step');
  assert.ok(WATCH_MS.bet >= 1400 && WATCH_MS.bet <= 2200 && WATCH_MS.fold >= 800 && WATCH_MS.fold <= WATCH_MS.bet);
});

// ---- Base first

test('Play hands: while the bases are favoured, at least half of a round is theirs', () => {
  const ids = ['open', 'steal', 'limp', 'raised', 'squeeze', 'defend', 'threebet', 'fourbet'];
  const based = (plan, base) => plan.filter((s) => base.includes(s.kind)).length;
  for (let i = 0; i < 300; i++) {
    const plan = deal.planRound(12, ids, { base: deal.BASE_KINDS, first: ['squeeze', 'fourbet'], rates: { limp: 1, steal: 1 } });
    assert.equal(plan.length, 12);
    assert.ok(based(plan, deal.BASE_KINDS) >= 6, plan.map((s) => s.kind).join(' '));
    // One base to deal: it takes the half by itself.
    const one = deal.planRound(12, ids.filter((k) => k !== 'raised'), { base: deal.BASE_KINDS });
    assert.ok(based(one, ['open']) >= 6, one.map((s) => s.kind).join(' '));
    // No base to deal, or no favour: the plan is as it was.
    assert.equal(deal.planRound(12, ['limp', 'steal', 'defend'], { base: deal.BASE_KINDS }).length, 12);
    const free = deal.planRound(12, ids);
    for (const id of ids) assert.ok(free.filter((s) => s.kind === id).length <= deal.mostOf(12, ids.length));
  }
  // A miss of another kind does not push the bases under their half.
  for (let i = 0; i < 100; i++) {
    const round = { i: 0, total: 12, base: deal.BASE_KINDS, plan: deal.planRound(12, ids, { base: deal.BASE_KINDS }) };
    for (let n = 0; n < 4; n++) {
      round.i = n * 2;
      deal.oweAnother(round, { kind: 'limp', players: 6, hero: { seat: 'BTN', hand: '77' }, action: [['CO', 'limp']] });
    }
    assert.ok(based(round.plan, deal.BASE_KINDS) >= 6, round.plan.map((s) => s.kind).join(' '));
  }
});

test("today's practice: with nothing learned, and with only the bases in play, nothing changes", () => {
  assert.equal(baseTicked(), false);
  assert.equal(today.plan().kind, 'start');
  assert.equal(today.buildSession().length, 0);
});

test("today's practice: half of a session is the bases' until their path drills are ticked", () => {
  // Every lesson read. The base drills played but not ticked; the later chapters played well on two days.
  now = at(2); work(CHAPTERS.filter((c) => c.id === 'table'), 24, 0.95); work(bases, 8, 0.5); work(later, 12, 0.92);
  now = at(1); work(later, 12, 0.92);
  now = at(0);
  assert.equal(baseTicked(), false);
  assert.equal(basesDone(), false);
  const p = today.plan();
  assert.equal(p.total, 12);
  assert.equal(p.base.review + p.base.fresh + p.base.more, 6);
  assert.ok(p.base.steps.length > 0 && p.base.steps.every((s) => isBase(CHAPTERS.find((c) => pathOf(c).includes(s)).id)));
  for (let i = 0; i < 20; i++) {
    const session = today.buildSession();
    assert.equal(session.length, 12);
    assert.ok(baseCount(session) >= 6, `${baseCount(session)} base items: ${session.map((x) => x.session.route).join(' ')}`);
  }
});

test('once the base drills are ticked there is no special treatment, and the map says the bases are done', () => {
  now = at(0);
  work(bases, 20, 0.95);
  assert.equal(baseTicked(), true);
  assert.equal(basesDone(), true);
  const p = today.plan();
  assert.deepEqual({ ...p.base, steps: p.base.steps.length }, { review: 0, fresh: 0, more: 0, steps: 0 });
  // The session is the old recipe: what is due, longest overdue first, then new items from the chapter being learned.
  assert.equal(p.total, 12);
  assert.ok(p.review >= today.REVIEWS);
  assert.equal(today.buildSession().length, 12);
  // A finished base row carries the chapter list's own marks.
  const open = mapStanding(MAP.find((r) => r.id === 'open'));
  assert.equal(open.quiet, false);
  assert.match(open.text, /^\d+%$/);
});
