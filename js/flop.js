// Post-flop basics: the reads of the chapter, its sums, and the spots its
// drills deal. No DOM, so it also runs under Node (test/flop.test.mjs).
//
// THE CLASSIFIERS. Each says what the book's rules decide, and returns null for
// a case they do not decide. A drill only deals what a classifier decides: an
// undecided deal is thrown back.
//   texture(flop)               wet or dry, and why (p.249 to 251)
//   turnChange(flop, turn)      on a dry flop: did the turn make it wetter? (p.251)
//   handKind(hero, flop)        strong value, medium, drawing or weak (p.251 to 254)
//   riverKind(hero, board)      on the river: strong, showdown value or nothing (p.265)
//   sprBand(spr), commits(band, hand)   how deep, and what to commit with (p.263 to 265)
// THE SUMS (p.259 to 262)
//   priceFor(pot, bet)          the price your bet gives him: the maths chapter's price
//   breakEven(bet, pot)         how often a bluff must work: risk ÷ (risk + reward)
//   bluffEV(pot, bet, fold)     the book's EV sum for a bluff
//   threeQuarters(pot), spr(stack, pot)
// THE SPOTS. Each drill has a deck of items (a key each); an item is a kind of
// spot and its cards are new each time:
//   nextTableSpot(round, filter) / tableSpot(key)       Read the table
//   nextTextureSpot(round, filter) / textureSpot(key)   Wet or dry
//   nextHandSpot(round, filter) / handSpot(key)         Strong, medium, draw or weak
//   nextSizeSpot(round) / sizeSpot(key)                 Size the bet
//   nextBluffSpot(round) / bluffSpot(key)               Bluffs: who folds, how big
//   nextSprSpot(round) / sprSpot(key)                   How deep
// Every spot carries `sum`: what its answer was worked out from, so the tests
// can work it out again from the cards and chips alone.
import {
  SIZES, sizeOf, KINDS, kindOf, KIND_RULES, RIVER_KINDS, riverKindOf, SPR_BANDS, bandOf, FOLD_EQUITY, FIT_OR_FOLD,
  SHOWDOWN_BOOK, BLUFF_EV, TEXTURE_RULE, WET_WORDS, DRY_WORDS, RIVER_RULES,
} from './data/flop.js';
import { rankOf, handClass, unseen, pricePct, SUIT_SIGN } from './maths.js';
import { rankWord, rankPlural } from './ranges.js';
import { pick, shuffle, weightedPick } from './dom.js';
import { stat } from './store.js';
import { boxWeight } from './drill.js';
import { OPPONENTS } from './opponents.js';

export const TOPIC = 'flop';

// ---- Cards

const SUITS = ['s', 'h', 'd', 'c'];
const ORDER = '23456789TJQKA';
const SUIT_WORD = { s: 'spade', h: 'heart', d: 'diamond', c: 'club' };
const SUIT_PLURAL = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
const rankAt = (v) => ORDER[(v === 1 ? 14 : v) - 2];
/** A card as it is written in a sentence: 'A♥'. */
export const sign = (card) => `${card[0]}${SUIT_SIGN[card[1]]}`;
/** Cards as they are written in a sentence: 'K♥ 8♦ 2♣'. */
export const signs = (cards) => cards.map(sign).join(' ');
const rnd = (n) => Math.floor(Math.random() * n);
const span = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const some = (list, n) => shuffle(list).slice(0, n);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * Two different ranks with two or fewer ranks between them (Q-T, Q-9, 7-4), the
 * ace high and low (A-J, A-2). Ranks further apart are spread out: at least
 * three ranks between them (Q-8, 7-3, A-5).
 */
export function close(a, b) {
  if (a === b) return false;
  const low = (v) => (v === 14 ? 1 : v);
  return Math.abs(a - b) <= 3 || Math.abs(low(a) - b) <= 3 || Math.abs(a - low(b)) <= 3;
}

/** True when two different ranks fit in one straight: four or fewer apart, the ace high and low. */
function oneStraight(a, b) {
  if (a === b) return false;
  const low = (v) => (v === 14 ? 1 : v);
  return Math.abs(a - b) <= 4 || Math.abs(low(a) - b) <= 4 || Math.abs(a - low(b)) <= 4;
}

/** True when these ranks all fit inside one run of five (the ace high and low). */
function inOneRun(ranks) {
  for (let lo = 1; lo <= 10; lo++) {
    const run = span(lo, lo + 4);
    if (ranks.every((v) => run.includes(v) || (v === 14 && run.includes(1)))) return true;
  }
  return false;
}

/** True when five ranks in a row are among these (the ace high and low). */
function hasStraight(ranks) {
  const set = new Set(ranks);
  if (set.has(14)) set.add(1);
  for (let lo = 1; lo <= 10; lo++) if ([0, 1, 2, 3, 4].every((i) => set.has(lo + i))) return true;
  return false;
}

/** The top card of the best straight in these ranks, or 0. */
function straightTop(ranks) {
  const set = new Set(ranks);
  if (set.has(14)) set.add(1);
  for (let lo = 10; lo >= 1; lo--) if ([0, 1, 2, 3, 4].every((i) => set.has(lo + i))) return lo + 4;
  return 0;
}

const suitCount = (cards) => cards.reduce((n, c) => ({ ...n, [c[1]]: (n[c[1]] || 0) + 1 }), {});
const maxSuit = (cards) => Math.max(...Object.values(suitCount(cards)));

/** The unseen cards that would give you a straight you do not have yet. */
export function straightOuts(hero, board) {
  const now = [...hero, ...board].map(rankOf);
  if (hasStraight(now)) return [];
  return unseen(hero, board).filter((c) => hasStraight([...now, rankOf(c)]));
}

/**
 * The pairs of ranks ('9,8') that have a straight, or a straight draw of 4
 * outs or more, with these board cards: every pair a player could hold is tried.
 */
function straightHands(board) {
  const br = board.map(rankOf);
  const out = new Set();
  const held = (have, r) => have.filter((v) => v === r).length;
  for (let a = 2; a <= 14; a++) {
    for (let b = a; b <= 14; b++) {
      const have = [...br, a, b];
      let outs = hasStraight(have) ? 4 : 0;
      for (let r = 2; r <= 14 && outs < 4; r++) if (hasStraight([...have, r])) outs += 4 - held(have, r);
      if (outs >= 4) out.add(`${a},${b}`);
    }
  }
  return out;
}

/** True when the turn gives some two cards a straight draw (or a straight) they did not have on the flop. */
export function newStraightDraw(flop, turn) {
  const before = straightHands(flop);
  return [...straightHands([...flop, turn])].some((pair) => !before.has(pair));
}

/** True when both your cards are of a suit the board has exactly two of: four to a flush. */
export function flushDraw(hero, board) {
  if (hero[0][1] !== hero[1][1]) return false;
  return board.filter((c) => c[1] === hero[0][1]).length === 2;
}

// ---- Wet or dry (p.249 to 251)

/**
 * The texture of a flop: { kind, wet, suited, connected, suit, monotone, close }.
 *   kind  'suited' | 'connected' | 'both' (wet), 'high' | 'paired' (dry), or null
 * Suited: two or three cards of one suit. Connected: three different ranks that
 * fit in one run of five (one straight could use all three). Wet is either or
 * both. Dry is three suits and no two different ranks close (see close(); a
 * pair counts as one rank): K-8-2, Q-7-3, J-6-2, A-T-5, K-5-5. A rainbow flop
 * with two close ranks that is not connected (K-Q-4, J-T-4, 9-6-3), or a pair
 * with a close card (8-8-6), is not decided: kind null. So is three of a kind.
 */
export function texture(flop) {
  const counts = suitCount(flop);
  const most = Math.max(...Object.values(counts));
  const suited = most >= 2;
  const suit = suited ? Object.keys(counts).find((s) => counts[s] === most) : null;
  const ranks = flop.map(rankOf);
  const distinct = [...new Set(ranks)];
  const connected = distinct.length === 3 && inOneRun(distinct);
  const pairs = [];
  for (let i = 0; i < distinct.length; i++) for (let j = i + 1; j < distinct.length; j++) if (close(distinct[i], distinct[j])) pairs.push([distinct[i], distinct[j]]);
  let kind = null;
  if (suited || connected) kind = suited && connected ? 'both' : suited ? 'suited' : 'connected';
  else if (most === 1 && !pairs.length && distinct.length > 1) kind = distinct.length === 3 ? 'high' : 'paired';
  return { kind, wet: kind ? ['suited', 'connected', 'both'].includes(kind) : null, suited, connected, suit, monotone: most === 3, close: pairs };
}

/**
 * What a turn card does to a dry flop: { change: 'wetter' | 'same' | null, flush, near }.
 * Wetter: it is a second card of a suit (a flush draw is possible), or close to
 * a card of the flop (a straight draw is possible). The same: a fourth suit, not
 * close to any card, not pairing. A turn that pairs the board, or any turn on a
 * flop that is not dry, is not decided here.
 */
export function turnChange(flop, turn) {
  if (texture(flop).wet !== false) return { change: null };
  const v = rankOf(turn);
  if (flop.some((c) => rankOf(c) === v)) return { change: null };
  const mate = flop.find((c) => c[1] === turn[1]) || null;
  const near = flop.filter((c) => close(rankOf(c), v));
  return { change: mate || near.length ? 'wetter' : 'same', flush: mate, near };
}

/** The feedback for a flop: why it is wet or dry, in one sentence. */
export function textureWhy(flop, t = texture(flop)) {
  if (t.kind === 'suited' || t.kind === 'both') {
    const n = flop.filter((c) => c[1] === t.suit).length;
    const what = n === 3 ? `three ${SUIT_PLURAL[t.suit]}: flushes and flush draws are possible` : `two ${SUIT_PLURAL[t.suit]}: a flush draw is possible`;
    return t.kind === 'both' ? `Wet: ${what}, and the three cards fit in one straight: straight draws too.` : `Wet: ${what}.`;
  }
  if (t.kind === 'connected') return 'Wet: the three cards fit in one straight, so straight draws are possible.';
  if (t.kind === 'high') return `Dry: ${DRY_WORDS}. A high-card flop.`;
  if (t.kind === 'paired') return `Dry: ${DRY_WORDS} (the pair counts once). A paired flop.`;
  return '';
}

/** The feedback for a turn on a dry flop. */
export function turnWhy(flop, turn, c = turnChange(flop, turn)) {
  const parts = [];
  if (c.flush) parts.push(`the ${sign(turn)} is a second ${SUIT_WORD[turn[1]]}, so a flush draw is possible`);
  if (c.near && c.near.length) parts.push(`the ${rankWord(turn[0])} has fewer than three ranks between it and the ${c.near.map(sign).join(' and the ')}, so straight draws are possible`);
  if (c.change === 'wetter') return `Wetter: ${parts.join('; and ')}.`;
  return `No change: the ${sign(turn)} is a fourth suit, and the cards are still spread out: at least three ranks between any two. Still dry.`;
}

// ---- Four kinds of hand (p.251 to 254)

const named = (v) => rankWord(rankAt(v));
const plural = (v) => rankPlural(rankAt(v));

/**
 * The kind of your hand on the flop: { kind, sub, words } or null.
 *   kind  'strong' | 'medium' | 'draw' | 'weak'
 * The book's rules, read from its two tables (the owner chose the tables
 * where the text says "or worse pairs"):
 *   strong  a straight, a set, two pair with both your cards, an overpair, top pair
 *           with a kicker of a jack or better
 *   medium  top pair with a ten kicker or lower, a pocket pair between the top two
 *           cards, middle pair with a kicker of eight or better (98s, 98, T8, A8 in
 *           the tables)
 *   draw    no pair, and a flush draw or a straight draw (4 straight outs or more)
 *   weak    bottom pair, a pocket pair below the middle card, or no pair and no draw
 * Not decided (null): a paired or monotone flop; a pair (or two pair, or a set)
 * with a flush or straight draw as well; two overcards and no draw; middle pair
 * with a kicker below an eight; and top pair on a flop whose top card is below a
 * queen (both tables have an ace or a king on top).
 */
export function handKind(hero, flop) {
  if (flop.length !== 3 || new Set(flop.map(rankOf)).size !== 3 || maxSuit(flop) === 3) return null;
  const [top, mid, bot] = flop.map(rankOf).sort((x, y) => y - x);
  const [a, b] = hero.map(rankOf).sort((x, y) => y - x);
  const pocket = a === b;
  const cls = handClass([...hero, ...flop]);
  const outs = straightOuts(hero, flop).length;
  const fd = flushDraw(hero, flop);
  const draw = fd || outs >= 4;
  const on = (v) => v === top || v === mid || v === bot;
  if (cls >= 4) return { kind: 'strong', sub: 'straight', words: 'A straight' };
  if (pocket && on(a)) return { kind: 'strong', sub: 'set', words: `A set of ${plural(a)}` };
  if (!pocket && on(a) && on(b)) {
    const which = a === top && b === mid ? 'Top two pair' : a === top ? 'Top and bottom pair' : 'Bottom two pair';
    return { kind: 'strong', sub: 'twopair', words: `${which}: two pair with both your cards`, which };
  }
  // From here a hand with a pair and a draw as well is not decided.
  if (draw && cls >= 1) return null;
  if (pocket) {
    if (a > top) return { kind: 'strong', sub: 'overpair', words: `An overpair: ${plural(a)} above every card` };
    if (a > mid) return { kind: 'medium', sub: 'underpair', words: `${cap(plural(a))}: a pocket pair between the top two cards` };
    return { kind: 'weak', sub: 'smallpair', words: `${cap(plural(a))}: a pocket pair below the middle card` };
  }
  const paired = on(a) ? a : on(b) ? b : null;
  if (paired) {
    const kicker = paired === a ? b : a;
    const k = `${named(kicker)} kicker`;
    if (paired === top) {
      if (top < 12) return null;
      return kicker >= 11 ? { kind: 'strong', sub: 'toppair', words: `Top pair, ${k}`, kicker } : { kind: 'medium', sub: 'toppair', words: `Top pair, ${k}`, kicker };
    }
    if (paired === mid) return kicker >= 8 ? { kind: 'medium', sub: 'midpair', words: `Middle pair, ${k}`, kicker } : null;
    return { kind: 'weak', sub: 'bottom', words: `Bottom pair, ${k}`, kicker };
  }
  // No pair.
  if (draw) {
    const name = fd ? 'A flush draw' : outs >= 8 ? (outs === 8 && openEnded(hero, flop) ? 'An open-ended straight draw' : 'A straight draw') : 'A gutshot';
    return { kind: 'draw', sub: fd ? 'flush' : 'straight', words: name, outs };
  }
  if (a > top && b > top) return null;
  return { kind: 'weak', sub: 'nothing', words: 'No pair and no draw' };
}

/** True when the straight outs are two ranks at either end of four in a row. */
function openEnded(hero, board) {
  const ranks = [...new Set(straightOuts(hero, board).map((c) => rankOf(c)))];
  if (ranks.length !== 2) return false;
  const have = new Set([...hero, ...board].map(rankOf));
  return [0, 1].some((i) => {
    const lo = Math.min(...ranks);
    const hi = Math.max(...ranks);
    return i === 0 && hi - lo === 5 && span(lo + 1, hi - 1).every((v) => have.has(v));
  });
}

/**
 * The kind of your hand on the river: { kind, sub, words } or null.
 *   kind  'strong' | 'sdv' (showdown value) | 'none'
 * Dealt only on a board of five different ranks, with no three of a suit and
 * no straight of its own. Strong is the flop's strong hands (top pair with a
 * jack kicker or better, an overpair, top two pair, a set, a straight).
 * Showdown value: top pair with a ten kicker or lower, second pair (any
 * kicker), or a pocket pair with no more than two board cards above it (the
 * book's 8♦8♠ on J-7-4-9-3). Nothing: no pair, and no card above the board's
 * top card. Anything else is not decided (null): a pocket pair with three or
 * more cards above it, say.
 */
export function riverKind(hero, board) {
  if (board.length !== 5 || new Set(board.map(rankOf)).size !== 5 || maxSuit(board) > 2 || hasStraight(board.map(rankOf))) return null;
  const r = board.map(rankOf).sort((x, y) => y - x);
  const [a, b] = hero.map(rankOf).sort((x, y) => y - x);
  const pocket = a === b;
  const cls = handClass([...hero, ...board]);
  const on = (v) => r.includes(v);
  if (cls >= 4) return { kind: 'strong', sub: 'straight', words: 'A straight' };
  if (pocket && on(a)) return { kind: 'strong', sub: 'set', words: `A set of ${plural(a)}` };
  if (!pocket && on(a) && on(b)) return a === r[0] && b === r[1] ? { kind: 'strong', sub: 'twopair', words: 'Top two pair' } : null;
  if (pocket) {
    if (a > r[0]) return { kind: 'strong', sub: 'overpair', words: `An overpair: ${plural(a)} above every card` };
    const above = r.filter((v) => v > a).length;
    if (above <= 2) return { kind: 'sdv', sub: 'pocket', words: `${cap(plural(a))}: a pocket pair with ${above === 1 ? 'one card' : 'two cards'} above it` };
    return null;
  }
  const paired = on(a) ? a : on(b) ? b : null;
  if (paired) {
    const kicker = paired === a ? b : a;
    if (paired === r[0]) {
      if (r[0] < 12) return null;
      return kicker >= 11 ? { kind: 'strong', sub: 'toppair', words: `Top pair, ${named(kicker)} kicker` } : { kind: 'sdv', sub: 'toppair', words: `Top pair, ${named(kicker)} kicker` };
    }
    if (paired === r[1]) return { kind: 'sdv', sub: 'second', words: `Second pair, ${named(kicker)} kicker` };
    return null;
  }
  if (a > r[0]) return null;
  return { kind: 'none', sub: 'missed', words: 'No pair' };
}

// ---- The sums (p.259 to 262)

/** The price your bet gives him: your bet ÷ (the pot + your bet + his call). The maths chapter's price, from the other side. */
export const priceFor = (pot, bet) => pricePct(pot, bet, 0);
/** How often a bluff must work: your bet ÷ (your bet + the pot). The steal's risk ÷ (risk + reward). */
export const breakEven = (bet, pot) => bet / (bet + pot);
export const breakEvenPct = (bet, pot) => Math.round(100 * breakEven(bet, pot));
/** The book's EV of a bluff: (fold × the pot) − (call × your bet). `fold` is 0 to 1. */
export const bluffEV = (pot, bet, fold) => fold * pot - (1 - fold) * bet;
export const threeQuarters = (pot) => (3 * pot) / 4;
/** Stack to pot: the effective stack ÷ the pot. */
export const spr = (stack, pot) => stack / pot;

/** The book's band for an SPR, or null in the gaps it leaves (between 2 and 3, and 6 and 7). */
export function sprBand(x) {
  if (x <= 2) return 'low';
  if (x >= 3 && x <= 6) return 'medium';
  if (x >= 7) return 'high';
  return null;
}

/**
 * Whether to commit, by the book's table (p.265) and its principle: the lower
 * the SPR, the weaker the hand people commit with. Only the hands the table
 * decides are listed: null for the rest.
 *   low     top pair or better (an overpair, top pair, bottom two pair and up)
 *   medium  top two pair or better (sets, flushes and straights that are not the nuts)
 *   high    sets and the nuts only
 * A straight or flush that is not the nuts is left out at a high SPR: it beats
 * a set, which commits there, so the book's two lines disagree.
 */
export const COMMIT = {
  low: { toppair: true, overpair: true, top2: true },
  medium: { toppair: false, overpair: false, top2: true, set: true, nonnut: true },
  high: { toppair: false, overpair: false, top2: false, set: true, nut: true },
};
export const commits = (band, hand) => (COMMIT[band] && hand in COMMIT[band] ? COMMIT[band][hand] : null);

// ---- Dealing from a deck of keys

function nextKey(keys, round, bucket) {
  const recent = (round && round.recent) || [];
  const fresh = keys.filter((k) => !recent.slice(-3).includes(k));
  return weightedPick(fresh.length ? fresh : keys, (k) => boxWeight(stat(TOPIC, bucket, k)));
}

/** Tries `make` until it returns something, or throws. */
function until(make, what, tries = 4000) {
  for (let i = 0; i < tries; i++) {
    const x = make();
    if (x) return x;
  }
  throw new Error(`Could not deal ${what}`);
}

/** Cards for these ranks with these suits; null if a card would come twice. */
function cardsOf(ranks, suits) {
  const cards = ranks.map((v, i) => rankAt(v) + suits[i]);
  return new Set(cards).size === cards.length ? cards : null;
}
const randomSuits = (n) => Array.from({ length: n }, () => pick(SUITS));
const rainbowSuits = () => some(SUITS, 3);
const sortCards = (cards) => [...cards].sort((x, y) => rankOf(y) - rankOf(x));

// ---- Dealing a flop of a texture

const TEXTURE_FLOP = ['wet:suited', 'wet:connected', 'wet:both', 'dry:high', 'dry:paired'];
const TEXTURE_TURN = ['turn:flush', 'turn:straight', 'turn:both', 'turn:none'];

/** A flop of one texture kind ('suited', 'connected', 'both', 'high', 'paired'). */
export function dealTexture(kind) {
  return until(() => {
    let ranks;
    if (kind === 'connected' || kind === 'both') {
      const lo = 1 + rnd(10);
      ranks = some(span(lo, lo + 4), 3).map((v) => (v === 1 ? 14 : v));
    } else if (kind === 'paired') {
      const [p, q] = some(span(2, 14), 2);
      ranks = shuffle([p, p, q]);
    } else {
      ranks = some(span(2, 14), 3);
    }
    let suits;
    if (kind === 'suited' || kind === 'both') {
      const [s, t] = some(SUITS, 2);
      suits = Math.random() < 0.2 ? [s, s, s] : shuffle([s, s, t]);
    } else suits = rainbowSuits();
    const flop = cardsOf(ranks, suits);
    if (!flop) return null;
    return texture(flop).kind === kind ? sortCards(flop) : null;
  }, `a ${kind} flop`);
}

/**
 * A dry flop and a turn of one kind:
 *   'flush'     a second card of a suit, not close to any card
 *   'straight'  a fourth suit, close to a card
 *   'both'      a second card of a suit, and close to a card
 *   'none'      a fourth suit, close to nothing, not pairing
 * Three different ranks spread out leave hardly a rank that is close to none
 * of them, so on a high-card flop nearly every turn that does not pair makes
 * it wetter. 'none' and 'flush' therefore come only on a paired flop; the
 * other two come on both kinds.
 */
export function dealTurn(kind) {
  const kindOfTurn = (c) => (c.change === 'same' ? 'none' : c.flush && c.near.length ? 'both' : c.flush ? 'flush' : 'straight');
  return until(() => {
    const paired = kind === 'none' || kind === 'flush' || Math.random() < 0.4;
    const flop = dealTexture(paired ? 'paired' : 'high');
    const turns = unseen([], flop).filter((t) => {
      const c = turnChange(flop, t);
      return c.change && kindOfTurn(c) === kind;
    });
    if (!turns.length) return null;
    const turn = pick(turns);
    const change = turnChange(flop, turn);
    // A turn close to a card only at the ace's end can give no new straight draw (K-9 on the
    // flop, then an ace: Q-J, Q-T and J-T had their draws already). Such a turn is not dealt.
    if (change.near.length && !newStraightDraw(flop, turn)) return null;
    return { flop, turn, change };
  }, `a ${kind} turn`, 400);
}

// ---- Dealing a hand of a kind

/** The flop hand items: '<kind>:<sub>'. */
export const HAND_FLOP = [
  'strong:toppair', 'strong:overpair', 'strong:twopair', 'strong:set', 'strong:straight',
  'medium:toppair', 'medium:underpair', 'medium:midpair',
  'draw:flush', 'draw:straight',
  'weak:nothing', 'weak:bottom', 'weak:smallpair',
];

/** Ranks for a flop hand of this item: { hero: [v, v], flop: [v, v, v] } or null. */
function handRanks(key) {
  const [kind, sub] = key.split(':');
  const flop3 = (min = 2) => some(span(min, 14), 3).sort((x, y) => y - x);
  if (sub === 'toppair') {
    const top = pick([12, 13, 14]);
    const kicker = kind === 'strong' ? pick(span(11, 14).filter((v) => v !== top)) : pick(span(2, 10));
    const rest = some(span(2, top - 1).filter((v) => v !== kicker), 2);
    return { hero: [top, kicker], flop: [top, ...rest] };
  }
  if (sub === 'overpair') {
    const f = flop3();
    if (f[0] === 14) return null;
    return { hero: Array(2).fill(pick(span(f[0] + 1, 14))), flop: f };
  }
  if (sub === 'twopair') {
    const f = flop3();
    const two = some(f, 2);
    return { hero: two, flop: f };
  }
  if (sub === 'set') {
    const f = flop3();
    const v = pick(f);
    return { hero: [v, v], flop: f };
  }
  if (key === 'strong:straight') {
    const lo = 1 + rnd(10);
    const run = shuffle(span(lo, lo + 4).map((v) => (v === 1 ? 14 : v)));
    return { hero: run.slice(0, 2), flop: run.slice(2) };
  }
  if (sub === 'underpair') {
    const f = flop3();
    if (f[0] - f[1] < 2) return null;
    return { hero: Array(2).fill(pick(span(f[1] + 1, f[0] - 1))), flop: f };
  }
  if (sub === 'midpair') {
    const f = flop3();
    const kicker = pick(span(8, 14).filter((v) => !f.includes(v)));
    if (!kicker) return null;
    return { hero: [f[1], kicker], flop: f };
  }
  if (sub === 'smallpair') {
    const f = flop3();
    const below = span(2, f[1] - 1).filter((v) => v !== f[2]);
    if (!below.length) return null;
    return { hero: Array(2).fill(pick(below)), flop: f };
  }
  if (sub === 'bottom') {
    const f = flop3();
    const kicker = pick(span(2, 14).filter((v) => !f.includes(v)));
    return { hero: [f[2], kicker], flop: f };
  }
  if (sub === 'flush') {
    const r = some(span(2, 14), 5);
    return { hero: r.slice(0, 2), flop: r.slice(2), flush: true };
  }
  if (key === 'draw:straight') {
    const lo = 2 + rnd(9);
    const run = Math.random() < 0.5 ? span(lo, lo + 3) : span(lo, lo + 4).filter((_, i) => i !== 1 + rnd(3));
    const four = shuffle(run);
    const rest = span(2, 14).filter((v) => !run.includes(v));
    return { hero: four.slice(0, 2), flop: [...four.slice(2), pick(rest)] };
  }
  // weak:nothing
  const r = some(span(2, 14), 5);
  return { hero: r.slice(0, 2), flop: r.slice(2) };
}

/** Suits for a flop hand: two of your suit on the flop for a flush draw, otherwise mostly mixed. */
function handSuits(r) {
  if (r.flush) {
    const [s, t] = some(SUITS, 2);
    return { hero: [s, s], flop: shuffle([s, s, t]) };
  }
  return { hero: randomSuits(2), flop: Math.random() < 0.6 ? rainbowSuits() : shuffle([...some(SUITS, 2), pick(SUITS)]) };
}

/** Deals your two cards and a flop of one item: { hero, flop, kind }. */
export function dealHand(key) {
  const [kind, sub] = key.split(':');
  return until(() => {
    const r = handRanks(key);
    if (!r) return null;
    const s = handSuits(r);
    const hero = cardsOf(r.hero, s.hero);
    const flop = hero && cardsOf(r.flop, s.flop);
    if (!flop || new Set([...hero, ...flop]).size !== 5) return null;
    const k = handKind(hero, flop);
    return k && k.kind === kind && k.sub === sub ? { hero: sortCards(hero), flop: sortCards(flop), kind: k } : null;
  }, key);
}

// ---- Dealing a river

export const HAND_RIVER = [
  'river:strong:toppair', 'river:strong:overpair', 'river:strong:set', 'river:strong:twopair',
  'river:sdv:toppair', 'river:sdv:second', 'river:sdv:pocket', 'river:none:missed',
  'book:qj', 'book:a3', 'book:88',
];

/** A river board of five ranks for an item, with your two ranks. */
function riverRanks(sub, kind) {
  const board = some(span(2, 14), 5).sort((x, y) => y - x);
  if (sub === 'toppair') {
    if (board[0] < 12) return null;
    const kicker = kind === 'strong' ? pick(span(11, 14)) : pick(span(2, 10));
    return { hero: [board[0], kicker], board };
  }
  if (sub === 'overpair') return board[0] === 14 ? null : { hero: Array(2).fill(pick(span(board[0] + 1, 14))), board };
  if (sub === 'set') { const v = pick(board.slice(0, 3)); return { hero: [v, v], board }; }
  if (sub === 'twopair') return { hero: board.slice(0, 2), board };
  if (sub === 'pocket') {
    // Below the top card, not on the board, with no more than two board cards above it.
    const ok = span(2, board[0] - 1).filter((v) => !board.includes(v) && board.filter((b) => b > v).length <= 2);
    return ok.length ? { hero: Array(2).fill(pick(ok)), board } : null;
  }
  if (sub === 'second') return { hero: [board[1], pick(span(2, 14))], board };
  // A missed draw: both your cards below the top card.
  const below = span(2, board[0] - 1).filter((v) => !board.includes(v));
  if (below.length < 2) return null;
  return { hero: some(below, 2), board };
}

/** True when the first three cards of the board gave you a flush draw or a straight draw. */
const drewOnFlop = (hero, board) => flushDraw(hero, board.slice(0, 3)) || straightOuts(hero, board.slice(0, 3)).length >= 4;

/** Deals a river of one item: { hero, board, kind }. A missed draw was a draw on the flop. */
export function dealRiver(key) {
  const [, kind, sub] = key.split(':');
  return until(() => {
    const r = riverRanks(sub, kind);
    if (!r) return null;
    // Two of your suit on the flop when the draw was a flush draw, then two other suits.
    const flushy = kind === 'none' && Math.random() < 0.5;
    const s = flushy ? (() => { const [a, b, c] = some(SUITS, 3); return { hero: [a, a], board: [a, a, b, c, pick([b, c])] }; })()
      : { hero: randomSuits(2), board: shuffle([...SUITS, pick(SUITS)]) };
    const order = flushy ? r.board.slice() : shuffle(r.board);
    const hero = cardsOf(r.hero, s.hero);
    const board = hero && cardsOf(order, s.board);
    if (!board || new Set([...hero, ...board]).size !== 7) return null;
    // The flop is the first three cards: shuffle them so the board reads in the order it came.
    const flopFirst = [...shuffle(board.slice(0, 3)), ...board.slice(3)];
    const k = riverKind(hero, flopFirst);
    if (!k || k.kind !== kind || k.sub !== sub) return null;
    if (kind === 'none' && !drewOnFlop(hero, flopFirst)) return null;
    return { hero: sortCards(hero), board: flopFirst, kind: k };
  }, key);
}

// ---- Words for a kind

const KIND_TERM = { strong: 'strong value', medium: 'medium', draw: 'a drawing hand', weak: 'weak' };
const RIVER_TERM = { strong: 'strong', sdv: 'showdown value', none: 'nothing' };
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** "Top pair, jack kicker: strong value." */
const kindLine = (k) => `${k.words}: ${KIND_TERM[k.kind]}.`;
/** The rule for a kind in the lesson's and the sheet's words: "Medium: top pair with a ten kicker or lower, ...". */
const ruleLine = (rules, i) => `${rules[i][0]}: ${lower(rules[i][1])}.`;

/** "Top pair, jack kicker: strong value. Usually: bet it for value." */
function kindWhy(k) {
  return [kindLine(k), `Usually: ${kindOf(k.kind).does}.`];
}
/** After a wrong pick, the rule for the right kind takes the second line: the reason the pick was wrong. */
const kindWhyMiss = (k) => [kindLine(k), ruleLine(KIND_RULES, KINDS.findIndex((x) => x.id === k.kind))];

function riverWhy(k) {
  const missed = k.kind === 'none' ? 'No pair: your draw missed. Nothing.' : `${k.words}: ${RIVER_TERM[k.kind]}.`;
  return [missed, `Usually: ${riverKindOf(k.kind).does}.`];
}
const riverWhyMiss = (k) => [riverWhy(k)[0], ruleLine(RIVER_RULES, RIVER_KINDS.findIndex((x) => x.id === k.kind))];

const KIND_OPTIONS = KINDS.map((k) => ({ id: k.id, label: k.name }));
const RIVER_OPTIONS = RIVER_KINDS.map((k) => ({ id: k.id, label: k.name }));
const WET_OPTIONS = [{ id: 'wet', label: 'Wet' }, { id: 'dry', label: 'Dry' }];
const TURN_OPTIONS = [{ id: 'wetter', label: 'Wetter' }, { id: 'same', label: 'No change' }];

// ---- Wet or dry: the drill

export const TEXTURE_FILTERS = [
  { value: 'ALL', label: 'Everything' },
  { value: 'flop', label: 'The flop', banner: TEXTURE_RULE },
  { value: 'turn', label: 'On the turn', banner: 'A dry flop and a turn: did the turn make it wetter?' },
];
const TEXTURE_TITLE = {
  'wet:suited': 'A suited flop', 'wet:connected': 'A connected flop', 'wet:both': 'A suited and connected flop',
  'dry:high': 'A high-card flop', 'dry:paired': 'A paired flop',
  'turn:flush': 'A turn of a suit already there', 'turn:straight': 'A turn near a card of the flop', 'turn:both': 'A turn of a suit already there, near a card', 'turn:none': 'A turn that changes nothing',
};

export function textureSpot(key) {
  if (TEXTURE_FLOP.includes(key)) {
    const flop = dealTexture(key.split(':')[1]);
    const t = texture(flop);
    return {
      key, title: TEXTURE_TITLE[key], board: flop, hero: {},
      story: ['The flop.'],
      question: 'Wet or dry?',
      options: WET_OPTIONS, shuffle: false, quick: true,
      correct: [t.wet ? 'wet' : 'dry'],
      why: [textureWhy(flop, t)],
      sum: { flop, kind: t.kind, wet: t.wet },
    };
  }
  if (TEXTURE_TURN.includes(key)) {
    const d = dealTurn(key.split(':')[1]);
    return {
      key, title: TEXTURE_TITLE[key], board: [...d.flop, d.turn], hero: {}, gap: true,
      story: [`A dry flop. The turn: ${sign(d.turn)}.`],
      question: 'Did the turn make it wetter?',
      options: TURN_OPTIONS, shuffle: false, quick: true,
      correct: [d.change.change],
      why: [turnWhy(d.flop, d.turn, d.change)],
      sum: { flop: d.flop, turn: d.turn, change: d.change.change },
    };
  }
  return null;
}

const textureKeys = (filter) => (filter === 'flop' ? TEXTURE_FLOP : filter === 'turn' ? TEXTURE_TURN : [...TEXTURE_FLOP, ...TEXTURE_TURN]);
// Wet and dry come up about equally, and so do "wetter" and "still dry".
const SHARE = { 'wet:suited': 2, 'wet:connected': 1.6, 'wet:both': 1.4, 'dry:high': 3.2, 'dry:paired': 1.8, 'turn:flush': 1, 'turn:straight': 1, 'turn:both': 1, 'turn:none': 3 };

export function nextTextureSpot(round, filter = 'ALL') {
  const keys = textureKeys(filter);
  const recent = (round && round.recent) || [];
  const fresh = keys.filter((k) => !recent.slice(-2).includes(k));
  const key = weightedPick(fresh.length ? fresh : keys, (k) => SHARE[k] * boxWeight(stat(TOPIC, 'texture', k)));
  return textureSpot(key);
}

// ---- Strong, medium, draw or weak: the drill

export const HAND_FILTERS = [
  { value: 'ALL', label: 'Everything' },
  { value: 'flop', label: 'The flop', banner: 'From Four kinds of hand: strong value, medium, drawing or weak?' },
  { value: 'river', label: 'The river', banner: 'From Showdown value: on the river the four kinds become three.' },
];
const RIVER_TITLE = {
  'river:strong:toppair': 'River: top pair, good kicker', 'river:strong:overpair': 'River: an overpair', 'river:strong:set': 'River: a set', 'river:strong:twopair': 'River: top two pair',
  'river:sdv:toppair': 'River: top pair, weak kicker', 'river:sdv:second': 'River: second pair', 'river:sdv:pocket': 'River: a pocket pair, no more than two cards above it', 'river:none:missed': 'River: a missed draw',
  'book:qj': 'The book: Q♠J♠ on K♥J♦3♣9♠2♥', 'book:a3': 'The book: A♣3♣ on A♦7♠9♣T♣6♠', 'book:88': 'The book: 8♦8♠ on J♣7♦4♠9♥3♥',
};
const HAND_TITLE = {
  'strong:toppair': 'Top pair, good kicker', 'strong:overpair': 'An overpair', 'strong:twopair': 'Two pair with both cards', 'strong:set': 'A set', 'strong:straight': 'A straight',
  'medium:toppair': 'Top pair, weak kicker', 'medium:underpair': 'A pocket pair between the top two cards', 'medium:midpair': 'Middle pair with a kicker of eight or better',
  'draw:flush': 'A flush draw', 'draw:straight': 'A straight draw',
  'weak:nothing': 'No pair and no draw', 'weak:bottom': 'Bottom pair', 'weak:smallpair': 'A pocket pair below the middle card',
};

/** One hand of the flop deck, as its question. */
function flopHandSpot(key, more = {}) {
  const d = dealHand(key);
  return {
    key, title: HAND_TITLE[key], board: d.flop, hero: { cards: d.hero },
    story: ['The flop.'],
    question: 'What kind of hand is yours?',
    options: KIND_OPTIONS, shuffle: false,
    correct: [d.kind.kind],
    why: kindWhy(d.kind),
    whyMiss: kindWhyMiss(d.kind),
    sum: { hero: d.hero, flop: d.flop, kind: d.kind.kind, sub: d.kind.sub },
    ...more,
  };
}

export function handSpot(key) {
  if (HAND_FLOP.includes(key)) return flopHandSpot(key);
  if (key.startsWith('book:')) {
    const b = SHOWDOWN_BOOK.find((x) => `book:${x.id}` === key);
    if (!b) return null;
    const why = [`${b.what}: showdown value.`, `Usually: ${riverKindOf('sdv').does}.`];
    return {
      key, title: RIVER_TITLE[key], board: b.board, hero: { cards: b.hero }, gap: true,
      story: ['The river.'],
      question: 'What kind of hand is yours now?',
      options: RIVER_OPTIONS, shuffle: false,
      correct: ['sdv'],
      why,
      whyMiss: [why[0], ruleLine(RIVER_RULES, RIVER_KINDS.findIndex((x) => x.id === 'sdv'))],
      sum: { hero: b.hero, board: b.board, kind: 'sdv', book: true },
    };
  }
  if (HAND_RIVER.includes(key)) {
    const d = dealRiver(key);
    return {
      key, title: RIVER_TITLE[key], board: d.board, hero: { cards: d.hero }, gap: true,
      story: ['The river.'],
      question: 'What kind of hand is yours now?',
      options: RIVER_OPTIONS, shuffle: false,
      correct: [d.kind.kind],
      why: riverWhy(d.kind),
      whyMiss: riverWhyMiss(d.kind),
      sum: { hero: d.hero, board: d.board, kind: d.kind.kind, sub: d.kind.sub },
    };
  }
  return null;
}

const handKeys = (filter) => (filter === 'flop' ? HAND_FLOP : filter === 'river' ? HAND_RIVER : [...HAND_FLOP, ...HAND_RIVER]);

/** Deals the four kinds (or the three on the river) about equally, then an item within the kind. */
export function nextHandSpot(round, filter = 'ALL') {
  const street = filter === 'flop' || filter === 'river' ? filter : Math.random() < 0.6 ? 'flop' : 'river';
  const keys = handKeys(street);
  const kindOfKey = (k) => (k.startsWith('book:') ? 'sdv' : street === 'river' ? k.split(':')[1] : k.split(':')[0]);
  const kinds = [...new Set(keys.map(kindOfKey))];
  const kind = pick(kinds);
  const pool = keys.filter((k) => kindOfKey(k) === kind);
  return handSpot(nextKey(pool, round, 'hand'));
}

// ---- Read the table: the drill

/**
 * The situations of Read the table, each a pre-flop line and what happens on
 * the flop. `seats` are [you, him]. Never a limped pot, and never a caller in
 * position who is checked to: the book gives no options for either.
 *   act  'checked' (he checks to you) | 'bet' (he bets first) | 'first' (you are
 *        first to act) | 'checkbet' (you check, he bets)
 */
const SITUATIONS = {
  'you-check': { line: 'raise', seats: [['CO', 'BB'], ['BTN', 'BB'], ['BTN', 'SB'], ['CO', 'SB']], act: 'checked', aggressor: 'you' },
  'you-donk': { line: 'raise', seats: [['CO', 'BB'], ['BTN', 'BB'], ['BTN', 'SB'], ['CO', 'SB']], act: 'bet', aggressor: 'you' },
  'you-first': { line: 'raise', seats: [['UTG', 'BTN'], ['MP', 'BTN'], ['CO', 'BTN'], ['UTG', 'CO'], ['MP', 'CO']], act: 'first', aggressor: 'you' },
  'him-first': { line: 'call', seats: [['BB', 'CO'], ['BB', 'BTN'], ['BB', 'UTG'], ['BB', 'MP']], act: 'first', aggressor: 'him' },
  'him-cbet': { line: 'call', seats: [['BTN', 'UTG'], ['BTN', 'MP'], ['BTN', 'CO'], ['CO', 'UTG']], act: 'bet', aggressor: 'him' },
  'him-checkcbet': { line: 'call', seats: [['BB', 'CO'], ['BB', 'BTN'], ['BB', 'MP']], act: 'checkbet', aggressor: 'him' },
  '3b-you-check': { line: 'you3bet', seats: [['BTN', 'CO'], ['BTN', 'MP'], ['CO', 'MP']], act: 'checked', aggressor: 'you' },
  '3b-you-donk': { line: 'you3bet', seats: [['BTN', 'CO'], ['BTN', 'MP'], ['CO', 'MP']], act: 'bet', aggressor: 'you' },
  '3b-him-cbet': { line: 'him3bet', seats: [['BTN', 'BB'], ['CO', 'BB'], ['BTN', 'SB']], act: 'bet', aggressor: 'him' },
  '3b-him-first': { line: 'him3bet', seats: [['CO', 'BTN'], ['MP', 'BTN'], ['MP', 'CO']], act: 'first', aggressor: 'him' },
};
export const SITUATION_IDS = Object.keys(SITUATIONS);
export const situationOf = (id) => SITUATIONS[id];
const AT = { UTG: 'under the gun', MP: 'in middle position', CO: 'in the cutoff', BTN: 'on the button', SB: 'in the small blind', BB: 'in the big blind' };
/** Each player's last action before the flop, drawn on his plaque (`acts`, see js/table.js). */
export const ACTS = {
  raise: { you: 'raised', him: 'called' },
  call: { you: 'called', him: 'raised' },
  you3bet: { you: '3-bet', him: 'called' },
  him3bet: { you: 'called', him: '3-bet' },
};
const POTS = { raise: [7, 5], call: [7, 5], you3bet: [22, 16], him3bet: [22, 16] };

/** The seats and the flop action of a situation, as board-spot fields. Who did what before the flop is on the plaques. */
export function situationSpot(id) {
  const s = SITUATIONS[id];
  const [you, him] = pick(s.seats);
  const pre = `You are ${AT[you]}, he is ${AT[him]}.`;
  const [pot, bet] = POTS[s.line];
  const base = { pre, acts: ACTS[s.line], pot, situation: id, seats: { you, him } };
  if (s.act === 'checked') return { ...base, checked: true };
  if (s.act === 'bet') return { ...base, bet };
  if (s.act === 'first') return { ...base, lines: ['You are first to act.'] };
  // You check, then he bets: the line is told in that order, and your check is drawn.
  return { ...base, bet, youChecked: true, story: [pre, 'The flop.', `Pot ${pot}.`, 'You check.', `He bets ${bet}.`] };
}

const WHO_WHY = {
  raise: 'You raised and he only called: the last raise before the flop is yours. You are the aggressor.',
  call: 'He raised and you only called: the last raise before the flop is his. He is the aggressor.',
  you3bet: 'He raised, but you 3-bet and he called: the last raise is yours. You are the aggressor.',
  him3bet: 'You raised, but he 3-bet and you called: the last raise is his. He is the aggressor.',
};
const WHO_SHORT = { you: 'The last raise before the flop was yours: you are the aggressor.', him: 'The last raise before the flop was his: he is the aggressor.' };
const BET_WHY = {
  donk: 'He called before the flop and bets before you, the aggressor, have acted: a donk bet.',
  cbet: 'He raised last before the flop, so his bet on the flop is a c-bet.',
};
const ROLE_OPTIONS = [{ id: 'you', label: 'You' }, { id: 'him', label: 'Him' }];
const BET_OPTIONS = [{ id: 'cbet', label: 'A c-bet' }, { id: 'donk', label: 'A donk bet' }];
const WHO_OPTIONS = { you: 'You may c-bet or check.', donk: 'You may raise, call or fold.' };

/** One question: who is the aggressor, or what is his bet (step 2 of the path). */
export const TABLE_ROLE = [
  ...SITUATION_IDS.map((id) => `who:${id}`),
  ...SITUATION_IDS.filter((id) => ['bet', 'checkbet'].includes(SITUATIONS[id].act)).map((id) => `bet:${id}`),
];
/** Three in a row on one table: who is the aggressor, wet or dry, then your hand (step 11). */
export const TABLE_READ = SITUATION_IDS.map((id) => `read:${id}`);
/** The history of the three-in-a-row form alone, so the one-question form cannot tick its step. */
export const READ_LOG = 'flop/read';
export const TABLE_FILTERS = [
  { value: 'ALL', label: 'The whole spot', banner: 'Three questions on one table: who raised last, wet or dry, then your hand.' },
  { value: 'role', label: 'Who raised last', banner: 'From Who raised last? The last raise before the flop decides.' },
];
/** A round of the whole spot is 6 spots (18 answers); of who raised last, 12. */
export const tableRound = (filter) => (filter === 'role' ? 12 : 6);
const tableKeys = (filter) => (filter === 'role' ? TABLE_ROLE : TABLE_READ);

const SITUATION_TITLE = {
  'you-check': 'You raised, he checks', 'you-donk': 'You raised, he bets first', 'you-first': 'You raised, you act first',
  'him-first': 'He raised, you act first', 'him-cbet': 'He raised and bets', 'him-checkcbet': 'He raised, you check, he bets',
  '3b-you-check': 'You 3-bet, he checks', '3b-you-donk': 'You 3-bet, he bets first', '3b-him-cbet': 'He 3-bet and bets', '3b-him-first': 'He 3-bet, you act first',
};
function tableTitle(key) {
  const [type, rest] = [key.split(':')[0], key.slice(key.indexOf(':') + 1)];
  if (type === 'who') return `Who is the aggressor? ${SITUATION_TITLE[rest]}`;
  if (type === 'bet') return `What is his bet? ${SITUATION_TITLE[rest]}`;
  return `The whole spot: ${lower(SITUATION_TITLE[rest])}`;
}

/** A hand of one of the four kinds, on a flop that is wet about half the time and dry the rest. */
function dealRead() {
  const wet = Math.random() < 0.5;
  // A dry flop has no straight and no straight draw: they need flop cards close together.
  const keys = wet ? HAND_FLOP : HAND_FLOP.filter((k) => !k.startsWith('draw:') && k !== 'strong:straight');
  const kinds = [...new Set(keys.map((k) => k.split(':')[0]))];
  return until(() => {
    const kind = pick(kinds);
    const d = dealHand(pick(keys.filter((k) => k.startsWith(`${kind}:`))));
    return texture(d.flop).wet === wet ? d : null;
  }, `a ${wet ? 'wet' : 'dry'} flop to read`, 400);
}

/**
 * The whole spot: three questions on one table, each asked only after the one
 * before is right (spotdrill's `size` with `follow`, and `then` for the third).
 * A miss ends the spot. It is recorded once, under its own key; the board and
 * the hand are not recorded apart (Wet or dry and Four kinds drill those).
 */
function readTableSpot(key, id) {
  const s = SITUATIONS[id];
  const d = dealRead();
  const t = texture(d.flop);
  const wet = t.wet ? 'wet' : 'dry';
  const k = d.kind;
  return {
    key, title: tableTitle(key), board: d.flop, hero: { cards: d.hero }, ...situationSpot(id),
    question: 'Who is the aggressor?', options: ROLE_OPTIONS, correct: [s.aggressor], shuffle: false, quote: true,
    why: [WHO_WHY[s.line]],
    size: {
      follow: true,
      fact: true,
      when: s.aggressor,
      key,
      question: `${s.aggressor === 'you' ? 'You are' : 'He is'} the aggressor. Is the board wet or dry?`,
      options: WET_OPTIONS,
      correct: wet,
      why: [textureWhy(d.flop, t)],
      then: {
        fact: true,
        question: `${cap(wet)}. What kind of hand is yours?`,
        options: KIND_OPTIONS,
        correct: k.kind,
        why: kindWhy(k),
        whyMiss: kindWhyMiss(k),
      },
    },
    whyAll: [WHO_SHORT[s.aggressor], textureWhy(d.flop, t), kindLine(k)],
    alsoLog: [READ_LOG],
    sum: { situation: id, aggressor: s.aggressor, act: s.act, hero: d.hero, flop: d.flop, wet: t.wet, texture: t.kind, kind: k.kind, sub: k.sub },
  };
}

export function tableSpot(key) {
  if (!TABLE_ROLE.includes(key) && !TABLE_READ.includes(key)) return null;
  const type = key.split(':')[0];
  const rest = key.slice(key.indexOf(':') + 1);
  if (type === 'read') return readTableSpot(key, rest);
  const s = SITUATIONS[rest];
  const at = situationSpot(rest);
  const d = dealHand(pick(HAND_FLOP));
  const kind = s.aggressor === 'you' ? 'donk' : 'cbet';
  const who = {
    question: 'Who is the aggressor?', options: ROLE_OPTIONS, correct: [s.aggressor], quote: true,
    why: [WHO_WHY[s.line], s.aggressor === 'you' ? (s.act === 'bet' ? WHO_OPTIONS.donk : WHO_OPTIONS.you) : null].filter(Boolean),
  };
  const bet = { question: 'What is his bet?', options: BET_OPTIONS, correct: [kind], why: [BET_WHY[kind]] };
  return {
    key, title: tableTitle(key), board: d.flop, hero: { cards: d.hero }, ...at,
    ...(type === 'who' ? who : bet), shuffle: false,
    sum: { situation: rest, aggressor: s.aggressor, act: s.act, kind: type === 'bet' ? kind : null },
  };
}

export function nextTableSpot(round, filter = 'ALL') {
  return tableSpot(nextKey(tableKeys(filter), round, 'table'));
}

// ---- Size the bet: the drill

/** Pots that split into quarters: the answer is a whole number of chips. */
export const SIZE_POTS = [8, 12, 16, 20, 24, 28, 32, 36, 40, 48, 60, 80, 100, 120, 160, 200];
/** Those that split into thirds as well, for a deal that offers a third or two-thirds of the pot. */
const THIRD_POTS = SIZE_POTS.filter((p) => p % 3 === 0);
export const PRICE_ANSWERS = SIZES.map((s) => s.price);
const PRICE_POTS = [12, 24, 36, 48, 60, 120];
export const SIZE_DECK = ['bet:value', 'bet:semi', ...SIZES.map((s) => `price:${s.id}`)];
const STRONG_FOR_VALUE = ['strong:toppair', 'strong:overpair', 'strong:set', 'strong:twopair'];
const DRAWS = ['draw:flush', 'draw:straight'];

/** The amounts Size the bet may offer, smallest first, as shares of the pot. */
export const BET_SHARES = [{ id: 'third', of: [1, 3] }, ...SIZES.map(({ id, of }) => ({ id, of }))];
const SMALL = ['third', 'half', 'twothirds'];
/**
 * Which amounts a deal offers. Three-quarters is always one, and the others
 * vary, so its place is no clue: second of three, last of three, third of
 * four or last of four, each as often.
 */
const LAYOUTS = [
  () => [pick(SMALL), 'threequarters', 'pot'],
  () => [...some(SMALL, 2), 'threequarters'],
  () => [...some(SMALL, 2), 'threequarters', 'pot'],
  () => [...SMALL, 'threequarters'],
];
/** The pot and the amounts for one deal: { pot, bets: [{ id, bet }] }, smallest first, every amount whole chips. */
export function betLayout() {
  const ids = pick(LAYOUTS)();
  const shares = BET_SHARES.filter((s) => ids.includes(s.id));
  const pot = pick(shares.some((s) => s.of[1] === 3) ? THIRD_POTS : SIZE_POTS);
  return { pot, bets: shares.map((s) => ({ id: s.id, bet: (pot * s.of[0]) / s.of[1] })) };
}

/** A draw worth a semi-bluff: a flush draw or an open-ended straight draw, never a gutshot. */
const dealSemi = () => until(() => {
  const d = dealHand(pick(DRAWS));
  return d.kind.sub === 'flush' || d.kind.words === 'An open-ended straight draw' ? d : null;
}, 'a draw to semi-bluff', 400);

const sizeTitle = (key) => {
  const [type, id] = key.split(':');
  if (type === 'bet') return id === 'value' ? 'Size a value bet' : 'Size a semi-bluff';
  return `You bet ${sizeOf(id).words}: his price`;
};
const NB = ' ';
const glue = (s) => s.replace(/ ([×÷=+]) /g, `${NB}$1${NB}`);

/** "Half of 40 is 20, half of that is 10: 30." */
const quarterLine = (pot) => glue(`Half of ${pot} is ${pot / 2}, and half of that is ${pot / 4}: ${pot / 2} + ${pot / 4} = ${threeQuarters(pot)}.`);

export function sizeSpot(key) {
  if (!SIZE_DECK.includes(key)) return null;
  const [type, id] = key.split(':');
  if (type === 'bet') {
    const { pot, bets } = betLayout();
    const d = id === 'value' ? dealHand(pick(STRONG_FOR_VALUE)) : dealSemi();
    const answer = threeQuarters(pot);
    return {
      key, title: sizeTitle(key), board: d.flop, hero: { cards: d.hero }, pot, checked: true,
      question: id === 'value' ? 'You bet for value. How much?' : 'You semi-bluff. How much?',
      options: bets.map((x) => ({ id: x.id, label: `Bet ${x.bet}` })), shuffle: false,
      correct: ['threequarters'],
      why: [`${d.kind.words}: ${id === 'value' ? 'bet for value' : 'a semi-bluff'}. Bet three-quarters of the pot.`, quarterLine(pot)],
      sum: { pot, answer, kind: d.kind.kind, sub: d.kind.sub, words: d.kind.words, bets: bets.map((x) => x.bet), ids: bets.map((x) => x.id) },
    };
  }
  const size = sizeOf(id);
  const pot = pick(PRICE_POTS);
  const bet = (pot * size.of[0]) / size.of[1];
  const total = pot + 2 * bet;
  const answer = priceFor(pot, bet);
  const counted = { half: 'the pot is two of your bets, add two: 1 in 4.', twothirds: 'the pot is 1½ of your bets, add two: 1 in 3½.', threequarters: `three into four: the pot after he calls is 4${NB}+${NB}3${NB}+${NB}3${NB}=${NB}10, and he pays 3.`, pot: 'the pot is one of your bets, add two: 1 in 3.' }[id];
  return {
    key, title: sizeTitle(key), board: [], hero: {}, pot, myBet: bet,
    question: 'What price does he get?',
    options: PRICE_ANSWERS.map((n) => ({ id: `p${n}`, label: `${n}%` })), shuffle: false,
    correct: [`p${answer}`],
    why: [`${cap(size.words)}: ${counted}`, glue(`In full: ${bet} ÷ ${total} = ${answer}%.`)],
    sum: { pot, bet, total, answer, size: id },
  };
}

export function nextSizeSpot(round) {
  // Half the round sizes a bet, half names the price.
  const keys = Math.random() < 0.5 ? SIZE_DECK.filter((k) => k.startsWith('bet')) : SIZE_DECK.filter((k) => k.startsWith('price'));
  return sizeSpot(nextKey(keys, round, 'size'));
}

// ---- Bluffs: who folds, how big: the drill

/** The reads of the drill: the book's two lists (p.263), as the app's reads, and its fit-or-fold player in words. */
const READ_IDS = [...FOLD_EQUITY.decent.types, FIT_OR_FOLD.id, ...FOLD_EQUITY.less.types];
const readOf = (id) => (id === FIT_OR_FOLD.id ? { text: FIT_OR_FOLD.text } : { text: OPPONENTS[id].text, tag: OPPONENTS[id].tag });
const foldOf = (id) => (id === FIT_OR_FOLD.id ? FIT_OR_FOLD.fold : Object.keys(FOLD_EQUITY).find((f) => FOLD_EQUITY[f].types.includes(id)));
/** Each read as it starts a sentence. */
const PLAYER_WORDS = {
  nit: 'A Nit', weaktight: 'A weak-tight player', tag: 'A TAG', lag: 'A LAG', station: 'A calling station', maniac: 'A maniac',
  [FIT_OR_FOLD.id]: 'A loose, passive player who folds when the flop misses him',
};
const BLUFF_SIZES = SIZES.filter((s) => s.breakEven);
export const BREAK_EVEN_ANSWERS = BLUFF_SIZES.map((s) => s.breakEven);
export const BLUFF_DECK = [...READ_IDS.map((id) => `read:${id}`), 'size:elastic', 'size:inelastic', ...BLUFF_SIZES.map((s) => `be:${s.id}`)];
const FE_OPTIONS = [{ id: 'decent', label: FOLD_EQUITY.decent.label }, { id: 'less', label: FOLD_EQUITY.less.label }];
const BLUFF_SIZE_OPTIONS = [{ id: 'half', label: 'Half pot' }, { id: 'pot', label: 'Full pot' }];
const ELASTIC_READ = { elastic: 'Folds more to bigger bets', inelastic: 'Folds as often whatever the size' };

const bluffTitle = (key) => {
  const [type, id] = key.split(':');
  if (type === 'read') return id === FIT_OR_FOLD.id ? 'Fold equity: loose, passive, fit-or-fold' : `Fold equity: ${OPPONENTS[id].tag}`;
  if (type === 'size') return id === 'elastic' ? 'He folds more to bigger bets' : 'He folds as often whatever the size';
  return `You bluff ${sizeOf(id).words}`;
};

/** A flop you missed: no pair and no draw. */
const missed = () => dealHand('weak:nothing');

export function bluffSpot(key) {
  if (!BLUFF_DECK.includes(key)) return null;
  const [type, id] = key.split(':');
  if (type === 'read') {
    const d = missed();
    const fold = foldOf(id);
    return {
      key, title: bluffTitle(key), board: d.flop, hero: { cards: d.hero }, pot: 20, checked: true,
      read: readOf(id),
      question: 'You think of a bluff. How much fold equity do you have?',
      options: FE_OPTIONS, shuffle: false, correct: [fold],
      why: [`${PLAYER_WORDS[id]}: ${fold === 'decent' ? 'decent fold equity. Nits, weak-tight players, and loose, passive players who fold when they miss, give up often.' : 'less fold equity. TAGs, LAGs, stations and maniacs fold less.'}`],
      sum: { read: id, fold },
    };
  }
  if (type === 'size') {
    const d = missed();
    const answer = id === 'elastic' ? 'pot' : 'half';
    return {
      key, title: bluffTitle(key), board: d.flop, hero: { cards: d.hero }, pot: 40, checked: true,
      read: { text: ELASTIC_READ[id] },
      question: 'You bluff. Which size?',
      options: BLUFF_SIZE_OPTIONS, shuffle: false, correct: [answer],
      why: id === 'elastic'
        ? ['He is elastic: a bigger bet gets more folds, so bluff bigger.', `In the book's example the pot-sized bluff made ${BLUFF_EV.elastic[2].ev}bb, the half-pot one ${BLUFF_EV.elastic[0].ev}bb.`]
        : ['He is inelastic: he folds as often to a small bet, so bluff smaller. It risks less for the same folds.', `In the book's example the half-pot bluff made ${BLUFF_EV.inelastic[0].ev}bb, the pot-sized one ${BLUFF_EV.inelastic[2].ev}bb.`],
      sum: { elastic: id === 'elastic', answer },
    };
  }
  const size = sizeOf(id);
  const pot = pick([20, 40, 60, 80, 100]);
  const bet = (pot * size.of[0]) / size.of[1];
  const answer = breakEvenPct(bet, pot);
  const counted = { half: 'Bet 1 into 2: it must work 1 time in 3.', threequarters: 'Bet 3 into 4: it must work 3 times in 7.', pot: 'Bet 1 into 1: it must work 1 time in 2.' }[id];
  return {
    key, title: bluffTitle(key), board: [], hero: {}, pot, myBet: bet,
    story: [`Pot ${pot}.`, `You bluff ${bet}.`],
    question: 'How often must it work?',
    options: BREAK_EVEN_ANSWERS.map((n) => ({ id: `p${n}`, label: `${n}%` })), shuffle: false,
    correct: [`p${answer}`],
    why: [counted, glue(`Risk ÷ (risk + reward), as for a steal: ${bet} ÷ ${bet + pot} = ${answer}%.`)],
    sum: { pot, bet, answer, size: id },
  };
}

export function nextBluffSpot(round) {
  const type = weightedPick(['read', 'size', 'be'], (t) => ({ read: 0.45, size: 0.25, be: 0.3 })[t]);
  return bluffSpot(nextKey(BLUFF_DECK.filter((k) => k.startsWith(type)), round, 'bluff'));
}

// ---- How deep: the drill

/**
 * The items of How deep: '<band>:<hand>', only where the book's table decides.
 * Top pair and an overpair at a medium SPR are dealt from 5 only: the book
 * also says a 3-bet pot of 4 or less (4.1 to 4.7 at the app's sizes) often
 * commits with them.
 */
export const SPR_DECK = Object.entries(COMMIT).flatMap(([band, hands]) => Object.keys(hands).map((hand) => `spr:${band}:${hand}`));
const SPR_HAND_WORDS = {
  toppair: 'Top pair with a good kicker', overpair: 'An overpair', top2: 'Top two pair', set: 'A set',
  nonnut: 'A straight or flush that is not the nuts', nut: 'The nuts',
};
const BAND_OPTIONS = SPR_BANDS.map((b) => ({ id: b.id, label: b.name }));
const COMMIT_OPTIONS = [{ id: 'commit', label: 'Commit' }, { id: 'no', label: 'Do not commit' }];
const SPR_POTS = [10, 12, 15, 16, 18, 20, 24, 25, 30, 40, 50];
const BAND_X = { low: [0.6, 1.9], medium: [3.2, 5.8], high: [7.3, 9.8] };
/** Where a medium SPR is dealt for top pair and an overpair: from 5, clear of the 3-bet pot's "4 or less". */
const MEDIUM_PAIR_FROM = 5;

/** A flop and your two cards for a commit hand: { hero, flop, words }. */
export function dealCommitHand(hand) {
  if (hand === 'toppair') return { ...dealHand('strong:toppair'), name: 'toppair' };
  if (hand === 'overpair') return { ...dealHand('strong:overpair'), name: 'overpair' };
  if (hand === 'set') return { ...dealHand('strong:set'), name: 'set' };
  if (hand === 'top2') {
    return until(() => {
      const d = dealHand('strong:twopair');
      return d.kind.which === 'Top two pair' ? { ...d, name: 'top2' } : null;
    }, 'top two pair');
  }
  // A straight on three suits, or a flush on one suit far apart: no better kind of hand is possible.
  // Flushes come as often as straights: the kind is chosen first.
  const flushy = Math.random() < 0.5;
  return until(() => {
    const d = flushy ? dealFlush() : dealHand('strong:straight');
    if (!d || (!flushy && maxSuit(d.flop) !== 1)) return null;
    const nut = isNut(d.hero, d.flop);
    return (hand === 'nut') === nut ? { ...d, name: hand, made: flushy ? 'flush' : 'straight' } : null;
  }, hand);
}

/** A flush on the flop: three of a suit, no two in one straight (no straight flush can come), two of it in your hand. */
function dealFlush() {
  const s = pick(SUITS);
  const r = some(span(2, 14), 5);
  const hero = cardsOf(r.slice(0, 2), [s, s]);
  const flop = cardsOf(r.slice(2), [s, s, s]);
  const f = r.slice(2);
  if (f.some((x, i) => f.some((y, j) => i !== j && oneStraight(x, y)))) return null;
  return { hero: sortCards(hero), flop: sortCards(flop), kind: { kind: 'strong', sub: 'flush', words: 'A flush' } };
}

/**
 * True when your hand is the best possible on this flop: the highest flush, or
 * on three suits with no pair the highest straight. Worked out by trying every
 * two cards he could hold.
 */
export function isNut(hero, flop) {
  const mine = handClass([...hero, ...flop]);
  const rest = unseen(hero, flop);
  const flushRank = (cards) => {
    const s = flop[0][1];
    return cards.filter((c) => c[1] === s).map(rankOf).sort((x, y) => y - x);
  };
  for (let i = 0; i < rest.length; i++) {
    for (let j = i + 1; j < rest.length; j++) {
      const his = [rest[i], rest[j], ...flop];
      const cls = handClass(his);
      if (cls > mine) return false;
      if (cls === mine && mine === 4 && straightTop(his.map(rankOf)) > straightTop([...hero, ...flop].map(rankOf))) return false;
      if (cls === mine && mine === 5) {
        const a = flushRank([...hero, ...flop]);
        const b = flushRank(his);
        for (let k = 0; k < 5; k++) {
          if (b[k] > a[k]) return false;
          if (b[k] < a[k]) break;
        }
      }
    }
  }
  return true;
}

/** Stacks and a pot whose SPR is well inside a band: { pot, you, him, effective, spr }. */
function stacksFor(band, hand) {
  const pair = band === 'medium' && (hand === 'toppair' || hand === 'overpair');
  const [lo, hi] = pair ? [MEDIUM_PAIR_FROM, BAND_X.medium[1]] : BAND_X[band];
  return until(() => {
    const pot = pick(SPR_POTS);
    const x = lo + Math.random() * (hi - lo);
    const step = pot >= 20 ? 5 : 1;
    const effective = Math.max(step, Math.round((pot * x) / step) * step);
    const s = effective / pot;
    if (sprBand(s) !== band) return null;
    if (pair && s < MEDIUM_PAIR_FROM) return null;
    if (band === 'high' && s > 10) return null;
    const other = effective + 5 * (2 + rnd(30));
    const youShort = Math.random() < 0.5;
    return { pot, you: youShort ? effective : other, him: youShort ? other : effective, effective, spr: s };
  }, `stacks for ${band}`);
}

const sprWords = (x) => (Number.isInteger(x) ? String(x) : (Math.round(x * 10) / 10).toFixed(1));
const sprTitle = (key) => {
  const [, band, hand] = key.split(':');
  return `${bandOf(band).name} SPR: ${SPR_HAND_WORDS[hand].toLowerCase()}`;
};

export function sprSpot(key) {
  if (!SPR_DECK.includes(key)) return null;
  const [, band, hand] = key.split(':');
  const d = dealCommitHand(hand);
  const st = stacksFor(band, hand);
  const yes = commits(band, hand);
  const b = bandOf(band);
  const shorter = st.you === st.effective ? 'Your stack is the smaller' : 'His stack is the smaller';
  const bandLine = glue(`${shorter}: ${st.effective} ÷ ${st.pot} = ${sprWords(st.spr)}. ${b.name} (${b.range}).`);
  const handWords = SPR_HAND_WORDS[hand];
  const commitLine = `${b.name} SPR: commit with ${b.commit.charAt(0).toLowerCase()}${b.commit.slice(1)}. ${handWords}: ${yes ? 'commit' : 'do not commit'}.`;
  return {
    key, title: sprTitle(key), board: d.flop, hero: { cards: d.hero }, pot: st.pot,
    stacks: { you: st.you, him: st.him },
    question: 'How deep is it: what is the SPR?',
    options: BAND_OPTIONS, shuffle: false, correct: [band],
    // After a wrong band, only the band line: the commit question was never asked.
    why: [bandLine],
    whyAll: [bandLine, commitLine],
    size: {
      follow: true,
      when: band,
      key,
      question: `${handWords}. Commit your stack?`,
      options: COMMIT_OPTIONS,
      correct: yes ? 'commit' : 'no',
      why: [commitLine],
    },
    sum: { pot: st.pot, you: st.you, him: st.him, effective: st.effective, spr: st.spr, band, hand, commit: yes, made: d.made || null, hero: d.hero, flop: d.flop },
  };
}

export function nextSprSpot(round) {
  // A band first, so each comes up about as often, then a hand within it.
  const band = pick(Object.keys(COMMIT));
  return sprSpot(nextKey(SPR_DECK.filter((k) => k.startsWith(`spr:${band}:`)), round, 'spr'));
}

// ---- Lists

/** The keys a drill deals on one filter: what today's practice counts as still to meet. No filter is 'ALL'. */
export function keysFor(bucket, filter = 'ALL') {
  const f = filter || 'ALL';
  if (bucket === 'table') return tableKeys(f);
  if (bucket === 'texture') return textureKeys(f);
  if (bucket === 'hand') return handKeys(f);
  if (bucket === 'size') return SIZE_DECK;
  if (bucket === 'bluff') return BLUFF_DECK;
  if (bucket === 'spr') return SPR_DECK;
  return [];
}
/** Every key a drill has, on any of its filters. */
const allKeys = (bucket) => (bucket === 'table' ? [...TABLE_ROLE, ...TABLE_READ] : keysFor(bucket));

const SPOT_OF = { table: tableSpot, texture: textureSpot, hand: handSpot, size: sizeSpot, bluff: bluffSpot, spr: sprSpot };
export const BUCKETS = Object.keys(SPOT_OF);

/** The spot for a key from any of the drills, marked with the drill it belongs to. */
export function spotAt(key) {
  for (const [bucket, make] of Object.entries(SPOT_OF)) {
    if (!allKeys(bucket).includes(key)) continue;
    const spot = make(key);
    if (spot) return { ...spot, topic: TOPIC, bucket };
  }
  return null;
}

const TITLE_OF = {
  table: tableTitle,
  texture: (k) => TEXTURE_TITLE[k],
  hand: (k) => HAND_TITLE[k] || RIVER_TITLE[k],
  size: sizeTitle,
  bluff: bluffTitle,
  spr: sprTitle,
};

/** Why an item's answer is what it is, without dealing cards: for a list. */
function itemWhy(bucket, key) {
  if (bucket === 'texture') {
    if (key.startsWith('turn')) return key === 'turn:none' ? 'A fourth suit, and still at least three ranks between any two: still dry.' : 'A second card of a suit, or fewer than three ranks from a card of the flop: wetter.';
    return key.startsWith('wet') ? `Wet: ${WET_WORDS}.` : `Dry: ${DRY_WORDS}.`;
  }
  if (bucket === 'hand') {
    if (key.startsWith('book:') || key.startsWith('river:sdv')) return 'Showdown value: check it down, and catch a bluff against an aggressive player.';
    if (key.startsWith('river:')) return key.includes(':none') ? 'Nothing: give up, or bluff when nobody wants the pot.' : 'Strong: bet it for value.';
    const kind = key.split(':')[0];
    return `${cap(KIND_TERM[kind])}: ${kindOf(kind).does}.`;
  }
  if (bucket === 'table') {
    const [type, rest] = [key.split(':')[0], key.slice(key.indexOf(':') + 1)];
    if (type === 'bet') return SITUATIONS[rest].aggressor === 'you' ? BET_WHY.donk : BET_WHY.cbet;
    const who = `The last raise before the flop: ${SITUATIONS[rest].aggressor === 'you' ? 'you are' : 'he is'} the aggressor.`;
    return type === 'read' ? `${who} Then wet or dry, then your hand.` : who;
  }
  if (bucket === 'size') {
    const [type, id] = key.split(':');
    return type === 'bet' ? 'Three-quarters of the pot: half, then half of that again.' : `He gets ${sizeOf(id).price}%.`;
  }
  if (bucket === 'bluff') {
    const [type, id] = key.split(':');
    if (type === 'read') return `${FOLD_EQUITY[foldOf(id)].label}.`;
    if (type === 'size') return id === 'elastic' ? 'Elastic: bluff bigger.' : 'Inelastic: bluff smaller.';
    return `It must work ${sizeOf(id).breakEven}% of the time.`;
  }
  if (bucket === 'spr') {
    const [, band, hand] = key.split(':');
    return `${bandOf(band).name} (${bandOf(band).range}): ${commits(band, hand) ? 'commit' : 'do not commit'}.`;
  }
  return '';
}

/** The items of one drill, for a list: [{ key, title, why }]. No cards are dealt. */
export function itemsOf(bucket) {
  return allKeys(bucket).map((key) => ({ key, title: TITLE_OF[bucket](key), why: itemWhy(bucket, key) }));
}

/** What an item is called in a list of misses. */
export function labelOf(bucket, key) {
  const item = itemsOf(bucket).find((x) => x.key === key);
  return item ? item.title : '';
}
