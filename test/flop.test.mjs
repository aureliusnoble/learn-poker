// Post-flop basics: the book's sums come out as the book prints them, every
// spot the six drills deal states the answer that its cards and chips give
// when it is worked out again here, by other means, and each drill deals only
// clear cases of what the book decides. Wet and dry are checked by trying every
// two cards a player could hold (the flush draws and straight outs they get),
// not by the app's own rule. The runner of the three questions, the ticks and
// a saved state from the first version of the chapter are in
// test/flop-chain.test.mjs and test/flop-saved.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as data from '../js/data/flop.js';
import * as F from '../js/flop.js';
import lessons from '../js/data/lessons/flop.js';
import { CHART } from '../js/data/maths.js';
import { pricePct } from '../js/maths.js';
import { POS, expand } from '../js/ranges.js';
import { CHAPTERS, pathOf, sideDrills } from '../js/chapters.js';
import { PATH, CHAPTER_LINE, MAP } from '../js/data/map.js';
import { OPPONENTS } from '../js/opponents.js';
import { sourceFor, factSpot, FACT_SETS, ALL_FACTS } from '../js/sources.js';
import { readSpot, actionText } from '../js/table.js';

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

/**
 * A flop hand of one item as the book's two tables show it. Medium hands sit under a queen or better: second pair
 * is eights or better, a pocket pair nines or better. Top pair is on a queen or better, and to be strong on a
 * queen-high flop its kicker is a king or an ace (the tables' jack is on king-high and ace-high flops).
 */
function asTheBookShows(sub, kind, hero, flop) {
  const [top, mid, bot] = flop.map(value).sort((x, y) => y - x);
  const [hi, lo] = hero.map(value).sort((x, y) => y - x);
  const kicker = [hi, lo].find((v) => ![top, mid, bot].includes(v));
  if (sub === 'toppair') return top >= 12 && (kind === 'strong' ? kicker >= (top === 12 ? 13 : 11) : kicker <= 10);
  if (sub === 'underpair') return hi === lo && hi >= 9 && hi < top && hi > mid && top >= 12;
  if (sub === 'midpair') return [hi, lo].includes(mid) && mid >= 8 && top >= 12 && kicker >= 9;
  if (sub === 'smallpair') return hi === lo && hi <= 8 && hi < mid;
  if (sub === 'bottom') return [hi, lo].includes(bot) && bot <= 8;
  return true;
}

/**
 * A straight draw: open-ended is told from the cards (2-3-4-5 is: an ace or a six completes it), the feedback
 * says which, and the ring is four cards of the draw, the four in a row when it is open-ended.
 */
function checkStraightDraw(hero, flop, mark, open, line) {
  const at = `${hero} on ${flop}`;
  assert.equal(open, openEnder(hero, flop), at);
  assert.equal(line, open ? 'No pair, but four cards in a row: a straight draw.' : 'No pair, but four cards to a straight: a draw.', at);
  const ranks = mark.map(value).sort((x, y) => x - y);
  assert.ok(mark.length === 4 && new Set(ranks).size === 4 && fourToStraight(ranks), `${at}: ${mark} is ringed`);
  for (const card of mark) assert.ok([...hero, ...flop].includes(card), at);
  if (open) assert.equal(ranks[3] - ranks[0], 3, `${at}: ${mark} is not the four in a row`);
}

/**
 * The test's own reading of a river hand: 'strong' | 'sdv' | 'undecided'.
 * Strong is only a hand nobody would check: a set, or two pair with both your
 * cards, on a board with no pair, no three of a suit and no four cards to a
 * straight. Showdown value is the book's three hands and their like.
 */
function ownRiver(hero, board) {
  const br = board.map(value).sort((x, y) => y - x);
  if (new Set(br).size !== 5 || suitMost(board) > 2) return 'undecided';
  const [a, b] = hero.map(value).sort((x, y) => y - x);
  if (best([...hero, ...board]) >= 4) return 'undecided';
  const both = a === b ? br.includes(a) : br.includes(a) && br.includes(b);
  if (both) return fourToStraight(br) ? 'undecided' : 'strong';
  if (a === b) {
    const above = br.filter((v) => v > a).length;
    return above === 1 || above === 2 ? 'sdv' : 'undecided';
  }
  const paired = br.includes(a) ? a : br.includes(b) ? b : null;
  const kicker = paired === a ? b : a;
  if (paired === br[0]) return br[0] >= 12 && kicker <= 10 ? 'sdv' : 'undecided';
  if (paired === br[1]) return 'sdv';
  return 'undecided';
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

/** The share of the pot each size is. */
const SHARE = { half: 1 / 2, twothirds: 2 / 3, threequarters: 3 / 4, pot: 1 };

test('the sums come out as the book prints them', () => {
  // Three-quarters of every pot the drill uses is a whole number of chips: half, then half of that again.
  for (const pot of F.SIZE_POTS) {
    assert.ok(pot % 4 === 0 && pot >= 8 && pot <= 200, `${pot}`);
    assert.equal(F.threeQuarters(pot), pot / 2 + pot / 4);
    assert.equal(F.quarterLine(pot), `Half of ${pot} is ${pot / 2}, half of that is ${pot / 4}: bet ${(3 * pot) / 4}.`);
  }
  // The price each size gives him: your bet ÷ (the pot + your bet + his call), as the book prints it.
  for (const s of data.SIZES) {
    const share = SHARE[s.id];
    assert.ok(Math.abs((100 * share) / (1 + 2 * share) - parseFloat(s.price)) < 0.35, `${s.id}: the book prints ${s.price}`);
    assert.equal(pricePct(60, 60 * share, 0), Math.round((100 * share) / (1 + 2 * share)), s.id);
  }
  assert.deepEqual(data.SIZES.map((s) => s.price), ['25%', '28.5%', '30.3%', '33.3%']);
  assert.equal(data.PRICE_LINE, Math.round(parseFloat(data.SIZES.find((s) => s.id === 'threequarters').price)));
  // How often a bluff must work: your bet ÷ (your bet + the pot).
  const be = data.SIZES.filter((s) => s.breakEven).map((s) => [s.id, Math.round((100 * SHARE[s.id]) / (SHARE[s.id] + 1))]);
  assert.deepEqual(be, [['half', 33], ['threequarters', 43], ['pot', 50]]);
  assert.deepEqual(data.SIZES.filter((s) => s.breakEven).map((s) => s.breakEven), [33, 43, 50]);
  // The two bluff examples, worked out again from the printed folds.
  for (const [kind, want] of [['more', [5, 15, 30]], ['same', [12.5, 6.25, 0]]]) {
    data.BLUFF_EV[kind].forEach((x, i) => {
      assert.equal(x.bet, data.BLUFF_EV.pot * SHARE[x.size]);
      const ev = (x.fold / 100) * data.BLUFF_EV.pot - (1 - x.fold / 100) * x.bet;
      assert.ok(Math.abs(ev - x.ev) < 1e-9 && x.ev === want[i], `${kind} ${x.size}: ${ev}`);
    });
  }
  // He folds more to bigger bets: the biggest bluff is best. The size makes no difference: the smallest.
  const bestOf = (list) => list.reduce((m, x) => (x.ev > m.ev ? x : m)).size;
  assert.equal(bestOf(data.BLUFF_EV.more), 'pot');
  assert.equal(bestOf(data.BLUFF_EV.same), 'half');
  // The three stacks behind one pot, and the table's three rows.
  for (const x of data.SPR_EXAMPLES) assert.equal(Math.round((100 * x.stack) / x.pot) / 100, x.spr);
  assert.deepEqual(data.SPR_BANDS.map((b) => b.range), ['2 or fewer', '3 to 6', '7 or more']);
  // The shares of the two example flops add up to the whole pot.
  for (const t of data.HAND_TABLES) {
    assert.deepEqual(t.rows.map((r) => r.kind), data.KINDS.map((k) => k.id));
    assert.ok(Math.abs(t.rows.reduce((sum, r) => sum + r.share, 0) - 100) < 0.02, t.name);
  }
});

test('the same sums as earlier chapters, read from their data', () => {
  // His draws are the maths chapter's chart, second column, and the book's own table.
  const book = { 15: 31.2, 12: 25.5, 9: 19.1, 8: 17, 6: 12.8, 4: 8.5 };
  for (const d of data.HIS_DRAWS) {
    assert.equal(d.pct, CHART.find((r) => r[0] === d.outs)[1], d.name);
    assert.equal(d.pct, book[d.outs], d.name);
  }
  // Only the 15-out draws beat the price of a three-quarter bet.
  assert.deepEqual(data.HIS_DRAWS.filter((d) => d.pct > data.PRICE_LINE).map((d) => d.outs), [15]);
  // His range starts from the app's chart for under the gun, hand for hand.
  const utg = new Set(data.FUNNEL.streets[0].range.flatMap(expand));
  assert.equal(utg.size, POS.UTG.hands.size);
  for (const hand of POS.UTG.hands) assert.ok(utg.has(hand), hand);
  // And it only narrows.
  const sets = data.FUNNEL.streets.map((s) => new Set([...s.range.flatMap(expand), ...(s.one ? [s.one] : [])]));
  for (let i = 1; i < sets.length; i++) for (const hand of sets[i]) assert.ok(sets[i - 1].has(hand), `${data.FUNNEL.streets[i].id}: ${hand}`);
  assert.deepEqual(data.FUNNEL.streets.map((s) => s.pct), [9.8, 7.01, 4.22, 3.02]);
  // Who folds: the app's reads, each in one list.
  const types = Object.values(data.WHO_FOLDS).flatMap((f) => f.types);
  for (const id of types) assert.ok(OPPONENTS[id], id);
  assert.equal(new Set(types).size, types.length);
  assert.deepEqual(Object.values(data.WHO_FOLDS).map((f) => f.label), ['Fairly often', 'Less often']);
});

// ---- Wet or dry

/** Rules with counts in them stay in the code: the feedback talks about the cards dealt. */
const CUT_OFF = /ranks? between|at least|or fewer ranks|or more ranks|\bSPR\b|\d\.\d/;

test('wet or dry: every flop is wet or dry by enumeration, the feedback names the draw, and nothing in between is dealt', () => {
  const shapes = new Set();
  const seen = new Set();
  const n = { wet: 0, dry: 0, wetter: 0, same: 0 };
  for (const spot of deal(F.nextTextureSpot, 4000)) {
    seen.add(spot.key);
    n[spot.correct[0]] += 1;
    assert.equal(spot.bare, true, 'the board alone');
    assert.ok(!spot.hero.cards, 'no hand');
    assert.equal(spot.quick, true);
    for (const line of spot.why) assert.doesNotMatch(line, CUT_OFF, spot.key);
    for (const card of spot.mark) assert.ok(spot.board.includes(card), spot.key);
    assert.equal(new Set(spot.mark).size, spot.mark.length, spot.key);
    if (spot.key.startsWith('turn:')) continue;
    assert.equal(spot.board.length, 3);
    checkFlop(spot.board, spot.correct[0], spot.key);
    const t = ownTexture(spot.board);
    assert.equal(spot.key.split(':')[0], spot.correct[0], spot.key);
    assert.deepEqual(spot.options.map((o) => o.label), ['Wet', 'Dry']);
    assert.match(spot.why[0], t.wet ? /^Wet\. / : /^Dry\. Three suits, /, spot.key);
    if (t.suited) assert.match(spot.why[0], /flush/, spot.key);
    if (t.connected) assert.match(spot.why[0], /close enough for straight draws/, spot.key);
    assert.equal(spot.why[1], data.TEXTURE_PLAY[spot.correct[0]]);
    // The cards the draw is made of are ringed. A dry flop has none.
    if (!t.wet) assert.deepEqual(spot.mark, [], spot.key);
    else if (t.connected) assert.equal(spot.mark.length, 3, spot.key);
    else assert.ok(spot.mark.length >= 2 && new Set(spot.mark.map((c) => c[1])).size === 1, spot.key);
    if (spot.key === 'dry:high') shapes.add(spot.board.map((c) => c[0]).join(''));
  }
  assert.deepEqual([...seen].sort(), [...F.TEXTURE_DECK].sort());
  assert.equal(F.TEXTURE_DECK.length, 9);
  // Every dry high-card shape is dealt: 23 of them, the book's K-8-2 and Q-7-3 among them.
  const all = dryShapes();
  assert.equal(all.length, 23);
  assert.deepEqual([...shapes].sort(), [...all].sort());
  assert.ok(shapes.has('Q73') && shapes.has('K82'));
  // Wet and dry come up about equally, about three in ten are a turn, and the turn's two answers both come.
  const flops = n.wet + n.dry;
  const turns = n.wetter + n.same;
  assert.ok(n.wet / flops > 0.42 && n.wet / flops < 0.62, `${n.wet} wet of ${flops}`);
  assert.ok(turns / 4000 > 0.24 && turns / 4000 < 0.42, `${turns} turns`);
  assert.ok(n.wetter / turns > 0.4 && n.wetter / turns < 0.7, `${n.wetter} wetter of ${turns}`);
});

test('wet or dry: the rule as printed, the book\'s flops, and the flops in between', () => {
  // The rule is in the book's loose words: no rank counts, and a dry flop may leave a little to draw to.
  assert.equal(data.TEXTURE_RULE, 'Wet: flush draws or straight draws are possible. Dry: little or nothing to draw to.');
  assert.ok(data.CHEAT.base[0].rows.some(([k, v]) => k === 'Wet board' && v.startsWith('Flush draws or straight draws are possible. ')));
  assert.ok(data.CHEAT.base[0].rows.some(([k, v]) => k === 'Dry board' && v.startsWith('Little or nothing to draw to. ')));
  assert.doesNotMatch(JSON.stringify([data.TEXTURE_RULE, data.TEXTURE_PLAY, data.CHEAT.base]), CUT_OFF);
  for (const [kind, flop] of Object.entries(data.TEXTURE_BOOK)) {
    checkFlop(flop, ['high', 'paired'].includes(kind) ? 'dry' : 'wet', kind);
    assert.equal(F.texture(flop).kind, kind);
  }
  // The book's Q-7-3 is dry, and its jack of diamonds makes it wetter: a second diamond, and new straight
  // draws with the queen (K-T, T-9) and with the seven (T-8, 9-8: gutshots count).
  const { flop, turn } = data.TURN_BOOK;
  assert.deepEqual([flop, turn], [['Qh', '7d', '3c'], 'Jd']);
  checkFlop(flop, 'dry', 'the book\'s Q-7-3');
  const change = F.turnChange(flop, turn);
  assert.deepEqual([change.change, change.flush, change.near], ['wetter', '7d', ['Qh', '7d']]);
  // A turn that pairs a flop of three ranks brings no straight draw: still dry in the fourth suit, wetter in a suit
  // of the flop. A far-off card with no new draw is still dry too. On a paired flop a second pair is not decided.
  assert.deepEqual(F.turnChange(['Kh', '8d', '2c'], '8s'), { change: 'same', flush: null, near: [], pairs: true });
  assert.deepEqual(F.turnChange(['Kh', '8d', '2c'], '8h'), { change: 'wetter', flush: 'Kh', near: [], pairs: true });
  assert.deepEqual(F.turnChange(['Kh', 'Kd', '7c'], '2s'), { change: 'same', flush: null, near: [], pairs: false });
  assert.equal(F.turnChange(['Kh', 'Kd', '7c'], '7s').change, null);
  // A gutshot is a new draw: K-K-7 and a three (5-4, 6-4, 6-5), 9-4-4 and a king (J-T, Q-T, Q-J).
  assert.deepEqual(F.turnChange(['Kd', 'Ks', '7c'], '3h').near, ['7c']);
  assert.deepEqual(F.turnChange(['9h', '4d', '4s'], 'Kc').near, ['9h']);
  // K-9-5 and an ace: the new draws are the wheel's, with the five. Queen-jack had its draw already.
  assert.deepEqual(F.turnChange(['Kh', '9c', '5s'], 'Ad').near, ['5s']);
  // Close: two or fewer ranks between. Q-T, Q-9, 7-4, A-J and A-4 are close; Q-8, 7-3 and A-5 are far apart.
  for (const [x, y] of [[12, 10], [12, 9], [7, 4], [14, 11], [14, 4]]) assert.ok(F.close(x, y) && closeRanks(x, y), `${x}-${y}`);
  for (const [x, y] of [[12, 8], [7, 3], [14, 5], [14, 10]]) assert.ok(!F.close(x, y) && !closeRanks(x, y), `${x}-${y}`);
  // In between: neither wet nor dry, and never dealt (K-Q-4, J-T-4, 9-6-3, 8-8-6). Nor is three of a kind.
  for (const f of [['Kh', 'Qd', '4c'], ['Jh', 'Td', '4c'], ['9h', '6d', '3c'], ['8h', '8d', '6c'], ['8h', '8d', '8c']]) assert.equal(F.texture(f).wet, null, f.join());
});

test('wet or dry on the turn: still dry brings no new draw of any kind, and comes on paired and unpaired flops alike', () => {
  const kinds = new Set();
  // [still dry, wetter] on a paired flop and on three different ranks.
  const n = { paired: [0, 0], unpaired: [0, 0] };
  for (const spot of deal(F.nextTextureSpot, 6000)) {
    if (!spot.key.startsWith('turn:')) continue;
    const flop = spot.board.slice(0, 3);
    const turn = spot.board[3];
    assert.equal(spot.board.length, 4);
    checkFlop(flop, 'dry', spot.key);
    const paired = new Set(flop.map(value)).size === 2;
    const pairs = flop.some((c) => c[0] === turn[0]);
    // A second pair, or three of a kind, on a flop that is paired already is not asked.
    assert.ok(!(paired && pairs), `${spot.key}: ${spot.board}`);
    // The holdings with a straight, or a straight draw (a gutshot counts), that they did not have on the flop.
    const before = straightReach(flop);
    const fresh = [...straightReach(spot.board).drawing].filter((pair) => !before.drawing.has(pair));
    const mate = flop.filter((c) => c[1] === turn[1]);
    n[paired ? 'paired' : 'unpaired'][spot.correct[0] === 'same' ? 0 : 1] += 1;
    if (spot.correct[0] === 'same') {
      assert.ok(!flushPossible(spot.board) && !mate.length, `${spot.key}: ${spot.board} allows a flush draw`);
      assert.deepEqual(fresh, [], `${spot.key}: ${spot.board} gives a holding a straight draw it did not have`);
      assert.deepEqual(spot.mark, []);
      assert.equal(spot.why[0], `Still dry. The ${F.sign(turn)} is a fourth suit, and ${pairs ? 'only pairs the board' : 'brings no new straight draw'}.`);
      assert.equal(spot.key, 'turn:none');
    } else {
      assert.equal(spot.correct[0], 'wetter');
      assert.equal(spot.key, mate.length && fresh.length ? 'turn:both' : mate.length ? 'turn:flush' : 'turn:straight', `${spot.board}`);
      // Wetter by a straight draw alone is asked only when the draw is open-ended: gutshots only is a judgement.
      if (spot.key === 'turn:straight') assert.ok(straightReach(spot.board).most >= 8, `${spot.board}: gutshots only, yet called wetter`);
      if (mate.length) assert.ok(flushPossible(spot.board) && !flushPossible(flop), spot.key);
      else assert.ok(fresh.length, `${spot.key}: ${spot.board} is called wetter, yet no new draw`);
      // Ringed: the turn, the card of its suit, and each flop card that makes four to a straight with the turn
      // and a holding whose draw is new. No other card is ringed or named.
      const takesPart = (card) => fresh.some((pair) => {
        const four = [value(card), value(turn), ...pair.split(',').map(Number)];
        return new Set(four).size === 4 && fourToStraight(four);
      });
      const part = flop.filter(takesPart);
      assert.equal(part.length > 0, fresh.length > 0, `${spot.key}: ${spot.board}`);
      assert.deepEqual([...spot.mark].sort(), [turn, ...flop.filter((c) => mate.includes(c) || part.includes(c))].sort(), `${spot.key}: ${spot.board}`);
      assert.equal(/a flush draw/.test(spot.why[0]), mate.length > 0, spot.why[0]);
      assert.equal(/for straight draws\.$/.test(spot.why[0]), fresh.length > 0, spot.why[0]);
      assert.match(spot.why[0], /^Wetter\. The \S+ is (a second|close enough to the) /);
    }
    assert.deepEqual(spot.options.map((o) => o.label), ['Wetter', 'Still dry']);
    kinds.add(spot.key);
  }
  assert.equal(kinds.size, 4);
  // A paired flop is no tell: both answers come on it and on three different ranks, each at least one time in five.
  for (const [name, [same, wetter]] of Object.entries(n)) {
    assert.ok(same + wetter > 400, `${name}: ${same + wetter} turns`);
    assert.ok(same / (same + wetter) > 0.2 && same / (same + wetter) < 0.8, `${name} flop: ${same} still dry, ${wetter} wetter`);
  }
});

// ---- Four kinds of hand

test('how strong is your hand: each answer is the test\'s own reading of the cards, and only clear hands are dealt', () => {
  const seen = new Set();
  const n = {};
  for (const spot of deal(F.nextHandSpot, 4000)) {
    const hero = spot.hero.cards;
    const kind = ownKind(hero, spot.board);
    assert.equal(spot.board.length, 3);
    assert.notEqual(kind, 'undecided', `${spot.key}: ${hero} on ${spot.board}`);
    assert.deepEqual(spot.correct, [kind], `${spot.key}: ${hero} on ${spot.board}`);
    assert.equal(spot.key.split(':')[0], kind);
    n[kind] = (n[kind] || 0) + 1;
    seen.add(spot.key);
    // The feedback: this hand, then its usual play. No cut-off is printed but the book's own "jack or better".
    assert.match(spot.why[1], /^Usually: /, spot.key);
    assert.ok(spot.why[1].startsWith(`Usually: ${data.kindOf(kind).usually}.`), spot.key);
    for (const line of spot.why) assert.doesNotMatch(line, /eight or better|nine or better|or lower|or higher/, spot.key);
    // The cards that make the hand are ringed; with nothing, none are.
    for (const card of spot.mark) assert.ok([...hero, ...spot.board].includes(card), spot.key);
    assert.equal(spot.mark.length === 0, spot.key === 'weak:nothing', spot.key);
    // A miss says "Not quite." and the reason, wherever the spot is asked.
    assert.equal(spot.terse, true);
    // Clear cases, as the book's two tables show them.
    assert.ok(asTheBookShows(spot.key.split(':')[1], kind, hero, spot.board), `${spot.key}: ${hero} on ${spot.board}`);
    const TOP = { 14: 'ace', 13: 'king', 12: 'queen' }[Math.max(...spot.board.map(value))];
    // A medium pair says what makes it medium, as a weak pair does.
    if (spot.key === 'medium:underpair' || spot.key === 'medium:midpair') assert.ok(spot.why[0].endsWith(`, with one bigger card on the board. Any ${TOP} beats you: medium.`), spot.why[0]);
    if (spot.key === 'medium:midpair') assert.match(spot.why[0], /^Second pair: /);
    if (spot.key === 'weak:bottom') assert.match(spot.why[0], /, with two bigger cards on the board\. Weak\.$/);
    // The board changes the play of a strong hand only: nothing is said of it for the other kinds.
    // (A flop that is neither wet nor dry says nothing more.)
    const wet = F.texture(spot.board).wet;
    assert.equal(spot.why[1], `Usually: ${data.kindOf(kind).usually}.${kind === 'strong' && wet != null ? ` ${data.BOARD_PLAY[wet ? 'wet' : 'dry']}` : ''}`, spot.key);
    if (wet != null) assert.equal(wet, ownTexture(spot.board).wet, spot.key);
    for (const line of spot.why) assert.doesNotMatch(line, /middle pair|made hand/i, spot.key);
    if (spot.key === 'draw:straight') checkStraightDraw(hero, spot.board, spot.mark, F.handKind(hero, spot.board).open, spot.why[0]);
  }
  assert.deepEqual([...seen].sort(), [...F.HAND_FLOP].sort());
  assert.equal(F.HAND_FLOP.length, 13);
  // The four kinds come up about equally.
  for (const k of data.KINDS) assert.ok(n[k.id] / 4000 > 0.2 && n[k.id] / 4000 < 0.3, `${k.id}: ${n[k.id]}`);
});

test('the kind buttons: four in two rows, each with its name and its usual play', () => {
  assert.deepEqual(data.KINDS.map((k) => [k.id, k.name, k.play]), [
    ['strong', 'Strong', 'bet for value'],
    ['medium', 'Medium', 'get to showdown cheaply'],
    ['draw', 'Draw', 'the price, or a semi-bluff'],
    ['weak', 'Weak', 'check, fold to a bet'],
  ]);
  const buttons = data.KINDS.map((k) => ({ id: k.id, label: k.name, sub: k.play }));
  for (const key of F.HAND_FLOP) {
    const spot = F.handSpot(key);
    assert.deepEqual(spot.options, buttons, key);
    assert.equal(spot.layout, 'pairs', key);
    assert.equal(spot.shuffle, false, key);
  }
  // The same four buttons answer the second of the three questions.
  for (const key of F.THREE_DECK) {
    const part = F.threeSpot(key).size;
    assert.deepEqual(part.options, buttons, key);
    assert.equal(part.layout, 'pairs', key);
  }
  // The drill frame draws the play under the name, and lays four buttons out two by two.
  assert.match(source('js/drill.js'), /choice__sub/);
  assert.match(source('js/spotdrill.js'), /layout: \(sizing \? part\(\)\.layout : spot\.layout\) \|\| null/);
  assert.match(source('css/app.css'), /\.actions--pairs/);
});

test('second pair: medium with a kicker of eight or better, as in the book\'s two tables, and one name for it', () => {
  // 98 on K-8-2 and 98s on A-9-7 (the tables' medium rows), and T8, A8 on K-8-2.
  for (const [hero, flop] of [[['9h', '8h'], ['Kh', '8d', '2c']], [['9d', '8d'], ['Ah', '9s', '7s']], [['Th', '8c'], ['Kh', '8d', '2c']], [['As', '8c'], ['Kh', '8d', '2c']], [['Jd', '9c'], ['Ah', '9s', '7s']]]) {
    assert.equal(ownKind(hero, flop), 'medium', `${hero} on ${flop}`);
    assert.equal(F.handKind(hero, flop).kind, 'medium', `${hero} on ${flop}`);
    assert.equal(F.handKind(hero, flop).sub, 'midpair', `${hero} on ${flop}`);
  }
  // One name, on the flop and on the river.
  assert.equal(F.handKind(['Jd', '9c'], ['Ah', '9s', '7s']).words, 'Second pair');
  assert.equal(F.riverKind(data.SHOWDOWN_BOOK[0].hero, data.SHOWDOWN_BOOK[0].board).words, 'Second pair');
  assert.doesNotMatch(JSON.stringify([data.KINDS, data.CHEAT, lessons]), /middle pair/i);
  // Below an eight the tables say nothing: not decided, never dealt.
  for (const [hero, flop] of [[['8h', '7c'], ['Kh', '8d', '2c']], [['9h', '6c'], ['Ah', '9s', '7d']]]) {
    assert.equal(ownKind(hero, flop), 'undecided', `${hero} on ${flop}`);
    assert.equal(F.handKind(hero, flop), null, `${hero} on ${flop}`);
  }
  // Nor are two overcards, a pair with a draw, or top pair on a flop with no queen or better.
  for (const [hero, flop] of [[['As', 'Kd'], ['9h', '6d', '2c']], [['Ah', 'Jh'], ['As', '9h', '7h']], [['Js', 'Td'], ['Jh', '6d', '2c']]]) {
    assert.equal(ownKind(hero, flop), 'undecided', `${hero} on ${flop}`);
    assert.equal(F.handKind(hero, flop), null, `${hero} on ${flop}`);
  }
});

test('straight draws: 2-3-4-5 is open-ended, and the ring is the four in a row', () => {
  // 4-3 on J-5-2: an ace or a six completes it.
  const wheel = F.handKind(['4s', '3d'], ['Js', '5h', '2c']);
  assert.deepEqual([wheel.kind, wheel.sub, wheel.open, wheel.words], ['draw', 'straight', true, 'An open-ended straight draw']);
  assert.equal(openEnder(['4s', '3d'], ['Js', '5h', '2c']), true);
  // A-2-3-4 and J-Q-K-A are not: one rank completes them.
  assert.equal(F.handKind(['4s', '3d'], ['Ks', 'Ah', '2c']).open, false);
  assert.equal(F.handKind(['Ks', 'Qd'], ['Js', 'Ah', '2c']).open, false);
  // 9-8 on 7-6-2, and with a jack on the flop as well: the ring is 6-7-8-9, never a run with a gap in it.
  let open = 0;
  let wheels = 0;
  for (let i = 0; i < 3000; i++) {
    const spot = F.handSpot('draw:straight');
    const k = F.handKind(spot.hero.cards, spot.board);
    checkStraightDraw(spot.hero.cards, spot.board, spot.mark, k.open, spot.why[0]);
    if (k.open) open += 1;
    if (k.open && Math.min(...spot.mark.map(value)) === 2) wheels += 1;
  }
  assert.ok(open > 300 && wheels > 0, `${open} open-ended, ${wheels} of them 2-3-4-5`);
});

// ---- Three questions on one flop

test('three questions: wet or dry, how strong, and how much only for a hand that bets', () => {
  const seen = new Set();
  const third = { strong: [0, 0], medium: [0, 0], draw: [0, 0], weak: [0, 0] };
  const semiDraws = [0, 0];
  const places = new Set();
  const first = [0, 0];
  for (const spot of deal(F.nextThreeSpot, 4000)) {
    seen.add(spot.key);
    const hero = spot.hero.cards;
    // The table: the flop and the pot, and he has checked or you are first. No seats and nothing from before the flop.
    assert.ok(!spot.pre && !spot.acts && !spot.read, spot.key);
    assert.ok((spot.checked === true) !== !!spot.lines, spot.key);
    readSpot(spot);
    assert.equal(actionText(spot), `The flop. Pot ${spot.pot}. ${spot.checked ? 'He checks.' : 'You are first to act.'}`);
    first[spot.checked ? 0 : 1] += 1;
    // A miss on the first question is about the board alone.
    assert.equal(spot.terse, true);
    assert.equal(spot.why.length, 1, spot.key);
    assert.match(spot.why[0], /^(Wet|Dry)\. /, spot.key);
    // One: wet or dry, by enumeration.
    assert.equal(spot.question, 'Wet or dry?');
    assert.deepEqual(spot.options.map((o) => o.label), ['Wet', 'Dry']);
    checkFlop(spot.board, spot.correct[0], spot.key);
    // Two: how strong, by the test's own reading. It is asked only after the first is right.
    const two = spot.size;
    assert.ok(two.follow && two.when === spot.correct[0], spot.key);
    assert.match(two.question, /^(Wet|Dry)\. How strong is your hand\?$/);
    const kind = ownKind(hero, spot.board);
    assert.equal(two.correct, kind, `${spot.key}: ${hero} on ${spot.board}`);
    assert.equal(spot.key.startsWith('value') ? 'strong' : spot.key, kind);
    assert.ok(asTheBookShows(spot.sum.sub, kind, hero, spot.board), `${spot.key}: ${hero} on ${spot.board}`);
    if (kind === 'draw' && spot.sum.sub === 'straight') checkStraightDraw(hero, spot.board, spot.mark, spot.sum.open, two.why[0]);
    // The board changes the play of a strong hand only.
    assert.equal(two.why[1], `Usually: ${data.kindOf(kind).usually}.${kind === 'strong' ? ` ${data.BOARD_PLAY[spot.correct[0]]}` : ''}`, spot.key);
    if (spot.key === 'value:wet' || spot.key === 'draw') assert.equal(spot.correct[0], 'wet');
    if (spot.key === 'value:dry') assert.equal(spot.correct[0], 'dry');
    // Three: how much, only for a hand that bets. A strong hand always; a flush draw or an
    // open-ended straight draw some of the time; no other draw, and no medium or weak hand, ever.
    const semi = kind === 'draw' && (flushDraw(hero, spot.board) || openEnder(hero, spot.board));
    third[kind][two.then ? 0 : 1] += 1;
    if (semi) semiDraws[two.then ? 0 : 1] += 1;
    if (kind === 'strong') assert.ok(two.then, `${spot.key}: a strong hand bets`);
    if (kind === 'medium' || kind === 'weak') assert.ok(!two.then, `${spot.key}: ${kind} is not asked how much`);
    if (kind === 'draw' && !semi) assert.ok(!two.then, `${spot.key}: ${hero} on ${spot.board} is no semi-bluff`);
    if (kind === 'draw') assert.equal(semi, spot.sum.sub === 'flush' || spot.sum.open, `${spot.key}: ${hero} on ${spot.board}`);
    assert.equal(!!two.then, spot.sum.bets);
    if (two.then) {
      const part = two.then;
      assert.equal(part.question, kind === 'strong' ? 'You bet for value. How much?' : 'Say you semi-bluff. How much?');
      const bets = part.options.map((o) => Number(o.label.replace('Bet ', '')));
      assert.ok(bets.length === 3 || bets.length === 4, spot.key);
      assert.deepEqual(bets, [...bets].sort((x, y) => x - y), 'smallest first');
      for (const bet of bets) assert.ok(Number.isInteger(bet) && bet > 0 && bet <= spot.pot, `${spot.key}: ${bet} into ${spot.pot}`);
      assert.equal(new Set(bets).size, bets.length);
      assert.equal(part.correct, 'threequarters');
      const at = part.options.findIndex((o) => o.id === 'threequarters');
      assert.equal(bets[at], (3 * spot.pot) / 4, `${spot.key}: three-quarters of ${spot.pot}`);
      assert.ok(!part.then, 'three questions, no fourth');
      assert.ok(part.why[0].includes(F.quarterLine(spot.pot)));
      places.add(`${at + 1} of ${bets.length}`);
    }
    // The whole reason once every part is right: the board, the hand, and the size if one was asked.
    assert.equal(spot.whyAll.length, two.then ? 3 : 2, spot.key);
    for (const line of [...spot.why, ...two.why, ...spot.whyAll]) assert.doesNotMatch(line, CUT_OFF, spot.key);
  }
  assert.deepEqual([...seen].sort(), [...F.THREE_DECK].sort());
  assert.equal(F.THREE_DECK.length, 5);
  assert.deepEqual([third.strong[1], third.medium[0], third.weak[0]], [0, 0, 0]);
  // He checks, or you are first: about half each.
  assert.ok(Math.abs(first[0] - first[1]) < 400, first.join());
  // A draw worth a semi-bluff is asked how much more often than not, but not always.
  assert.ok(semiDraws[0] > semiDraws[1] && semiDraws[1] > 0, semiDraws.join());
  // Three-quarters has no fixed place among the amounts.
  assert.deepEqual([...places].sort(), ['2 of 3', '3 of 3', '3 of 4', '4 of 4']);
});

test('three questions: every layout keeps three-quarters, whole chips and ascending amounts', () => {
  const ids = F.BET_SHARES.map((s) => s.id);
  for (let i = 0; i < 2000; i++) {
    const { pot, bets } = F.betLayout();
    assert.ok(F.SIZE_POTS.includes(pot));
    assert.ok(bets.length === 3 || bets.length === 4);
    assert.ok(bets.some((b) => b.id === 'threequarters' && b.bet === (3 * pot) / 4));
    assert.deepEqual(bets.map((b) => b.id), ids.filter((id) => bets.some((b) => b.id === id)), 'in order of size');
    for (const b of bets) assert.ok(Number.isInteger(b.bet), `${b.id} of ${pot}`);
  }
});

// ---- Bet or check it down?

test('bet or check it down: only clear hands, no top pair on the strong side, and the book\'s three as printed', () => {
  const seen = new Set();
  const n = { bet: 0, check: 0 };
  for (const spot of deal(F.nextRiverSpot, 4000)) {
    seen.add(spot.key);
    n[spot.correct[0]] += 1;
    const hero = spot.hero.cards;
    assert.equal(spot.board.length, 5);
    assert.equal(spot.gap, true);
    assert.equal(spot.checked, true, 'he checks: the question is yours');
    assert.equal(spot.question, 'Bet, or check it down?');
    assert.deepEqual(spot.options.map((o) => o.label), ['Bet for value', 'Check it down']);
    assert.equal(new Set([...hero, ...spot.board]).size, 7);
    const own = ownRiver(hero, spot.board);
    assert.notEqual(own, 'undecided', `${spot.key}: ${hero} on ${spot.board}`);
    assert.deepEqual(spot.correct, [own === 'strong' ? 'bet' : 'check'], `${spot.key}: ${hero} on ${spot.board}`);
    assert.equal(spot.key.startsWith('bet:'), own === 'strong', spot.key);
    const br = spot.board.map(value).sort((x, y) => y - x);
    const [a, b] = hero.map(value).sort((x, y) => y - x);
    if (own === 'strong') {
      // A set, or two pair with both your cards: never one pair, however good. And a board nobody need fear.
      const cls = best([...hero, ...spot.board]);
      assert.ok(cls === 2 || cls === 3, `${spot.key}: ${hero} on ${spot.board} is class ${cls}`);
      assert.ok(a === b ? br.includes(a) : br.includes(a) && br.includes(b), `${spot.key}: both your cards play`);
      assert.ok(!fourToStraight(br) && suitMost(spot.board) <= 2 && new Set(br).size === 5, `${spot.key}: ${spot.board}`);
      assert.match(spot.why[0], /: strong\. Bet it for value\.$/);
    } else {
      // One pair, and not a strong one.
      assert.equal(best([...hero, ...spot.board]), 1, `${spot.key}: ${hero} on ${spot.board}`);
      assert.ok(spot.why[0].endsWith(`. ${data.SHOWDOWN_WORDS}: check it down.`), spot.key);
      if (spot.key === 'sdv:toppair') assert.ok(br[0] >= 12 && Math.min(a, b) <= 9, `${hero} on ${spot.board}`);
      if (spot.key === 'sdv:pocket') assert.ok(a === b && a >= 6 && a <= 11, `${hero} on ${spot.board}`);
    }
    for (const card of spot.mark) assert.ok([...hero, ...spot.board].includes(card), spot.key);
    assert.ok(spot.mark.length >= 2, spot.key);
    if (spot.key.startsWith('book:')) {
      const book = data.SHOWDOWN_BOOK.find((x) => `book:${x.id}` === spot.key);
      assert.deepEqual([hero, spot.board], [book.hero, book.board]);
      assert.deepEqual(spot.correct, ['check']);
    }
  }
  assert.deepEqual([...seen].sort(), [...F.RIVER_DECK].sort());
  assert.equal(F.RIVER_DECK.length, 8);
  assert.ok(Math.abs(n.bet - n.check) < 400, `${n.bet} bets, ${n.check} checks`);
  // The book's "usually" is kept.
  assert.equal(data.SHOWDOWN_WORDS, 'Usually too weak to bet for value, too strong to bluff');
  // The book's own three, read again: all showdown value.
  for (const book of data.SHOWDOWN_BOOK) {
    assert.equal(ownRiver(book.hero, book.board), 'sdv', book.id);
    assert.equal(F.riverKind(book.hero, book.board).kind, 'sdv', book.id);
  }
  // Not decided, so never dealt: top pair with a good kicker, an overpair, a straight, a missed draw, a small pair.
  for (const [hero, board] of [
    [['As', 'Kd'], ['Ah', '9d', '6c', '3s', '2h']],
    [['As', 'Ad'], ['Kh', '9d', '6c', '3s', '2h']],
    [['8s', '7d'], ['Kh', '9d', '6c', '5s', '2h']],
    [['Qs', 'Js'], ['Kh', '9s', '6s', '3d', '2h']],
    [['4s', '4d'], ['Kh', '9d', '6c', '8s', '2h']],
    [['9s', '9h'], ['Kh', '9d', '8c', '7s', '6h']],
  ]) {
    assert.equal(ownRiver(hero, board), 'undecided', `${hero} on ${board}`);
    assert.equal(F.riverKind(hero, board), null, `${hero} on ${board}`);
  }
});

/** How many of a round's answers are `yes`, over many rounds: { yes count: rounds }. */
function roundsOf(next, size, isYes, rounds = 1000) {
  const hist = {};
  for (let i = 0; i < rounds; i++) {
    const round = { recent: [] };
    let yes = 0;
    for (let j = 0; j < size; j++) {
      const spot = next(round);
      round.recent.push(spot.key);
      if (isYes(spot)) yes += 1;
    }
    hist[yes] = (hist[yes] || 0) + 1;
  }
  return hist;
}
/**
 * About half of each answer: nearly every round of eight has three to five of one. A round of all one answer
 * is possible (about 1 in 50,000), so one in a thousand rounds is allowed: none at all would fail by chance.
 */
function aboutHalf(hist, what) {
  const near = (hist[3] || 0) + (hist[4] || 0) + (hist[5] || 0);
  assert.ok(near >= 900, `${what}: ${JSON.stringify(hist)}`);
  assert.ok((hist[0] || 0) + (hist[8] || 0) <= 1, `${what}: ${JSON.stringify(hist)}`);
}

test('bet or check it down, and commit or not: a round of eight holds about half of each answer', () => {
  aboutHalf(roundsOf(F.nextRiverSpot, 8, (s) => s.correct[0] === 'bet'), 'bets');
  aboutHalf(roundsOf(F.nextCommitSpot, 8, (s) => s.correct[0] === 'commit'), 'commits');
});

test('bet or check it down: no hand of the book comes twice in a round, and all three still come', () => {
  const seen = new Set();
  let most = 0;
  for (let i = 0; i < 2000; i++) {
    // The round as the drill keeps it: the last six keys, and what the dealer notes on it.
    const round = { recent: [] };
    const books = [];
    for (let j = 0; j < 8; j++) {
      const spot = F.nextRiverSpot(round);
      round.recent.push(spot.key);
      if (round.recent.length > 6) round.recent.shift();
      if (spot.key.startsWith('book:')) books.push(spot.key);
    }
    assert.equal(new Set(books).size, books.length, books.join());
    for (const key of books) seen.add(key);
    most = Math.max(most, books.length);
  }
  assert.deepEqual([...seen].sort(), data.SHOWDOWN_BOOK.map((b) => `book:${b.id}`).sort());
  assert.equal(most, 3);
});

// ---- Commit or not?

test('commit or not: only two pots or fewer behind, or seven or more, and the answer is the book\'s table', () => {
  const seen = new Set();
  let deep = 0;
  let veryDeep = 0;
  for (const spot of deal(F.nextCommitSpot, 4000)) {
    seen.add(spot.key);
    const [band, hand] = spot.key.split(':');
    const { pot, stacks } = spot;
    const effective = Math.min(stacks.you, stacks.him);
    const spr = effective / pot;
    // The two clear ends of the table: never the middle.
    assert.ok(band === 'low' ? spr <= 2 : spr >= 7, `${spot.key}: ${effective} behind a pot of ${pot}`);
    assert.ok(spr >= 0.4 && spr <= 20, `${spot.key}: ${spr}`);
    if (band === 'high') {
      deep += 1;
      if (spr > 10) veryDeep += 1;
    }
    assert.deepEqual([spot.sum.effective, spot.sum.spr, spot.sum.pot], [effective, spr, pot]);
    assert.notEqual(stacks.you, stacks.him, 'one stack is the smaller');
    // The pots behind are drawn, so nobody divides.
    assert.equal(spot.behind, true);
    assert.doesNotMatch(`${spot.question} ${spot.why.join(' ')}`, CUT_OFF, spot.key);
    assert.match(spot.question, / Commit your stack\?$/);
    assert.deepEqual(spot.options.map((o) => o.label), ['Commit', 'Do not commit']);
    assert.ok(spot.why[0].startsWith(`${stacks.you < stacks.him ? 'Your' : 'His'} ${effective} is the smaller stack. Pot ${pot}: ${F.potsWords(spr)} behind.`), spot.why[0]);
    // The hand is what the item says, by the test's own reading.
    const hero = spot.hero.cards;
    const [top, mid, bot] = spot.board.map(value).sort((x, y) => y - x);
    const [a, b] = hero.map(value).sort((x, y) => y - x);
    assert.equal(ownKind(hero, spot.board), 'strong', `${spot.key}: ${hero} on ${spot.board}`);
    if (hand === 'toppair') assert.ok(a !== b && [a, b].includes(top) && ![a, b].includes(mid) && ![a, b].includes(bot) && Math.max(a === top ? b : a, 11) === (a === top ? b : a), `${hero} on ${spot.board}`);
    if (hand === 'overpair') assert.ok(a === b && a > top, `${hero} on ${spot.board}`);
    if (hand === 'bottom2') assert.deepEqual([a, b], [mid, bot], `${hero} on ${spot.board}`);
    if (hand === 'set') assert.ok(a === b && [top, mid, bot].includes(a), `${hero} on ${spot.board}`);
    // The book's table: two or fewer, all three commit. Seven or more, only the set.
    const want = band === 'low' || hand === 'set';
    assert.deepEqual(spot.correct, [want ? 'commit' : 'no'], spot.key);
    // Deep, top pair and an overpair still bet: it is the whole stack they are not worth.
    if (band === 'high' && hand !== 'set') assert.match(spot.why[1], /^With seven or more behind, (top pair|an overpair) is worth a bet, not your whole stack: only a set or the nuts is\.$/, spot.key);
    assert.equal(spot.terse, true);
    assert.equal(F.commits(spot.key), want);
  }
  assert.deepEqual([...seen].sort(), [...F.COMMIT_DECK].sort());
  assert.deepEqual(F.COMMIT_DECK, ['low:toppair', 'low:overpair', 'low:bottom2', 'high:toppair', 'high:overpair', 'high:set']);
  // Some deep stacks are well above ten pots.
  assert.ok(veryDeep / deep > 0.3 && veryDeep / deep < 0.7, `${veryDeep} of ${deep}`);
  // The count in words.
  assert.deepEqual([0.7, 1, 1.5, 1.9, 2, 7.4, 9.72, 12, 20].map(F.potsWords), ['less than one pot', 'about one pot', 'about one and a half pots', 'nearly two pots', 'about two pots', 'about seven pots', 'about ten pots', 'about twelve pots', 'about twenty pots']);
});

// ---- Will he fold?

test('will he fold: seven reads, each once a round, and the answer is the book\'s two lists', () => {
  assert.equal(F.FOLD_DECK.length, 7);
  for (let i = 0; i < 40; i++) {
    const round = { recent: [] };
    const keys = [];
    for (let j = 0; j < 7; j++) {
      const spot = F.nextFoldSpot(round);
      round.recent.push(spot.key);
      keys.push(spot.key);
      const id = spot.key.split(':')[1];
      const list = id === data.FIT_OR_FOLD.id ? data.FIT_OR_FOLD.fold : Object.keys(data.WHO_FOLDS).find((f) => data.WHO_FOLDS[f].types.includes(id));
      assert.deepEqual(spot.correct, [list], spot.key);
      assert.deepEqual(spot.options.map((o) => o.label), ['Fairly often', 'Less often']);
      // He is described in words; the app's reads carry their tag, the fit-or-fold player has none.
      assert.ok(spot.read.text, spot.key);
      assert.equal(!!spot.read.tag, id !== data.FIT_OR_FOLD.id, spot.key);
      // You missed: no pair and no draw.
      assert.equal(ownKind(spot.hero.cards, spot.board), 'weak', `${spot.hero.cards} on ${spot.board}`);
      assert.equal(best([...spot.hero.cards, ...spot.board]), 0);
      assert.equal(spot.checked, true);
    }
    assert.equal(new Set(keys).size, 7, keys.join());
  }
});

// ---- Lists and keys

const chapter = CHAPTERS.find((c) => c.id === 'flop');

test('every key belongs to one drill, deals from its key, and has a title and a reason', () => {
  assert.deepEqual(F.BUCKETS, ['texture', 'hand', 'three', 'river', 'commit', 'bluff']);
  const all = F.BUCKETS.flatMap((b) => F.keysFor(b));
  assert.equal(new Set(all).size, all.length, 'no key in two drills');
  // What spaced practice counts as the chapter's items: 48 spots and 12 facts.
  assert.deepEqual(F.BUCKETS.map((b) => F.keysFor(b).length), [9, 13, 5, 8, 6, 7]);
  for (const bucket of F.BUCKETS) {
    for (const item of F.itemsOf(bucket)) {
      assert.ok(item.title && item.why, `${bucket} ${item.key}`);
      assert.equal(F.labelOf(bucket, item.key), item.title);
      const spot = F.spotAt(item.key);
      assert.equal(spot.bucket, bucket, item.key);
      assert.equal(spot.key, item.key);
      assert.equal(spot.title, item.title);
      assert.ok(spot.options.some((o) => spot.correct.includes(o.id)), item.key);
      assert.equal(spot.shuffle, false, item.key);
      for (const text of [spot.title, spot.question, ...[].concat(spot.why), ...spot.options.map((o) => o.label)]) {
        assert.doesNotMatch(String(text), /!|—/, `${item.key}: ${text}`);
      }
    }
  }
  assert.equal(F.spotAt('size:40'), null);
  // Today's practice rebuilds each item from its key, and knows no key but the ones its drill deals:
  // one kept from the first version of the chapter is never practised.
  // (Keys the published version wrote: the list is in reviews of round 10, and test/flop-saved.test.mjs loads some.)
  const stale = { texture: [], hand: ['river:sdv:pocket', 'river:none:missed', 'river:strong:set', 'book:88'], three: ['read:3b-him-cbet', 'bet:value'], river: ['river:strong:set'], commit: ['spr:low:toppair', 'spr:medium:top2'], bluff: ['size:elastic', 'be:half'] };
  for (const [route, bucket] of [['f-texture', 'texture'], ['f-hand', 'hand'], ['f-three', 'three'], ['f-river', 'river'], ['f-commit', 'commit'], ['f-bluff', 'bluff']]) {
    const src = sourceFor(route);
    assert.ok(src, route);
    // One history for each drill: what the drill page writes, the chapter page and the progress page read.
    assert.equal(src.log, F.logFor(bucket));
    assert.equal(src.log, bucket === 'hand' ? 'flop/hand@flop' : `flop/${bucket}`);
    assert.equal(chapter.drills.find((d) => d.route === route).log, src.log, route);
    const stop = pathOf(chapter).find((s) => s.kind === 'drill' && s.route === route);
    if (stop) assert.equal(stop.log, src.log, route);
    for (const key of F.keysFor(bucket)) {
      assert.equal(src.has(key), true, key);
      assert.equal(src.find(key).key, key);
    }
    for (const key of stale[bucket]) assert.equal(src.has(key), false, `${bucket}: ${key}`);
    for (const key of stale[bucket]) assert.equal(F.labelOf(bucket, key), '', key);
  }
  // The drills that are gone have no source.
  for (const route of ['f-table', 'f-size', 'f-spr']) assert.equal(sourceFor(route), null, route);
});

test('the quick facts: twelve, one right answer and three wrong, and nothing a drill asks', () => {
  assert.deepEqual(data.FACTS.map((f) => f.id), ['aggressor', 'cbet', 'donk', 'checkraise', 'protection', 'backdoor', 'semibluff', 'showdown', 'range-narrows', 'commit', 'spr', 'nuts']);
  for (const f of data.FACTS) {
    assert.equal(f.wrong.length, 3, f.id);
    assert.ok(!f.wrong.includes(f.a), f.id);
    assert.equal(new Set(f.wrong).size, 3, f.id);
    for (const text of [f.q, f.a, f.why, ...f.wrong]) assert.doesNotMatch(text, /!|—|\d%/, f.id);
    const spot = factSpot(f);
    assert.equal(spot.options.length, 4, f.id);
    assert.equal(spot.options.filter((o) => spot.correct.includes(o.id)).length, 1, f.id);
  }
  assert.ok(FACT_SETS.some((s) => s.value === 'flop' && s.facts === data.FACTS));
  assert.equal(ALL_FACTS.filter((f) => f.topic === 'flop').length, 12);
  // The chapter's facts are one of the facts drills, at the usual address; the old one is sent there.
  assert.equal(sourceFor('f-facts'), null);
  const src = sourceFor('facts-flop');
  assert.equal(src.log, 'flop/facts');
  assert.ok(src.has('aggressor'));
  // A fact of the published version that is gone is not practised.
  for (const id of ['be-1', 'price-12', 'funnel', 'spr-high']) assert.equal(src.has(id), false, id);
});

// ---- The chapter

test('the path: thirteen stops in two parts, five of them drills, and the lessons\' step counts', () => {
  assert.equal(chapter.title, 'Post-flop basics');
  assert.equal(chapter.blurb, 'After the flop: what you have, what it usually does, and how much to bet.');
  assert.equal(CHAPTER_LINE.flop, 'You raised or you called. Now the flop comes: look at the board, then at your hand.');
  // The stage holds two chapters since continuation betting was added, and its hint covers both.
  assert.deepEqual(PATH.at(-1), { title: 'After the flop', hint: 'First what you have and what it usually does. Then when the raiser bets again.', chapters: ['flop', 'cbet'] });
  assert.deepEqual(chapter.parts.map((p) => [p.title, p.steps]), [['On every flop', 9], ['The player and the stacks', 4]]);
  const path = pathOf(chapter);
  assert.equal(path.length, 13);
  assert.deepEqual(path.map((s) => (s.kind === 'lesson' ? `${s.id}: ${s.title}` : `${s.href}: ${s.title}`)), [
    'f-role: Who raised last?',
    'f-texture: Wet or dry',
    'f-texture: Wet or dry?',
    'f-hands: Four kinds of hand',
    'f-hand: How strong is your hand?',
    'f-size: Bet three-quarters',
    'f-three: Three questions on one flop',
    'f-showdown: On the river',
    'f-river: Bet or check it down?',
    'f-range: What can he have?',
    'f-bluff: Bluffing',
    'f-stacks: Worth your whole stack?',
    'f-commit: Commit or not?',
  ]);
  // No stop opens a drill on a filter, and each drill stop has its own history. The hand drill's is the
  // flop's alone, as before: the published version also sorted river hands under 'flop/hand'.
  assert.deepEqual(path.filter((s) => s.kind === 'drill').map((s) => [s.filter, s.log]), [
    [null, 'flop/texture'], [null, 'flop/hand@flop'], [null, 'flop/three'], [null, 'flop/river'], [null, 'flop/commit'],
  ]);
  // The lessons, their step counts, and the drill each one leads to.
  assert.deepEqual(chapter.lessons.map((l) => l.id), ['f-role', 'f-texture', 'f-hands', 'f-size', 'f-showdown', 'f-range', 'f-bluff', 'f-stacks']);
  assert.deepEqual(lessons.map((l) => l.steps.length), [5, 6, 8, 5, 5, 6, 4, 4]);
  assert.deepEqual(lessons.map((l) => (l.practice ? `${l.practice.route}: ${l.practice.label}` : null)), [
    null,
    'f-texture: Wet or dry?',
    'f-hand: How strong is your hand?',
    'f-three: Three questions on one flop',
    'f-river: Bet or check it down?',
    null,
    null,
    'f-commit: Commit or not?',
  ]);
  for (const lesson of lessons) if (lesson.practice) assert.ok(!lesson.practice.filter, lesson.id);
  // Off the path: Will he fold? and the quick facts.
  assert.deepEqual(sideDrills(chapter).map((d) => d.route), ['f-bluff', 'facts-flop']);
  assert.equal(chapter.side, undefined);
  assert.equal(chapter.drills.find((d) => d.route === 'f-bluff').title, 'Will he fold?');
});

test('the pages: every address is wired, an old address leads somewhere, and the rounds are short', () => {
  const app = source('js/app.js');
  for (const route of ['f-learn', 'f-texture', 'f-hand', 'f-three', 'f-river', 'f-commit', 'f-bluff', 'f-missed', 'f-progress']) assert.ok(app.includes(`'${route}': flop.`), route);
  for (const route of ['f-table', 'f-size', 'f-spr']) assert.ok(!app.includes(`'${route}': flop.`), route);
  assert.match(app, /const MOVED = \{ 'f-facts': 'facts-flop', 'f-table': 'f-three', 'f-size': 'f-three', 'f-spr': 'f-commit', 'f-hand\/river': 'f-river' \};/);
  assert.match(app, /const NO_FILTER = new Set\(\['f-texture', 'f-hand', 'f-bluff'\]\);/);
  const sw = source('sw.js');
  for (const file of ['js/flop.js', 'js/flop/pages.js', 'js/data/flop.js', 'js/data/lessons/flop.js']) assert.ok(sw.includes(`'${file}'`), file);
  // Rounds of 10, 12, 8, 8 and 8, and seven reads. No filters and no banners.
  const pages = source('js/flop/pages.js');
  for (const [name, bucket, next, total] of [['texture', 'texture', 'Texture', 10], ['hand', 'hand', 'Hand', 12], ['three', 'three', 'Three', 8], ['river', 'river', 'River', 8], ['commit', 'commit', 'Commit', 8], ['fold', 'bluff', 'Fold', 7]]) {
    assert.ok(pages.includes(`export const ${name}Drill = (root) => drill(root, '${bucket}', next${next}Spot, ${total});`), name);
  }
  assert.doesNotMatch(pages, /filters:|banner:|intro:/);
  // The map no longer sorts the pre-flop plays into roles: only the first version's lesson used that.
  for (const row of MAP) assert.equal(row.flop, undefined, row.id);
  assert.doesNotMatch(source('js/data/map.js'), /FLOP_ROLES/);
});

// ---- The lessons

/** Every table a lesson draws: a step's own, the one after its answer, and its what-if chips'. */
const spotsOf = (step) => [step.spot, step.after, ...(step.whatIf || []).map((w) => w.spot)].filter(Boolean);

test('the lessons: every table can be drawn, and every figure is read from the data', () => {
  for (const lesson of lessons) {
    for (const step of lesson.steps) {
      for (const spot of spotsOf(step)) {
        if (spot.board) {
          readSpot(spot);
          actionText(spot);
          if (spot.board.length > 3 && !spot.bare) assert.equal(spot.gap, true, `${lesson.id}: ${step.head}`);
          for (const card of spot.mark || []) assert.ok([...spot.board, ...((spot.hero && spot.hero.cards) || [])].includes(card), `${lesson.id}: ${step.head}: ${card}`);
        }
        if (spot.pre) assert.match(spot.pre, /^You are /, `${lesson.id}: ${step.head}`);
      }
    }
    const text = JSON.stringify(lesson);
    assert.doesNotMatch(text, /!|—/, lesson.id);
    assert.doesNotMatch(text, /\b(color|favor|center|analyze|recognize)\b/i, lesson.id);
    assert.doesNotMatch(text, /ranks? between|at least three|or fewer ranks|eight or better/, lesson.id);
    assert.ok(lesson.steps.at(-1).ask, `${lesson.id} ends on a question`);
  }
  const by = (id) => lessons.find((l) => l.id === id);
  // Wet or dry: the book's five flops are drawn as printed, and its Q-7-3 with the turn that changes it.
  const texture = by('f-texture');
  const boards = texture.steps.flatMap(spotsOf).map((s) => s.board.join());
  for (const flop of Object.values(data.TEXTURE_BOOK)) assert.ok(boards.some((b) => b.startsWith(flop.join())), flop.join());
  assert.ok(boards.includes([...data.TURN_BOOK.flop, data.TURN_BOOK.turn].join()));
  // A dry flop has nothing to ring.
  for (const spot of texture.steps.flatMap(spotsOf)) if (spot.board.length === 3 && F.texture(spot.board).wet === false) assert.ok(!spot.mark, spot.board.join());
  // Four kinds: the two tables as two bars of shares, read from the data.
  const hands = by('f-hands');
  const shares = hands.steps.find((s) => s.bars);
  assert.deepEqual(shares.bars.rows.map((r) => r.parts.map((p) => [p.cls, p.value])), data.HAND_TABLES.map((t) => t.rows.map((r) => [r.kind, r.share])));
  assert.ok(hands.steps.some((s) => (s.rows || (s.ask && s.ask.rows) || []).length === 4), 'the four kinds in one list');
  // Bet three-quarters: his draws against the price line.
  const size = by('f-size').steps.find((s) => s.bars);
  assert.deepEqual(size.bars.rows.map((r) => r.value), data.HIS_DRAWS.map((d) => d.pct));
  assert.equal(size.bars.marks[0].at, data.PRICE_LINE);
  // On the river: the book's hands. A ring dims every other card, so no table has one where the words are
  // about a card outside it: the turn that comes after the first answer, your own two pair, your jack.
  const river = by('f-showdown').steps.flatMap(spotsOf);
  for (const spot of [...spotsOf(by('f-showdown').steps[0]), ...spotsOf(hands.steps[7]), ...spotsOf(texture.steps[1])]) assert.ok(!spot.mark, spot.board.join());
  // The second pair of the four kinds is the book's J-9 on its wet flop, with the ace that beats it ringed too.
  const second = hands.steps[5];
  assert.deepEqual([second.spot.hero.cards, second.spot.board, second.ask.correct], [['Jd', '9c'], data.HAND_TABLES[0].flop, 'medium']);
  assert.match(data.HAND_TABLES[0].rows.find((r) => r.kind === 'medium').hands, /\bJ9\b/);
  assert.equal(F.handKind(second.spot.hero.cards, second.spot.board).sub, 'midpair');
  assert.deepEqual(second.rows.map(([k]) => k), data.KINDS.map((k) => k.name));
  for (const book of data.SHOWDOWN_BOOK.slice(0, 2)) assert.ok(river.some((s) => s.hero.cards.join() === book.hero.join() && book.board.join().startsWith(s.board.join())), book.id);
  // What can he have: the chart is redrawn street by street with the board above it, and the strip counts down.
  const range = by('f-range');
  const charts = range.steps.filter((s) => s.chart && s.chart.strip).map((s) => s.chart);
  assert.deepEqual(charts[0].strip, ['Before 9.8%', 'Flop 7.0%', 'Turn 4.2%', 'River 3.0%']);
  for (const street of data.FUNNEL.streets) assert.ok(charts.some((c) => c.lit === street.range || (c.after && c.after.lit === street.range)), street.id);
  assert.deepEqual(charts.map((c) => c.board.length), [0, 3, 4, 5]);
  for (const c of charts) assert.deepEqual(c.board, data.FUNNEL.board.slice(0, c.board.length));
  assert.match(source('js/walkthrough.js'), /' · '/);
  // The full house that is only medium is the book's.
  assert.ok(lessons.flatMap((l) => l.steps).flatMap(spotsOf).some((s) => s.hero && s.hero.cards && s.hero.cards.join() === data.RELATIVE.hero.join() && s.board.join() === data.RELATIVE.board.join()));
  // Bluffing: the sums as bars, read from the data.
  const bluff = by('f-bluff').steps.find((s) => s.bars);
  const drawn = JSON.stringify(bluff.bars);
  for (const x of [...data.BLUFF_EV.more, ...data.BLUFF_EV.same]) assert.ok(drawn.includes(`"value":${x.ev}`), `${x.size}: ${x.ev}`);
  // Worth your whole stack: the book's three stacks behind one pot, each drawn as pots behind.
  const whole = by('f-stacks');
  const stacks = whole.steps.flatMap(spotsOf).filter((s) => s.behind);
  for (const x of data.SPR_EXAMPLES) assert.ok(stacks.some((s) => s.pot === x.pot && Math.min(s.stacks.you, s.stacks.him) === x.stack), `${x.stack} behind ${x.pot}`);
  // Four steps: count the pots, commit with top pair at three depths, the table, and the 3-bet pot.
  assert.deepEqual(whole.steps.map((s) => !!s.ask), [true, true, false, true]);
  const potsOf = (s) => Math.min(s.stacks.you, s.stacks.him) / s.pot;
  // No question marks a commit decision in the middle of the table (3 to 6 pots): it is asked only at two
  // pots or fewer, its what-ifs are told, and the questions at other depths are facts, not plays.
  for (const step of whole.steps.filter((s) => s.ask)) {
    const asked = [step.spot, step.after].filter(Boolean);
    const commit = /commit/i.test(step.ask.q);
    if (commit) assert.ok(asked.length && asked.every((s) => potsOf(s) <= 2), `${step.head}: asked with more than two pots behind`);
    else assert.equal(step.ask.fact, true, step.head);
  }
  const [, topPair, table, threeBet] = whole.steps;
  assert.equal(topPair.ask.q, 'Commit (play for your whole stack) with top pair?');
  assert.deepEqual(topPair.whatIf.map((w) => Math.min(w.spot.stacks.you, w.spot.stacks.him)), [80, 175]);
  assert.match(topPair.whatIf[1].text, /top pair is still worth a bet for value, but not your whole stack: only a set or the nuts \(the best hand possible\) is\.$/);
  assert.deepEqual(table.rows.map(([k]) => k), data.SPR_BANDS.map((b) => `${b.range} behind`));
  // The 3-bet pot is told in words, with no sums. It has no table: the answer and the two rows need the room.
  assert.equal(threeBet.table, false);
  assert.doesNotMatch(`${threeBet.text} ${threeBet.ask.why}`, /\d\.\d/);
  assert.equal(threeBet.ask.q, 'Which pot leaves fewer pots behind?');
  assert.equal(threeBet.ask.correct, 'three');
  assert.deepEqual(threeBet.rows.map(([k]) => k), ['Single-raised pot', '3-bet pot']);
  for (const [, v] of threeBet.rows) assert.match(v, /^From 100bb stacks, usually /);
  for (const [, v] of data.POT_TYPES) assert.match(v, /\. From 100bb stacks, usually /);
});

test('the cheat sheet: the base, the lists to look up, and the rest behind a tap, with every idea of the book findable', () => {
  const { base, lookup, folded } = data.CHEAT;
  assert.deepEqual(base.map((b) => b.title), ['The base: your hand, and its usual play']);
  assert.deepEqual(base[0].rows.slice(0, 4).map(([k]) => k), data.KINDS.map((k) => k.name));
  assert.deepEqual(lookup.map((b) => b.title), ['To look up: your options', 'Will a bluff work?', 'Worth your whole stack? Pots behind']);
  assert.deepEqual(folded.map((b) => b.title), ['The two example flops', 'More on the four kinds', 'Draws and prices', 'His range', 'More on bluffing', 'More on pots behind', 'The book\'s words']);
  // Two screens of a phone: eight rows of the base, and eleven to look up.
  assert.equal(base[0].rows.length, 8);
  assert.equal(lookup.reduce((n, b) => n + b.rows.length, 0), 11);
  assert.deepEqual(lookup[0].rows, data.ROLES);
  for (const block of [...base, ...lookup, ...folded.flatMap((f) => f.blocks)]) {
    assert.ok(block.title && block.rows.length, block.title);
    for (const row of block.rows) assert.equal(row.length, 2, block.title);
  }
  const all = JSON.stringify(data.CHEAT);
  assert.doesNotMatch(all, /!|—/);
  // What the lessons leave to the sheet.
  for (const words of ['A bet has three goals', 'whether high cards are out', 'Q♦ T♦ 8♥', 'Risk against reward', 'low end of a straight draw', 'Backdoor draw', 'Combo draw', 'Effective stack', 'Bluff catcher']) assert.ok(all.includes(words), words);
  // The book's tables, whole.
  for (const t of data.HAND_TABLES) for (const r of t.rows) assert.ok(all.includes(r.hands), r.hands);
  for (const s of data.SIZES) assert.ok(all.includes(s.price), s.id);
  for (const d of data.HIS_DRAWS) assert.ok(all.includes(`${d.outs} outs`), d.name);
  for (const b of data.SPR_BANDS) assert.ok(all.includes(b.commit), b.id);
  for (const [k, v] of [...data.ROLES, ...data.POT_TYPES]) assert.ok(all.includes(k) && all.includes(v), k);
  for (const x of [...data.BLUFF_EV.more, ...data.BLUFF_EV.same]) assert.ok(all.includes(`= ${x.ev}`) && !all.includes(`= ${x.ev}bb`), `${x.size}`);
  // The page folds the last layer away.
  assert.match(source('js/flop/pages.js'), /h\('details', \{ class: 'more more--row' \}, h\('summary', null, f\.title\), cheatSheet\(f\.blocks\)\)/);
  // What the lessons no longer say is still here: the two kinds of bet sizing by name, and exploiting against balance.
  for (const words of ['Inelastic, elastic', 'Exploit', 'play balanced', 'Usually too weak to bet for value, too strong to bluff']) assert.ok(all.includes(words), words);
});
