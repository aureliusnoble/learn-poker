// Post-flop basics: the book's sums come out as the book prints them, every
// spot the six drills deal states the answer that its cards and chips give
// when it is worked out again here, by other means, and nothing the book's
// rules leave undecided is ever dealt. Wet and dry are checked by trying every
// two cards a player could hold (the flush draws and straight outs they get),
// not by the app's own rule. The three-in-a-row runner and the step's own
// history are in test/flop-chain.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as data from '../js/data/flop.js';
import * as F from '../js/flop.js';
import lessons from '../js/data/lessons/flop.js';
import { CHART } from '../js/data/maths.js';
import { pricePct } from '../js/maths.js';
import { BREAK_EVEN, STEAL_REWARD } from '../js/data/blinds.js';
import { POS, expand } from '../js/ranges.js';
import { CHAPTERS, pathOf } from '../js/chapters.js';
import { PATH, CHAPTER_LINE, MAP, FLOP_ROLES } from '../js/data/map.js';
import { OPPONENTS } from '../js/opponents.js';
import { sourceFor, factSpot, FACT_SETS, ALL_FACTS } from '../js/sources.js';
import { readSpot, actionText, hasPosition } from '../js/table.js';

const N = 2000;
const source = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

/** Deals `n` spots from a drill, as a round would: the last few keys are kept as recent. */
function deal(next, n = N) {
  const round = { recent: [] };
  const out = [];
  for (let i = 0; i < n; i++) {
    const spot = next(round);
    assert.ok(spot, 'a spot is dealt');
    round.recent.push(spot.key);
    if (round.recent.length > 6) round.recent.shift();
    out.push(spot);
  }
  return out;
}

// ---- Cards, and an evaluator of its own (as in test/maths.test.mjs)

const RANKS = '23456789TJQKA';
const value = (card) => RANKS.indexOf(card[0]) + 2;
const SUITS = ['s', 'h', 'd', 'c'];
const PACK = SUITS.flatMap((s) => [...RANKS].map((r) => r + s));
const unseen = (...used) => PACK.filter((c) => !used.flat().includes(c));

function fives(cards) {
  const out = [];
  const go = (from, picked) => {
    if (picked.length === 5) return out.push(picked);
    for (let i = from; i < cards.length; i++) go(i + 1, [...picked, cards[i]]);
  };
  go(0, []);
  return out;
}

/** 0 high card, 1 pair, 2 two pair, 3 three of a kind, 4 straight, 5 flush, 6 full house, 7 four of a kind, 8 straight flush. */
function rankFive(five) {
  const vals = five.map(value).sort((a, b) => a - b);
  const flush = five.every((c) => c[1] === five[0][1]);
  const distinct = new Set(vals).size === 5;
  const wheel = distinct && vals.join() === '2,3,4,5,14';
  const straight = distinct && (vals[4] - vals[0] === 4 || wheel);
  const groups = Object.values(vals.reduce((n, v) => ({ ...n, [v]: (n[v] || 0) + 1 }), {})).sort((a, b) => b - a);
  if (straight && flush) return 8;
  if (groups[0] === 4) return 7;
  if (groups[0] === 3 && groups[1] === 2) return 6;
  if (flush) return 5;
  if (straight) return 4;
  if (groups[0] === 3) return 3;
  if (groups[0] === 2 && groups[1] === 2) return 2;
  return groups[0] === 2 ? 1 : 0;
}
const best = (cards) => Math.max(...fives(cards).map(rankFive));

// Ranks with the ace both high and low, and the ten windows of five ranks a straight can use.
const lowAce = (ranks) => (ranks.includes(14) ? [...ranks, 1] : ranks);
const WINDOWS = Array.from({ length: 10 }, (_, i) => [i + 1, i + 2, i + 3, i + 4, i + 5]);
const inWindow = (ranks, w) => new Set(lowAce(ranks).filter((v) => w.includes(v))).size;
/** Four or more different ranks inside one window of five: a straight draw (or better). */
const fourToStraight = (ranks) => WINDOWS.some((w) => inWindow(ranks, w) >= 4);
const madeStraight = (ranks) => WINDOWS.some((w) => inWindow(ranks, w) === 5);
/** Four or more cards of one suit. */
const fourToFlush = (cards) => SUITS.some((s) => cards.filter((c) => c[1] === s).length >= 4);
const suitMost = (cards) => Math.max(...SUITS.map((s) => cards.filter((c) => c[1] === s).length));

/** Every two-card holding from the cards not seen. */
function holdings(seen) {
  const rest = unseen(seen);
  const out = [];
  for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) out.push([rest[i], rest[j]]);
  return out;
}
/** True when some holding has four cards of one suit with these shared cards: a flush draw (or a flush). */
const flushCache = new Map();
function flushPossible(board) {
  // Only the suits matter: there are always cards of every suit left to hold.
  const id = board.map((c) => c[1]).sort().join('');
  if (!flushCache.has(id)) flushCache.set(id, holdings(board).some((hold) => fourToFlush([...hold, ...board])));
  return flushCache.get(id);
}

/**
 * What every pair of ranks a player could hold does with these shared cards:
 * { most, made, drawing }. `most` is the most straight outs any of them has
 * (cards, not ranks), `made` whether any makes a straight, and `drawing` the
 * set of those with a straight draw of 4 outs or more, or a straight.
 */
const reachCache = new Map();
function straightReach(board) {
  const br = board.map(value);
  const id = [...br].sort((x, y) => x - y).join();
  if (reachCache.has(id)) return reachCache.get(id);
  let most = 0;
  let made = false;
  const drawing = new Set();
  const held = (have, r) => have.filter((v) => v === r).length;
  for (let a = 2; a <= 14; a++) {
    for (let b = a; b <= 14; b++) {
      const have = [...br, a, b];
      if (held(have, a) > 4 || held(have, b) > 4) continue;
      if (madeStraight(have)) {
        made = true;
        drawing.add(`${a},${b}`);
        continue;
      }
      let outs = 0;
      for (let r = 2; r <= 14; r++) if (madeStraight([...have, r])) outs += 4 - held(have, r);
      most = Math.max(most, outs);
      if (outs >= 4) drawing.add(`${a},${b}`);
    }
  }
  const out = { most, made, drawing };
  reachCache.set(id, out);
  return out;
}

/** True when two ranks are close: two or fewer ranks between them, the ace high and low. */
const closeRanks = (x, y) => x !== y && [[x, y], ...(x === 14 ? [[1, y]] : []), ...(y === 14 ? [[x, 1]] : [])].some(([p, q]) => Math.abs(p - q) <= 3);

/** The test's own reading of a flop's shape: suited, connected, spread out. */
function ownTexture(flop) {
  const ranks = [...new Set(flop.map(value))];
  const suited = suitMost(flop) >= 2;
  const connected = ranks.length === 3 && WINDOWS.some((w) => inWindow(ranks, w) === 3);
  const spread = ranks.length > 1 && ranks.every((x) => ranks.every((y) => !closeRanks(x, y)));
  return { suited, connected, spread, wet: suited || connected, rainbow: suitMost(flop) === 1 };
}

/** '<K♥ 8♦ 2♣>' as cards. */
const cardsOf = (text) => text.split(' ').map((c) => c[0] + { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' }[c[1]]);

/** The unseen cards that would give you a straight you do not have yet. */
const straightOuts = (hero, board) => {
  const now = [...hero, ...board].map(value);
  if (madeStraight(now)) return [];
  return unseen(hero, board).filter((c) => madeStraight([...now, value(c)]));
};
/** Four ranks in a row with a free rank at both ends (not A-2-3-4 or J-Q-K-A): an open-ended straight draw. */
const openEnder = (hero, board) => {
  const r = new Set(lowAce([...hero, ...board].map(value)));
  for (let v = 2; v <= 10; v++) if ([0, 1, 2, 3].every((i) => r.has(v + i)) && !r.has(v - 1) && !r.has(v + 4)) return true;
  return false;
};
const flushDraw = (hero, board) => [...hero, ...board].filter((c) => c[1] === hero[0][1]).length === 4 && hero[0][1] === hero[1][1];

/** The test's own kind of a flop hand, or 'undecided' where the book's rules say nothing. */
function ownKind(hero, flop) {
  const fr = flop.map(value).sort((a, b) => b - a);
  if (new Set(fr).size !== 3 || suitMost(flop) === 3) return 'undecided';
  const [top, mid, bot] = fr;
  const [a, b] = hero.map(value).sort((x, y) => y - x);
  const cls = best([...hero, ...flop]);
  const draw = flushDraw(hero, flop) || straightOuts(hero, flop).length >= 4;
  if (cls === 4) return 'strong';
  if (a === b && fr.includes(a)) return 'strong';
  if (a !== b && fr.includes(a) && fr.includes(b)) return 'strong';
  if (cls >= 1 && draw) return 'undecided';
  if (a === b) return a > top ? 'strong' : a > mid ? 'medium' : 'weak';
  const paired = fr.includes(a) ? a : fr.includes(b) ? b : null;
  const kicker = paired === a ? b : a;
  if (paired === top) return top < 12 ? 'undecided' : kicker >= 11 ? 'strong' : 'medium';
  if (paired === mid) return kicker >= 8 ? 'medium' : 'undecided';
  if (paired === bot) return 'weak';
  if (draw) return 'draw';
  if (a > top && b > top) return 'undecided';
  return 'weak';
}

/** The test's own kind of a river hand: 'strong' | 'sdv' | 'none' | 'undecided'. */
function ownRiver(hero, board) {
  const br = board.map(value).sort((x, y) => y - x);
  if (new Set(br).size !== 5 || suitMost(board) > 2 || madeStraight(br)) return 'undecided';
  const [a, b] = hero.map(value).sort((x, y) => y - x);
  const cls = best([...hero, ...board]);
  if (cls === 4) return 'strong';
  if (a === b && br.includes(a)) return 'strong';
  if (a !== b && br.includes(a) && br.includes(b)) return a === br[0] && b === br[1] ? 'strong' : 'undecided';
  if (a === b) return a > br[0] ? 'strong' : br.filter((v) => v > a).length <= 2 ? 'sdv' : 'undecided';
  const paired = br.includes(a) ? a : br.includes(b) ? b : null;
  const kicker = paired === a ? b : a;
  if (paired === br[0]) return br[0] < 12 ? 'undecided' : kicker >= 11 ? 'strong' : 'sdv';
  if (paired === br[1]) return 'sdv';
  if (paired) return 'undecided';
  return a > br[0] ? 'undecided' : 'none';
}

/**
 * Checks a flop's wet or dry answer by trying every holding. Wet: some holding
 * has a flush draw, or a made straight. Dry: no holding has a flush draw, a
 * straight, or more than 4 straight outs (a gutshot at most: the book's
 * "little to no possible draws").
 */
function checkFlop(flop, answer, at) {
  const t = ownTexture(flop);
  const reach = straightReach(flop);
  if (answer === 'wet') {
    assert.ok(t.wet, `${at}: ${flop} is called wet`);
    assert.ok(flushPossible(flop) || reach.made, `${at}: ${flop} is wet, yet no holding has a flush draw or a straight`);
  } else {
    assert.equal(answer, 'dry', at);
    assert.ok(t.rainbow && t.spread, `${at}: ${flop} is dry but not three suits spread out`);
    assert.ok(!flushPossible(flop), `${at}: ${flop} is dry, yet a flush draw is possible`);
    assert.ok(!reach.made && reach.most <= 4, `${at}: ${flop} is dry, yet some holding has ${reach.made ? 'a straight' : `${reach.most} straight outs`}`);
  }
}

/** Every flop of three different ranks, three suits and spread out, as rank shapes 'K82'. */
const RANK_OF = (v) => RANKS[v - 2];
function dryShapes() {
  const out = [];
  for (let a = 14; a >= 2; a--) for (let b = a - 1; b >= 2; b--) for (let c = b - 1; c >= 2; c--) {
    if (!closeRanks(a, b) && !closeRanks(b, c) && !closeRanks(a, c)) out.push(RANK_OF(a) + RANK_OF(b) + RANK_OF(c));
  }
  return out;
}

// ---- The sums

test('the sums come out as the book prints them', () => {
  // Three-quarters of every pot the drill uses is a whole number of chips.
  for (const pot of F.SIZE_POTS) {
    assert.ok(pot % 4 === 0 && pot >= 8 && pot <= 200, `${pot}`);
    assert.equal(F.threeQuarters(pot), pot / 2 + pot / 4);
  }
  // The price each size gives him: your bet ÷ (the pot + your bet + his call).
  for (const s of data.SIZES) {
    const share = s.of[0] / s.of[1];
    assert.equal(Math.round((100 * share) / (1 + 2 * share)), s.price, s.id);
    assert.equal(F.priceFor(60, 60 * share), s.price, s.id);
    if (s.printed) assert.ok(Math.abs((100 * share) / (1 + 2 * share) - s.printed) < 0.35, `${s.id}: the book prints ${s.printed}`);
  }
  assert.deepEqual(data.SIZES.map((s) => s.price), [25, 29, 30, 33]);
  // How often a bluff must work: your bet ÷ (your bet + the pot).
  const be = data.SIZES.filter((s) => s.breakEven).map((s) => [s.id, Math.round((100 * s.of[0]) / (s.of[0] + s.of[1]))]);
  assert.deepEqual(be, [['half', 33], ['threequarters', 43], ['pot', 50]]);
  for (const s of data.SIZES.filter((x) => x.breakEven)) assert.equal(F.breakEvenPct((40 * s.of[0]) / s.of[1], 40), s.breakEven);
  // The two EV examples, worked out again from the printed fold equities.
  for (const [kind, want] of [['elastic', [5, 15, 30]], ['inelastic', [12.5, 6.25, 0]]]) {
    data.BLUFF_EV[kind].forEach((x, i) => {
      const s = data.SIZES.find((y) => y.id === x.size);
      assert.equal(x.bet, (data.BLUFF_EV.pot * s.of[0]) / s.of[1]);
      const ev = (x.fold / 100) * data.BLUFF_EV.pot - (1 - x.fold / 100) * x.bet;
      assert.ok(Math.abs(ev - x.ev) < 1e-9 && x.ev === want[i], `${kind} ${x.size}: ${ev}`);
      assert.ok(Math.abs(F.bluffEV(data.BLUFF_EV.pot, x.bet, x.fold / 100) - x.ev) < 1e-9);
    });
  }
  // Elastic: the biggest bluff is best. Inelastic: the smallest.
  const bestOf = (list) => list.reduce((m, x) => (x.ev > m.ev ? x : m)).size;
  assert.equal(bestOf(data.BLUFF_EV.elastic), 'pot');
  assert.equal(bestOf(data.BLUFF_EV.inelastic), 'half');
  // The SPR examples, and their bands.
  for (const x of data.SPR_EXAMPLES) assert.equal(Math.round((100 * x.stack) / x.pot) / 100, x.spr);
  assert.deepEqual(data.SPR_EXAMPLES.map((x) => F.sprBand(x.spr)), ['low', 'medium', 'high']);
  // The bands as printed, gaps and all.
  for (const [x, band] of [[0.5, 'low'], [2, 'low'], [2.5, null], [3, 'medium'], [6, 'medium'], [6.5, null], [7, 'high'], [12, 'high']]) assert.equal(F.sprBand(x), band, `${x}`);
  // The commit table.
  assert.deepEqual(F.COMMIT, {
    low: { toppair: true, overpair: true, top2: true },
    medium: { toppair: false, overpair: false, top2: true, set: true, nonnut: true },
    high: { toppair: false, overpair: false, top2: false, set: true, nut: true },
  });
  assert.equal(F.commits('low', 'set'), null, 'only what the table decides');
  // Where the book's two lines disagree, nothing is decided: a straight or flush that is not the nuts beats a set, which commits at a high SPR.
  assert.equal(F.commits('high', 'nonnut'), null);
});

test('the same sums as earlier chapters, read from their data', () => {
  // The bluff's break-even is the steal's risk ÷ (risk + reward), chapter 7.
  for (const [size, pct] of BREAK_EVEN) assert.equal(Math.round(1000 * F.breakEven(size, STEAL_REWARD)) / 10, pct, `${size}bb steal`);
  // The price he gets is the maths chapter's price, from the other side.
  for (const pot of [12, 24, 40, 60, 100]) for (const s of data.SIZES) {
    const bet = (pot * s.of[0]) / s.of[1];
    assert.equal(F.priceFor(pot, bet), pricePct(pot, bet, 0));
  }
  // His draws are the maths chapter's chart, second column, and the book's own table.
  const book = { 15: 31.2, 12: 25.5, 9: 19.1, 8: 17, 6: 12.8, 4: 8.5 };
  for (const d of data.HIS_DRAWS) {
    assert.equal(d.pct, CHART.find((r) => r[0] === d.outs)[1], d.name);
    assert.equal(d.pct, book[d.outs], d.name);
  }
  // The funnel starts from the app's chart for under the gun, hand for hand.
  const utg = new Set(data.FUNNEL.streets[0].range.flatMap(expand));
  assert.equal(utg.size, POS.UTG.hands.size);
  for (const hand of POS.UTG.hands) assert.ok(utg.has(hand), hand);
  // And it only narrows.
  const sets = data.FUNNEL.streets.map((s) => new Set([...s.range.flatMap(expand), ...(s.one ? [s.one.hand] : [])]));
  for (let i = 1; i < sets.length; i++) for (const hand of sets[i]) assert.ok(sets[i - 1].has(hand), `${data.FUNNEL.streets[i].id}: ${hand}`);
  // The fold-equity lists name the app's reads. They are the one list: the opponent model keeps none of its own.
  for (const list of Object.values(data.FOLD_EQUITY)) for (const id of list.types) assert.ok(OPPONENTS[id], id);
  assert.deepEqual(Object.values(data.FOLD_EQUITY).map((f) => f.label), ['Decent fold equity', 'Less fold equity']);
  for (const [id, o] of Object.entries(OPPONENTS)) assert.ok(!('afterFlop' in o) && !('foldEquity' in o), id);
});

// ---- Wet or dry

test('wet or dry: every flop is wet or dry by enumeration, and the feedback names why', () => {
  const shapes = new Set();
  for (const filter of ['flop', 'ALL']) {
    for (const spot of deal((round) => F.nextTextureSpot(round, filter))) {
      if (spot.key.startsWith('turn:')) continue;
      assert.equal(spot.board.length, 3);
      assert.ok(!spot.hero.cards, 'the flop alone');
      checkFlop(spot.board, spot.correct[0], spot.key);
      const t = ownTexture(spot.board);
      const why = spot.why.join(' ');
      if (t.suited) assert.match(why, /flush/, spot.key);
      if (t.connected) assert.match(why, /straight draws/, spot.key);
      if (!t.wet) assert.ok(why.includes(data.DRY_WORDS), spot.key);
      assert.equal(spot.key.split(':')[0], spot.correct[0], spot.key);
      assert.equal(spot.quick, true);
      assert.deepEqual(spot.options.map((o) => o.label), ['Wet', 'Dry']);
      if (spot.key === 'dry:high') shapes.add(spot.board.map((c) => c[0]).join(''));
    }
  }
  // Every dry high-card shape is dealt: 23 of them, the book's Q-7-3 among them (not just K-8-2 and three more).
  const all = dryShapes();
  assert.equal(all.length, 23);
  assert.deepEqual([...shapes].sort(), [...all].sort());
  assert.ok(shapes.has('Q73') && shapes.has('K82') && shapes.has('AT5') && shapes.has('J62'));
});

test('wet or dry: the one rule, and every flop the app names is what the rule and the enumeration say', () => {
  assert.equal(data.WET_WORDS, 'two of a suit, or three cards that fit in one straight');
  assert.equal(data.DRY_WORDS, 'three suits, and the cards spread out: at least three ranks between any two');
  assert.equal(data.TEXTURE_RULE, `Wet: ${data.WET_WORDS}. Dry: ${data.DRY_WORDS}.`);
  // The book's flops, and the quick fact's lists.
  for (const [kind, flop] of Object.entries(data.TEXTURE_BOOK)) {
    const answer = ['high', 'paired'].includes(kind) ? 'dry' : 'wet';
    checkFlop(flop, answer, kind);
    assert.equal(F.texture(flop).kind, kind);
  }
  const q73 = data.TURN_BOOK.semiwet.flop;
  assert.deepEqual(q73, ['Qh', '7d', '3c']);
  checkFlop(q73, 'dry', 'the book\'s Q-7-3');
  assert.equal(F.texture(q73).wet, false);
  for (const text of data.DRY_FLOPS) {
    checkFlop(cardsOf(text), 'dry', text);
    assert.equal(F.texture(cardsOf(text)).wet, false, text);
  }
  for (const text of data.WET_FLOPS) {
    checkFlop(cardsOf(text), 'wet', text);
    assert.equal(F.texture(cardsOf(text)).wet, true, text);
  }
  // Close: two or fewer ranks between. Q-T, Q-9, 7-4, A-J and A-4 are close; Q-8, 7-3 and A-5 are spread out.
  for (const [x, y] of [[12, 10], [12, 9], [7, 4], [14, 11], [14, 4]]) assert.ok(F.close(x, y) && closeRanks(x, y), `${x}-${y}`);
  for (const [x, y] of [[12, 8], [7, 3], [14, 5], [14, 10]]) assert.ok(!F.close(x, y) && !closeRanks(x, y), `${x}-${y}`);
  // In between: neither wet nor dry, and never dealt (K-Q-4, J-T-4, 9-6-3, 8-8-6).
  for (const flop of [['Kh', 'Qd', '4c'], ['Jh', 'Td', '4c'], ['9h', '6d', '3c'], ['8h', '8d', '6c']]) assert.equal(F.texture(flop).wet, null, flop.join());
  // The quick fact on dry flops varies: each time a dry flop from the list, and three wet ones.
  const fact = data.FACTS.find((f) => f.id === 'dry');
  const answers = new Set();
  for (let i = 0; i < 200; i++) {
    const spot = factSpot(fact);
    const right = spot.options.find((o) => spot.correct.includes(o.id)).label;
    answers.add(right);
    assert.ok(data.DRY_FLOPS.includes(right), right);
    for (const o of spot.options) if (!spot.correct.includes(o.id)) assert.ok(data.WET_FLOPS.includes(o.label), o.label);
    assert.equal(spot.options.length, 4);
  }
  assert.ok(answers.size >= 5, `${answers.size} different dry flops`);
});

test('wet or dry on the turn: a dry flop, a turn that does not pair it, and the change checked by enumeration', () => {
  const kinds = new Set();
  for (const filter of ['turn', 'ALL']) {
    for (const spot of deal((round) => F.nextTextureSpot(round, filter))) {
      if (filter === 'turn') assert.ok(spot.key.startsWith('turn:'), spot.key);
      if (!spot.key.startsWith('turn:')) continue;
      const flop = spot.board.slice(0, 3);
      const turn = spot.board[3];
      checkFlop(flop, 'dry', spot.key);
      assert.ok(!flop.some((c) => c[0] === turn[0]), `${spot.key}: the turn pairs the board`);
      assert.equal(spot.gap, true, 'a gap before the turn');
      const before = straightReach(flop);
      const after = straightReach(spot.board);
      if (spot.correct[0] === 'same') {
        // Still dry by the flop's test: no flush draw, no straight, a gutshot at most.
        assert.ok(!flushPossible(spot.board), `${spot.key}: ${spot.board} allows a flush draw`);
        assert.ok(!after.made && after.most <= 4, `${spot.key}: ${spot.board} gives some holding ${after.most} straight outs`);
        assert.ok(!flop.some((c) => c[1] === turn[1]), `${spot.key}: no change means a fourth suit`);
        assert.ok(!flop.some((c) => closeRanks(value(c), value(turn))), `${spot.key}: no change means far from every card`);
      } else {
        assert.equal(spot.correct[0], 'wetter');
        // Wetter: a flush draw is now possible, or some holding has a straight draw it did not have on the flop.
        const fresh = [...after.drawing].some((pair) => !before.drawing.has(pair));
        assert.ok(flushPossible(spot.board) || fresh, `${spot.key}: ${spot.board} is called wetter, yet no new draw`);
        if (spot.key !== 'turn:straight') assert.ok(flushPossible(spot.board) && !flushPossible(flop), spot.key);
        if (spot.key !== 'turn:flush') assert.ok(fresh, `${spot.key}: no new straight draw`);
      }
      assert.deepEqual(spot.options.map((o) => o.label), ['Wetter', 'No change']);
      kinds.add(spot.key);
    }
  }
  assert.equal(kinds.size, 4);
});

// ---- Four kinds of hand

test('the four kinds on the flop: each answer is the test\'s own reading of the cards, and nothing undecided is dealt', () => {
  const seen = new Set();
  const kickers = new Set();
  for (const filter of ['flop', 'ALL']) {
    for (const spot of deal((round) => F.nextHandSpot(round, filter))) {
      if (spot.board.length !== 3) continue;
      const kind = ownKind(spot.hero.cards, spot.board);
      assert.notEqual(kind, 'undecided', `${spot.key}: ${spot.hero.cards} on ${spot.board}`);
      assert.deepEqual(spot.correct, [kind], `${spot.key}: ${spot.hero.cards} on ${spot.board}`);
      assert.equal(spot.key.split(':')[0], kind);
      assert.deepEqual(spot.options.map((o) => o.label), ['Strong', 'Medium', 'Drawing', 'Weak']);
      assert.match(spot.why[1], /^Usually: /);
      seen.add(spot.key);
      if (spot.key === 'medium:midpair') kickers.add(value(spot.hero.cards.find((c) => !spot.board.some((b) => b[0] === c[0]))));
    }
  }
  assert.equal(seen.size, F.HAND_FLOP.length);
  // Middle pair is medium from an eight kicker, as the book's tables print it: eights and nines are dealt too.
  assert.ok(kickers.has(8) && kickers.has(9), [...kickers].join());
});

test('middle pair: medium with a kicker of eight or better, as in the book\'s two tables', () => {
  // 98 on K-8-2 and 98s on A-9-7 (the tables' medium rows), and T8, A8 on K-8-2.
  for (const [hero, flop] of [[['9h', '8h'], ['Kh', '8d', '2c']], [['9d', '8d'], ['Ah', '9s', '7s']], [['Th', '8c'], ['Kh', '8d', '2c']], [['As', '8c'], ['Kh', '8d', '2c']], [['Jd', '9c'], ['Ah', '9s', '7s']]]) {
    assert.equal(ownKind(hero, flop), 'medium', `${hero} on ${flop}`);
    assert.equal(F.handKind(hero, flop).kind, 'medium', `${hero} on ${flop}`);
    assert.equal(F.handKind(hero, flop).sub, 'midpair', `${hero} on ${flop}`);
  }
  // Below an eight the tables say nothing: not decided, never dealt.
  for (const [hero, flop] of [[['8h', '7c'], ['Kh', '8d', '2c']], [['9h', '6c'], ['Ah', '9s', '7d']]]) {
    assert.equal(ownKind(hero, flop), 'undecided', `${hero} on ${flop}`);
    assert.equal(F.handKind(hero, flop), null, `${hero} on ${flop}`);
  }
  // The rule on screen says the same: no "good kicker" for middle pair.
  assert.match(data.KIND_RULES[1][1], /middle pair with a kicker of eight or better/);
  assert.doesNotMatch(JSON.stringify(data.KIND_RULES), /good kicker/);
});

test('the three kinds on the river: each answer is the test\'s own reading, and the book\'s three hands are its own', () => {
  const seen = new Set();
  const above = new Set();
  for (const filter of ['river', 'ALL']) {
    for (const spot of deal((round) => F.nextHandSpot(round, filter))) {
      if (filter === 'river') assert.equal(spot.board.length, 5, spot.key);
      if (spot.board.length !== 5) continue;
      seen.add(spot.key);
      assert.deepEqual(spot.options.map((o) => o.label), ['Strong', 'Showdown value', 'Nothing']);
      if (spot.key.startsWith('book:')) {
        const b = data.SHOWDOWN_BOOK.find((x) => `book:${x.id}` === spot.key);
        assert.deepEqual([spot.hero.cards, spot.board], [b.hero, b.board]);
        assert.deepEqual(spot.correct, ['sdv']);
        assert.equal(spot.note || null, null, 'no exception: the rule covers all three');
        continue;
      }
      const kind = ownRiver(spot.hero.cards, spot.board);
      assert.notEqual(kind, 'undecided', `${spot.key}: ${spot.hero.cards} on ${spot.board}`);
      assert.deepEqual(spot.correct, [kind], `${spot.key}: ${spot.hero.cards} on ${spot.board}`);
      if (spot.key === 'river:sdv:pocket') above.add(spot.board.filter((c) => value(c) > value(spot.hero.cards[0])).length);
      // A missed draw was a draw on the flop.
      if (kind === 'none') {
        const flop = spot.board.slice(0, 3);
        assert.ok(flushDraw(spot.hero.cards, flop) || straightOuts(spot.hero.cards, flop).length >= 4, `${spot.key}: no draw on the flop`);
      }
    }
  }
  assert.equal(seen.size, F.HAND_RIVER.length);
  // A pocket pair has showdown value with one or two board cards above it: both are dealt.
  assert.deepEqual([...above].sort(), [1, 2]);
  // The book's own three, read again: the rule covers all three, the eights with two cards above them.
  for (const b of data.SHOWDOWN_BOOK) {
    assert.equal(ownRiver(b.hero, b.board), 'sdv', b.id);
    assert.equal(F.riverKind(b.hero, b.board).kind, 'sdv', b.id);
  }
  // Three or more cards above a pocket pair: not decided.
  assert.equal(ownRiver(['6d', '6s'], ['Jc', '7d', '4s', '9h', '3h']), 'undecided');
  assert.equal(F.riverKind(['6d', '6s'], ['Jc', '7d', '4s', '9h', '3h']), null);
  assert.match(data.RIVER_RULES[1][1], /a pocket pair with no more than two board cards above it/);
});

// ---- Read the table

/** Who raised last, from the plaques: the one whose last action was a raise or a 3-bet, while the other called. */
const lastRaiser = (acts) => {
  const raised = (x) => /^(raised|3-bet)$/.test(x);
  assert.ok(raised(acts.you) !== raised(acts.him), `${acts.you} / ${acts.him}`);
  assert.ok(acts.you === 'called' || acts.him === 'called', 'one of them called');
  return raised(acts.you) ? 'you' : 'him';
};

/** The checks every table spot shares: the plaques, the seats and who acts first. */
function checkTable(spot) {
  // Who did what before the flop is drawn on the plaques; the line under the table names the seats.
  assert.match(spot.pre, /^You are (under the gun|in [a-z ]+|on the button), he is (under the gun|in [a-z ]+|on the button)\.$/, spot.key);
  assert.ok(actionText(spot).startsWith(spot.pre), spot.key);
  assert.deepEqual(Object.values(F.ACTS).find((a) => a.you === spot.acts.you && a.him === spot.acts.him), spot.acts, spot.key);
  readSpot(spot);
  const raiser = lastRaiser(spot.acts);
  const { you, him } = spot.seats;
  assert.equal(F.situationOf(spot.situation).aggressor, raiser, spot.key);
  // Who acts first follows the seats.
  if (spot.checked) assert.ok(hasPosition(you, him) && raiser === 'you', `${spot.key}: he checks to a caller in position, or out of turn`);
  if (spot.lines) assert.ok(!hasPosition(you, him), `${spot.key}: you act first only out of position`);
  if (spot.bet && !spot.story) assert.ok(hasPosition(you, him), `${spot.key}: he bets first only when he acts first`);
  if (spot.story) {
    assert.deepEqual(spot.story.slice(-2), ['You check.', `He bets ${spot.bet}.`]);
    assert.ok(!hasPosition(you, him) && raiser === 'him', spot.key);
    assert.equal(spot.youChecked, true, 'your check is drawn');
  }
  return raiser;
}

test('read the table, who raised last: one question, from the plaques, and his bet', () => {
  const seen = new Set();
  for (const spot of deal((round) => F.nextTableSpot(round, 'role'))) {
    seen.add(spot.key);
    const type = spot.key.split(':')[0];
    assert.ok(type === 'who' || type === 'bet', spot.key);
    const raiser = checkTable(spot);
    assert.ok(!spot.size && !spot.alsoLog, `${spot.key}: one question, on the drill's own history`);
    if (type === 'who') {
      assert.deepEqual(spot.correct, [raiser], spot.key);
      assert.equal(spot.quote, true, 'You chose "You"');
    } else {
      assert.ok(spot.bet > 0, spot.key);
      assert.deepEqual(spot.correct, [raiser === 'him' ? 'cbet' : 'donk'], spot.key);
    }
  }
  assert.equal(seen.size, F.keysFor('table', 'role').length);
  assert.deepEqual(F.keysFor('table', 'role'), F.TABLE_ROLE);
});

test('read the table, the whole spot: who raised last, then wet or dry, then your hand, each worked out again', () => {
  const seen = new Set();
  const boards = { wet: 0, dry: 0 };
  const kinds = new Set();
  for (const spot of deal((round) => F.nextTableSpot(round, 'ALL'), 1000)) {
    seen.add(spot.key);
    assert.match(spot.key, /^read:/);
    const raiser = checkTable(spot);
    assert.equal(spot.hero.cards.length, 2);
    // The first question, then two more on the same table, each asked only after a right answer.
    assert.equal(spot.question, 'Who is the aggressor?');
    assert.deepEqual(spot.correct, [raiser]);
    assert.equal(spot.quote, true);
    const wet = spot.size;
    assert.equal(wet.follow, true);
    assert.equal(wet.when, raiser, 'only after the right answer');
    assert.equal(wet.fact, true);
    assert.deepEqual(wet.options.map((o) => o.label), ['Wet', 'Dry']);
    checkFlop(spot.board, wet.correct, spot.key);
    boards[wet.correct] += 1;
    const kind = wet.then;
    assert.equal(kind.fact, true);
    assert.ok(!kind.then, 'three questions');
    assert.deepEqual(kind.options.map((o) => o.label), ['Strong', 'Medium', 'Drawing', 'Weak']);
    const own = ownKind(spot.hero.cards, spot.board);
    assert.notEqual(own, 'undecided', `${spot.key}: ${spot.hero.cards} on ${spot.board}`);
    assert.equal(kind.correct, own, `${spot.key}: ${spot.hero.cards} on ${spot.board}`);
    kinds.add(own);
    assert.match(wet.question, raiser === 'you' ? /^You are the aggressor\. / : /^He is the aggressor\. /);
    assert.match(kind.question, new RegExp(`^${wet.correct === 'wet' ? 'Wet' : 'Dry'}\\. `));
    // One reason per question once all three are right; the step keeps its own history.
    assert.equal(spot.whyAll.length, 3);
    assert.deepEqual(spot.alsoLog, ['flop/read']);
    assert.equal(F.READ_LOG, 'flop/read');
  }
  assert.equal(seen.size, F.TABLE_READ.length);
  assert.deepEqual(F.keysFor('table'), F.TABLE_READ);
  assert.deepEqual(F.keysFor('table', null), F.TABLE_READ, 'no filter is the whole spot');
  // Wet and dry about as often; every kind of hand comes up.
  assert.ok(boards.wet > 350 && boards.dry > 350, JSON.stringify(boards));
  assert.deepEqual([...kinds].sort(), ['draw', 'medium', 'strong', 'weak']);
  // Two filters: the whole spot, and who raised last. A round of the whole spot is 6.
  assert.deepEqual(F.TABLE_FILTERS.map((f) => f.value), ['ALL', 'role']);
  assert.equal(F.tableRound('ALL'), 6);
  assert.equal(F.tableRound('role'), 12);
});

// ---- Size the bet

test('size the bet: three-quarters of a pot, among three or four amounts in any place, and his price for each size', () => {
  const seen = new Set();
  const places = new Set();
  const counts = new Set();
  const offered = new Set();
  for (const spot of deal((round) => F.nextSizeSpot(round))) {
    seen.add(spot.key);
    if (spot.key.startsWith('bet:')) {
      const { pot } = spot;
      assert.ok(spot.checked, spot.key);
      const amounts = spot.options.map((o) => Number(o.label.replace('Bet ', '')));
      assert.ok(amounts.length === 3 || amounts.length === 4, `${amounts}`);
      assert.deepEqual(amounts, [...amounts].sort((a, b) => a - b), 'ascending');
      assert.equal(new Set(amounts).size, amounts.length, 'no amount twice');
      assert.ok(amounts.every(Number.isInteger), `${pot}: ${amounts}`);
      // Each amount is a third, a half, two-thirds, three-quarters or the whole pot.
      const shares = { third: pot / 3, half: pot / 2, twothirds: (2 * pot) / 3, threequarters: (3 * pot) / 4, pot };
      for (const o of spot.options) assert.equal(Number(o.label.replace('Bet ', '')), shares[o.id], `${pot}: ${o.id}`);
      for (const o of spot.options) offered.add(o.id);
      // Three-quarters is always there, and right.
      const at = spot.options.findIndex((o) => o.id === 'threequarters');
      assert.ok(at >= 0, 'three-quarters is offered');
      assert.deepEqual(spot.correct, ['threequarters']);
      assert.equal(spot.options[at].label, `Bet ${(3 * pot) / 4}`);
      places.add(`${at + 1} of ${amounts.length}`);
      counts.add(amounts.length);
      const kind = ownKind(spot.hero.cards, spot.board);
      assert.equal(kind, spot.key === 'bet:value' ? 'strong' : 'draw', `${spot.key}: ${spot.hero.cards} on ${spot.board}`);
      // A semi-bluff is a flush draw or an open-ended straight draw: never a gutshot.
      if (spot.key === 'bet:semi') {
        const h = spot.hero.cards;
        const open = openEnder(h, spot.board);
        assert.ok(flushDraw(h, spot.board) || open, `${h} on ${spot.board}: ${straightOuts(h, spot.board).length} outs`);
        if (!flushDraw(h, spot.board)) assert.equal(straightOuts(h, spot.board).length, 8);
      }
    } else {
      const answer = Math.round((100 * spot.myBet) / (spot.pot + 2 * spot.myBet));
      assert.deepEqual(spot.correct, [`p${answer}`]);
      assert.equal(answer, data.SIZES.find((s) => `price:${s.id}` === spot.key).price);
      assert.equal(spot.board.length, 0);
    }
  }
  assert.equal(seen.size, F.SIZE_DECK.length);
  // Its place is no clue: second, third and last of three or four all come up.
  assert.deepEqual([...places].sort(), ['2 of 3', '3 of 3', '3 of 4', '4 of 4']);
  assert.deepEqual([...counts].sort(), [3, 4]);
  assert.deepEqual([...offered].sort(), ['half', 'pot', 'third', 'threequarters', 'twothirds']);
});

test('size the bet: every layout keeps three-quarters, whole chips and ascending amounts', () => {
  const at = new Set();
  for (let i = 0; i < 4000; i++) {
    const { pot, bets } = F.betLayout();
    const ids = bets.map((b) => b.id);
    assert.ok(ids.includes('threequarters'), ids.join());
    assert.ok(bets.every((b) => Number.isInteger(b.bet)), `${pot}: ${bets.map((b) => b.bet)}`);
    assert.deepEqual(bets.map((b) => b.bet), bets.map((b) => b.bet).sort((x, y) => x - y));
    at.add(ids.indexOf('threequarters'));
  }
  assert.deepEqual([...at].sort(), [1, 2, 3]);
});

// ---- Bluffs: who folds, how big

test('bluffs: the book\'s fold equity by type, elastic or not, and the break-even', () => {
  const seen = new Set();
  const dealt = new Set();
  for (const spot of deal((round) => F.nextBluffSpot(round))) {
    seen.add(spot.key);
    const [type, id] = spot.key.split(':');
    if (type === 'read') {
      dealt.add(id);
      const fold = id === data.FIT_OR_FOLD.id ? data.FIT_OR_FOLD.fold : Object.keys(data.FOLD_EQUITY).find((f) => data.FOLD_EQUITY[f].types.includes(id));
      assert.ok(fold, id);
      assert.deepEqual(spot.correct, [fold]);
      assert.deepEqual(spot.options.map((o) => o.label), ['Decent fold equity', 'Less fold equity']);
      // The reason starts with the player, cased as a sentence: "A weak-tight player", never "A Weak-tight".
      assert.doesNotMatch(spot.why[0], /^A [A-Z][a-z]+-/, spot.why[0]);
      assert.equal(spot.read.text, id === data.FIT_OR_FOLD.id ? data.FIT_OR_FOLD.text : OPPONENTS[id].text);
      assert.equal(ownKind(spot.hero.cards, spot.board), 'weak', 'a missed flop');
    } else if (type === 'size') {
      assert.deepEqual(spot.correct, [id === 'elastic' ? 'pot' : 'half']);
      assert.deepEqual(spot.options.map((o) => o.label), ['Half pot', 'Full pot']);
    } else {
      const answer = Math.round((100 * spot.myBet) / (spot.myBet + spot.pot));
      assert.deepEqual(spot.correct, [`p${answer}`]);
      assert.equal(answer, data.SIZES.find((s) => s.id === id).breakEven);
    }
  }
  assert.equal(seen.size, F.BLUFF_DECK.length);
  // The types the book does not list are never dealt.
  for (const id of ['rec', 'passive', 'aggro3b', 'isoraiser', 'unknown']) assert.ok(!dealt.has(id), id);
});

// ---- How deep

/** The top card of the best straight in these ranks, or 0. */
const straightTop = (ranks) => Math.max(0, ...WINDOWS.filter((w) => inWindow(ranks, w) === 5).map((w) => w[4]));

/** The test's own nut check, for the two shapes the drill deals. */
function ownNut(hero, flop) {
  const mine = [...hero, ...flop];
  if (suitMost(flop) === 3) {
    // A flush on one suit, no two flop cards close: nothing beats a flush but a higher one.
    const s = flop[0][1];
    const top = (cards) => cards.filter((c) => c[1] === s).map(value).sort((a, b) => b - a);
    const me = top(mine);
    return holdings(mine).every((hold) => {
      const his = top([...hold, ...flop]);
      if (his.length < 5) return true;
      for (let k = 0; k < 5; k++) if (his[k] !== me[k]) return his[k] < me[k];
      return true;
    });
  }
  // A straight on three suits and an unpaired flop: only a higher straight beats it.
  assert.equal(suitMost(flop), 1);
  const me = straightTop(mine.map(value));
  return holdings(mine).every((hold) => straightTop([...hold, ...flop].map(value)) <= me);
}

test('how deep: the SPR is inside a band, the band and the commit are the book\'s table, the hand is what it says', () => {
  const seen = new Set();
  for (const spot of deal((round) => F.nextSprSpot(round))) {
    seen.add(spot.key);
    const [, band, hand] = spot.key.split(':');
    const effective = Math.min(spot.stacks.you, spot.stacks.him);
    const x = effective / spot.pot;
    const own = x <= 2 ? 'low' : x >= 3 && x <= 6 ? 'medium' : x >= 7 ? 'high' : null;
    assert.ok(own, `${spot.key}: an SPR of ${x} is in a gap`);
    assert.deepEqual(spot.correct, [own]);
    assert.equal(own, band);
    // The book's 3-bet pots of 4 or less: no top pair or overpair at a medium SPR that low.
    if (band === 'medium' && (hand === 'toppair' || hand === 'overpair')) assert.ok(x >= 5, `${spot.key}: ${x}`);
    // A straight or flush that is not the nuts is never dealt at a high SPR: the book's two lines disagree there.
    assert.ok(!(band === 'high' && hand === 'nonnut'), spot.key);
    // After a wrong band, the reason is the band alone; once both are right, both lines.
    assert.equal(spot.why.length, 1);
    assert.equal(spot.whyAll.length, 2);
    assert.ok(!spot.size.then, 'two questions');
    assert.equal(spot.size.follow, true);
    assert.equal(spot.size.when, band);
    assert.equal(spot.size.correct, F.COMMIT[band][hand] ? 'commit' : 'no');
    const h = spot.hero.cards;
    const f = spot.board;
    const fr = f.map(value).sort((a, b) => b - a);
    const [a, b] = h.map(value).sort((p, q) => q - p);
    if (hand === 'toppair') {
      const kicker = a === fr[0] ? b : b === fr[0] ? a : null;
      assert.ok(a !== b && kicker !== null && kicker >= 11 && !fr.includes(kicker), `${h} on ${f}`);
    }
    if (hand === 'overpair') assert.ok(a === b && a > fr[0], `${h} on ${f}`);
    if (hand === 'top2') assert.deepEqual([a, b], fr.slice(0, 2), `${h} on ${f}`);
    if (hand === 'set') assert.ok(a === b && fr.includes(a), `${h} on ${f}`);
    if (hand === 'nut' || hand === 'nonnut') {
      const cls = best([...h, ...f]);
      assert.ok(cls === 4 || cls === 5, `${h} on ${f}`);
      assert.equal(ownNut(h, f), hand === 'nut', `${spot.key}: ${h} on ${f}`);
      if (cls === 5) assert.ok(!madeStraight(f.map(value)) && !WINDOWS.some((w) => inWindow(f.map(value), w) >= 2), `${f}: a straight flush could come`);
    }
  }
  assert.equal(seen.size, F.SPR_DECK.length);
});

// ---- Lists and keys

test('every key belongs to one drill, deals from its key, and has a title and a reason', () => {
  const all = F.BUCKETS.flatMap((b) => F.keysFor(b));
  assert.equal(new Set(all).size, all.length, 'no key in two drills');
  for (const bucket of F.BUCKETS) {
    for (const item of F.itemsOf(bucket)) {
      assert.ok(item.title && item.why, `${bucket} ${item.key}`);
      const spot = F.spotAt(item.key);
      assert.equal(spot.bucket, bucket, item.key);
      assert.equal(spot.key, item.key);
      assert.ok(spot.options.some((o) => spot.correct.includes(o.id)), item.key);
      assert.equal(spot.shuffle, false, item.key);
      for (const text of [spot.title, spot.question, ...[].concat(spot.why), ...spot.options.map((o) => o.label)]) {
        assert.doesNotMatch(String(text), /!|—/, `${item.key}: ${text}`);
      }
    }
  }
  // Today's practice and the simulator rebuild each item from its key.
  for (const [route, bucket] of [['f-table', 'table'], ['f-texture', 'texture'], ['f-hand', 'hand'], ['f-size', 'size'], ['f-bluff', 'bluff'], ['f-spr', 'spr']]) {
    const src = sourceFor(route);
    assert.ok(src, route);
    assert.equal(src.log, `flop/${bucket}`);
    for (const key of F.keysFor(bucket)) assert.equal(src.find(key).key, key);
  }
  assert.deepEqual(F.keysFor('texture', 'turn'), ['turn:flush', 'turn:straight', 'turn:both', 'turn:none']);
});

test('the quick facts: one right answer, three wrong, and the set is listed', () => {
  const ids = new Set();
  for (const f of data.FACTS) {
    assert.ok(!ids.has(f.id), f.id);
    ids.add(f.id);
    assert.equal(f.wrong.length, 3, f.id);
    assert.ok(!f.wrong.includes(f.a), f.id);
    for (const text of [f.q, f.a, f.why, ...f.wrong]) assert.doesNotMatch(text, /!|—/, f.id);
  }
  assert.ok(FACT_SETS.some((s) => s.value === 'flop' && s.facts === data.FACTS));
  assert.equal(ALL_FACTS.filter((f) => f.topic === 'flop').length, data.FACTS.length);
  // The chapter's facts are one of the facts drills, at the usual address; the old one is sent there.
  assert.equal(sourceFor('f-facts'), null);
  const src = sourceFor('facts-flop');
  assert.equal(src.log, 'flop/facts');
  assert.ok(src.has(data.FACTS[0].id));
  assert.match(source('js/app.js'), /'f-facts': 'facts-flop'/);
  // Number answers come smallest first.
  for (const id of ['price-34', 'price-12']) {
    const spot = factSpot(data.FACTS.find((f) => f.id === id));
    const nums = spot.options.map((o) => parseFloat(o.label));
    assert.deepEqual(nums, [...nums].sort((a, b) => a - b), id);
  }
});

// ---- The chapter

test('the chapter: its parts, its path, its drills, and where it sits', () => {
  const chapter = CHAPTERS.find((c) => c.id === 'flop');
  assert.equal(chapter.title, 'Post-flop basics');
  assert.equal(chapter.blurb, 'What to read on every flop before you decide: your role, the board, your hand.');
  assert.equal(CHAPTER_LINE.flop, 'Your play before the flop made you the aggressor or a caller. Now read the board and your hand.');
  assert.deepEqual(PATH.at(-1), { title: 'After the flop', hint: 'What to read on every flop. The book\'s later chapters decide with it.', chapters: ['flop'] });
  assert.deepEqual(chapter.parts.map((p) => [p.title, p.steps]), [['Read the flop', 11], ['Read the player and the stacks', 5]]);
  const path = pathOf(chapter);
  assert.equal(path.length, 16);
  assert.deepEqual(path.map((s) => (s.kind === 'lesson' ? s.id : `${s.route}${s.filter ? `/${s.filter}` : ''} ${s.title}`)), [
    'f-role', 'f-table/role Read the table: who raised last',
    'f-texture', 'f-texture/flop Wet or dry: the flop',
    'f-hands', 'f-hand/flop Strong, medium, draw or weak: the flop',
    'f-size', 'f-size Size the bet',
    'f-showdown', 'f-hand/river Strong, showdown value or nothing: the river',
    'f-table Read the table: the whole spot',
    'f-range',
    'f-bluff', 'f-bluff Bluffs: who folds, how big',
    'f-stacks', 'f-spr How deep: the SPR, then commit',
  ]);
  // Step 11 has its own history: the answers of step 2 cannot tick it.
  assert.deepEqual(path.filter((s) => s.route === 'f-table').map((s) => s.log), ['flop/table@role', 'flop/read']);
  assert.deepEqual(chapter.lessons.map((l) => l.id), ['f-role', 'f-texture', 'f-hands', 'f-size', 'f-showdown', 'f-range', 'f-bluff', 'f-stacks']);
  // f-range has no practice of its own: its last button goes back to the chapter, where Bluffing is next.
  assert.equal(lessons.find((l) => l.id === 'f-range').practice, undefined);
  // More practice: the turn filter of Wet or dry, and the quick facts.
  assert.deepEqual(chapter.side.map((d) => d.route), ['f-texture/turn']);
  assert.ok(chapter.drills.find((d) => d.route === 'facts-flop').extra);
  // Every route is wired, and every file is precached.
  const app = source('js/app.js');
  for (const route of ['f-learn', 'f-table', 'f-texture', 'f-hand', 'f-size', 'f-bluff', 'f-spr', 'f-missed', 'f-progress']) assert.ok(app.includes(`'${route}'`), route);
  const sw = source('sw.js');
  for (const file of ['js/flop.js', 'js/flop/pages.js', 'js/data/flop.js', 'js/data/lessons/flop.js']) assert.ok(sw.includes(`'${file}'`), file);
  // Snap drill: 20 flops; every other round is 12.
  const pages = source('js/flop/pages.js');
  assert.match(pages, /route: 'f-texture', bucket: 'texture', next: nextTextureSpot, filters: TEXTURE_FILTERS, params, total: 20/);
  assert.match(pages, /total = 12/);
  assert.match(pages, /route: 'f-table', bucket: 'table', next: nextTableSpot, filters: TABLE_FILTERS, params, total: tableRound/);
});

test('the map: the role each pre-flop play leads to', () => {
  for (const row of MAP) {
    assert.ok(Array.isArray(row.flop) && row.flop.length, row.id);
    for (const [play, role] of row.flop) assert.ok(play && role in FLOP_ROLES, `${row.id}: ${play}`);
  }
  const roleOf = Object.fromEntries(MAP.flatMap((row) => row.flop));
  assert.equal(roleOf['Open'], 'aggressor');
  assert.equal(roleOf['3-bet'], 'aggressor');
  assert.equal(roleOf['Cold call'], 'caller');
  assert.equal(roleOf['Limp behind'], 'nobody');
  assert.equal(roleOf['Check in the big blind'], 'nobody');
  assert.equal(roleOf['Call a 4-bet'], 'caller');
  // The lesson's rows are the map's.
  const step = lessons.find((l) => l.id === 'f-role').steps.find((s) => s.head === 'Every play you know, sorted');
  assert.deepEqual(step.rows.map(([k]) => k), Object.values(FLOP_ROLES));
  assert.match(step.rows[0][1], /^Open, steal, raise the limpers, 3-bet, squeeze, 4-bet$/);
  assert.match(step.rows[1][1], /^Cold call, over-call, call in a blind, call a 3-bet, call a 4-bet$/);
  assert.match(step.rows[2][1], /^Limp behind, check in the big blind: a limped pot\. This chapter leaves it out$/);
});

test('the lessons: every spot can be drawn, every book figure is read from the data', () => {
  for (const lesson of lessons) {
    for (const step of lesson.steps) {
      for (const spot of [step.spot, step.after].filter(Boolean)) {
        readSpot(spot);
        actionText(spot);
      }
    }
    const text = JSON.stringify(lesson);
    assert.doesNotMatch(text, /!|—/, lesson.id);
    assert.doesNotMatch(text, /\b(color|favor|center|analyze|recognize)\b/i, lesson.id);
  }
  // The book's flops are drawn as the book prints them, its Q-7-3 called dry, and the turn set apart.
  const texture = lessons.find((l) => l.id === 'f-texture');
  for (const flop of Object.values(data.TEXTURE_BOOK)) assert.ok(texture.steps.some((s) => s.spot && s.spot.board.join() === flop.join()), flop.join());
  const q73 = texture.steps.find((s) => s.spot && s.spot.board.join() === 'Qh,7d,3c');
  assert.ok(q73 && /is dry/.test(q73.text), 'Q-7-3 is dry');
  for (const lesson of lessons) for (const step of lesson.steps) if (step.spot && step.spot.board && step.spot.board.length > 3) assert.equal(step.spot.gap, true, `${lesson.id}: ${step.head}`);
  // The four kinds are taught before they are drilled: the rule rows, with the eight kicker.
  const hands = lessons.find((l) => l.id === 'f-hands');
  assert.ok(hands.steps.some((s) => s.rows && s.rows.map(([k]) => k).join() === data.KIND_RULES.map(([k]) => k).join()), 'the rule rows');
  // The wet and dry words are the one rule's.
  assert.ok(JSON.stringify(texture).includes(data.WET_WORDS) && JSON.stringify(texture).includes(data.DRY_WORDS));
  // The full house: every hand that beats it is listed, and the lesson leads with the board.
  const range = lessons.find((l) => l.id === 'f-range');
  assert.ok(JSON.stringify(range).includes('Any ace, king or ten beats it, and so does any pair from 88 up.'));
  assert.ok(range.steps.at(-1).ask, 'f-range ends on a question');
  assert.ok(hands.steps.at(-1).ask, 'f-hands ends on a question');
  // The step 11 drill and the lessons: no exclamation marks, no "Bluff or not" left over.
  assert.doesNotMatch(JSON.stringify(lessons), /Bluff or not|Little fold equity/);
  for (const lesson of lessons) for (const step of lesson.steps) if (step.spot && step.spot.pre) assert.match(step.spot.pre, /^You are /, `${lesson.id}: ${step.head}`);
  // The funnel's charts are the book's ranges; the turn's is listed in the answer to its question.
  for (const street of data.FUNNEL.streets) {
    const drawn = range.steps.some((s) => s.chart && s.chart.lit === street.range);
    const listed = range.steps.some((s) => s.ask && s.ask.why.includes(street.range.join(', ')));
    assert.ok(drawn || (street.id === 'turn' && listed), street.id);
  }
});
