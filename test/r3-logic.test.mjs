// Round 3, workstream X: "Play hands". The one answer function agrees with
// every chapter engine, nothing untaught is dealt, the mix keeps its bounds,
// and the feedback names the mistake and the lesson.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };

const store = await import('../js/store.js');
const { readSpot, bb, PLAYER_TYPES, SEATS_BY_COUNT } = await import('../js/table.js');
const { inRange, OPEN_SIZE_BB } = await import('../js/ranges.js');
const { advise, asHand, WRITTEN, plainPlay, factOf, SIZE_QUESTION } = await import('../js/advise.js');
const { SOURCES, KINDS, sourceFor } = await import('../js/sources.js');
const today = await import('../js/today.js');
const deal = await import('../js/deal.js');
const { kindsReady, chaptersReady, planRound, dealHand, sharesOf, mostOf, oweAnother, markOf, openingOf, followOf, MOST } = deal;
const play = await import('../js/play.js');
const { CHAPTERS } = await import('../js/chapters.js');
const opp = await import('../js/opponents.js');
const { threeBetSize, fourBetSize } = await import('../js/sizing.js');
const preflop = await import('../js/preflop/model.js');
const coldcall = await import('../js/coldcall/model.js');
const limp = await import('../js/limp/model.js');
const squeeze = await import('../js/squeeze/model.js');
const blinds = await import('../js/blinds/model.js');

const LESSONS = CHAPTERS.flatMap((c) => c.lessons.map((l) => l.id));
const all = () => true;
const sorted = (list) => [...list].sort();
const plays = (ids) => sorted(ids.map(plainPlay));
const sizeOf = (size) => (size ? size.options.find((o) => o.id === size.correct).label : null);
const tableOf = ({ players, hero, action, reads, notes, stacks, stats, sizeBase }) => {
  const t = { players: players || 6, hero, action: action || [] };
  for (const [k, v] of Object.entries({ reads, notes, stacks, stats, sizeBase })) if (v) t[k] = v;
  return t;
};

/** Plays whole rounds and hands back every hand dealt. */
function rounds(n, done, focus = 'ALL', each = null) {
  const ids = kindsReady(done, focus).map((k) => k.id);
  const hands = [];
  for (let r = 0; r < n; r++) {
    const round = { i: 0, total: 12, recent: [], plan: planRound(12, ids) };
    const dealt = [];
    for (let i = 0; i < 12; i++) {
      const hand = dealHand(round, ids, done);
      assert.ok(hand, 'a hand is dealt');
      dealt.push(hand);
      round.recent.push(hand.key);
      if (round.recent.length > 6) round.recent.shift();
      round.i += 1;
    }
    if (each) each(dealt, round);
    hands.push(...dealt);
  }
  return hands;
}

// ---- One answer function

test("the answer function gives each chapter drill's own play, size and item key", () => {
  const round = () => ({ recent: [], i: 0 });
  const drills = {
    steal: () => blinds.nextStealSpot(round()),
    defend: () => blinds.nextDefendSpot(round()),
    limp: () => limp.nextLimpSpot(round()),
    squeeze: () => squeeze.nextSqueezeSpot(round()),
    call: () => coldcall.nextCallSpot(() => 'ALL', { sim: true })(round()),
    sets: () => coldcall.nextSetSum('enough'),
  };
  for (const [name, next] of Object.entries(drills)) {
    for (let i = 0; i < 1500; i++) {
      const spot = next();
      const got = advise(tableOf(spot));
      const at = `${name} ${JSON.stringify(tableOf(spot))}`;
      assert.ok(got, at);
      assert.deepEqual(plays(got.correct), plays(spot.correct), at);
      // A drill that asks no size for its raise (none do today) would have nothing to compare.
      if (spot.size) assert.equal(got.sizeBb, sizeOf(spot.size), at);
      // The same practice item, so an answer here moves the same schedule. A steal with
      // no read on the blinds is an opening hand, kept under the opening ranges.
      if (got.topic === spot.topic) {
        assert.equal(got.bucket, spot.bucket, at);
        assert.equal(got.key, spot.key, at);
        assert.equal(got.why, spot.why, at);
      } else {
        assert.equal(`${name}>${got.kind}`, 'steal>open', at);
      }
    }
  }
  // Opening: every seat and every hand against the ranges themselves.
  for (const n of [4, 5, 6]) {
    for (const seat of SEATS_BY_COUNT[n].filter((s) => s !== 'BB')) {
      for (const hand of ['AA', '72o', 'KJo', 'T9s', 'A5s', '55', 'Q9s', 'K9o', 'A2o', '86s', '22', 'JTo']) {
        const got = advise({ players: n, hero: { seat, hand }, action: [] });
        assert.equal(got.kind, 'open');
        assert.equal(got.play, inRange(seat, hand) ? 'raise' : 'fold', `${seat} ${hand}`);
        assert.equal(got.key, `${seat}:${hand}`);
        assert.equal(got.sizeBb, inRange(seat, hand) ? bb(OPEN_SIZE_BB) : null);
      }
    }
  }
});

test('a written hand is answered by the book, under its own id', () => {
  assert.ok(WRITTEN.size >= 60);
  const sizers = { '3bet': threeBetSize, '4bet': fourBetSize };
  for (const [id, { spot, deck }] of WRITTEN) {
    const got = advise({ ...tableOf(spot), id });
    assert.deepEqual(got.correct, spot.correct, id);
    assert.equal(got.key, id);
    assert.equal(got.why, spot.why);
    assert.equal(got.topic, deck.topic);
    assert.ok(sourceFor({ threebet: 'tb-spots', coldcall: deck.bucket === 'sets' ? 'call-sets' : 'call-spots', limp: 'limp-spots', squeeze: 'sq-spots', blinds: 'bl-spots' }[deck.topic]).find(id), `${id} is an item of its chapter's drill`);
    for (const [play, sizer] of Object.entries(sizers)) {
      if (spot.correct.includes(play)) assert.equal(got.sizeBb, sizeOf(sizer(spot)), id);
    }
  }
  // "They 3-bet you" and "they 4-bet you" are the chapter's worked hands: found by the table alone.
  for (const [id, { spot }] of WRITTEN) {
    if (readSpot(spot).level < 3) continue;
    const got = advise(tableOf(spot));
    assert.ok(got, `${id} is found from its table`);
    assert.deepEqual(got.correct, WRITTEN.get(got.key).spot.correct);
    assert.equal(got.topic, 'threebet');
  }
});

test("for a large sample of dealt hands, the play and the size are the chapter engine's", () => {
  const engine = {
    open: (t) => ({ correct: [inRange(t.hero.seat, t.hero.hand) ? 'raise' : 'fold'], size: inRange(t.hero.seat, t.hero.hand) ? bb(OPEN_SIZE_BB) : null }),
    steal: (t) => { const a = blinds.adviseSteal(t); return { correct: a.correct, size: a.correct.includes('open') ? sizeOf(blinds.stealSizeFor(t, a)) : null }; },
    defend: (t) => { const a = blinds.adviseDefend(t); return { correct: a.correct, size: a.correct.includes('3bet') ? sizeOf(threeBetSize(t)) : null }; },
    limp: (t) => { const a = limp.adviseLimped(t); return { correct: a.correct, size: a.correct.includes('iso') ? sizeOf(limp.sizeFor(t)) : null }; },
    squeeze: (t) => { const a = squeeze.adviseSqueeze(t); return { correct: a.correct, size: a.correct.includes('3bet') ? sizeOf(threeBetSize(t)) : null }; },
    raised: (t) => { const a = coldcall.adviseCall(t, readSpot(t), { sim: true }); return { correct: a.correct, size: a.correct.includes('3bet') ? sizeOf(threeBetSize(t)) : null }; },
  };
  const seen = {};
  for (const hand of rounds(350, all)) {
    seen[hand.kind] = (seen[hand.kind] || 0) + 1;
    const at = `${hand.kind} ${JSON.stringify(tableOf(hand))}`;
    const want = hand.id
      ? { correct: WRITTEN.get(hand.id).spot.correct, size: sizeOf(advise({ ...tableOf(hand), id: hand.id }).size) }
      : engine[hand.kind](tableOf(hand));
    assert.deepEqual(plays(hand.correct), plays(want.correct), at);
    assert.equal(sizeOf(hand.size), want.size, at);
    // The row adds plays the chapter does not offer; they are never right.
    for (const id of hand.added) assert.ok(!hand.correct.includes(id), at);
  }
  for (const kind of KINDS) assert.ok(seen[kind.id] > 30, `${kind.id} was dealt ${seen[kind.id] || 0} times`);
});

// ---- One registry

test("today's practice and Play hands deal from one list of sources", () => {
  for (const kind of KINDS) {
    const src = sourceFor(kind.drill);
    assert.ok(src && SOURCES.includes(src), kind.id);
    assert.ok(src.sim, `${kind.drill} can be dealt at the mixed table`);
    assert.equal(today.sourceFor(kind.drill), src, "today's practice uses the same object");
  }
  // Every item Play hands records belongs to a drill today's practice deals from: a written hand
  // is on its list, and an obvious hand (made for the mixed table) is recorded only once its drill has dealt it.
  for (const hand of rounds(120, all)) {
    const route = { 'open/hands': 'open-drill', 'blinds/steal': 'bl-steal', 'blinds/defend': 'bl-defend', 'limp/hands': 'limp-drill', 'coldcall/hands': 'call-drill', 'coldcall/sets': 'call-sets', 'squeeze/hands': 'sq-drill', 'threebet/spots': 'tb-spots', 'coldcall/spots': 'call-spots', 'limp/spots': 'limp-spots', 'squeeze/spots': 'sq-spots', 'blinds/spots': 'bl-spots' }[`${hand.topic}/${hand.bucket}`];
    assert.ok(route, `${hand.topic}/${hand.bucket}`);
    const src = sourceFor(route);
    assert.equal(src.topic, hand.topic);
    assert.equal(src.bucket, hand.bucket);
    if (hand.id) assert.ok(src.find(hand.key), `${route} ${hand.key}`);
    assert.equal(!!hand.easy, hand.mode !== 'edge');
  }
});

test('one opponent model: the table and the engines read the same types', () => {
  assert.equal(PLAYER_TYPES, opp.OPPONENTS);
  const phrases = new Set(['no read', 'opens few hands', 'opens many hands', 'folds a lot', 'calls a lot', 'raises a lot']);
  for (const [id, t] of Object.entries(opp.OPPONENTS)) {
    assert.ok(phrases.has(t.phrase), `${id}: ${t.phrase}`);
    // The sentence under the table opens with the fixed phrase.
    assert.ok(t.text.toLowerCase().startsWith(t.phrase), `${id}: ${t.text}`);
  }
  assert.deepEqual(sorted(opp.typesWhere((t) => t.opens === 'many')), ['lag', 'maniac', 'rec']);
  assert.equal(opp.againstSteal('nit'), 'folds');
  assert.equal(opp.againstSteal('station'), 'calls');
  assert.equal(opp.againstSteal('aggro3b'), '3bets');
  assert.equal(opp.behindThreat('isoraiser'), 'raises-limpers');
  assert.equal(opp.limperType('unknown', [15, 3]), 'weaktight');
  assert.equal(opp.limperType('unknown', [45, 3]), 'station');
  assert.equal(opp.limperType('unknown', [28, 3]), null);
  assert.equal(opp.describeType('station'), 'calls a lot (Station)');
});

// ---- Only what has been taught

const STATES = {
  'the first lesson': ['open-first'],
  'two seats, no table lesson': ['open-first', 'open-chart', 'open-mp'],
  'opening done': ['table-seats', 'open-first', 'open-chart', 'open-mp', 'open-co', 'open-btn', 'open-sb'],
  '3-betting begun': ['table-seats', 'open-first', 'open-chart', 'open-mp', 'open-co', 'open-btn', 'open-sb', 'tb-threebet', 'tb-reads'],
  'facing a 3-bet, no 4-bets': ['table-seats', 'open-first', 'open-btn', 'tb-threebet', 'tb-reads', 'tb-facing'],
  'calling, first lesson': ['open-first', 'tb-threebet', 'call-gap'],
  'limpers, first lesson only': ['limp-raise'],
  'limpers, two lessons': ['table-seats', 'limp-raise', 'limp-behind'],
  'the squeeze without over-calling': ['tb-threebet', 'sq-squeeze', 'sq-size'],
  'the button steal only': ['open-btn', 'bl-who'],
  'all but the last lessons': LESSONS.filter((id) => !['tb-fourbet', 'call-setmine', 'limp-reads', 'sq-overcall', 'bl-defend', 'bl-steal'].includes(id)),
  everything: LESSONS,
};
const OPEN_LESSON = { UTG: 'open-first', MP: 'open-mp', CO: 'open-co', BTN: 'open-btn', SB: 'open-sb' };

test('nothing untaught is dealt, whatever has been learned', () => {
  for (const id of Object.values(STATES).flat()) assert.ok(LESSONS.includes(id), `${id} is a lesson`);
  assert.deepEqual(kindsReady(() => false), []);
  assert.deepEqual(chaptersReady(() => false), []);
  for (const [name, list] of Object.entries(STATES)) {
    const done = (id) => list.includes(id);
    const ready = kindsReady(done).map((k) => k.id);
    assert.ok(ready.length, `${name}: something to deal`);
    for (const hand of rounds(40, done)) {
      const at = `${name}: ${hand.kind} ${JSON.stringify(tableOf(hand))}`;
      assert.ok(ready.includes(hand.kind), at);
      for (const need of hand.source.needs) assert.ok(done(need), `${at} needs ${need}`);
      for (const lesson of hand.source.lessons.slice(0, 1)) assert.ok(LESSONS.includes(lesson), at);
      // Short tables belong to chapter 1.
      if (!done('table-seats')) assert.equal(hand.players || 6, 6, at);
      const info = readSpot(hand);
      if (hand.kind === 'open') assert.ok(done(OPEN_LESSON[hand.hero.seat]), at);
      if (info.level === 2 && !hand.id) assert.ok(done('tb-threebet'), `${at}: a 3-bet is on the row`);
      if (info.level >= 3) assert.ok(done('tb-facing'), at);
      if (info.level >= 4) assert.ok(done('tb-fourbet'), at);
      if (hand.stacks || hand.hero.stack) assert.ok(done('call-setmine') || done('limp-reads') || hand.id, at);
      if (info.limpers.length && (hand.stats || Object.keys(hand.reads || {}).some((s) => info.limpers.includes(s)))) assert.ok(done('limp-reads'), at);
      // A read that changes nothing waits for the lesson that introduces reads.
      if (hand.idle) assert.ok(done('tb-reads'), at);
      // The lesson named under the feedback is one the learner has done.
      const src = play.sourceOf(hand, done);
      assert.ok(src && src.route.startsWith('learn-') && done(src.route.slice(6)), `${at}: ${src && src.route}`);
    }
  }
});

test('a focus deals one chapter only, and only a learned one', () => {
  const done = (id) => STATES['3-betting begun'].includes(id);
  assert.deepEqual(chaptersReady(done).map((c) => c.id), ['open']);
  assert.deepEqual(chaptersReady(all).map((c) => c.id), ['open', 'threebet', 'coldcall', 'limp', 'squeeze', 'blinds']);
  for (const chapter of chaptersReady(all)) {
    for (const hand of rounds(8, all, chapter.id)) assert.equal(hand.source.chapter, chapter.id, `${chapter.id} dealt ${hand.kind}`);
  }
});

// ---- One row, one question

test('every hand asks the same question with the same row', () => {
  const rank = (id) => (id === 'fold' ? 0 : ['check', 'call', 'limp'].includes(plainPlay(id)) ? 1 : 2);
  for (const hand of rounds(150, all)) {
    const at = `${hand.kind} ${hand.options}`;
    assert.equal(hand.question, 'Your move.');
    assert.equal(hand.options[0], 'fold', at);
    assert.ok(hand.options.length === 2 || hand.options.length === 3, at);
    assert.deepEqual(hand.options.map(rank), hand.options.length === 3 ? [0, 1, 2] : [0, 2], at);
    const raise = hand.options[hand.options.length - 1];
    // Every raise reads "Raise", whatever its chapter calls it (all-in is its own play).
    if (raise !== 'jam') assert.equal(hand.labels[raise], 'Raise', at);
    // A raise that is right always leads to its size, asked in the same words.
    if (hand.correct.includes(raise) && raise !== 'jam') {
      assert.ok(hand.size && hand.size.when === raise, `${at}: no size step`);
      assert.equal(hand.size.question, SIZE_QUESTION);
    }
    for (const [id, leak] of Object.entries(hand.leaks)) assert.ok(!hand.correct.includes(id) || leak === undefined, at);
    // A round must survive a reload: nothing on a hand but data (a written hand's `explain` is rebuilt).
    const clone = JSON.parse(JSON.stringify({ ...hand, lens: null }));
    assert.deepEqual(clone.correct, hand.correct);
  }
});

// ---- The mix

test('a round holds no hand twice, a quarter plain folds, and no kind over its bound', () => {
  let folds = 0;
  let borderline = 0;
  let total = 0;
  const seats = {};
  rounds(150, all, 'ALL', (dealt, round) => {
    assert.equal(new Set(dealt.map(markOf)).size, dealt.length, 'a hand came up twice');
    const count = {};
    for (const s of round.plan) count[s.kind] = (count[s.kind] || 0) + 1;
    for (const [kind, n] of Object.entries(count)) assert.ok(n <= mostOf(12, 8), `${kind}: ${n} of 12`);
    assert.equal(round.plan.filter((s) => s.mode === 'fold').length, 3);
    assert.equal(round.plan.filter((s) => s.mode === 'clear').length, 2);
    for (const h of dealt) {
      total += 1;
      if (h.correct.every((id) => id === 'fold')) folds += 1;
      if (h.mode === 'edge') borderline += 1;
      seats[h.hero.seat] = (seats[h.hero.seat] || 0) + 1;
    }
  });
  assert.ok(folds / total >= 0.25, `${folds} folds in ${total}`);
  assert.ok(borderline / total >= 0.5, `${borderline} hands from the drills in ${total}`);
  // Every seat is played, and none takes over the table.
  for (const seat of SEATS_BY_COUNT[6]) assert.ok(seats[seat] / total > 0.03 && seats[seat] / total < 0.35, `${seat}: ${seats[seat]} of ${total}`);
  // With opening alone, the hero moves round the learned seats evenly.
  const open = {};
  const done = (id) => STATES['opening done'].includes(id);
  const hands = rounds(60, done);
  for (const h of hands) open[h.hero.seat] = (open[h.hero.seat] || 0) + 1;
  for (const seat of ['UTG', 'MP', 'CO', 'BTN', 'SB']) assert.ok(Math.abs(open[seat] / hands.length - 0.2) < 0.05, `${seat}: ${open[seat]}`);
});

test('kinds missed more are dealt more, within bounds', () => {
  const ids = KINDS.map((k) => k.id);
  const sum = KINDS.reduce((a, k) => a + k.weight, 0);
  const fair = Object.fromEntries(KINDS.map((k) => [k.id, k.weight / sum]));
  const even = sharesOf(ids);
  for (const id of ids) assert.ok(Math.abs(even[id] - fair[id]) < 1e-9);
  for (const rates of [{ open: 1 }, { fourbet: 1 }, { open: 1, limp: 1, raised: 1 }, Object.fromEntries(ids.map((id) => [id, id === 'squeeze' ? 0 : 1]))]) {
    const share = sharesOf(ids, rates);
    assert.ok(Math.abs(Object.values(share).reduce((a, b) => a + b, 0) - 1) < 1e-9);
    for (const id of ids) {
      assert.ok(share[id] <= MOST + 1e-9, `${id} ${share[id]}`);
      assert.ok(share[id] >= fair[id] / 2 - 1e-9, `${id} ${share[id]} is under half of ${fair[id]}`);
    }
  }
  assert.ok(sharesOf(ids, { open: 1 }).open > fair.open);
  // Three kinds, one always missed: it is held at the bound.
  const three = sharesOf(['open', 'limp', 'raised'], { open: 1 });
  assert.ok(three.open > 1 / 3 && three.open <= MOST + 1e-9);
  // With one or two kinds there is nothing to bound.
  assert.equal(sharesOf(['open']).open, 1);
  for (let i = 0; i < 200; i++) {
    const plan = planRound(12, ids, { rates: { open: 1, limp: 1 }, first: ['fourbet', 'squeeze'] });
    assert.equal(plan.length, 12);
    assert.deepEqual(plan.slice(0, 2).map((s) => s.kind), ['fourbet', 'squeeze'], 'the kinds missed last round lead the next');
    for (const id of ids) assert.ok(plan.filter((s) => s.kind === id).length <= mostOf(12, ids.length), id);
  }
});

test('a miss is followed by another hand of its kind, not by the same cards', () => {
  const ids = KINDS.map((k) => k.id);
  let near = 0;
  let owed = 0;
  for (let r = 0; r < 150; r++) {
    const round = { i: 0, total: 12, recent: [], plan: planRound(12, ids) };
    const missed = dealHand(round, ids, all);
    round.i = 1;
    if (!oweAnother(round, missed)) continue;
    owed += 1;
    const at = round.plan.findIndex((s) => s.owed);
    assert.ok(at >= 2, 'not the very next hand');
    assert.equal(round.plan[at].kind, missed.kind);
    for (; round.i < at; round.i += 1) dealHand(round, ids, all);
    const next = dealHand(round, ids, all);
    assert.equal(next.kind, missed.kind);
    assert.notEqual(markOf(next), markOf(missed));
    if (next.hero.seat === missed.hero.seat) near += 1;
  }
  assert.ok(owed > 120);
  assert.ok(near / owed > 0.6, `${near} of ${owed} in the same seat`);
});

// ---- Recording

test('a hand first met at the mixed table does not use up the new items of the day', () => {
  const before = store.newToday();
  store.record('open', 'hands', 'CO:K9s', true, { fresh: false });
  assert.equal(store.newToday(), before);
  assert.equal(store.stat('open', 'hands', 'CO:K9s').n, 1, 'the answer itself is recorded, under the drill\'s key');
  store.record('open', 'hands', 'CO:KTs', true);
  assert.equal(store.newToday(), before + 1);
  // Play hands keeps its own history: a chapter's ticks are moved by its drills alone.
  for (const chapter of CHAPTERS) for (const drill of chapter.drills) assert.ok(!drill.log.startsWith('sim/'));
});

// ---- Feedback

test('the feedback names the mistake made and the lesson that teaches the hand', () => {
  const lines = new Set();
  for (const hand of rounds(120, all)) {
    for (const id of hand.options.filter((o) => !hand.correct.includes(o))) {
      const line = play.mistakeLine(hand, id);
      assert.ok(line, `${hand.kind}: ${id} for ${hand.correct}`);
      assert.ok(!/[!—]/.test(line));
      lines.add(line);
    }
    assert.ok(hand.fact && hand.why.includes(hand.fact.split('. ')[0]), `${hand.kind}: ${hand.fact}`);
    assert.ok(hand.fact.length <= 200, hand.fact);
    const src = play.sourceOf(hand, all);
    const [chapter, lesson] = src.label.split(': ');
    const ch = CHAPTERS.find((c) => c.title === chapter);
    assert.ok(ch && ch.id === hand.source.chapter && ch.lessons.some((l) => l.title === lesson && l.route === src.route), src.label);
  }
  // Folding a hand that plays, playing one that folds, calling where the book raises, raising where it calls.
  for (const want of ['You folded a hand that is strong enough to raise here.', 'You raised a hand that folds here.', 'You called with a hand that folds here.', 'Calling is too passive here: the book raises this hand.', 'You raised a hand that only calls here.', 'You folded a hand that is good enough to call here.']) {
    assert.ok(lines.has(want), want);
  }
});

test('a detail that did not change the play is said to be so, and only then', () => {
  let idle = 0;
  let reads = 0;
  let stacks = 0;
  for (const hand of rounds(200, all)) {
    const aside = play.asideOf(hand);
    if (hand.idle) {
      idle += 1;
      assert.equal(aside, `The read on ${hand.idle} did not matter: ${hand.idle} had folded.`);
      // The same table without it is the same hand.
      const bare = { ...tableOf(hand), reads: { ...hand.reads } };
      delete bare.reads[hand.idle];
      assert.deepEqual(advise(bare).correct, hand.correct);
      assert.equal(advise(bare).key, hand.key);
    } else if (aside && /read/.test(aside)) {
      reads += 1;
      const bare = tableOf(hand);
      delete bare.reads; delete bare.notes; delete bare.stats;
      assert.deepEqual(plays(advise(bare).correct), plays(hand.correct));
    } else if (aside) {
      stacks += 1;
      assert.equal(aside, 'The stacks did not change the play.');
    }
  }
  assert.ok(idle > 20 && reads > 20 && stacks > 5, `${idle} ${reads} ${stacks}`);
  // A read that decides the hand gets no such clause.
  const spot = { players: 6, hero: { seat: 'BTN', hand: 'J9o' }, action: [], reads: { SB: 'nit', BB: 'nit' } };
  const tight = advise(spot);
  const loose = advise({ ...spot, reads: { SB: 'station', BB: 'station' } });
  assert.notDeepEqual(tight.correct, loose.correct, 'the blinds decide this steal');
  assert.equal(play.asideOf(asHand(spot)), null);
  assert.equal(factOf('KK is ahead. It 4-bets.'), 'KK is ahead.');
});

// ---- The hand goes on

test('a raise that is re-raised is one hand with two decisions, each its own item', () => {
  let chains = 0;
  for (const [id, { spot }] of WRITTEN) {
    const first = openingOf({ id }, all);
    if (!first) continue;
    chains += 1;
    assert.equal(readSpot(spot).level, 3);
    assert.deepEqual(first.action, []);
    assert.deepEqual(first.hero, spot.hero);
    assert.ok(['open', 'steal'].includes(first.kind));
    // The first decision is the opening rule's, and its raise is the one the written hand shows.
    assert.equal(advise(tableOf(first)).play, 'raise');
    assert.equal(sizeOf(first.size), bb(spot.action[0][2]));
    const next = followOf(first);
    assert.equal(next.key, id);
    assert.equal(next.topic, 'threebet');
    assert.notEqual(`${first.topic}/${first.key}`, `${next.topic}/${next.key}`);
    assert.deepEqual(next.hero, first.hero);
    assert.equal(next.players || 6, first.players || 6);
    assert.equal(openingOf({ id }, (lesson) => lesson !== 'open-co' && lesson !== 'open-btn' && lesson !== 'bl-who'), null, 'not before the raise itself is taught');
  }
  assert.ok(chains >= 6, `${chains} hands can go on`);
  assert.equal(followOf({ kind: 'open' }), null);
  const started = rounds(150, all).filter((h) => h.then);
  assert.ok(started.length > 20 && started.length < 300, `${started.length} of 1800 hands go on`);
  // A focus on the 3-betting chapter is not opened with another chapter's decision.
  assert.equal(rounds(20, all, 'threebet').filter((h) => h.then).length, 0);
});

test('the round is told by kind of hand, in the learner\'s words', () => {
  const round = { byKind: { raised: { right: 1, total: 3 }, open: { right: 4, total: 5 }, fourbet: { right: 0, total: 0 } } };
  const rows = play.kindResults(round);
  assert.deepEqual(rows.map((r) => [r.name, r.right, r.total]), [['Opening', 4, 5], ['A raise in front', 1, 3]]);
  assert.deepEqual(rows[1].to, { route: 'call-drill', params: null, label: 'Practise: Call, 3-bet or fold' });
  for (const kind of KINDS) {
    const [row] = play.kindResults({ byKind: { [kind.id]: { right: 0, total: 1 } } });
    assert.ok(row.to && CHAPTERS.some((c) => c.id === kind.chapter && c.drills.some((d) => d.route === row.to.route)), kind.id);
  }
  assert.equal(play.PLAY_TITLE, 'Play hands');
});
