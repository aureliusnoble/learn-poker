// Chapter 7, "The blinds": one sizing rule taught and marked the same way,
// ranges described as the charts draw them, sums asked in whole numbers, and
// nothing on one screen that another screen contradicts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { expand, ALL_HANDS, POS, OPEN_SIZE_BB, RANKS } from '../js/ranges.js';
import { readSpot } from '../js/table.js';
import { record } from '../js/store.js';
import { pickSpots } from '../js/spotdrill.js';
import { CHAPTERS } from '../js/chapters.js';
import { stealSize } from '../js/sizing.js';
import * as data from '../js/data/blinds.js';
import lessons from '../js/data/lessons/blinds.js';
import {
  adviseSteal, adviseDefend, dressed, nextStealSpot, nextDefendSpot, nextBlindSum, shortTokens, stealStat,
  STEAL_CHARTS, DEFEND_CHARTS, STEAL_MOODS, SUM_KINDS,
} from '../js/blinds/model.js';

const { MODERATE_ADDS, MODERATE_PCT, PREFER_CALL, BREAK_EVEN, SMALL_STEAL, POT_ODDS, DEFENCE, BOOK_POINTS, CHEAT, PRICE_TABLE, TRICKS, FACTS, SPOTS, whole } = data;
const setOf = (tokens) => new Set(tokens.flatMap(expand));
const chapter = CHAPTERS.find((c) => c.id === 'blinds');
const SMALL = `${SMALL_STEAL[1]}bb`;
const STD = `${OPEN_SIZE_BB}bb`;
const NITS = { SB: 'nit', BB: 'nit' };
const READS = {
  unknown: [{}, { SB: 'nit' }, { BB: 'nit' }, { SB: 'tag' }],
  tight: [NITS],
  sticky: [{ BB: 'station' }, { SB: 'station', BB: 'nit' }],
  aggro: [{ BB: 'aggro3b' }, { SB: 'aggro3b', BB: 'nit' }],
};

/** Every string a value holds, however deep. Functions are skipped. */
function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => strings(v, out));
  return out;
}
const sizeLabel = (size) => size.options.find((o) => o.id === size.correct).label;
const stealSpot = (seat, hand, reads = {}) => ({ players: 6, hero: { seat, hand }, reads, options: ['fold', 'open'] });
/** A steal as the drill plays it: the advice, and the size question when the play is to raise. */
function played(seat, hand, reads) {
  const spot = stealSpot(seat, hand, reads);
  const advice = adviseSteal(spot);
  return { advice, full: dressed({ ...spot, correct: advice.correct, why: advice.why }) };
}

/** Everything the chapter can put on a screen, as plain strings. */
function everyScreen() {
  const out = strings([CHEAT, PRICE_TABLE, TRICKS, FACTS, SPOTS, lessons]);
  for (const chart of [...STEAL_CHARTS, ...DEFEND_CHARTS]) {
    out.push(chart.title, chart.blurb, chart.note || '', ...chart.figure, ...chart.categories.map((c) => c.label));
  }
  for (const seat of ['CO', 'BTN', 'SB']) {
    for (const hand of ALL_HANDS) {
      for (const list of Object.values(READS)) {
        for (const reads of list) {
          const { advice, full } = played(seat, hand, reads);
          out.push(advice.why);
          if (full.size) out.push(full.size.why, full.size.rule, full.size.question, ...full.size.options.map((o) => full.size.explain(o.id) || ''));
        }
      }
    }
  }
  for (const seat of ['SB', 'BB']) {
    for (const hand of ALL_HANDS) {
      const advice = adviseDefend({ hero: { seat, hand }, action: [['BTN', 'raise', 3]] });
      out.push(advice.why, advice.note || '');
    }
  }
  for (const kind of SUM_KINDS) {
    out.push(kind.title, kind.why);
    for (let i = 0; i < 60; i++) {
      const sum = kind.make();
      out.push(sum.question, sum.why, ...sum.options.map((o) => o.label), ...sum.options.map((o) => sum.explain(o.id) || ''));
    }
  }
  for (let i = 0; i < 200; i++) {
    out.push(nextStealSpot({ recent: [] }, 6).title, nextDefendSpot({ recent: [] }, 6).question);
  }
  return out.filter(Boolean);
}
const SCREEN = everyScreen();

test('the book\'s data is all still in the file', () => {
  assert.deepEqual(data.STEAL_SEATS, ['CO', 'BTN', 'SB']);
  assert.deepEqual([MODERATE_ADDS.CO.length, MODERATE_ADDS.BTN.length], [5, 14]);
  assert.deepEqual(MODERATE_ADDS.SB, MODERATE_ADDS.CO);
  // Each extra hand is written out singly, which the lessons rely on when they count them.
  for (const tokens of Object.values(MODERATE_ADDS)) assert.ok(tokens.every((t) => expand(t).length === 1));
  assert.deepEqual(MODERATE_PCT, { CO: 24.89, BTN: 43.29, SB: 24.89 });
  assert.deepEqual(PREFER_CALL, ['77+', 'A9s+', 'KTs+', 'QTs+', 'AJo+', 'KQo']);
  assert.deepEqual(BREAK_EVEN, [[3, 66.7], [2.5, 62.5], [2, 57.1]]);
  assert.deepEqual(SMALL_STEAL, [2, 2.5]);
  assert.deepEqual(POT_ODDS.map((r) => [r.steal, r.sb, r.bbAfterCall, r.bbAfterFold]),
    [[2, 30, 16.67, 22.22], [2.5, 33.33, 20, 27.27], [3, 35.71, 22.22, 30.77]]);
  assert.deepEqual(DEFENCE.value3bet, ['JJ+', 'AJs+', 'AQo+']);
  assert.deepEqual([DEFENCE.SB.equity, DEFENCE.BB.equity], [59.4, 52.93]);
  assert.deepEqual([setOf(DEFENCE.SB.call).size, setOf(DEFENCE.BB.call).size], [17, 50]);
  // The book's argument is kept as a record, theme by theme.
  for (const theme of data.LESSONS) assert.ok(BOOK_POINTS[theme.id].length >= 3, theme.id);
  // Only the two practice hands that were received are marked as the book's own.
  assert.deepEqual(SPOTS.filter((s) => s.source === 'book').map((s) => s.id), ['st-book-1', 'st-book-2']);
});

test('one sizing rule: 3bb, or 2.5bb against blinds who fold a lot or 3-bet a lot', () => {
  const expected = { unknown: STD, tight: SMALL, sticky: STD, aggro: SMALL };
  let sized = 0;
  for (const seat of ['CO', 'BTN']) {
    for (const [mood, list] of Object.entries(READS)) {
      for (const reads of list) {
        for (const hand of ALL_HANDS) {
          const { advice, full } = played(seat, hand, reads);
          assert.equal(advice.mood, mood, `${seat} ${JSON.stringify(reads)}`);
          if (!full.size) continue;
          // The size goes by the blinds, whatever the hand.
          assert.equal(sizeLabel(full.size), expected[mood], `${seat} ${hand} ${mood}`);
          sized += 1;
        }
      }
    }
  }
  assert.ok(sized > 500);
  // From the small blind there is one blind to read.
  assert.equal(sizeLabel(played('SB', 'AKs', { BB: 'nit' }).full.size), SMALL);
  assert.equal(sizeLabel(played('SB', 'AKs', {}).full.size), STD);

  for (const small of [true, false]) {
    for (let i = 0; i < 20; i++) {
      const size = stealSize({ hero: { seat: 'BTN', hand: 'AA' } }, small, 'why');
      const labels = size.options.map((o) => o.label);
      // Two real sizes and one or two bigger ones: each a single size, in rising order.
      assert.deepEqual(labels.slice(0, 2), [SMALL, STD]);
      assert.ok(labels.every((l) => /^\d+(\.5)?bb$/.test(l)) && new Set(labels).size === labels.length, labels.join());
      assert.deepEqual([...labels].sort((a, b) => parseFloat(a) - parseFloat(b)), labels);
      assert.equal(size.correct, small ? 'small' : 'std');
      for (const o of size.options.filter((x) => x.id !== size.correct)) assert.ok(size.explain(o.id).length > 20, o.id);
      assert.ok(size.rule.includes(SMALL) && size.rule.includes(STD));
    }
  }
});

test('a hand that wants a call gets one reason for its size, not two', () => {
  for (const reads of [NITS, { BB: 'aggro3b' }, {}, { BB: 'station' }]) {
    const { advice, full } = played('BTN', 'AKs', reads);
    assert.deepEqual(advice.correct, ['open']);
    assert.equal(advice.layer, 'value');
    const said = `${advice.why} ${full.size.why}`;
    assert.ok(/wants? a call|want a call/.test(advice.why));
    assert.ok(!/risk/i.test(said), said);
  }
  assert.ok(/goes by the blinds, not by your cards/.test(played('BTN', 'AKs', NITS).full.size.why));
});

test('the layers decide the hand: anyone, by default, or only against blinds that fold a lot', () => {
  const play = (seat, hand, reads) => adviseSteal(stealSpot(seat, hand, reads));
  assert.deepEqual(play('BTN', 'T8o', {}).correct, ['fold']);
  assert.deepEqual(play('BTN', 'T8o', NITS).correct, ['open']);
  // A read on one blind is no read, and one awkward blind is enough to spoil it.
  assert.deepEqual(play('BTN', 'T8o', { SB: 'nit' }).correct, ['fold']);
  assert.deepEqual(play('BTN', 'T8o', { SB: 'nit', BB: 'station' }).correct, ['fold']);
  assert.deepEqual(play('BTN', 'T8o', { SB: 'aggro3b', BB: 'nit' }).correct, ['fold']);
  assert.deepEqual(play('SB', 'JTo', { BB: 'nit' }).correct, ['open']);
  assert.deepEqual(play('SB', 'JTo', {}).correct, ['fold']);
  assert.deepEqual(play('CO', '65s', NITS).correct, ['open']);
  // Where the book leaves it open, both plays are right and the feedback says the book leaves it open.
  const open = play('BTN', 'K7s', { BB: 'station' });
  assert.deepEqual(open.correct, ['open', 'fold']);
  assert.ok(/book/.test(open.why));
});

test('a steal from the small blind never quotes the button\'s break-even figures', () => {
  for (const hand of ALL_HANDS) {
    for (const reads of [{ BB: 'nit' }, {}, { BB: 'station' }, { BB: 'aggro3b' }]) {
      const { advice, full } = played('SB', hand, reads);
      const said = `${advice.why} ${full.size ? full.size.why : ''}`;
      assert.ok(!/\d\d(\.\d)?%/.test(said.replace(/top 10%/, '')), `${hand}: ${said}`);
      assert.ok(!/both blinds|the blinds fold/.test(said), `${hand}: ${said}`);
    }
  }
});

test('"two times in three" is said of a 3bb raise or of both blinds together, never of one blind', () => {
  const hits = SCREEN.flatMap((text) => text.split(/(?<=[.?])\s+/)).filter((s) => /two (times|folds) in three/.test(s));
  assert.ok(hits.length >= 4);
  for (const sentence of hits) assert.ok(/3bb|3 ÷|together|both/i.test(sentence), sentence);
});

test('no screen uses a word the chapter has not taught, or a figure to a decimal place', () => {
  for (const text of SCREEN) {
    assert.ok(!/broadway|picture card|equity|premium|closes? the action|\bBTN range\b/i.test(text), text);
    // Percentages are whole numbers everywhere: 67%, 63%, 57%, 31%.
    assert.ok(!/\d\.\d+%/.test(text), text);
    // House style: no exclamation marks, no dashes used as asides.
    assert.ok(!/[!—–]| -- /.test(text), text);
    // The small raise is one size on every button and in every play.
    assert.ok(!/2bb (or|to) 2\.5bb/.test(text) || /book/i.test(text), text);
  }
});

test('the small blind\'s calls are what the words say they are', () => {
  const threeBets = setOf(DEFENCE.value3bet);
  const big = (hand) => RANKS.indexOf(hand[0]) <= RANKS.indexOf('T') && RANKS.indexOf(hand[1]) <= RANKS.indexOf('T');
  const said = new Set(ALL_HANDS.filter((hand) => !threeBets.has(hand) && !['QTo', 'JTo'].includes(hand)
    && (['TT', '99', '88', '77'].includes(hand) || (hand.length === 3 && big(hand)))));
  assert.deepEqual([...said].sort(), [...setOf(DEFENCE.SB.call)].sort());
  // The big blind calls everything the small blind calls, down to the hands the words name.
  const bb = setOf(DEFENCE.BB.call);
  for (const hand of setOf(DEFENCE.SB.call)) assert.ok(bb.has(hand), hand);
  for (const [low, below] of [['22', null], ['A2s', null], ['65s', '54s'], ['A7o', 'A6o'], ['K9o', 'K8o'], ['Q9o', 'Q8o'], ['J9o', 'J8o'], ['T9o', 'T8o']]) {
    assert.ok(bb.has(low), low);
    if (below) assert.ok(!bb.has(below), below);
  }
});

test('queen-ten and jack-ten offsuit fold from the small blind, with a note, and call from the big blind', () => {
  const defend = (seat, hand) => adviseDefend({ hero: { seat, hand }, action: [['BTN', 'raise', 3]] });
  for (const hand of ['QTo', 'JTo']) {
    const sb = defend('SB', hand);
    assert.deepEqual(sb.correct, ['fold']);
    assert.ok(/exception/i.test(sb.note) && /QT offsuit and JT offsuit/.test(sb.why));
    assert.deepEqual(defend('BB', hand).correct, ['call']);
  }
  assert.equal(defend('SB', 'KTo').note, undefined);
  // Feedback says where the line is.
  assert.ok(/down to A7 offsuit/.test(defend('BB', 'A6o').why));
  assert.ok(/pairs from tens down to sevens/.test(defend('SB', '66').why));
  assert.ok(/3 ?-bet from either blind: JJ\+, AJs\+, AQo\+/.test(defend('SB', 'AQo').why));
});

test('the sums are asked in whole numbers, with answers clearly apart', () => {
  assert.deepEqual(SUM_KINDS.map((k) => k.key), ['even:3', 'even:2.5', 'even:2', 'both', 'enough', 'price:sb', 'price:bb', 'price:bbcall']);
  assert.deepEqual([...new Set(SUM_KINDS.map((k) => k.group))], ['steal', 'call']);
  const bars = Object.fromEntries(BREAK_EVEN.map(([size, pct]) => [size, pct]));
  for (const kind of SUM_KINDS) {
    const shapes = new Set();
    for (let i = 0; i < 300; i++) {
      const sum = kind.make();
      const at = `${kind.key}: ${sum.question}`;
      assert.equal(sum.key, kind.key);
      assert.equal(sum.bucket, 'sums');
      // A sum has a seat and a table, but no cards: the hand is not what is asked.
      assert.ok(sum.hero && !sum.hero.hand, at);
      readSpot(sum);
      const ids = sum.options.map((o) => o.id);
      assert.ok(sum.correct.length === 1 && ids.includes(sum.correct[0]) && new Set(ids).size === ids.length, at);
      assert.ok(sum.question.endsWith('?') && sum.why, at);
      const numbers = sum.options.map((o) => o.label).filter((l) => /^\d+%$/.test(l)).map((l) => parseInt(l, 10));
      if (numbers.length) {
        assert.equal(numbers.length, sum.options.length, at);
        assert.deepEqual([...numbers].sort((a, b) => a - b), numbers, at);
        const gap = Math.min(...numbers.slice(1).map((n, j) => n - numbers[j]));
        assert.ok(gap >= (kind.group === 'call' ? 5 : 4), `${at} -> ${numbers.join(', ')}`);
      }
      // A wrong answer is told what it was the answer to.
      for (const o of sum.options.filter((x) => !sum.correct.includes(x.id))) assert.ok(sum.explain(o.id).length > 15, `${at} / ${o.label}`);
      shapes.add(`${sum.question}|${sum.options.map((o) => o.label).join()}`);
    }
    // The same sum does not always come with the same answers in the same places.
    assert.ok(shapes.size >= 2, kind.key);
  }
  // "Often enough?" is never a knife-edge: at least 5 points clear of the bar either way.
  for (let i = 0; i < 400; i++) {
    const sum = SUM_KINDS.find((k) => k.key === 'enough').make();
    const size = Number(sum.question.match(/a ([\d.]+)bb raise/)[1]);
    const both = Number(sum.why.match(/Both fold (\d+)%/)[1]);
    assert.ok(Math.abs(both - bars[size]) >= 5, sum.why);
    assert.equal(sum.correct[0], both > bars[size] ? 'enough' : 'short');
  }
  // The price sums are the book's table, rounded the way the lessons round.
  for (let i = 0; i < 300; i++) {
    const sum = nextBlindSum('call');
    const info = readSpot(sum);
    const row = POT_ODDS.find((r) => r.steal === info.high);
    const field = sum.hero.seat === 'SB' ? 'sb' : info.callers.length ? 'bbAfterCall' : 'bbAfterFold';
    assert.equal(sum.correct[0], String(Math.round(row[field])), sum.question);
  }
  for (let i = 0; i < 50; i++) assert.ok(/^(even|both|enough)/.test(nextBlindSum('steal').key));
});

test('the quick facts, the cheat sheet and the price table say what the data says', () => {
  const fact = (id) => FACTS.find((f) => f.id === id);
  assert.deepEqual(['be-3', 'be-25', 'be-2'].map((id) => fact(id).a), BREAK_EVEN.map(([, pct]) => whole(pct)));
  assert.equal(fact('both').a, '64%');
  assert.equal(fact('default').a, STD);
  assert.equal(fact('small').a, SMALL);
  assert.equal(fact('aggro').a, SMALL);
  assert.equal(fact('val').a, DEFENCE.value3bet.join(', '));
  assert.equal(fact('odds-bb').a, `About ${whole(POT_ODDS.find((r) => r.steal === 3).bbAfterFold)}`);
  const ids = new Set();
  for (const f of FACTS) {
    assert.ok(!ids.has(f.id), f.id);
    ids.add(f.id);
    assert.ok(f.q.endsWith('?') && f.why, f.id);
    assert.ok(f.wrong.length === 3 && !f.wrong.includes(f.a) && new Set(f.wrong).size === 3, f.id);
  }
  // Where the answer is the small raise, no wrong answer is a size the book would also accept.
  for (const id of ['small', 'aggro']) {
    for (const w of fact(id).wrong) assert.ok(parseFloat(w) > SMALL_STEAL[1], `${id}: ${w}`);
  }
  // The cheat sheet opens on the rule used most, and gives one size for each kind of blind.
  assert.deepEqual(CHEAT.stealing.rows.slice(0, 4).map(([k, v]) => [k, v.match(/Raise to ([\d.]+bb)/)[1]]), [
    ['No read on the blinds', STD], ['Both blinds fold a lot', SMALL], ['A blind 3-bets a lot', SMALL], ['A blind calls a lot', STD],
  ]);
  assert.ok(CHEAT.sums.rows.some(([, v]) => v === BREAK_EVEN.map(([, pct]) => whole(pct)).join(', ')));
  assert.deepEqual(PRICE_TABLE.sizes, POT_ODDS.map((r) => r.steal));
  assert.deepEqual(PRICE_TABLE.rows.map(([, cells]) => cells), [
    POT_ODDS.map((r) => whole(r.sb)), POT_ODDS.map((r) => whole(r.bbAfterFold)), POT_ODDS.map((r) => whole(r.bbAfterCall)),
  ]);
});

test('each layer of a stealing chart lists only its own hands', () => {
  const want = setOf(PREFER_CALL);
  for (const chart of STEAL_CHARTS) {
    const [value, rest, extra] = chart.categories;
    assert.deepEqual(value.shorthand, PREFER_CALL.join(', '));
    const listed = setOf(rest.shorthand.split(', '));
    assert.equal(listed.size, rest.hands.size, chart.id);
    for (const hand of listed) assert.ok(rest.hands.has(hand) && !want.has(hand), `${chart.id} ${hand}`);
    assert.deepEqual([...setOf(extra.shorthand.split(', '))].sort(), [...setOf(MODERATE_ADDS[chart.id])].sort());
    // The headline is the range opened with no read, as a whole number.
    assert.equal(chart.figure[0], whole(POS[chart.id].pct));
    assert.equal(chart.pct.toFixed(2), MODERATE_PCT[chart.id].toFixed(2));
  }
  // The shorthand round-trips for any set of hands.
  for (const tokens of [DEFENCE.SB.call, DEFENCE.BB.call, PREFER_CALL, MODERATE_ADDS.BTN]) {
    assert.deepEqual([...setOf(shortTokens(setOf(tokens)))].sort(), [...setOf(tokens)].sort());
  }
  for (const chart of DEFEND_CHARTS) assert.ok(!/equity|43\.29/.test(`${chart.blurb} ${chart.note}`));
});

test('the range drills deal firm answers at a six-seat table', () => {
  const moods = new Set();
  const titles = new Set();
  for (let i = 0; i < 800; i++) {
    const spot = nextStealSpot({ recent: [] }, 6);
    assert.equal(spot.players, 6);
    // Only hands the book is firm about: never "raise or fold, both fine".
    assert.equal(spot.correct.length, 1, spot.key);
    assert.equal(!!spot.size, spot.correct[0] === 'open', spot.key);
    assert.ok(spot.title && spot.why && spot.lens.chart, spot.key);
    // A lone big blind is never called "the blinds".
    if (spot.hero.seat === 'SB') assert.ok(/big blind/.test(spot.title), spot.title);
    moods.add(spot.mood);
    titles.add(spot.title);
  }
  assert.deepEqual([...moods].sort(), [...STEAL_MOODS].sort());
  assert.ok(titles.has('Only one blind folds a lot') && titles.has('No read on the blinds') && titles.has('Both blinds fold a lot'));
  for (let i = 0; i < 400; i++) {
    const spot = nextDefendSpot({ recent: [] }, 6);
    assert.equal(spot.players, 6);
    assert.ok(/^The (cutoff|button) raises to (2\.5|3)bb( and the small blind folds)?\. What do you do\?$/.test(spot.question), spot.question);
    assert.equal(spot.question.includes('small blind folds'), spot.hero.seat === 'BB');
    if (spot.size) assert.ok(/3\.5 × (2\.5|3)bb/.test(spot.size.why), spot.size.why);
  }
  // Left to itself (the simulator), a spot is dealt at any table that has the seat.
  const sizes = new Set();
  for (let i = 0; i < 200; i++) sizes.add(nextStealSpot({ recent: [] }).players);
  assert.ok(sizes.size > 1);
});

test('the written hands agree with the engine and carry their chart and size', () => {
  const ids = new Set();
  for (const s of SPOTS) {
    assert.ok(!ids.has(s.id), s.id);
    ids.add(s.id);
    const full = dressed(s);
    if (!s.hero) {
      // A written question: its answers are sentences, and it ends in a question mark.
      assert.ok(s.question.endsWith('?') && s.options.length >= 3 && full === s, s.id);
      continue;
    }
    const steal = s.options.includes('open');
    assert.deepEqual((steal ? adviseSteal(s) : adviseDefend(s)).correct, s.correct, s.id);
    assert.equal(full.lens.hand, s.hero.hand);
    assert.equal(!!full.size, s.correct[0] !== 'fold' && s.correct[0] !== 'call', s.id);
    if (!steal) assert.ok(/raises to 3bb/.test(full.question), s.id);
  }
  assert.equal(sizeLabel(dressed(SPOTS.find((s) => s.id === 'st-book-1')).size), SMALL);
  assert.equal(sizeLabel(dressed(SPOTS.find((s) => s.id === 'st-derived-3')).size), STD);
  assert.equal(sizeLabel(dressed(SPOTS.find((s) => s.id === 'st-derived-size')).size), SMALL);
  assert.equal(sizeLabel(dressed(SPOTS.find((s) => s.id === 'bd-derived-aq')).size), '10.5bb');
});

test('"Your misses" can see every drill, and its practice round deals only what was missed', () => {
  // A steal's record is kept by seat, kind of blinds and hand. The map adds the kinds together.
  assert.equal(stealStat('BTN', 'T8o'), null);
  record('blinds', 'steal', 'BTN:tight:T8o', false);
  record('blinds', 'steal', 'BTN:unknown:T8o', true);
  record('blinds', 'steal', 'CO:unknown:T8o', false);
  assert.deepEqual(stealStat('BTN', 'T8o'), { n: 2, c: 1 });
  // Written hands and kinds of sum are told apart by key, so one round can hold both.
  const all = [...SPOTS, ...SUM_KINDS];
  const keys = all.map((s) => s.key || s.id);
  assert.equal(new Set(keys).size, keys.length);
  const some = pickSpots(all, ['st-book-2', 'both', 'price:bb']);
  assert.deepEqual(some.map((s) => s.key || s.id), ['st-book-2', 'both', 'price:bb']);
  assert.equal(typeof some[1].make, 'function');
  for (const kind of SUM_KINDS) assert.ok(kind.title && kind.why && kind.topic === 'blinds' && kind.bucket === 'sums', kind.key);
  // The page asks for all four buckets, and its practice button leads to the written-hands drill.
  const pages = readFileSync(new URL('../js/blinds/pages.js', import.meta.url), 'utf8');
  assert.ok(/buckets: \['steal', 'defend', 'sums', 'spots'\]/.test(pages));
  assert.ok(/practice: \{ route: 'bl-spots' \}/.test(pages) && /pickSpots\(all, params\.only\)/.test(pages));
});

test('each drill\'s page title is its title on the chapter page, and each lesson names its drill', () => {
  assert.deepEqual(chapter.drills.map((d) => d.route), ['bl-steal', 'bl-defend', 'bl-spots', 'bl-sums', 'facts-blinds']);
  const pages = readFileSync(new URL('../js/blinds/pages.js', import.meta.url), 'utf8');
  // The pages read their titles from the chapter list, so the two cannot drift apart.
  for (const d of chapter.drills.filter((x) => x.route.startsWith('bl-'))) assert.ok(pages.includes(`title: titleOf('${d.route}')`), d.route);
  assert.ok(pages.includes("title: 'Cheat sheet'") && !/title: '(Progress|Stealing|Steal sums)/.test(pages));
  assert.deepEqual(lessons.map((l) => l.id), ['bl-who', 'bl-size', 'bl-defend', 'bl-steal']);
  assert.deepEqual(lessons.map((l) => l.practice.route), ['bl-steal', 'bl-steal', 'bl-defend', 'bl-sums']);
  // The set after the first lesson is the button only, with no blind who 3-bets a lot.
  for (let i = 0; i < 300; i++) {
    const spot = nextStealSpot({ recent: [] }, 6, 'who');
    assert.equal(spot.hero.seat, 'BTN');
    assert.notEqual(spot.mood, 'aggro');
  }
  for (const lesson of lessons) {
    const drill = chapter.drills.find((d) => d.route === lesson.practice.route);
    assert.equal(lesson.practice.label, drill.title, lesson.id);
    assert.ok(lesson.steps.length >= 6 && lesson.steps.length <= 16, `${lesson.id}: ${lesson.steps.length} steps`);
  }
  // The sums lesson opens the sums on the half it has taught.
  assert.deepEqual(lessons.at(-1).practice.params, { filter: 'steal' });
  assert.ok(SUM_KINDS.some((k) => k.group === 'steal'));
});

test('the lessons ask before they tell, and every play names one action and one size', () => {
  const PLAY = /^(Fold|Call \d+(\.5)?bb|Raise to (2\.5|3)bb|3-bet to \d+(\.5)?bb)$/;
  let questions = 0;
  for (const lesson of lessons) {
    let quiet = 0;
    lesson.steps.forEach((step, i) => {
      const at = `${lesson.id} step ${i + 1}`;
      quiet = step.ask ? 0 : quiet + 1;
      // A question at least every third step.
      assert.ok(quiet <= 2, `${at}: three steps running without a question`);
      for (const play of [step.play, ...(step.whatIf || []).map((w) => w.play)].filter(Boolean)) assert.ok(PLAY.test(play), `${at}: ${play}`);
      if (!step.ask) return;
      questions += 1;
      assert.ok(step.ask.q.endsWith('?'), `${at}: ${step.ask.q}`);
      const right = [].concat(step.ask.correct);
      for (const o of step.ask.options) {
        assert.ok(!/^(yes|no)\b/i.test(o.label), `${at}: ${o.label}`);
        // Every wrong choice is told what is wrong with it in particular.
        assert.equal(!!o.why, !right.includes(o.id), `${at}: ${o.label}`);
      }
      // Three answers sit side by side only when all three are short enough to fit.
      if (step.ask.options.length > 2 && step.ask.options.every((o) => o.label.length <= 14)) {
        assert.ok(step.ask.options.every((o) => o.label.length <= 11), `${at}: ${step.ask.options.map((o) => o.label).join(' / ')}`);
      }
    });
  }
  assert.ok(questions >= 15);
  // The sizing rule is stated in the first lesson and summed up in the second.
  const text = strings(lessons).join(' ');
  assert.ok(/Your normal range, and a raise to 3bb/.test(text) && /The size goes by the blinds/.test(text));
  assert.ok(/The book gives the small raise as 2bb to 2\.5bb/.test(text));
  // The three sums are each attempted, not just shown.
  const asked = lessons.flatMap((l) => l.steps).filter((s) => s.ask).map((s) => s.ask.q).join(' ');
  assert.ok(/how many must work/.test(asked) && /How often do both blinds fold/.test(asked) && /what share of that 6\.5bb pot/.test(asked));
});

test('a lesson\'s what-if changes exactly one thing', () => {
  const blinds = (spot) => JSON.stringify([spot.reads || {}, spot.notes || {}]);
  for (const lesson of lessons) {
    let base = null;
    lesson.steps.forEach((step, i) => {
      base = step.spot || base;
      for (const w of step.whatIf || []) {
        const changed = [
          w.spot.hero.seat !== base.hero.seat,
          w.spot.hero.hand !== base.hero.hand,
          JSON.stringify(w.spot.action || []) !== JSON.stringify(base.action || []),
          blinds(w.spot) !== blinds(base),
        ].filter(Boolean).length;
        assert.equal(changed, 1, `${lesson.id} step ${i + 1}: ${w.label}`);
        assert.ok(w.text.length <= 260, w.label);
      }
    });
  }
});

test('the lessons draw their charts from the data', () => {
  const charts = lessons.flatMap((l) => l.steps).filter((s) => s.chart).map((s) => s.chart);
  assert.equal(charts.length, 4);
  const [button, cutoff, small, big] = charts;
  assert.deepEqual([...setOf(button.lit)].sort(), [...POS.BTN.hands].sort());
  assert.deepEqual(button.also, MODERATE_ADDS.BTN);
  assert.deepEqual([...setOf(cutoff.lit)].sort(), [...POS.CO.hands].sort());
  assert.deepEqual(cutoff.also, MODERATE_ADDS.CO);
  assert.deepEqual([small.lit, small.also, small.focus], [DEFENCE.SB.call, DEFENCE.value3bet, 'QTo']);
  assert.deepEqual([big.lit, big.also], [DEFENCE.BB.call, DEFENCE.value3bet]);
  // The hand a chart rings is one the step is about.
  assert.ok(setOf(MODERATE_ADDS.BTN).has(button.focus) && setOf(MODERATE_ADDS.CO).has(cutoff.focus));
});
