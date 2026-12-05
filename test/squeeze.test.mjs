// Chapter 6, "A raise and a caller": one offsuit rule, reasons that fit the
// hand, a drill that varies what the book varies, and screens that agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { expand, describeHand, ALL_HANDS } from '../js/ranges.js';
import { readSpot } from '../js/table.js';
import { threeBetSize } from '../js/sizing.js';
import { record } from '../js/store.js';
import { pickSpots } from '../js/spotdrill.js';
import { THREE_BET_SIZE } from '../js/data/threebet.js';
import { DEFENCE } from '../js/data/blinds.js';
import * as data from '../js/data/squeeze.js';
import lessons from '../js/data/lessons/squeeze.js';
import { CHAPTERS } from '../js/chapters.js';
import {
  TOPIC, CHARTS, STUDY_CHARTS, FILTERS, EASY_FOLDS, adviseSqueeze, nextSqueezeSpot, dressed, handStat, describePlay,
} from '../js/squeeze/model.js';

const {
  VALUE_BY_OPENER, OVER_CALL, OVER_CALL_OR_3BET, OFFSUIT_OVER_CALLS, NEVER_OVER_CALL, SQUEEZE_PER_CALLER, SQUEEZE_MULTIPLE,
  MIN_RAISE, VALUE_ROWS, OVER_CALL_ROWS, FLOOR, CHEAT, TRICKS, FACTS, SPOTS, SIZE_NOTE, rangeText, rangeOf,
} = data;
const setOf = (tokens) => new Set(tokens.flatMap(expand));
const chapter = CHAPTERS.find((c) => c.id === 'squeeze');
const half = (x) => Math.round(x * 2) / 2;
const sizeLabel = (spot) => {
  const size = threeBetSize(spot);
  return size.options.find((o) => o.id === size.correct).label;
};
const isOffsuit = (hand) => hand.length === 3 && hand[2] === 'o';

// A raise and one caller as the hero meets it on the button (early raise) or in the big blind (late raise).
const facing = (opener, hand, extra = {}) => (opener === 'UTG' || opener === 'MP'
  ? { hero: { seat: 'BTN', hand }, action: [[opener, 'raise', 3], ['CO', 'call']], ...extra }
  : { hero: { seat: 'BB', hand }, action: [[opener, 'raise', 3], ['SB', 'call']], ...extra });

/** Every string anywhere inside a value. */
function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => strings(v, out));
  return out;
}

test('a squeeze is 3.5 times in position, 3 times out, plus 3bb a caller', () => {
  assert.deepEqual(SQUEEZE_MULTIPLE, THREE_BET_SIZE);
  assert.deepEqual([SQUEEZE_MULTIPLE.inPosition, SQUEEZE_MULTIPLE.outOfPosition, SQUEEZE_PER_CALLER], [3.5, 3, 3]);
  const utg = [['UTG', 'raise', 3], ['MP', 'call']];
  assert.equal(sizeLabel({ hero: { seat: 'BTN', hand: 'AA' }, action: utg }), '13.5bb');
  assert.equal(sizeLabel({ hero: { seat: 'BB', hand: 'AA' }, action: utg }), '12bb');
  assert.equal(sizeLabel({ hero: { seat: 'BTN', hand: 'AA' }, action: [...utg, ['CO', 'call']] }), '16.5bb');
  assert.equal(sizeLabel({ hero: { seat: 'BB', hand: 'AA' }, action: [...utg, ['CO', 'call']] }), '15bb');
  // The book's two practice hands that end in a squeeze: the app's rule gives 12bb for both.
  for (const id of ['sq-book-1', 'sq-book-2']) assert.equal(sizeLabel(SPOTS.find((s) => s.id === id)), '12bb', id);
  assert.ok(SIZE_NOTE.includes('13.5bb') && SIZE_NOTE.includes('12bb'));
});

test('a min-raise is sized from 3bb, and the slip of sizing it from 2bb is offered and named', () => {
  assert.deepEqual(MIN_RAISE, { size: 2, sizeAs: 3 });
  for (const [seat, right, slip] of [['BB', '12bb', '9bb'], ['BTN', '13.5bb', '10bb']]) {
    const spot = { hero: { seat, hand: 'KK' }, sizeBase: MIN_RAISE.sizeAs, action: [['UTG', 'raise', MIN_RAISE.size], ['MP', 'call']] };
    for (let i = 0; i < 20; i++) {
      const size = threeBetSize(spot);
      const labels = size.options.map((o) => o.label);
      assert.equal(size.options.find((o) => o.id === size.correct).label, right);
      assert.equal(new Set(labels).size, labels.length, 'no size is offered twice');
      const made = size.options.find((o) => o.id === 'made');
      assert.equal(made.label, slip);
      assert.match(size.explain('made'), /their 2bb raise.*work from 3bb/);
      assert.match(size.why, /not their 2bb one/);
    }
  }
});

test('offsuit hands do not over-call, bar ace-king and ace-queen, and every screen says so', () => {
  assert.deepEqual(OFFSUIT_OVER_CALLS, ['AKo', 'AQo']);
  for (const v of VALUE_BY_OPENER) {
    for (const hand of ALL_HANDS.filter(isOffsuit)) {
      const advice = adviseSqueeze(facing(v.id, hand));
      const may = advice.correct.includes('call');
      // An offsuit hand may call only if it is one of the two, and only where it is not a plain squeeze.
      if (may) assert.ok(OFFSUIT_OVER_CALLS.includes(hand), `${hand} against ${v.id} over-calls`);
      // The reason is about this hand: an offsuit hand is never called suited.
      assert.ok(advice.why.startsWith(describeHand(hand)), `${hand}: ${advice.why}`);
      assert.doesNotMatch(advice.why.replace(/\([^)]*\)/g, ''), /\bsuited\b/, `${hand} against ${v.id}: ${advice.why}`);
    }
  }
  // Both do over-call an early raise, and the reason names the pair of exceptions.
  assert.deepEqual(adviseSqueeze(facing('UTG', 'AQo')).correct, ['call']);
  assert.match(adviseSqueeze(facing('UTG', 'AQo')).why, /It and AK offsuit are the only offsuit hands that over-call/);
  assert.deepEqual(adviseSqueeze(facing('MP', 'AKo')).correct, ['3bet', 'call']);
  // Against a late raise they squeeze, and AJo, the optional hand that never calls, squeezes or folds.
  assert.deepEqual(adviseSqueeze(facing('CO', 'AQo')).correct, ['3bet']);
  assert.deepEqual(NEVER_OVER_CALL, ['AJo']);
  assert.deepEqual(adviseSqueeze(facing('BTN', 'AJo')).correct, ['3bet', 'fold']);
  assert.match(adviseSqueeze(facing('UTG', 'KQo')).why, /offsuit hands do not over-call\. Only AK offsuit and AQ offsuit are strong enough to/);

  // No screen says "never", and each statement of the rule carries its exceptions.
  const everything = strings([lessons, CHEAT, TRICKS, FACTS, SPOTS]);
  for (const text of everything) assert.doesNotMatch(text, /never over-call|No offsuit hands\./i, text);
  const cheatRow = CHEAT.flatMap((b) => b.rows).find(([k]) => k === 'Offsuit hands');
  assert.match(cheatRow[1], /AKo and AQo/);
  assert.ok(TRICKS.some((t) => /Offsuit hands squeeze or fold, bar AKo and AQo/.test(t)));
  assert.equal(FACTS.find((f) => f.id === 'offsuit').a, 'Only AKo and AQo');
  const rule = lessons.at(-1).steps.find((s) => s.head === 'No offsuit hands').callout.text;
  assert.match(rule, /Offsuit hands do not over-call.*exceptions are AKo and AQo/);
});

test('the reason given is about the hand in front of the learner', () => {
  for (const v of VALUE_BY_OPENER) {
    for (const hand of ALL_HANDS) {
      const { why, correct } = adviseSqueeze(facing(v.id, hand));
      assert.ok(why.startsWith(`${describeHand(hand)} ${hand.length === 2 ? 'are' : 'is'} `), `${hand}: ${why}`);
      assert.doesNotMatch(why, /undefined|null|NaN/, why);
      // A squeeze names the range the hand is in; a fold never claims the hand plays.
      if (correct[0] === '3bet' && correct.length === 1) assert.ok(why.includes(rangeText(v.default)), why);
      if (correct[0] === 'fold') assert.doesNotMatch(why, /too strong to fold|over-calls? as usual/, why);
    }
  }
  // A fold on the edge of the chart names the edge.
  const fold = (hand, opener = 'UTG') => adviseSqueeze(facing(opener, hand)).why;
  assert.match(fold('44'), /the pairs stop at 55/);
  assert.match(fold('K9s'), /suited kings that play are KQs, KJs and KTs/);
  assert.match(fold('A6s'), /ATs and better, and A5s to A2s/);
  assert.match(fold('97s'), /only suited nine that plays is 98s/);
  assert.match(fold('65s'), /suited connectors stop at 76s/);
  // In a blind against a late raise the next chapter draws wider lines, so the edge is left out.
  assert.doesNotMatch(fold('K8s', 'BTN'), /suited kings/);
});

test('the optional hands turn on who raised and who called', () => {
  const play = (reads) => adviseSqueeze(facing('UTG', 'QQ', { reads }));
  assert.deepEqual(play({ UTG: 'lag', CO: 'passive' }).correct, ['3bet']);
  assert.match(play({ UTG: 'lag', CO: 'passive' }).why, /UTG is a player who opens many hands and the cutoff is a player who calls a lot/);
  assert.deepEqual(play({ UTG: 'nit' }).correct, ['call']);
  assert.match(play({ UTG: 'nit' }).why, /UTG opens few hands/);
  assert.deepEqual(play({ UTG: 'lag', CO: 'weaktight' }).correct, ['call']);
  // With nothing known the book leaves it open: the default is named and both are accepted.
  assert.deepEqual(play({}).correct, ['3bet', 'call']);
  assert.match(play({}).why, /the default is to over-call/);
  // A loose raiser alone is not enough: the caller has to be weak too.
  assert.deepEqual(play({ UTG: 'lag' }).correct, ['3bet', 'call']);
  assert.deepEqual(adviseSqueeze(facing('BTN', 'AJo', { reads: { BTN: 'nit' } })).correct, ['fold']);
});

test('a 3-bettor still to act folds the over-calls, except the two that can carry on', () => {
  const utg = [['UTG', 'raise', 3], ['MP', 'call']];
  const play = (hand, reads, seat = 'BTN') => adviseSqueeze({ hero: { seat, hand }, action: utg, reads }).correct;
  assert.deepEqual(play('98s', { BB: 'aggro3b' }), ['fold']);
  assert.deepEqual(play('TT', { SB: 'aggro3b' }), ['fold']);
  assert.deepEqual(play('AJs', { BB: 'aggro3b' }), ['fold']);
  assert.deepEqual(play('JJ', { BB: 'aggro3b' }), ['call', 'fold']);
  assert.deepEqual(play('AQs', { BB: 'aggro3b' }), ['call', 'fold']);
  assert.deepEqual(play('KK', { BB: 'aggro3b' }), ['3bet']);
  assert.deepEqual(play('98s', { SB: 'passive', BB: 'passive' }), ['call']);
  // A 3-bettor who has already folded or called is no longer behind you.
  assert.deepEqual(play('98s', { MP: 'aggro3b' }), ['call']);
});

test('the drill varies the callers, the raise and the seat, inside what the book covers', () => {
  const blindPlays = { SB: setOf([...DEFENCE.value3bet, ...DEFENCE.SB.call]), BB: setOf([...DEFENCE.value3bet, ...DEFENCE.BB.call]) };
  const seats = {};
  const raises = {};
  const callers = { 1: 0, 2: 0 };
  let squeezes = 0;
  let squeezesWithTwo = 0;
  let overHands = 0;
  let overWithThreeBettor = 0;
  const keys = new Set();
  const N = 6000;
  for (let i = 0; i < N; i++) {
    const spot = nextSqueezeSpot({ recent: [] });
    const info = readSpot(spot);
    const at = `${spot.key} ${spot.hero.seat} ${JSON.stringify(spot.action)} ${JSON.stringify(spot.reads)}`;
    const hand = spot.hero.hand;
    const opener = info.villain;
    const to = spot.action[0][2];
    seats[spot.hero.seat] = (seats[spot.hero.seat] || 0) + 1;
    raises[to] = (raises[to] || 0) + 1;
    callers[info.callers.length] += 1;
    keys.add(spot.key);

    assert.ok(info.level === 2 && [1, 2].includes(info.callers.length), at);
    assert.ok(spot.correct.length && spot.correct.every((id) => spot.options.includes(id)), at);
    assert.deepEqual(adviseSqueeze(spot).correct, spot.correct, at);
    assert.match(spot.key, /^(UTG|MP|CO|BTN):[AKQJT2-9]{2}[so]?(:3b|:w)?$/, at);
    assert.equal(spot.title.includes('two callers'), info.callers.length === 2, at);
    assert.equal((spot.question || '').includes('two callers'), info.callers.length === 2, at);

    // The size asked for is the rule's: a min-raise is worked from 3bb, anything else from the raise made.
    assert.equal(!!spot.size, spot.correct.includes('3bet'), at);
    assert.equal(spot.sizeBase, to === MIN_RAISE.size ? MIN_RAISE.sizeAs : undefined, at);
    if (spot.size) {
      const mult = info.inPosition ? 3.5 : 3;
      const from = to === MIN_RAISE.size ? MIN_RAISE.sizeAs : to;
      const want = half(mult * from + SQUEEZE_PER_CALLER * info.callers.length);
      assert.equal(spot.size.options.find((o) => o.id === spot.size.correct).label, `${want}bb`, at);
      squeezes += 1;
      if (info.callers.length === 2) squeezesWithTwo += 1;
    }
    // A smaller raise is never the thing that turns a hand into a fold.
    if (to === MIN_RAISE.size) assert.ok(!spot.correct.includes('fold') || Object.values(spot.reads).includes('aggro3b'), at);

    // Over-calls are dealt only where the book makes them: on the button, or last to act in the big blind.
    if (spot.correct.includes('call')) assert.ok(['BTN', 'BB'].includes(spot.hero.seat), at);
    // An optional hand always comes with the read that decides it, so it has one answer.
    const v = VALUE_BY_OPENER.find((x) => x.id === opener);
    if (setOf(v.optional).has(hand)) assert.equal(spot.correct.length, 1, at);
    // Tens squeeze only in the book's own exception, never in the generated drill.
    if (hand === 'TT') assert.ok(!spot.correct.includes('3bet'), at);
    // Reads are dealt only where they decide something or stand behind the hero.
    for (const seat of info.callers) if (spot.reads[seat]) assert.ok(setOf(v.optional).has(hand), at);

    // In a blind against a late raise the next chapter has its own ranges: the two never disagree.
    const blind = ['SB', 'BB'].includes(spot.hero.seat) && ['CO', 'BTN'].includes(opener) ? blindPlays[spot.hero.seat] : null;
    if (blind) {
      if (spot.correct.length === 1 && spot.correct[0] === 'fold') assert.ok(!blind.has(hand), `${at}: chapter 7 plays ${hand}`);
      else assert.ok(blind.has(hand), `${at}: chapter 7 folds ${hand}`);
    }

    const threeBettor = Object.values(spot.reads).includes('aggro3b');
    if (setOf([...OVER_CALL, ...OVER_CALL_OR_3BET]).has(hand) && !setOf(v.default).has(hand) && !setOf(v.optional).has(hand)) {
      overHands += 1;
      if (threeBettor) overWithThreeBettor += 1;
    }
  }
  assert.deepEqual(Object.keys(seats).sort(), ['BB', 'BTN', 'CO', 'SB']);
  assert.ok(seats.BTN / N > 0.25 && seats.BB / N > 0.25 && seats.SB / N > 0.03 && seats.CO / N > 0.01, JSON.stringify(seats));
  assert.deepEqual(Object.keys(raises).map(Number).sort(), [2, 2.5, 3]);
  assert.ok(raises[2] / N > 0.04 && raises[2.5] / N > 0.06 && raises[3] / N > 0.5, JSON.stringify(raises));
  assert.ok(callers[2] / N > 0.15, `two callers in ${callers[2]} of ${N}`);
  assert.ok(squeezesWithTwo / squeezes >= 0.2, `two callers in ${squeezesWithTwo} of ${squeezes} squeezes`);
  assert.ok(overWithThreeBettor / overHands > 0.1 && overWithThreeBettor / overHands < 0.3, `${overWithThreeBettor} of ${overHands}`);
  assert.ok(keys.size > 120, `only ${keys.size} different hands`);
});

test('a round holds at most one obvious fold, and each filter deals what its lesson taught', () => {
  for (let r = 0; r < 60; r++) {
    const round = { recent: [] };
    let easy = 0;
    for (let i = 0; i < 12; i++) if (EASY_FOLDS.includes(nextSqueezeSpot(round).hero.hand)) easy += 1;
    assert.ok(easy <= 1, `${easy} obvious folds in a round`);
  }
  assert.deepEqual(FILTERS.map((f) => f.value), ['ALL', 'hands', 'squeeze', 'overcall']);
  // The set after the first lesson asks the hand only: the size is the second lesson's.
  for (let i = 0; i < 300; i++) assert.ok(!nextSqueezeSpot({ recent: [] }, 'hands').size);
  // The first lesson: strong hands, no player behind, nothing that folds, no offsuit rule.
  const plays = { '3bet': 0, call: 0 };
  for (let i = 0; i < 1500; i++) {
    const spot = nextSqueezeSpot({ recent: [] }, 'squeeze');
    const at = `${spot.key} ${JSON.stringify(spot.reads)}`;
    assert.ok(!Object.values(spot.reads).includes('aggro3b'), at);
    assert.ok(!spot.correct.includes('fold'), at);
    assert.ok(spot.hero.hand !== 'AJo', at);
    plays[spot.correct[0]] += 1;
  }
  assert.ok(plays['3bet'] > 600 && plays.call > 200, JSON.stringify(plays));
  // The second lesson: the over-calling chart and its edges, so all three answers come up.
  const seen = new Set();
  for (let i = 0; i < 1500; i++) {
    const spot = nextSqueezeSpot({ recent: [] }, 'overcall');
    spot.correct.forEach((id) => seen.add(id));
    const v = VALUE_BY_OPENER.find((x) => x.id === readSpot(spot).villain);
    assert.ok(!setOf(v.default).has(spot.hero.hand), `${spot.key}: a plain squeeze in the over-calling filter`);
  }
  assert.deepEqual([...seen].sort(), ['3bet', 'call', 'fold']);
});

test('the written hands agree with the engine, and each exception says why', () => {
  assert.equal(SPOTS.length, 12);
  assert.equal(SPOTS.filter((s) => s.source === 'book').length, 4);
  assert.equal(new Set(SPOTS.map((s) => s.id)).size, SPOTS.length);
  for (const s of SPOTS) {
    // Every one is a hand at a table: no question cards mixed in.
    assert.ok(s.hero && s.hero.hand && s.options.every((o) => typeof o === 'string'), s.id);
    const engine = adviseSqueeze(s).correct;
    if (s.judgement) {
      // An exception to the chart carries a note, opens by naming the chart play, and names no habit.
      assert.notDeepEqual(engine, s.correct, s.id);
      assert.ok(s.note && s.note.length > 40, s.id);
      assert.match(s.why, /^By the chart/);
      assert.equal(s.leaks[engine[0]], false, s.id);
    } else {
      assert.deepEqual(engine, s.correct, s.id);
      assert.equal(s.note, undefined, s.id);
    }
    assert.doesNotMatch(s.why, /Over-call\.$/, `${s.id}: the verdict already names the play`);
    const size = dressed(s).size;
    assert.equal(!!size, s.correct[0] === '3bet', s.id);
  }
  const sizeOf = (id) => sizeLabel(SPOTS.find((s) => s.id === id));
  assert.equal(sizeOf('sq-derived-jj-co'), '12bb');
  assert.equal(sizeOf('sq-derived-two-callers'), '16.5bb');
  assert.equal(sizeOf('sq-derived-optional'), '13.5bb');
  // The same hand, the opposite answer, decided by the read.
  assert.deepEqual(['sq-derived-optional', 'sq-derived-optional-tight'].map((id) => SPOTS.find((s) => s.id === id).correct[0]), ['3bet', 'call']);
  // "Your misses" can ask for just the spots missed.
  assert.deepEqual(pickSpots(SPOTS, ['sq-book-2', 'sq-derived-aqo']).map((s) => s.id), ['sq-book-2', 'sq-derived-aqo']);
  assert.equal(pickSpots(SPOTS, []).length, SPOTS.length);
});

test('the quick facts agree with the ranges, the sizes and the lessons', () => {
  const fact = (id) => FACTS.find((f) => f.id === id);
  assert.ok(FACTS.length >= 12);
  assert.equal(new Set(FACTS.map((f) => f.id)).size, FACTS.length);
  for (const f of FACTS) {
    assert.ok(f.q && f.a && f.why && f.wrong.length === 3, f.id);
    assert.equal(new Set([f.a, ...f.wrong]).size, 4, `${f.id}: an answer is offered twice`);
  }
  const utg = [['UTG', 'raise', 3], ['MP', 'call']];
  assert.equal(fact('size-ip').a, sizeLabel({ hero: { seat: 'BTN', hand: 'AA' }, action: utg }));
  assert.equal(fact('size-oop').a, sizeLabel({ hero: { seat: 'BB', hand: 'AA' }, action: utg }));
  assert.equal(fact('size-two').a, sizeLabel({ hero: { seat: 'BTN', hand: 'AA' }, action: [...utg, ['CO', 'call']] }));
  assert.equal(fact('per-caller').a, `${SQUEEZE_PER_CALLER}bb`);
  assert.equal(fact('minraise').a, `${MIN_RAISE.sizeAs}bb`);
  assert.equal(fact('val-utg').a, 'KK+, AKs');
  assert.equal(fact('val-mp').a, 'QQ+, AKs');
  assert.equal(fact('val-late').a, 'JJ+, AQ+, AJs');
  for (const [id, seat] of [['val-utg', 'UTG'], ['val-mp', 'MP'], ['val-late', 'CO'], ['val-late', 'BTN']]) assert.equal(fact(id).a, rangeOf(seat));
  // The floors of the over-calling chart.
  const over = setOf(OVER_CALL);
  assert.deepEqual(FLOOR, { pair: '55', connector: '76s' });
  assert.ok(over.has(fact('pair-floor').a) && !over.has('44'));
  assert.ok(over.has(fact('connector-floor').a) && !over.has('65s'));
  // What a fact says to do, the engine does.
  assert.deepEqual(adviseSqueeze({ hero: { seat: 'BTN', hand: '98s' }, reads: { BB: 'aggro3b' }, action: utg }).correct, ['fold']);
  assert.equal(fact('behind').a, 'Fold');
});

test('the cheat sheet is built from the same tables', () => {
  const rows = Object.fromEntries(CHEAT.flatMap((b) => b.rows));
  assert.deepEqual(VALUE_ROWS.map((r) => [r.label, r.hands, r.optional]), [
    ['UTG raises', 'KK+, AKs', 'QQ, AKo'], ['MP raises', 'QQ+, AKs', 'JJ, AKo, AQs'], ['CO or BTN raises', 'JJ+, AQ+, AJs', 'AJo, ATs, KQs'],
  ]);
  for (const r of VALUE_ROWS) assert.equal(rows[r.label], r.hands);
  assert.equal(rows['3bb raise, one caller'], '13.5bb in position · 12bb out');
  assert.equal(rows['3bb raise, two callers'], '16.5bb in position · 15bb out');
  assert.match(rows['A min-raise (2bb)'], /3bb/);
  assert.equal(rows['Pairs below 55'], 'Fold');
  // The four lines of the over-calling range cover the chart exactly.
  assert.deepEqual(OVER_CALL_ROWS, [
    ['Pairs', 'TT to 55'], ['Suited aces', 'A5s to A2s'], ['Suited connectors', 'QJs down to 76s'], ['Other suited hands', 'KJs, KTs, QTs, J9s, T8s'],
  ]);
  const spelled = setOf(['TT-55', 'A5s-A2s', 'QJs-76s', 'KJs', 'KTs', 'QTs', 'J9s', 'T8s']);
  assert.deepEqual([...spelled].sort(), [...setOf(OVER_CALL)].sort());
  assert.equal(rows['Strong, but outside the squeezing range'], OVER_CALL_OR_3BET.join(', '));
  // The memory hooks quote each range's top pair, and the floors.
  const hooks = TRICKS.join(' ');
  for (const v of VALUE_BY_OPENER) assert.ok(hooks.includes(`${v.default[0]} against`), v.id);
  assert.ok(hooks.includes('no pair below 55') && hooks.includes('no connector below 76s'));
});

test('a chart legend lists only the hands its colour holds', () => {
  assert.equal(CHARTS.length, 4);
  assert.deepEqual(STUDY_CHARTS.map((c) => c.name), ['UTG raises', 'MP raises', 'CO or BTN raises']);
  for (const chart of [...CHARTS, ...STUDY_CHARTS]) {
    const seen = new Set();
    for (const cat of chart.categories) {
      const listed = cat.shorthand.split(', ').flatMap(expand);
      assert.deepEqual(listed.slice().sort(), [...cat.hands].sort(), `${chart.id} ${cat.label}`);
      for (const hand of listed) {
        assert.ok(!seen.has(hand), `${chart.id}: ${hand} is listed under two plays`);
        seen.add(hand);
      }
    }
    // The colours are the plays the engine marks right.
    for (const hand of ALL_HANDS) {
      const play = adviseSqueeze(facing(chart.id, hand)).correct;
      const cat = chart.categoryOf(hand);
      assert.deepEqual(play, cat === 'value3bet' ? ['3bet'] : cat === 'gap' ? ['call'] : cat === 'merged' ? play : ['fold'], `${chart.id} ${hand}`);
      if (cat === 'merged') assert.equal(play[0], '3bet');
    }
  }
  const late = STUDY_CHARTS[2];
  assert.equal(late.category('value3bet').shorthand, 'JJ+, AQs+, AQo+, AJs');
  assert.equal(late.category('gap').shorthand, OVER_CALL.join(', '));
  assert.match(late.figure[1], /always squeeze/);
  assert.match(describePlay(CHARTS[0], 'QQ'), /^An optional hand against a UTG raise/);
  assert.equal(describePlay(CHARTS[2], '44'), 'Fold against a cutoff raise and a caller.');
});

test('"Your misses" adds up a hand\'s answers, whoever else was at the table', () => {
  const utg = CHARTS[0];
  assert.equal(handStat(utg, 'AA'), null);
  record(TOPIC, 'hands', 'UTG:AA:3b', false);
  assert.deepEqual(handStat(utg, 'AA'), { n: 1, c: 0 });
  record(TOPIC, 'hands', 'UTG:AA', true);
  record(TOPIC, 'hands', 'UTG:QQ:w', true);
  assert.deepEqual(handStat(utg, 'AA'), { n: 2, c: 1 });
  assert.deepEqual(handStat(utg, 'QQ'), { n: 1, c: 1 });
  assert.equal(handStat(CHARTS[1], 'AA'), null);
});

test('three lessons, each ending in a question and practising what it taught', () => {
  assert.deepEqual(lessons.map((l) => [l.id, l.title]), [['sq-squeeze', 'Squeezing'], ['sq-size', 'How big is a squeeze'], ['sq-overcall', 'Over-calling']]);
  assert.deepEqual(lessons.map((l) => l.practice.params.filter), ['hands', 'squeeze', 'overcall']);
  const drill = chapter.drills.find((d) => d.route === 'sq-drill');
  for (const lesson of lessons) {
    assert.ok(lesson.steps.length >= 6 && lesson.steps.length <= 16, `${lesson.id}: ${lesson.steps.length} steps`);
    assert.ok(lesson.steps.at(-1).ask, lesson.id);
    // The Practise button names the drill by its title and opens it on this lesson's hands.
    assert.equal(lesson.practice.route, drill.route);
    assert.equal(lesson.practice.label, drill.title);
    assert.ok(FILTERS.some((f) => f.value === lesson.practice.params.filter && f.value !== 'ALL'), lesson.id);
    // Predict, then explain: never more than two steps in a row without a question.
    let quiet = 0;
    for (const step of lesson.steps) {
      quiet = step.ask ? 0 : quiet + 1;
      assert.ok(quiet <= 2, `${lesson.id}: three steps running without a question at "${step.head}"`);
      if (step.ask) {
        assert.match(step.ask.q, /\?$/, step.ask.q);
        for (const o of step.ask.options) {
          assert.match(o.label, /^(Fold|Call \d+(\.5)?bb|Squeeze|\d+(\.5)?bb)$/, o.label);
          // Every wrong choice says what is wrong with it.
          assert.equal(!!o.why, ![].concat(step.ask.correct).includes(o.id), `${lesson.id}: ${step.ask.q} / ${o.label}`);
        }
      }
    }
  }
});

test('every play in a lesson is an action, and its numbers are the table\'s', () => {
  let plays = 0;
  for (const lesson of lessons) {
    let spot = null;
    for (const step of lesson.steps) {
      spot = step.spot || spot;
      const cases = [[step.play, spot, step], ...(step.whatIf || []).map((w) => [w.play, w.spot || spot, w])];
      for (const [play, where, source] of cases) {
        if (source !== step) assert.ok(play && source.head && source.text, `${lesson.id}: what-if "${source.label}"`);
        if (!play) continue;
        plays += 1;
        const at = `${lesson.id} "${step.head}": ${play}`;
        assert.match(play, /^(Fold|Over-call \d+(\.5)?bb|Squeeze to \d+(\.5)?bb)$/, at);
        const info = readSpot(where);
        if (play.startsWith('Over-call')) assert.equal(play, `Over-call ${info.toCall}bb`, at);
        if (play.startsWith('Squeeze')) {
          const sized = info.high === MIN_RAISE.size ? { ...where, sizeBase: MIN_RAISE.sizeAs } : where;
          assert.equal(play, `Squeeze to ${sizeLabel(sized)}`, at);
        }
      }
      // A "what do you do?" question offers the call at its real price, and the table after it shows the right size.
      if (step.ask) {
        const price = step.ask.options.find((o) => o.id === 'call');
        if (price) assert.equal(price.label, `Call ${readSpot(spot).toCall}bb`, `${lesson.id} "${step.head}"`);
      }
      if (step.after) {
        const before = { ...step.after, action: step.after.action.slice(0, -1) };
        assert.equal(`${step.after.action.at(-1)[2]}bb`, sizeLabel(before), `${lesson.id} "${step.head}"`);
      }
    }
  }
  assert.ok(plays >= 12, `only ${plays} plays`);
  // Every size question of the size lesson is answered by the rule.
  let sizeQ = 0;
  let table = null;
  for (const step of lessons[1].steps) {
    table = step.spot || table;
    if (!step.ask || !/How big/.test(step.ask.q)) continue;
    sizeQ += 1;
    const spot = readSpot(table).high === MIN_RAISE.size ? { ...table, sizeBase: MIN_RAISE.sizeAs } : table;
    assert.equal(step.ask.options.find((o) => o.id === step.ask.correct).label, sizeLabel(spot), step.ask.q);
  }
  assert.equal(sizeQ, 5);
  // The ranges a lesson lines up are the shared ones.
  const ranges = lessons[0].steps.find((s) => s.head === 'The hands that always squeeze');
  assert.deepEqual(ranges.rows, VALUE_ROWS.map((r) => [r.label, r.hands]));
  const optionalRows = lessons[0].steps.find((s) => s.head === 'The optional hands');
  assert.deepEqual(optionalRows.rows, VALUE_ROWS.map((r) => [r.label, r.optional]));
  assert.deepEqual(lessons[2].steps.find((s) => s.head === 'The over-calling range').rows, OVER_CALL_ROWS);
});

test('no term is used before it is defined, and nothing is drilled before it is taught', () => {
  const [first, sizing, second] = lessons;
  const textOf = (step) => strings([step.head, step.text, step.rows, step.callout, step.ask, step.play, step.whatIf]).join(' ');
  // "Over-call" and "squeeze" are both defined on the first screen of the chapter.
  assert.deepEqual(first.steps[0].rows.map((r) => r[0]), ['Fold', 'Over-call', 'Squeeze']);
  // The min-raise, the optional hands and the pairs below fives each have a step of their own.
  const minRaise = sizing.steps.findIndex((s) => s.ask && /min-raise/.test(s.ask.why));
  const optional = first.steps.findIndex((s) => s.head === 'The optional hands' && /\*\*optional hands\*\*/.test(s.text));
  assert.ok(minRaise > 0 && optional > 0);
  for (const step of first.steps) assert.doesNotMatch(textOf(step), /min-raise/);
  for (const [i, step] of sizing.steps.entries()) if (i < minRaise) assert.doesNotMatch(textOf(step), /min-raise/, `step ${i + 1}`);
  for (const [i, step] of first.steps.entries()) if (i < optional) assert.doesNotMatch(textOf(step), /optional/i, `step ${i + 1}`);
  const pairs = second.steps.find((s) => s.spot && s.spot.hero.hand === '44');
  assert.equal(pairs.ask.correct, 'fold');
  assert.match(pairs.ask.why, /fold fours, threes and twos/);
  assert.deepEqual(adviseSqueeze(pairs.spot).correct, ['fold']);
  // A step that speaks of two callers either shows two, or says the second would be you.
  for (const lesson of lessons) {
    let spot = null;
    for (const step of lesson.steps) {
      spot = step.spot || spot;
      for (const [text, where] of [[textOf({ ...step, whatIf: null }), spot], ...(step.whatIf || []).map((w) => [w.text, w.spot || spot])]) {
        if (/two callers/.test(text) && readSpot(where).callers.length < 2) assert.match(text, /If you call|second caller|MP and the cutoff/, text);
      }
    }
  }
  // The book's exception is taught in the lesson before the drill can deal it.
  const tens = second.steps.find((s) => s.spot && s.spot.hero.hand === 'TT');
  const book = SPOTS.find((s) => s.judgement);
  assert.deepEqual([tens.spot.hero, tens.spot.action], [{ seat: book.hero.seat, hand: book.hero.hand }, book.action]);
  assert.match(tens.text, /^By the chart, tens over-call a cutoff raise/);
});

test('no two pages of the chapter share a title, and the words are the house\'s', () => {
  const titles = [chapter.title, ...lessons.map((l) => l.title), ...chapter.drills.map((d) => d.title), ...chapter.tools.map((t) => t.title), 'Cheat sheet', 'Your misses'];
  assert.equal(new Set(titles).size, titles.length, titles.join(' | '));
  assert.deepEqual(chapter.drills.map((d) => d.title), ['Squeeze, over-call or fold', 'Read the table', 'Quick facts']);
  assert.deepEqual(chapter.lessons.map((l) => l.id), ['sq-squeeze', 'sq-size', 'sq-overcall']);

  const reasons = [];
  for (const v of VALUE_BY_OPENER) {
    for (const hand of ALL_HANDS) {
      reasons.push(adviseSqueeze(facing(v.id, hand)).why);
      reasons.push(adviseSqueeze(facing(v.id, hand, { reads: { [v.id]: 'nit', SB: 'aggro3b', BB: 'aggro3b' } })).why);
      reasons.push(adviseSqueeze(facing(v.id, hand, { reads: { [v.id]: 'lag', CO: 'passive', SB: 'rec' } })).why);
    }
  }
  const words = strings([lessons, CHEAT, TRICKS, FACTS, SPOTS, SIZE_NOTE, chapter.blurb, chapter.drills, chapter.sheet, chapter.tools, FILTERS, reasons]);
  for (const text of words) {
    assert.doesNotMatch(text, /[—–!]| -- /, text);
    // Words the review found used without being taught, and the stakes named two ways.
    assert.doesNotMatch(text, /these stakes|micro stakes|multi-way|capped|calls light|Broadway|closing the action|with the lead|stand a squeeze|gappers|call along/i, text);
    assert.doesNotMatch(text, /value (hand|range|squeeze|3-bet)/i, text);
  }
});
