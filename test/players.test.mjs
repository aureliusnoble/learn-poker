// The player-count setting (js/players.js): 2 to 6 players at the learner's
// table. Seat names never change; what is asked follows the count. At six,
// the default, nothing changes.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
const session = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
globalThis.sessionStorage = {
  get length() { return Object.keys(session).length; },
  key: (i) => Object.keys(session)[i] ?? null,
  getItem: (k) => (k in session ? session[k] : null),
  setItem: (k, v) => { session[k] = String(v); },
  removeItem: (k) => { delete session[k]; },
};

const store = await import('../js/store.js');
const P = await import('../js/players.js');
const { SEATS_BY_COUNT, readSpot, isBoardSpot, layoutOf, placeOf } = await import('../js/table.js');
const { CHAPTERS, pathOf, fullPathOf, awayOf, partsOf, chapterState, stepAt, currentChapter, afterLesson, sideDrills } = await import('../js/chapters.js');
const { sourceFor, SOURCES, ALL_FACTS, factFits } = await import('../js/sources.js');
const today = await import('../js/today.js');
const { LESSONS } = await import('../js/data/lessons.js');
const threebetData = await import('../js/data/threebet.js');
const squeezeData = await import('../js/data/squeeze.js');
const blindsData = await import('../js/data/blinds.js');
const threebet = await import('../js/threebet/model.js');
const squeeze = await import('../js/squeeze/model.js');
const coldcall = await import('../js/coldcall/model.js');
const limp = await import('../js/limp/model.js');
const blinds = await import('../js/blinds/model.js');
const maths = await import('../js/maths.js');
const cbet = await import('../js/cbet.js');
const { POSITIONS } = await import('../js/ranges.js');
const { tableLine, TABLE_LINES, ANY_TABLE, CHAPTER_AT, OFF_LINE, BASE_AT, SB_RAISE_GAP } = await import('../js/data/map.js');

const COUNTS = [2, 3, 4, 5, 6];
const at = (n) => { if (n == null) delete mem[P.PLAYERS_KEY]; else mem[P.PLAYERS_KEY] = String(n); };
const seated = (n) => SEATS_BY_COUNT[n];
const chapter = (id) => CHAPTERS.find((c) => c.id === id);
const keyOf = (s) => s.key || s.id;
const round = () => ({ i: 0, total: 12, recent: [], deck: [], retry: [], misses: [] });

/** Every seat a spot names sits at a table of n, and the spot is drawn at n. */
function atTable(spot, n, where) {
  if (isBoardSpot(spot)) {
    assert.ok((spot.villains || 1) <= n - 1, `${where}: ${spot.villains} callers at ${n} players`);
    return;
  }
  if (!spot.hero || !spot.hero.seat) return;
  assert.equal(spot.players, n, `${where}: ${keyOf(spot)} is dealt at ${n}`);
  for (const seat of P.spotSeats(spot)) assert.ok(seated(n).includes(seat), `${where}: ${keyOf(spot)} names ${seat}`);
  assert.doesNotThrow(() => readSpot(spot), where);
}

// ---- The setting itself (5.2, item 10)

test('no setting is six; storage that cannot be read is six; only 2 to 6 is kept', () => {
  at(null);
  assert.equal(P.players(), 6);
  assert.equal(P.chosenPlayers(), null);
  for (const bad of ['7', '1', 'six', '', '4.5']) { mem[P.PLAYERS_KEY] = bad; assert.equal(P.players(), 6, bad); }
  at(3);
  assert.equal(P.players(), 3);
  assert.equal(P.chosenPlayers(), 3);
  const real = globalThis.localStorage;
  globalThis.localStorage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => {} };
  try {
    assert.equal(P.players(), 6);
    assert.doesNotThrow(() => P.setPlayers(4));
  } finally {
    globalThis.localStorage = real;
  }
  at(null);
});

test('changing the count keeps progress as it is and drops only the drill rounds saved part-way', () => {
  store.resetProgress();
  store.record('open', 'hands', 'UTG:AKs', true);
  store.record('guide', 'done', 'open-first', true, { countsToday: false });
  store.logAnswer(['open/drill'], 1);
  const saved = mem['learn-poker:v1'];
  assert.ok(saved);
  session['lp.round.open-drill:ALL'] = '{}';
  session['lp.round.sq-drill'] = '{}';
  session['other.key'] = 'kept';
  P.setPlayers(4);
  assert.equal(mem[P.PLAYERS_KEY], '4');
  assert.equal(session['lp.round.open-drill:ALL'], undefined);
  assert.equal(session['lp.round.sq-drill'], undefined);
  assert.equal(session['other.key'], 'kept');
  P.setPlayers(9);
  assert.equal(P.players(), 4, 'a count outside 2 to 6 is not kept');
  // The saved progress is the same text, byte for byte: nothing to migrate.
  assert.equal(mem['learn-poker:v1'], saved);
  assert.ok(!saved.includes('players'), 'the setting is not part of the progress');
  P.setPlayers(6);
  assert.equal(P.players(), 6);
  at(null);
  store.resetProgress();
});

test('the seats at each count are the six-player seats with the earliest gone; heads-up, the button and the big blind', () => {
  for (const n of [3, 4, 5, 6]) assert.deepEqual(seated(n), seated(6).slice(6 - n), `${n} players`);
  assert.deepEqual(seated(3), ['BTN', 'SB', 'BB']);
  assert.deepEqual(seated(2), ['BTN', 'BB']);
  // Heads-up the button posts the small blind and keeps its name.
  const heads = readSpot({ players: 2, hero: { seat: 'BB', hand: 'AA' }, action: [['BTN', 'raise', 3]] });
  assert.equal(heads.frames[0].seats.BTN.chip, 'BTN 0.5');
  assert.equal(heads.frames[0].pot, 1.5);
  const three = readSpot({ players: 3, hero: { seat: 'BTN', hand: 'AA' }, action: [] });
  assert.equal(three.frames[0].seats.SB.chip, 'SB 0.5');
  assert.equal(three.frames[0].seats.BTN.chip, '');
  assert.throws(() => readSpot({ players: 3, hero: { seat: 'CO', hand: 'AA' }, action: [] }));
});

// ---- 5.2, item 11: the two new tables (the check for four to six is in r3-frame)

test('two and three players get places that do not overlap', () => {
  for (const n of [2, 3]) {
    const map = layoutOf(n);
    assert.equal(map.places.length, n);
    assert.equal(map.places[0].side, 'b');
    for (const hero of seated(n)) {
      assert.equal(new Set(seated(n).map((s) => placeOf(s, hero, n))).size, n);
      assert.equal(placeOf(hero, hero, n), 0);
    }
    // Seats far enough apart for their plaques, in the short and the tall table.
    for (const pick of [(p) => p.seat, (p) => (p.tall && p.tall.seat) || p.seat]) {
      const seats = map.places.map(pick);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const d = Math.hypot(seats[i][0] - seats[j][0], seats[i][1] - seats[j][1]);
        assert.ok(d >= 40, `${n}: places ${i} and ${j} are ${d.toFixed(0)} apart`);
      }
    }
  }
});

// ---- 5.2, item 1: every step at a count deals that count

test('every drill step on the path at 2 to 5 players deals that table only (200 spots each)', () => {
  for (const n of [2, 3, 4, 5]) {
    at(n);
    for (const ch of CHAPTERS) {
      for (const step of pathOf(ch, n).filter((s) => s.kind === 'drill')) {
        const src = sourceFor(step.route);
        assert.ok(src, step.route);
        const where = `${n} players, ${step.href}`;
        let dealt = 0;
        if (src.prime) {
          for (let i = 0; i < 200; i++) {
            const spot = src.fresh(step.filter, new Set());
            if (!spot) break;
            dealt += 1;
            assert.ok(src.fits(keyOf(spot), n), `${where}: ${keyOf(spot)} fits`);
            atTable(spot, n, where);
          }
        } else {
          // A written list: every item it deals at this table, in order.
          const avoid = new Set();
          for (let spot = src.fresh(step.filter, avoid); spot; spot = src.fresh(step.filter, avoid)) {
            avoid.add(keyOf(spot));
            dealt += 1;
            assert.ok(src.fits(keyOf(spot), n), `${where}: ${keyOf(spot)} fits`);
            atTable(spot, n, where);
          }
        }
        assert.ok(dealt > 0, `${where}: something to deal`);
      }
    }
  }
  at(null);
});

test("each drill's own dealer, given a table of 2 to 5, deals only that table", () => {
  for (const n of [2, 3, 4, 5]) {
    at(n);
    const deal = (name, fn, ok = () => true) => {
      for (let i = 0; i < 200; i++) {
        const spot = fn();
        assert.ok(spot, `${name} at ${n}`);
        atTable(spot, n, `${name} at ${n}`);
        assert.ok(ok(spot), `${name} at ${n}: ${keyOf(spot)}`);
      }
    };
    if (P.chapterOn('threebet', n)) for (const f of threebet.WHICH_FILTERS) { const next = threebet.nextWhichSpot(() => f.value, n); const r = round(); deal(`3-bet charts ${f.value}`, () => next(r)); }
    if (P.chapterOn('coldcall', n)) { const next = coldcall.nextCallSpot(() => 'ALL', { count: n }); const r = round(); deal('calling', () => next(r), (s) => coldcall.callAt(s.key.split(':')[0], n)); }
    if (P.chapterOn('limp', n)) {
      // "Who limped" has no table at three: that drill is away there, and plays as at six.
      for (const t of limp.THEMES.filter((x) => n >= 4 || x.value !== 'reads')) {
        const r = round();
        deal(`limpers ${t.value}`, () => limp.nextLimpSpot(r, t.value, n), (s) => limp.limpFits(s.key.split(':')[1], n));
      }
    }
    if (P.chapterOn('squeeze', n)) {
      for (const f of squeeze.FILTERS) {
        const r = round();
        deal(`squeeze ${f.value}`, () => squeeze.nextSqueezeSpot(r, f.value, n), (s) => squeeze.openersAt(n).includes(s.key.split(':')[0]));
      }
    }
    if (P.chapterOn('blinds', n)) {
      deal('steal', () => blinds.nextStealSpot(round(), n));
      deal('defend', () => blinds.nextDefendSpot(round(), n));
    }
    deal('price', () => maths.nextPriceSpot(round(), n), (s) => maths.mathsFits('price', s.key, n));
    for (const f of maths.CALL_FILTERS) deal(`call ${f.value}`, () => maths.nextCallSpot(round(), f.value, n), (s) => maths.mathsFits('call', s.key, n));
    deal('c-bet', () => cbet.nextBetSpot(round(), n), (s) => cbet.cbetFits('bet', s.key, n));
    deal('c-bet hands', () => cbet.nextHandSpot(round(), n), (s) => cbet.cbetFits('hand', s.key, n));
  }
  at(null);
});

test('a written deck at your table deals every hand that fits, drawn at your table', () => {
  for (const n of [3, 4, 5]) {
    at(n);
    for (const route of ['tb-spots', 'call-spots', 'call-sets', 'limp-spots', 'sq-spots', 'bl-spots', 'bl-sums']) {
      const src = sourceFor(route);
      if (!P.chapterOn(src.topic, n)) continue;
      const left = src.left(null);
      const avoid = new Set();
      for (let spot = src.fresh(null, avoid); spot; spot = src.fresh(null, avoid)) {
        avoid.add(keyOf(spot));
        atTable(spot, n, `${route} at ${n}`);
      }
      assert.equal(avoid.size, left, `${route} at ${n}: every hand that fits is dealt`);
    }
  }
  at(null);
});

test('a drill opened on a seat that is not at your table plays as at six; the path never sends you there', () => {
  at(4);
  assert.deepEqual(P.dealAt('open', ['UTG']), { n: 6, seats: ['UTG'] });
  assert.deepEqual(P.dealAt('open', ['UTG', 'MP', 'CO', 'BTN', 'SB']), { n: 4, seats: ['CO', 'BTN', 'SB'] });
  assert.deepEqual(P.dealAt('coldcall'), { n: 4, seats: null });
  const open = chapter('open');
  for (const s of awayOf(open, 4)) assert.ok(!pathOf(open, 4).includes(s));
  at(2);
  assert.deepEqual(P.dealAt('open', ['BTN']), { n: 6, seats: ['BTN'] }, 'a chapter with no path at your table deals as at six');
  at(null);
  assert.deepEqual(P.dealAt('open', ['UTG']), { n: 6, seats: ['UTG'] });
});

// ---- The path at each count

test('the path at each count: which steps stay, which go to the side, which leave', () => {
  const count = (id, n) => [pathOf(chapter(id), n).length, awayOf(chapter(id), n).length];
  // Six is the book's table: every step on the path, nothing away.
  for (const c of CHAPTERS) { assert.deepEqual(pathOf(c, 6), fullPathOf(c)); assert.equal(awayOf(c, 6).length, 0); }
  const want = {
    5: { open: [15, 2], threebet: [10, 0], coldcall: [7, 1], limp: [8, 0], squeeze: [8, 0], blinds: [8, 0], cbet: [7, 0] },
    4: { open: [13, 4], threebet: [10, 0], coldcall: [6, 1], limp: [7, 0], squeeze: [7, 0], blinds: [8, 0], cbet: [7, 0] },
    3: { open: [11, 6], threebet: [8, 0], coldcall: [0, 8], limp: [6, 1], squeeze: [7, 0], blinds: [8, 0], cbet: [7, 0] },
    2: { open: [0, 17], threebet: [0, 10], coldcall: [0, 8], limp: [0, 8], squeeze: [0, 8], blinds: [0, 8], cbet: [6, 1] },
  };
  for (const [n, rows] of Object.entries(want)) for (const [id, pair] of Object.entries(rows)) assert.deepEqual(count(id, Number(n)), pair, `${id} at ${n}`);
  for (const n of COUNTS) for (const id of ['table', 'maths', 'flop']) assert.deepEqual(pathOf(chapter(id), n), fullPathOf(chapter(id)), `${id} at ${n}`);
  // At four the opening path keeps CO, BTN and SB; UTG and MP are away.
  assert.deepEqual(awayOf(chapter('open'), 4).map((s) => s.href), ['open-drill/UTG', 'open-edges/UTG', 'open-drill/MP', 'open-edges/MP']);
  // A written deck with fewer than five hands that fit goes to More practice, not away.
  assert.equal(stepAt(chapter('coldcall'), fullPathOf(chapter('coldcall')).find((s) => s.route === 'call-spots'), 4), 'side');
  assert.ok(sideDrills(chapter('coldcall'), 4).some((d) => d.route === 'call-spots'));
  assert.ok(!sideDrills(chapter('open'), 4).some((d) => d.route === 'open-drill'), 'a drill on the path at your table is not side work');
});

test('a written deck on the path at a count has at least five hands that fit; one with fewer is on the side', () => {
  const DECKS = ['tb-spots', 'call-spots', 'limp-spots', 'sq-spots', 'bl-spots'];
  for (const n of [3, 4, 5]) {
    at(n);
    for (const ch of CHAPTERS) {
      for (const step of fullPathOf(ch).filter((s) => DECKS.includes(s.route))) {
        const where = stepAt(ch, step, n);
        if (where === 'off') continue;
        const left = sourceFor(step.route).left(step.filter);
        if (where === 'on') assert.ok(left >= 5, `${step.href} at ${n}: ${left} hands`);
        else assert.ok(left < 5, `${step.href} at ${n} is on the side with ${left} hands`);
      }
    }
  }
  at(null);
});

test('heads-up the pre-flop chapters leave the path with their note; the table, the maths and the flop stay', () => {
  const PREFLOP = ['open', 'threebet', 'coldcall', 'limp', 'squeeze', 'blinds'];
  for (const id of PREFLOP) {
    const c = chapter(id);
    assert.equal(pathOf(c, 2).length, 0, id);
    assert.deepEqual(awayOf(c, 2), fullPathOf(c), id);
    const st = chapterState(c, 2);
    assert.equal(st.off, true, id);
    assert.equal(st.complete, false, id);
    assert.equal((OFF_LINE[2] || {})[id], undefined, `${id}: the row keeps its own blurb; the table line says it once`);
    assert.ok(CHAPTER_AT[id] && CHAPTER_AT[id][2], `${id} has its heads-up note`);
    // Nothing from those chapters is asked heads-up.
    at(2);
    for (const src of SOURCES.filter((s) => s.topic === id)) {
      assert.equal(src.fresh(null, new Set()), null, `${src.route} deals nothing heads-up`);
      assert.ok(!src.fits('BTN:AA', 2));
    }
    at(null);
  }
  // The note names the button's chart as the nearest.
  assert.match(CHAPTER_AT.open[2], /button's, 2-2-2-7/);
  assert.match(tableLine(2), /^The book gives no charts for two players\./);
  assert.doesNotMatch(BASE_AT[2].hint, /no pre-flop charts/, 'said once, in the table line');
  assert.equal(BASE_AT[2].done, null);
  // At three only calling a raise is off, with its own line; at four and five nothing is.
  assert.deepEqual(CHAPTERS.filter((c) => chapterState(c, 3).off).map((c) => c.id), ['coldcall']);
  assert.match(OFF_LINE[3].coldcall, /^Only a blind can call a raise at three players/);
  for (const n of [4, 5, 6]) assert.deepEqual(CHAPTERS.filter((c) => chapterState(c, n).off).map((c) => c.id), []);
});

// ---- 5.2, items 2, 3 and 7: done, and the parts

let stamp = 1;
function tickStep(step) {
  if (step.kind === 'lesson') store.record('guide', 'done', step.id, true, { countsToday: false });
  else for (let i = 0; i < 20; i++) store.logAnswer([step.log], 1, (stamp += 1000));
}

test('done at a count needs only the steps on its path', () => {
  for (const n of [2, 3, 4, 5]) {
    store.resetProgress();
    for (const c of CHAPTERS) for (const step of pathOf(c, n)) tickStep(step);
    for (const c of CHAPTERS) {
      const st = chapterState(c, n);
      if (st.off) assert.equal(st.complete, false, `${c.id} at ${n}: a chapter off the path is never done`);
      else assert.equal(st.complete, true, `${c.id} at ${n}`);
      // Nothing away was touched.
      for (const s of awayOf(c, n)) if (s.kind === 'drill') assert.equal(store.logOf(s.log), null, `${s.href} at ${n}`);
    }
    assert.equal(currentChapter(n), null, `${n}: nothing left to do`);
  }
  store.resetProgress();
});

test('done at six is done at five, four, three and two, for every chapter with a path there', () => {
  store.resetProgress();
  for (const c of CHAPTERS) for (const step of fullPathOf(c)) tickStep(step);
  for (const n of COUNTS) {
    for (const c of CHAPTERS) {
      const st = chapterState(c, n);
      assert.equal(st.complete, !st.off, `${c.id} at ${n}`);
    }
  }
  store.resetProgress();
});

test('the parts of a chapter add up to its path at every count', () => {
  for (const n of COUNTS) {
    for (const c of CHAPTERS.filter((x) => x.parts)) {
      assert.equal(partsOf(c, n).reduce((sum, p) => sum + p.steps, 0), pathOf(c, n).length, `${c.id} at ${n}`);
    }
  }
  assert.deepEqual(partsOf(chapter('cbet'), 6).map((p) => p.steps), chapter('cbet').parts.map((p) => p.steps));
  assert.deepEqual(partsOf(chapter('cbet'), 2).map((p) => p.steps), [3, 3]);
});

test('what follows a lesson skips the steps that are not at your table', () => {
  const open = chapter('open');
  const first = open.lessons.find((l) => l.id === 'open-first');
  assert.equal(afterLesson(open, first, 6).route, 'open-drill/UTG');
  const four = pathOf(open, 4);
  assert.equal(afterLesson(open, first, 4).route, four[four.findIndex((s) => s.id === 'open-first') + 1].href);
  assert.notEqual(afterLesson(open, first, 4).route, 'open-drill/UTG');
  const c = chapter('cbet');
  const draws = c.lessons.find((l) => l.id === 'c-draws');
  assert.equal(afterLesson(c, draws, 6).route, c.lessons.find((l) => l.id === 'c-crowd').route);
  assert.equal(afterLesson(c, draws, 2).route, pathOf(c, 2)[pathOf(c, 2).findIndex((s) => s.id === 'c-draws') + 1].href);
});

// ---- 5.2, item 4: today's practice

test("today's practice never asks an item that does not fit, and those items keep their dates", () => {
  store.resetProgress();
  let now = new Date(2026, 0, 5, 10);
  store.setClock(() => new Date(now));
  at(null);
  // Read every lesson; meet a few items of every drill at six, the default.
  for (const c of CHAPTERS) for (const step of fullPathOf(c).filter((s) => s.kind === 'lesson')) tickStep(step);
  const met = [];
  for (const src of SOURCES) {
    const avoid = new Set();
    for (let i = 0; i < 6; i++) {
      const spot = src.fresh(null, avoid);
      if (!spot) break;
      avoid.add(keyOf(spot));
      store.record(src.topic, src.bucket, keyOf(spot), i % 3 !== 0);
      met.push([src, keyOf(spot)]);
    }
  }
  // Some items each smaller count leaves out.
  for (const [t, b, k] of [['open', 'hands', 'UTG:AKs'], ['open', 'hands', 'MP:AKs'], ['table', 'seats', '6:UTG'], ['coldcall', 'hands', 'UTG:AQs']]) {
    store.record(t, b, k, true);
    met.push([SOURCES.find((s) => s.topic === t && s.bucket === b), k]);
  }
  now = new Date(2026, 1, 20, 10);
  for (const n of COUNTS) {
    at(n);
    const due = today.dueItems();
    assert.ok(due.length > 0, `${n}: something is due`);
    for (const d of due) assert.ok(d.source.fits(d.key, n), `${n}: ${d.source.route} ${d.key} is due and fits`);
    const before = met.map(([src, key]) => JSON.stringify(store.stat(src.topic, src.bucket, key)));
    const spots = today.buildSession();
    assert.ok(spots.length > 0, `${n}: a session`);
    for (const spot of spots) {
      const src = sourceFor(spot.session.route);
      assert.ok(src.fits(keyOf(spot), n), `${n}: the session asks ${spot.session.route} ${keyOf(spot)}`);
      if (n < 6) atTable(spot, n, `${n}: session ${spot.session.route}`);
    }
    for (const m of today.missedMost(50)) assert.ok(m.source.fits(m.key, n), `${n}: missed ${m.key}`);
    // Nothing that does not fit was put off or moved.
    met.forEach(([src, key], i) => {
      if (!src.fits(key, n)) assert.equal(JSON.stringify(store.stat(src.topic, src.bucket, key)), before[i], `${n}: ${src.route} ${key} waits as it was`);
    });
  }
  at(4);
  const keys = today.dueItems().map((d) => `${d.source.topic}/${d.key}`);
  assert.ok(!keys.includes('open/UTG:AKs') && !keys.includes('open/MP:AKs') && !keys.includes('table/6:UTG') && !keys.includes('coldcall/UTG:AQs'));
  at(null);
  const six = today.dueItems().map((d) => `${d.source.topic}/${d.key}`);
  assert.ok(six.includes('open/UTG:AKs') && six.includes('table/6:UTG'), 'at six they are due again');
  store.setClock(null);
  store.resetProgress();
});

// ---- 5.2, item 5: Quick facts

test('Quick facts asked at a count are untagged or about a seat there, from a chapter on the path', () => {
  for (const n of COUNTS) {
    for (const f of ALL_FACTS.filter((x) => factFits(x, n))) {
      assert.ok(!f.seats || f.seats.some((s) => seated(n).includes(s)), `${f.topic}/${f.id} at ${n}`);
      assert.ok(P.chapterOn(f.topic, n), `${f.topic}/${f.id} at ${n}`);
    }
  }
  assert.equal(ALL_FACTS.filter((f) => factFits(f, 6)).length, ALL_FACTS.length, 'at six every fact is asked');
  for (const f of ALL_FACTS.filter((x) => x.seats)) for (const s of f.seats) assert.ok(seated(6).includes(s), `${f.topic}/${f.id}: ${s}`);
  const fact = (topic, id) => ALL_FACTS.find((f) => f.topic === topic && f.id === id);
  assert.ok(!factFits(fact('open', 'code-utg'), 5));
  assert.ok(factFits(fact('open', 'code-btn'), 3));
  assert.ok(!factFits(fact('open', 'code-btn'), 2), 'heads-up the pre-flop facts wait with their chapter');
  assert.ok(ALL_FACTS.filter((f) => factFits(f, 2)).every((f) => ['table', 'maths', 'flop', 'cbet'].includes(f.topic)));
});

// ---- 5.2, item 6: cheat sheets (the rows, tabs and charts they draw)

const SEAT = /^(UTG|MP|CO|BTN|SB|BB)$/;
const namedIn = (label) => String(label).split(/[\s,]+/).filter((w) => SEAT.test(w));

test('cheat sheets at a count show only raisers and seats that sit there', () => {
  for (const n of [3, 4, 5]) {
    for (const block of threebetData.CHEAT_FIRST) {
      if (!Array.isArray(block.rows)) continue;
      for (const row of P.rowsAt(block.rows, n)) for (const s of namedIn(row[0])) assert.ok(seated(n).includes(s), `3-bet sheet at ${n}: ${row[0]}`);
    }
    for (const row of P.rowsAt(squeezeData.CHEAT[1].rows, n)) for (const s of namedIn(row[0])) assert.ok(seated(n).includes(s), `squeeze sheet at ${n}: ${row[0]}`);
    for (const c of [...threebet.STUDY_CHARTS, ...squeeze.STUDY_CHARTS]) {
      const name = P.labelAt(c.name, n);
      if (name) for (const s of namedIn(name)) assert.ok(seated(n).includes(s), `${c.name} at ${n}`);
    }
    // The opening tabs: the seats there.
    assert.ok(POSITIONS.filter((p) => P.seatAt(p.id, n)).every((p) => seated(n).includes(p.id)), `opening tabs at ${n}`);
    // The calling charts: only raisers someone there can call.
    for (const c of coldcall.CHARTS.filter((x) => coldcall.callAt(x.id, n))) assert.ok(seated(n).includes(c.id));
  }
  void blindsData;
  assert.equal(P.labelAt('CO or BTN raises', 3), 'BTN raises');
  assert.equal(P.labelAt('UTG raises', 5), null);
  assert.equal(P.labelAt('CO or BTN raises', 6), 'CO or BTN raises');
  assert.deepEqual(coldcall.CHARTS.filter((x) => coldcall.callAt(x.id, 5)).map((c) => c.id), ['MP', 'CO']);
  assert.deepEqual(coldcall.CHARTS.filter((x) => coldcall.callAt(x.id, 4)).map((c) => c.id), ['CO']);
  assert.deepEqual(coldcall.CHARTS.filter((x) => coldcall.callAt(x.id, 3)).map((c) => c.id), []);
  // At six every row is shown.
  for (const block of threebetData.CHEAT_FIRST) if (Array.isArray(block.rows)) assert.deepEqual(P.rowsAt(block.rows, 6), block.rows);
});

// ---- 5.2, item 8: lessons are the same at every count

test('lessons are the same at every count but for a one-line note; no seat is renamed', () => {
  const COUNT_KEYS = ['2', '3', '4', '5'];
  const steps = LESSONS.flatMap((l) => l.steps.map((s) => ({ l, s })));
  for (const l of LESSONS) for (const k of Object.keys(l.notes || {})) assert.ok(COUNT_KEYS.includes(k), `${l.id}: a note at ${k}`);
  for (const { l, s } of steps) for (const k of Object.keys(s.notes || {})) assert.ok(COUNT_KEYS.includes(k), `${l.id}: a step note at ${k}`);
  // The only words that change by count are these, and every one is plain.
  const notes = [
    ...LESSONS.flatMap((l) => Object.values(l.notes || {})), ...steps.flatMap(({ s }) => Object.values(s.notes || {})),
    ...Object.values(TABLE_LINES), ...Object.values(CHAPTER_AT).flatMap(Object.values), ...Object.values(OFF_LINE).flatMap(Object.values),
    ...Object.values(BASE_AT).flatMap((b) => [b.hint, b.done]).filter(Boolean), ...Object.values(P.SHEET_LINES), SB_RAISE_GAP,
  ];
  for (const text of notes) {
    assert.equal(typeof text, 'string');
    assert.doesNotMatch(text, /[—!]/, text);
    assert.doesNotMatch(text, /\bseat [1-6]\b|first seat/i, `no seat is named by its place: ${text}`);
  }
  assert.equal(tableLine(6), ANY_TABLE);
  for (const n of [2, 3, 4, 5]) assert.notEqual(tableLine(n), ANY_TABLE);
  // The notes the design names.
  const lesson = (id) => LESSONS.find((l) => l.id === id);
  assert.match(lesson('open-first').notes[4], /method/);
  assert.match(lesson('open-co').notes[3], /small blind uses this chart/);
  assert.match(lesson('call-gap').notes[5], /^Middle position and cutoff raise/);
  assert.match(lesson('call-gap').notes[4], /button calls/);
  assert.match(lesson('bl-defend').notes[3], /^No chart for a small-blind raise/);
  assert.doesNotMatch(lesson('c-crowd').notes[3], /three-caller/);
  assert.ok(lesson('c-crowd').notes[2]);
  // A lesson's note sits on its row of the chapter page: one short line at 320 wide.
  for (const l of LESSONS) for (const text of Object.values(l.notes || {})) assert.ok(text.length <= 34, `${l.id}: "${text}" is one short line`);
  assert.equal(lesson('open-btn').notes, undefined, 'a lesson about a seat that is there has no note');
});

// ---- At six nothing changes

test('at six (the default) every source fits what it deals, nothing is away and every deck is whole', () => {
  at(null);
  for (const src of SOURCES) {
    const avoid = new Set();
    for (let i = 0; i < 5; i++) {
      const spot = src.fresh(null, avoid);
      if (!spot) break;
      avoid.add(keyOf(spot));
      assert.ok(src.fits(keyOf(spot)), `${src.route} ${keyOf(spot)}`);
    }
  }
  for (const c of CHAPTERS) assert.equal(chapterState(c).off, undefined);
  assert.equal(P.optionsAt('open', [{ value: 'ALL' }, { value: 'UTG' }]).length, 2);
  assert.equal(P.deckAt('squeeze', squeezeData.SPOTS), squeezeData.SPOTS);
  assert.equal(P.spotAtTable(squeezeData.SPOTS[0]), squeezeData.SPOTS[0], 'a written hand is dealt as written');
});

// ---- Review 17: the MUST fixes

const { starting } = await import('../js/home.js');
const { chapterSub } = await import('../js/trends.js');
const { lessonEnd } = await import('../js/chapters.js');

test('review 17, 1: a lesson whose own drill is not at your table ends on Done; at six nothing changes', () => {
  for (const n of COUNTS) {
    at(n);
    for (const c of CHAPTERS) {
      for (const l of c.lessons) {
        const end = lessonEnd(c, l, n);
        const after = afterLesson(c, l, n);
        if (n === 6) {
          assert.deepEqual(end, after && after.kind === 'drill' ? { route: after.route, label: after.title } : null, `${l.id} at six`);
          continue;
        }
        if (end) assert.equal(stepAt(c, fullPathOf(c).find((s) => s.href === end.route), n), 'on', `${l.id} at ${n}: the button leads to a step on your path`);
        if (end === null && l.practice) {
          const own = fullPathOf(c).find((s) => s.kind === 'drill' && s.route === l.practice.route && (s.filter || null) === ((l.practice.params && l.practice.params.filter) || null));
          assert.notEqual(stepAt(c, own || {}, n), 'off', `${l.id} at ${n}: its own drill is at your table`);
        }
      }
    }
  }
  at(4);
  const open = chapter('open');
  for (const id of ['open-first', 'open-chart', 'open-mp']) assert.equal(lessonEnd(open, open.lessons.find((l) => l.id === id)), false, `${id} at four`);
  assert.equal(lessonEnd(chapter('coldcall'), chapter('coldcall').lessons.find((l) => l.id === 'call-gap')), false, 'call-gap at four');
  at(null);
});

test('review 17, 4: Home promises the questions today\'s practice gives, at every count, for a learner on chapter 1', () => {
  for (const n of COUNTS) {
    store.resetProgress();
    at(n === 6 ? null : n);
    store.record('guide', 'done', 'table-seats', true, { countsToday: false });
    const p = today.plan();
    assert.equal(p.total, today.buildSession().length, `${n} players`);
    if (n < 6) assert.equal(p.total, n, `${n} players: one question a seat`);
  }
  at(null);
  assert.equal(sourceFor('seats').most, undefined, 'at six the seats drill is endless, as before');
  store.resetProgress();
});

test('review 17, 5: after a count change no hand dealt for the old table is served', () => {
  store.resetProgress();
  for (const route of ['limp-drill', 'bl-defend', 'sq-drill', 'tb-charts', 'open-drill']) {
    const src = sourceFor(route);
    at(null);
    const avoid = new Set();
    const keys = [];
    for (let i = 0; i < 30; i++) { const spot = src.fresh(null, avoid); if (!spot) break; avoid.add(keyOf(spot)); keys.push(keyOf(spot)); }
    src.prime(keys);
    for (const n of [4, 3]) {
      at(n);
      for (const key of keys.filter((k) => src.fits(k, n))) {
        const spot = src.find(key);
        if (spot) atTable(spot, n, `${route} ${key} after a change to ${n}`);
      }
    }
  }
  at(null);
});

test('review 17, 6: the Start card shows only while Lesson 1 is unread', () => {
  store.resetProgress();
  at(3);
  assert.equal(today.plan().kind, 'start');
  assert.equal(starting(today.plan()), true, 'a new learner starts with Lesson 1');
  // Chapter 1 done at six: its seat questions were met at tables of six, five and four.
  at(null);
  store.record('guide', 'done', 'table-seats', true, { countsToday: false });
  for (const key of ['6:CO', '5:BTN', '4:SB']) store.record('table', 'seats', key, true);
  for (const n of [3, 2]) {
    at(n);
    assert.equal(starting(today.plan()), false, `${n} players: past Lesson 1, no Start card`);
  }
  at(null);
  store.resetProgress();
});

test('review 17, 7: Progress names a chapter off your path instead of "0 of 0 steps ticked"', () => {
  store.resetProgress();
  for (const c of CHAPTERS) for (const step of fullPathOf(c)) tickStep(step);
  for (const n of [3, 2]) {
    at(n);
    for (const c of CHAPTERS) {
      const sub = chapterSub(chapterState(c, n), 0);
      assert.doesNotMatch(sub, /0 of 0/, `${c.id} at ${n}`);
      if (chapterState(c, n).off) assert.equal(sub, `Not at a table of ${n}`, `${c.id} at ${n}`);
    }
  }
  at(null);
  assert.equal(chapterSub(chapterState(chapter('coldcall')), 0), 'Every step ticked', 'at six as before');
  store.resetProgress();
});
