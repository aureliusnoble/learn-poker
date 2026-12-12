// Post-flop basics: the classifiers behind the chapter, and the spots its
// drills deal. No DOM, so it also runs under Node (test/flop.test.mjs).
//
// THE CLASSIFIERS. Each says what the book's words decide, and returns null for
// a case they do not decide. A drill only deals what a classifier decides, and
// only clear cases of it: an undecided deal is thrown back. The cut-offs live
// here and are never printed as rules; the feedback talks about the hand dealt.
//   texture(flop)            wet or dry (p.249 to 251)
//   turnChange(flop, turn)   on a dry flop: did the turn make it wetter? (p.251)
//   handKind(hero, flop)     strong, medium, draw or weak (p.251 to 254)
//   riverKind(hero, board)   on the river: clearly strong, or showdown value (p.265)
// THE SPOTS. Each drill has a deck of items (a key each); an item is a kind of
// spot and its cards are new each time:
//   nextTextureSpot / textureSpot(key)   Wet or dry?
//   nextHandSpot / handSpot(key)         How strong is your hand?
//   nextThreeSpot / threeSpot(key)       Three questions on one flop
//   nextRiverSpot / riverSpot(key)       Bet or check it down?
//   nextCommitSpot / commitSpot(key)     Commit or not?
//   nextFoldSpot / foldSpot(key)         Will he fold? (off the path)
// Every spot carries `sum`: what its answer was worked out from, so the tests
// can work it out again from the cards and chips alone. `mark` lists the cards
// the answer turns on: the table rings them once the answer is shown. `terse`
// (see js/spotdrill.js): the reason names the right answer, so a miss says only
// "Not quite." wherever the spot is dealt.
import { KINDS, kindOf, BOARD_PLAY, TEXTURE_PLAY, SHOWDOWN_BOOK, SHOWDOWN_WORDS, WHO_FOLDS, FIT_OR_FOLD } from './data/flop.js';
import { rankOf, handClass, unseen, SUIT_SIGN } from './maths.js';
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
const span = (lo, hi) => Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => lo + i);
const some = (list, n) => shuffle(list).slice(0, n);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const named = (v) => rankWord(rankAt(v));
const plural = (v) => rankPlural(rankAt(v));
/** "a king", "an ace", "an eight". */
const a = (word) => `${/^[ae]/.test(word) ? 'an' : 'a'} ${word}`;

/**
 * Two different ranks with two or fewer ranks between them (Q-T, Q-9, 7-4), the
 * ace high and low (A-J, A-2). Ranks further apart are far apart: at least
 * three ranks between them (Q-8, 7-3, A-5).
 */
export function close(x, y) {
  if (x === y) return false;
  const low = (v) => (v === 14 ? 1 : v);
  return Math.abs(x - y) <= 3 || Math.abs(low(x) - y) <= 3 || Math.abs(x - low(y)) <= 3;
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
export function hasStraight(ranks) {
  const set = new Set(ranks);
  if (set.has(14)) set.add(1);
  for (let lo = 1; lo <= 10; lo++) if ([0, 1, 2, 3, 4].every((i) => set.has(lo + i))) return true;
  return false;
}

/** True when four of these ranks fit in one run of five: one more card makes a straight. */
export function fourToStraight(ranks) {
  const set = new Set(ranks);
  if (set.has(14)) set.add(1);
  for (let lo = 1; lo <= 10; lo++) if ([0, 1, 2, 3, 4].filter((i) => set.has(lo + i)).length >= 4) return true;
  return false;
}

const suitCount = (cards) => cards.reduce((n, c) => ({ ...n, [c[1]]: (n[c[1]] || 0) + 1 }), {});
export const maxSuit = (cards) => Math.max(...Object.values(suitCount(cards)));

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
const straightHandsOf = new Map();
function straightHands(board) {
  const br = board.map(rankOf);
  // Only the ranks matter, and a turn question asks about the same boards many times over.
  const id = [...br].sort().join();
  if (straightHandsOf.has(id)) return straightHandsOf.get(id);
  const out = new Set();
  const held = (have, r) => have.filter((v) => v === r).length;
  for (let x = 2; x <= 14; x++) {
    for (let y = x; y <= 14; y++) {
      const have = [...br, x, y];
      let outs = hasStraight(have) ? 4 : 0;
      for (let r = 2; r <= 14 && outs < 4; r++) if (hasStraight([...have, r])) outs += 4 - held(have, r);
      if (outs >= 4) out.add(`${x},${y}`);
    }
  }
  straightHandsOf.set(id, out);
  return out;
}

/** True when some two cards have a straight draw on this board that two different ranks complete (open-ended). */
export function openDrawOn(board) {
  const br = board.map(rankOf);
  for (let x = 2; x <= 14; x++) {
    for (let y = x; y <= 14; y++) {
      const have = [...br, x, y];
      if (hasStraight(have)) continue;
      if (span(2, 14).filter((r) => hasStraight([...have, r])).length >= 2) return true;
    }
  }
  return false;
}

/** True when both your cards are of a suit the board has exactly two of: four to a flush. */
export function flushDraw(hero, board) {
  if (hero[0][1] !== hero[1][1]) return false;
  return board.filter((c) => c[1] === hero[0][1]).length === 2;
}

// ---- Wet or dry (p.249 to 251)

/**
 * The texture of a flop: { kind, wet, suited, connected, suit, close }.
 *   kind  'suited' | 'connected' | 'both' (wet), 'high' | 'paired' (dry), or null
 * Suited: two or three cards of one suit. Connected: three different ranks that
 * fit in one run of five (one straight could use all three). Wet is either or
 * both. Dry is three suits and no two different ranks close (see close(); a
 * pair counts as one rank): K-8-2, Q-7-3, K-5-5. A flop in between (K-Q-4,
 * 9-6-3, 8-8-6) is not decided: kind null. So is three of a kind.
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
  return { kind, wet: kind ? ['suited', 'connected', 'both'].includes(kind) : null, suited, connected, suit, close: pairs };
}

/**
 * What a turn card does to a dry flop: { change: 'wetter' | 'same' | null, flush, near, pairs }.
 * Wetter: it is a second card of a suit (`flush`: a flush draw is possible), or
 * it gives some two cards a straight draw they did not have on the flop, a
 * gutshot included (`near`: the flop cards such a draw is made with). The same:
 * a fourth suit and no new straight draw. A turn that pairs the board (`pairs`)
 * brings no straight draw. Not decided: a flop that is not dry, and a second
 * pair or three of a kind on a flop that is paired already.
 */
export function turnChange(flop, turn) {
  const t = texture(flop);
  if (t.wet !== false) return { change: null };
  const pairs = flop.some((c) => rankOf(c) === rankOf(turn));
  if (pairs && t.kind === 'paired') return { change: null };
  const mate = flop.find((c) => c[1] === turn[1]) || null;
  const before = straightHands(flop);
  const fresh = [...straightHands([...flop, turn])].filter((pair) => !before.has(pair));
  // A flop card is part of a new draw when the draw is gone without it.
  const near = flop.filter((c) => {
    const two = straightHands([c, turn]);
    return fresh.some((pair) => two.has(pair));
  });
  return { change: mate || fresh.length ? 'wetter' : 'same', flush: mate, near, pairs };
}

/** Three ranks as they are read off the board: 'J-T-9', or 'A-2-3' when the ace plays low. */
function ranksRead(flop) {
  const v = flop.map(rankOf).sort((x, y) => y - x);
  const wheel = v[0] === 14 && v[1] <= 5;
  return (wheel ? [14, ...v.slice(1).reverse()] : v).map(rankAt).join('-');
}

/** One sentence on this flop: the draw named from its cards, or why there is none. */
function textureLine(flop, t = texture(flop)) {
  const run = `${ranksRead(flop)} are close enough for straight draws`;
  if (t.kind === 'suited' || t.kind === 'both') {
    const n = flop.filter((c) => c[1] === t.suit).length;
    const flush = n === 3 ? `Three ${SUIT_PLURAL[t.suit]}: a flush is possible already, and flush draws` : `Two ${SUIT_PLURAL[t.suit]} make a flush draw`;
    return t.kind === 'both' ? `Wet. ${flush}, and ${run}.` : `Wet. ${flush}.`;
  }
  if (t.kind === 'connected') return `Wet. ${run}.`;
  if (t.kind === 'high') return `Dry. Three suits, and ${ranksRead(flop)} are far apart.`;
  if (t.kind === 'paired') {
    const v = flop.map(rankOf);
    const pair = v.find((x) => v.filter((y) => y === x).length === 2);
    return `Dry. Three suits, and the ${named(v.find((x) => x !== pair))} is far from the ${plural(pair)}.`;
  }
  return '';
}

/** One sentence on a turn card that came on a dry flop. */
function turnLine(turn, c) {
  if (c.change !== 'wetter') return `Still dry. The ${sign(turn)} is a fourth suit, and ${c.pairs ? 'only pairs the board' : 'brings no new straight draw'}.`;
  const near = c.near.length ? `close enough to the ${[...new Set(c.near.map((x) => named(rankOf(x))))].join(' and the ')} for straight draws` : '';
  if (c.flush) return `Wetter. The ${sign(turn)} is a second ${SUIT_WORD[turn[1]]}: a flush draw.${near ? ` And it is ${near}.` : ''}`;
  return `Wetter. The ${sign(turn)} is ${near}.`;
}

/** The cards a flop's draws are made of: none on a dry flop. */
function textureMark(flop, t) {
  if (!t.wet) return [];
  return t.connected ? flop : flop.filter((c) => c[1] === t.suit);
}

// ---- Four kinds of hand (p.251 to 254)

/**
 * The kind of your hand on the flop: { kind, sub, words, ... } or null.
 *   kind  'strong' | 'medium' | 'draw' | 'weak'
 * Read from the book's two tables:
 *   strong  a straight, a set, two pair with both your cards, an overpair, top pair
 *           with a kicker of a jack or better
 *   medium  top pair with a ten kicker or lower, a pocket pair between the top two
 *           cards, second pair with a kicker of eight or better
 *   draw    no pair, and a flush draw or a straight draw (4 straight outs or more)
 *   weak    bottom pair, a pocket pair below the middle card, or no pair and no draw
 * Not decided (null): a paired or one-suit flop; a pair (or better) with a flush
 * or straight draw as well; two overcards and no draw; second pair with a kicker
 * below an eight; and top pair on a flop whose top card is below a queen. Both
 * tables have an ace or a king on top, so the drills deal less than this
 * decides (see handRanks). `words` names the hand in a few words.
 */
export function handKind(hero, flop) {
  if (flop.length !== 3 || new Set(flop.map(rankOf)).size !== 3 || maxSuit(flop) === 3) return null;
  const [top, mid, bot] = flop.map(rankOf).sort((x, y) => y - x);
  const [hi, lo] = hero.map(rankOf).sort((x, y) => y - x);
  const pocket = hi === lo;
  const cls = handClass([...hero, ...flop]);
  const outs = straightOuts(hero, flop).length;
  const fd = flushDraw(hero, flop);
  const draw = fd || outs >= 4;
  const on = (v) => v === top || v === mid || v === bot;
  if (cls >= 4) return { kind: 'strong', sub: 'straight', words: 'A straight' };
  if (pocket && on(hi)) return { kind: 'strong', sub: 'set', words: `A set of ${plural(hi)}`, pair: hi };
  if (!pocket && on(hi) && on(lo)) {
    const which = hi === top && lo === mid ? 'Top two pair' : hi === top ? 'Top and bottom pair' : 'Bottom two pair';
    return { kind: 'strong', sub: 'twopair', words: which, which };
  }
  // From here a hand with a pair and a draw as well is not decided.
  if (draw && cls >= 1) return null;
  if (pocket) {
    if (hi > top) return { kind: 'strong', sub: 'overpair', words: 'An overpair', pair: hi };
    if (hi > mid) return { kind: 'medium', sub: 'underpair', words: `${cap(plural(hi))} under ${a(named(top))}`, pair: hi };
    return { kind: 'weak', sub: 'smallpair', words: `A small pair of ${plural(hi)}`, pair: hi };
  }
  const paired = on(hi) ? hi : on(lo) ? lo : null;
  if (paired) {
    const kicker = paired === hi ? lo : hi;
    if (paired === top) {
      if (top < 12) return null;
      return { kind: kicker >= 11 ? 'strong' : 'medium', sub: 'toppair', words: `Top pair, ${named(kicker)} kicker`, pair: paired, kicker };
    }
    if (paired === mid) return kicker >= 8 ? { kind: 'medium', sub: 'midpair', words: 'Second pair', pair: paired, kicker } : null;
    return { kind: 'weak', sub: 'bottom', words: 'Bottom pair', pair: paired, kicker };
  }
  // No pair.
  if (draw) {
    const open = !fd && outs === 8 && openEnded(hero, flop);
    return { kind: 'draw', sub: fd ? 'flush' : 'straight', words: fd ? 'A flush draw' : open ? 'An open-ended straight draw' : 'A straight draw', outs, open };
  }
  if (hi > top && lo > top) return null;
  return { kind: 'weak', sub: 'nothing', words: 'No pair and no draw' };
}

/** True when the straight outs are the two ranks at either end of four in a row. The ace also plays low: 2-3-4-5 is open at both ends. */
export function openEnded(hero, board) {
  const ranks = [...new Set(straightOuts(hero, board).map((c) => rankOf(c)))];
  if (ranks.length !== 2) return false;
  const have = new Set([...hero, ...board].map(rankOf));
  const [lo, hi] = ranks.includes(14) && ranks.includes(6) ? [1, 6] : [Math.min(...ranks), Math.max(...ranks)];
  return hi - lo === 5 && span(lo + 1, hi - 1).every((v) => have.has(v));
}

/**
 * The kind of your hand on the river, where it is clear: { kind, sub, words } or null.
 *   kind  'strong' | 'sdv' (showdown value)
 * Decided only on a board of five different ranks with no three of a suit.
 *   strong  a set, or two pair with both your cards, on a board with no four cards
 *           to a straight: nothing but a better set or two pair beats it
 *   sdv     second pair; top pair with a ten kicker or lower (the top card a queen
 *           or better); a pocket pair with one or two board cards above it (the
 *           book's 8♦8♠ on J-7-4-9-3)
 * Anything else is not decided (null): top pair with a good kicker and an
 * overpair (the book's tables are for the flop), a straight, a missed draw (the
 * book gives it two answers), a small pocket pair.
 */
export function riverKind(hero, board) {
  if (board.length !== 5 || new Set(board.map(rankOf)).size !== 5 || maxSuit(board) > 2) return null;
  const r = board.map(rankOf).sort((x, y) => y - x);
  const [hi, lo] = hero.map(rankOf).sort((x, y) => y - x);
  const pocket = hi === lo;
  const on = (v) => r.includes(v);
  if (handClass([...hero, ...board]) >= 4) return null;
  const clear = !fourToStraight(r);
  if (pocket && on(hi)) return clear ? { kind: 'strong', sub: 'set', words: `A set of ${plural(hi)}` } : null;
  if (!pocket && on(hi) && on(lo)) return clear ? { kind: 'strong', sub: 'twopair', words: 'Two pair, with both your cards' } : null;
  if (pocket) {
    const above = r.filter((v) => v > hi).length;
    if (above === 1 || above === 2) return { kind: 'sdv', sub: 'pocket', words: `${cap(plural(hi))}, with ${above === 1 ? 'one bigger card' : 'two bigger cards'} on the board` };
    return null;
  }
  const paired = on(hi) ? hi : on(lo) ? lo : null;
  if (!paired) return null;
  const kicker = paired === hi ? lo : hi;
  if (paired === r[0]) return r[0] >= 12 && kicker <= 10 ? { kind: 'sdv', sub: 'toppair', words: `Top pair, but ${a(named(kicker))} kicker` } : null;
  if (paired === r[1]) return { kind: 'sdv', sub: 'second', words: 'Second pair' };
  return null;
}

export const threeQuarters = (pot) => (3 * pot) / 4;

// ---- Dealing from a deck of keys

function nextKey(keys, round, bucket, avoid = 3) {
  const recent = (round && round.recent) || [];
  const fresh = keys.filter((k) => !recent.slice(-avoid).includes(k));
  return weightedPick(fresh.length ? fresh : keys, (k) => boxWeight(stat(TOPIC, bucket, k)));
}

/**
 * One of two answers, so that a round holds about half of each: the further one
 * is ahead in this round, the likelier the other. Never certain, so the next
 * answer cannot be worked out from the last.
 */
export function evenly(round, name) {
  const [yes, no] = (round && round[name]) || [0, 0];
  const pick1 = Math.random() < Math.max(0.2, Math.min(0.8, 0.5 + 0.2 * (no - yes)));
  if (round) round[name] = [yes + (pick1 ? 1 : 0), no + (pick1 ? 0 : 1)];
  return pick1;
}

/** Tries `make` until it returns something, or throws. */
export function until(make, what, tries = 4000) {
  for (let i = 0; i < tries; i++) {
    const x = make();
    if (x) return x;
  }
  throw new Error(`Could not deal ${what}`);
}

/** Cards for these ranks with these suits; null if a card would come twice. */
export function cardsOf(ranks, suits) {
  const cards = ranks.map((v, i) => rankAt(v) + suits[i]);
  return new Set(cards).size === cards.length ? cards : null;
}
const randomSuits = (n) => Array.from({ length: n }, () => pick(SUITS));
const rainbowSuits = () => some(SUITS, 3);
export const sortCards = (cards) => [...cards].sort((x, y) => rankOf(y) - rankOf(x));

// ---- Dealing a flop of a texture

const TEXTURE_FLOP = ['wet:suited', 'wet:connected', 'wet:both', 'dry:high', 'dry:paired'];
const TEXTURE_TURN = ['turn:flush', 'turn:straight', 'turn:both', 'turn:none'];
export const TEXTURE_DECK = [...TEXTURE_FLOP, ...TEXTURE_TURN];

/** A flop of one texture kind ('suited', 'connected', 'both', 'high', 'paired'). */
function dealTexture(kind) {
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
 *   'flush'     a second card of a suit, and no new straight draw
 *   'straight'  a fourth suit, and a new open-ended straight draw. A turn that
 *               brings gutshots only is never dealt: the book's dry board has
 *               "little to no" draws (p.250), so that turn is a judgement.
 *   'both'      a second card of a suit, and a new straight draw
 *   'none'      a fourth suit, and no new straight draw
 * Every kind comes on a paired flop and on three different ranks alike, so the
 * flop is no clue. On three different ranks far apart nearly every turn that
 * does not pair the board brings a straight draw: there the turns with none
 * are mostly the ones that pair it.
 */
function dealTurn(kind) {
  const kindOfTurn = (c) => (c.change === 'same' ? 'none' : c.flush && c.near.length ? 'both' : c.flush ? 'flush' : 'straight');
  return until(() => {
    const flop = dealTexture(Math.random() < 0.5 ? 'paired' : 'high');
    const turns = unseen([], flop).map((turn) => ({ turn, change: turnChange(flop, turn) }))
      .filter((x) => x.change.change && kindOfTurn(x.change) === kind)
      .filter((x) => kind !== 'straight' || openDrawOn([...flop, x.turn]));
    return turns.length ? { flop, ...pick(turns) } : null;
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

/**
 * Ranks for a flop hand of this item: { hero: [v, v], flop: [v, v, v] } or null.
 * Clear hands only, well inside what handKind decides, and medium hands only as
 * the book's two tables show them: under a queen or better. Top pair has a
 * king or ace kicker to be strong on a queen-high flop (the tables' jack is on
 * king-high and ace-high flops). A medium pocket pair is nines or better;
 * second pair is eights or better with a nine kicker or better; a weak pair is
 * eights or lower.
 */
function handRanks(key) {
  const [kind, sub] = key.split(':');
  const flop3 = () => some(span(2, 14), 3).sort((x, y) => y - x);
  if (sub === 'toppair') {
    const top = pick([12, 13, 14]);
    const kicker = kind === 'strong' ? pick(span(top === 12 ? 13 : 11, 14).filter((v) => v !== top)) : pick(span(2, 10));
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
    return { hero: some(f, 2), flop: f };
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
    const between = span(Math.max(f[1] + 1, 9), f[0] - 1);
    return f[0] >= 12 && between.length ? { hero: Array(2).fill(pick(between)), flop: f } : null;
  }
  if (sub === 'midpair') {
    const f = flop3();
    return f[0] >= 12 && f[1] >= 8 ? { hero: [f[1], pick(span(9, 14).filter((v) => !f.includes(v)))], flop: f } : null;
  }
  if (sub === 'smallpair') {
    const f = flop3();
    const below = span(2, Math.min(f[1] - 1, 8)).filter((v) => v !== f[2]);
    return below.length ? { hero: Array(2).fill(pick(below)), flop: f } : null;
  }
  if (sub === 'bottom') {
    const f = flop3();
    if (f[2] > 8) return null;
    return { hero: [f[2], pick(span(2, 14).filter((v) => !f.includes(v)))], flop: f };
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

/** A draw worth a semi-bluff: a flush draw or an open-ended straight draw. */
const semi = (k) => k.sub === 'flush' || !!k.open;

// ---- Words for a hand

/** One sentence on this hand: what it is, and why it is the kind it is. */
export function handLine(hero, flop, k) {
  const [top] = flop.map(rankOf).sort((x, y) => y - x);
  const bigger = (v) => flop.filter((c) => rankOf(c) > v).length;
  const cards = (n) => (n === 1 ? 'one bigger card' : n === 2 ? 'two bigger cards' : 'three bigger cards');
  if (k.sub === 'toppair') {
    return k.kind === 'strong' ? `${k.words}. A jack or better is a good kicker: strong.`
      : `Top pair, but ${a(named(k.kicker))} kicker. Any better ${named(top)} beats you: medium.`;
  }
  if (k.kind === 'draw') {
    if (k.sub === 'flush') return `Four ${SUIT_PLURAL[hero[0][1]]}: a flush draw.`;
    return k.open ? 'No pair, but four cards in a row: a straight draw.' : 'No pair, but four cards to a straight: a draw.';
  }
  if (k.sub === 'overpair') return `An overpair: your ${plural(k.pair)} are above every card. Strong.`;
  if (k.sub === 'twopair') return `${k.which}: both your cards pair the board. Strong.`;
  if (k.kind === 'strong') return `${k.words}: strong.`;
  if (k.sub === 'underpair') return `${cap(plural(k.pair))}, with one bigger card on the board. Any ${named(top)} beats you: medium.`;
  if (k.sub === 'midpair') return `Second pair: ${plural(k.pair)}, with one bigger card on the board. Any ${named(top)} beats you: medium.`;
  if (k.sub === 'bottom') return `Bottom pair: ${plural(k.pair)}, with two bigger cards on the board. Weak.`;
  if (k.sub === 'smallpair') return `${cap(plural(k.pair))}, with ${cards(bigger(k.pair))} on the board: weak.`;
  return 'No pair and no draw: weak.';
}

/** The usual play, and for a strong hand what this board changes: "Usually: bet for value. On a wet board, bet it now." */
function playLine(k, t) {
  const board = k.kind === 'strong' && t.wet != null ? ` ${BOARD_PLAY[t.wet ? 'wet' : 'dry']}` : '';
  return `Usually: ${kindOf(k.kind).usually}.${board}`;
}

/** The cards that make your hand, for the table to ring. */
export function handMark(hero, flop, k) {
  const all = [...hero, ...flop];
  const of = (v) => all.filter((c) => rankOf(c) === v);
  if (k.sub === 'toppair' || k.sub === 'midpair' || k.sub === 'bottom' || k.sub === 'set') return of(k.pair);
  if (k.sub === 'overpair' || k.sub === 'underpair' || k.sub === 'smallpair') return hero;
  if (k.sub === 'twopair') return hero.flatMap((c) => of(rankOf(c)));
  if (k.kind === 'strong') return all;
  if (k.sub === 'flush') return all.filter((c) => c[1] === hero[0][1]);
  if (k.kind === 'draw') {
    // The four cards of the draw: one of each rank in the run of five that holds most of them,
    // and of two such runs the one where they sit closest (four in a row before a gapped four).
    let best = [];
    let width = 9;
    for (let lo = 1; lo <= 10; lo++) {
      const run = span(lo, lo + 4).map((v) => (v === 1 ? 14 : v));
      const at = run.map((v, i) => (all.some((c) => rankOf(c) === v) ? i : -1)).filter((i) => i >= 0);
      const w = at.length ? at[at.length - 1] - at[0] : 9;
      if (at.length > best.length || (at.length === best.length && w < width)) {
        best = at.map((i) => all.find((c) => rankOf(c) === run[i]));
        width = w;
      }
    }
    return best;
  }
  return [];
}

const KIND_OPTIONS = KINDS.map((k) => ({ id: k.id, label: k.name, sub: k.play }));
const WET_OPTIONS = [{ id: 'wet', label: 'Wet' }, { id: 'dry', label: 'Dry' }];
const TURN_OPTIONS = [{ id: 'wetter', label: 'Wetter' }, { id: 'same', label: 'Still dry' }];

// ---- Wet or dry?

const TEXTURE_TITLE = {
  'wet:suited': 'Two of a suit', 'wet:connected': 'Cards close together', 'wet:both': 'Two of a suit, close together',
  'dry:high': 'Three suits, far apart', 'dry:paired': 'A paired flop',
  'turn:flush': 'A turn that brings a flush draw', 'turn:straight': 'A turn that brings straight draws', 'turn:both': 'A turn that brings both draws', 'turn:none': 'A turn that changes nothing',
};

/** Three large cards and no table (`bare`): only the board matters. */
export function textureSpot(key) {
  if (TEXTURE_FLOP.includes(key)) {
    const flop = dealTexture(key.split(':')[1]);
    const t = texture(flop);
    return {
      key, title: TEXTURE_TITLE[key], board: flop, hero: {}, bare: true,
      question: 'Wet or dry?',
      options: WET_OPTIONS, shuffle: false, quick: true,
      correct: [t.wet ? 'wet' : 'dry'], terse: true,
      why: [textureLine(flop, t), TEXTURE_PLAY[t.wet ? 'wet' : 'dry']],
      mark: textureMark(flop, t),
      sum: { flop, kind: t.kind, wet: t.wet },
    };
  }
  if (TEXTURE_TURN.includes(key)) {
    const d = dealTurn(key.split(':')[1]);
    const wetter = d.change.change === 'wetter';
    return {
      key, title: TEXTURE_TITLE[key], board: [...d.flop, d.turn], hero: {}, bare: true,
      question: 'A dry flop, then the turn. Did the turn change it?',
      options: TURN_OPTIONS, shuffle: false, quick: true,
      correct: [d.change.change], terse: true,
      why: [turnLine(d.turn, d.change), wetter ? 'Look at the board again on every card.' : TEXTURE_PLAY.dry],
      mark: wetter ? [...new Set([d.turn, ...(d.change.flush ? [d.change.flush] : []), ...d.change.near])] : [],
      sum: { flop: d.flop, turn: d.turn, change: d.change.change },
    };
  }
  return null;
}

// About three in ten are a turn. Wet and dry come up about equally, and so do "wetter" and "still dry".
const SHARE = { 'wet:suited': 1.4, 'wet:connected': 1.1, 'wet:both': 1, 'dry:high': 2.2, 'dry:paired': 1.3, 'turn:flush': 0.5, 'turn:straight': 0.5, 'turn:both': 0.5, 'turn:none': 1.5 };

export function nextTextureSpot(round) {
  const recent = (round && round.recent) || [];
  const fresh = TEXTURE_DECK.filter((k) => !recent.slice(-2).includes(k));
  return textureSpot(weightedPick(fresh.length ? fresh : TEXTURE_DECK, (k) => SHARE[k] * boxWeight(stat(TOPIC, 'texture', k))));
}

// ---- How strong is your hand?

const HAND_TITLE = {
  'strong:toppair': 'Top pair, good kicker', 'strong:overpair': 'An overpair', 'strong:twopair': 'Two pair', 'strong:set': 'A set', 'strong:straight': 'A straight',
  'medium:toppair': 'Top pair, weak kicker', 'medium:underpair': 'A big pair under one higher card', 'medium:midpair': 'Second pair',
  'draw:flush': 'A flush draw', 'draw:straight': 'A straight draw',
  'weak:nothing': 'No pair and no draw', 'weak:bottom': 'Bottom pair', 'weak:smallpair': 'A small pocket pair',
};
export function handSpot(key) {
  if (!HAND_FLOP.includes(key)) return null;
  const d = dealHand(key);
  return {
    key, title: HAND_TITLE[key], board: d.flop, hero: { cards: d.hero },
    question: 'How strong is your hand?',
    options: KIND_OPTIONS, layout: 'pairs', shuffle: false,
    correct: [d.kind.kind], terse: true,
    why: [handLine(d.hero, d.flop, d.kind), playLine(d.kind, texture(d.flop))],
    mark: handMark(d.hero, d.flop, d.kind),
    sum: { hero: d.hero, flop: d.flop, kind: d.kind.kind, sub: d.kind.sub },
  };
}

/** Deals the four kinds about equally, then an item within the kind. */
export function nextHandSpot(round) {
  const kind = pick(KINDS).id;
  return handSpot(nextKey(HAND_FLOP.filter((k) => k.startsWith(`${kind}:`)), round, 'hand'));
}

// ---- Three questions on one flop

/** Where the three questions are asked: he has checked, or you are first to act. Nothing of the play before the flop is shown. */
const situation = () => (Math.random() < 0.5 ? { checked: true } : { lines: ['You are first to act.'] });

/** Pots that split into quarters: the answer is a whole number of chips. */
export const SIZE_POTS = [8, 12, 16, 20, 24, 28, 32, 36, 40, 48, 60, 80, 100, 120, 160, 200];
const THIRD_POTS = SIZE_POTS.filter((p) => p % 3 === 0);
/** The amounts the third question may offer, smallest first, as shares of the pot. */
export const BET_SHARES = [{ id: 'third', of: [1, 3] }, { id: 'half', of: [1, 2] }, { id: 'twothirds', of: [2, 3] }, { id: 'threequarters', of: [3, 4] }, { id: 'pot', of: [1, 1] }];
const SMALL = ['third', 'half', 'twothirds'];
/** Three-quarters is always offered, and the others vary, so its place is no clue. */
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
/** "Half of 40 is 20, half of that is 10: bet 30." */
export const quarterLine = (pot) => `Half of ${pot} is ${pot / 2}, half of that is ${pot / 4}: bet ${threeQuarters(pot)}.`;

export const THREE_DECK = ['value:wet', 'value:dry', 'draw', 'medium', 'weak'];
const THREE_TITLE = {
  'value:wet': 'Three questions: a strong hand on a wet board', 'value:dry': 'Three questions: a strong hand on a dry board',
  draw: 'Three questions: a draw', medium: 'Three questions: a medium hand', weak: 'Three questions: a weak hand',
};

/** A hand of the item's kind on a flop the texture rule decides. A dry flop has no straight and no draw. */
function dealThree(key) {
  const kind = key === 'value:wet' || key === 'value:dry' ? 'strong' : key;
  const wet = key === 'value:wet' || key === 'draw' ? true : key === 'value:dry' ? false : Math.random() < 0.5;
  const keys = HAND_FLOP.filter((k) => k.startsWith(`${kind}:`) && (wet || k !== 'strong:straight'));
  return until(() => {
    const d = dealHand(pick(keys));
    return texture(d.flop).wet === wet ? d : null;
  }, `a ${kind} hand on a ${wet ? 'wet' : 'dry'} flop`);
}

/**
 * Three questions on one table, each asked only after the one before is right
 * (spotdrill's `size` with `follow`, and `then` for the third): wet or dry,
 * how strong, and, for a hand that bets, how much. A strong hand always gets
 * the third question; a flush draw or an open-ended straight draw gets it some
 * of the time; no other hand does. A miss ends the spot. It is recorded once.
 * `mark` is the hand's cards: a miss on the first question rings nothing.
 */
export function threeSpot(key) {
  if (!THREE_DECK.includes(key)) return null;
  const d = dealThree(key);
  const t = texture(d.flop);
  const k = d.kind;
  const wet = t.wet ? 'wet' : 'dry';
  const bets = k.kind === 'strong' || (k.kind === 'draw' && semi(k) && Math.random() < 0.6);
  const { pot, bets: amounts } = betLayout();
  const hand = [handLine(d.hero, d.flop, k), playLine(k, t)];
  const boardLine = textureLine(d.flop, t);
  const play = k.kind === 'strong' ? BOARD_PLAY[wet] : bets ? 'It can bet as a semi-bluff.' : hand[1];
  const size = bets ? {
    question: k.kind === 'strong' ? 'You bet for value. How much?' : 'Say you semi-bluff. How much?',
    options: amounts.map((x) => ({ id: x.id, label: `Bet ${x.bet}` })),
    correct: 'threequarters',
    why: [`Three-quarters of the pot. ${quarterLine(pot)}`],
  } : null;
  return {
    key, title: THREE_TITLE[key], board: d.flop, hero: { cards: d.hero }, pot, ...situation(),
    question: 'Wet or dry?', options: WET_OPTIONS, correct: [wet], shuffle: false, terse: true,
    // A miss on the first question is about the board alone.
    why: [boardLine],
    size: {
      follow: true, when: wet, key,
      question: `${cap(wet)}. How strong is your hand?`,
      options: KIND_OPTIONS, layout: 'pairs',
      correct: k.kind,
      why: hand,
      ...(size ? { then: size } : {}),
    },
    whyAll: [boardLine, `${k.kind === 'draw' ? `${k.words}.` : `${k.words}: ${k.kind}.`} ${play}`, ...(bets ? [quarterLine(pot)] : [])],
    mark: handMark(d.hero, d.flop, k),
    sum: { hero: d.hero, flop: d.flop, wet: t.wet, kind: k.kind, sub: k.sub, open: !!k.open, bets, pot, answer: bets ? threeQuarters(pot) : null, amounts: amounts.map((x) => x.bet), ids: amounts.map((x) => x.id) },
  };
}

export const nextThreeSpot = (round) => threeSpot(nextKey(THREE_DECK, round, 'three', 2));

// ---- Bet or check it down?

export const RIVER_DECK = [
  ...SHOWDOWN_BOOK.map((b) => `book:${b.id}`),
  'sdv:second', 'sdv:toppair', 'sdv:pocket',
  'bet:twopair', 'bet:set',
];
const RIVER_TITLE = {
  ...Object.fromEntries(SHOWDOWN_BOOK.map((b) => [`book:${b.id}`, `River: ${b.hero.map(sign).join('')} on ${b.board.map(sign).join('')}`])),
  'sdv:second': 'River: second pair', 'sdv:toppair': 'River: top pair, small kicker', 'sdv:pocket': 'River: a middling pocket pair',
  'bet:twopair': 'River: two pair', 'bet:set': 'River: a set',
};
const RIVER_OPTIONS = [{ id: 'bet', label: 'Bet for value' }, { id: 'check', label: 'Check it down' }];

/** A river board of five ranks for an item, with your two ranks: clear hands only. */
function riverRanks(sub) {
  const board = some(span(2, 14), 5).sort((x, y) => y - x);
  const off = (lo, hi) => span(lo, hi).filter((v) => !board.includes(v));
  if (sub === 'set') { const v = pick(board); return { hero: [v, v], board }; }
  // Two of the top three cards: two pair nobody would call small.
  if (sub === 'twopair') return { hero: some(board.slice(0, 3), 2), board };
  if (sub === 'toppair') return board[0] >= 12 && off(2, 9).length ? { hero: [board[0], pick(off(2, 9))], board } : null;
  if (sub === 'pocket') return off(6, 11).length ? { hero: Array(2).fill(pick(off(6, 11))), board } : null;
  return { hero: [board[1], pick(off(2, 14))], board };
}

/** Deals a river of one item: { hero, board, kind }. */
function dealRiver(key) {
  const [side, sub] = key.split(':');
  const kind = side === 'bet' ? 'strong' : side;
  return until(() => {
    const r = riverRanks(sub);
    if (!r) return null;
    const hero = cardsOf(r.hero, randomSuits(2));
    const board = hero && cardsOf(shuffle(r.board), shuffle([...SUITS, pick(SUITS)]));
    if (!board || new Set([...hero, ...board]).size !== 7) return null;
    const k = riverKind(hero, board);
    return k && k.kind === kind && k.sub === sub ? { hero: sortCards(hero), board, kind: k } : null;
  }, key);
}

/** The cards of your pair, two pair or set on the river. */
function riverMark(hero, board) {
  const [x, y] = hero.map(rankOf);
  const hit = board.filter((c) => rankOf(c) === x || rankOf(c) === y);
  return [...(x === y ? hero : hero.filter((c) => hit.some((b) => rankOf(b) === rankOf(c)))), ...hit];
}

/** The river, he checks: bet for value, or check it down. */
export function riverSpot(key) {
  if (!RIVER_DECK.includes(key)) return null;
  const book = key.startsWith('book:') ? SHOWDOWN_BOOK.find((b) => `book:${b.id}` === key) : null;
  const d = book ? { hero: book.hero, board: book.board, kind: { kind: 'sdv', words: book.what } } : dealRiver(key);
  const strong = d.kind.kind === 'strong';
  return {
    key, title: RIVER_TITLE[key], board: d.board, hero: { cards: d.hero }, gap: true, pot: pick([20, 30, 40, 50, 60]), checked: true,
    question: 'Bet, or check it down?',
    options: RIVER_OPTIONS, shuffle: false,
    correct: [strong ? 'bet' : 'check'], terse: true,
    why: strong ? [`${d.kind.words}: strong. Bet it for value.`]
      : [`${d.kind.words}. ${SHOWDOWN_WORDS}: check it down.`, 'Against an aggressive player it can call a bet.'],
    mark: riverMark(d.hero, d.board),
    sum: { hero: d.hero, board: d.board, kind: d.kind.kind, sub: d.kind.sub || null, book: !!book },
  };
}

/**
 * Bet and check come up about equally. The book's three hands have cards of
 * their own, so each is dealt at most once in a round (`round.books`).
 */
export function nextRiverSpot(round) {
  const bet = evenly(round, 'bets');
  const had = [...((round && round.books) || []), ...((round && round.recent) || [])];
  const key = nextKey(RIVER_DECK.filter((k) => k.startsWith('bet:') === bet && !(k.startsWith('book:') && had.includes(k))), round, 'river', 2);
  if (round && key.startsWith('book:')) round.books = [...(round.books || []), key];
  return riverSpot(key);
}

// ---- Commit or not?

/**
 * The two clear ends of the book's table (p.265). Two pots or fewer behind:
 * top pair with a good kicker, an overpair and bottom two pair all commit.
 * Seven or more: top pair and an overpair do not, a set does. The middle of
 * the table is never dealt.
 */
export const COMMIT_DECK = ['low:toppair', 'low:overpair', 'low:bottom2', 'high:toppair', 'high:overpair', 'high:set'];
export const commits = (key) => key.startsWith('low:') || key === 'high:set';
const COMMIT_HAND = { toppair: 'top pair', overpair: 'an overpair', bottom2: 'bottom two pair', set: 'a set' };
const COMMIT_TITLE = Object.fromEntries(COMMIT_DECK.map((key) => {
  const [band, hand] = key.split(':');
  return [key, `${band === 'low' ? 'Two pots or fewer behind' : 'Seven pots or more behind'}: ${COMMIT_HAND[hand]}`];
}));
const COMMIT_OPTIONS = [{ id: 'commit', label: 'Commit' }, { id: 'no', label: 'Do not commit' }];
const COMMIT_POTS = [10, 12, 15, 16, 18, 20, 24, 25, 30, 40, 50];

function dealCommitHand(hand) {
  if (hand !== 'bottom2') return dealHand(`strong:${hand}`);
  return until(() => {
    const d = dealHand('strong:twopair');
    return d.kind.which === 'Bottom two pair' ? d : null;
  }, 'bottom two pair');
}

/** Stacks and a pot at one end of the table: { pot, you, him, effective, spr }. Half the deep ones are well above ten pots. */
function stacksFor(band) {
  const [lo, hi] = band === 'low' ? [0.6, 1.9] : Math.random() < 0.5 ? [7.3, 10] : [11, 20];
  return until(() => {
    // A very deep stack goes with a small pot, so the numbers stay ones a table has.
    const pot = pick(hi > 10 ? COMMIT_POTS.filter((x) => x <= 20) : COMMIT_POTS);
    const step = pot >= 20 ? 5 : 1;
    const effective = Math.max(step, Math.round((pot * (lo + Math.random() * (hi - lo))) / step) * step);
    const spr = effective / pot;
    if (band === 'low' ? spr > 2 : spr < 7) return null;
    const other = effective + 5 * (2 + rnd(30));
    const youShort = Math.random() < 0.5;
    return { pot, you: youShort ? effective : other, him: youShort ? other : effective, effective, spr };
  }, `stacks for ${band}`);
}

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
/** A count of pots in words: "about one pot", "nearly two pots", "about nine pots". */
export function potsWords(x) {
  if (x < 0.8) return 'less than one pot';
  if (x < 1.3) return 'about one pot';
  if (x < 1.7) return 'about one and a half pots';
  if (x < 1.95) return 'nearly two pots';
  return `about ${NUMBER[Math.round(x)]} pots`;
}

/** One tap: the smaller stack is drawn as pots behind (`behind`, see js/table.js), so there is no division. */
export function commitSpot(key) {
  if (!COMMIT_DECK.includes(key)) return null;
  const [band, hand] = key.split(':');
  const d = dealCommitHand(hand);
  const st = stacksFor(band);
  const yes = commits(key);
  const count = `${st.you === st.effective ? 'Your' : 'His'} ${st.effective} is the smaller stack. Pot ${st.pot}: ${potsWords(st.spr)} behind.`;
  const rule = band === 'low' ? `With two or fewer behind, ${COMMIT_HAND[hand]} is enough.`
    : yes ? 'A set is worth your whole stack, even with seven or more behind.'
      : `With seven or more behind, ${COMMIT_HAND[hand]} is worth a bet, not your whole stack: only a set or the nuts is.`;
  return {
    key, title: COMMIT_TITLE[key], board: d.flop, hero: { cards: d.hero }, pot: st.pot,
    stacks: { you: st.you, him: st.him }, behind: true,
    question: `${d.kind.words}. Commit your stack?`,
    options: COMMIT_OPTIONS, shuffle: false,
    correct: [yes ? 'commit' : 'no'], terse: true,
    why: [count, rule],
    mark: handMark(d.hero, d.flop, d.kind),
    sum: { pot: st.pot, you: st.you, him: st.him, effective: st.effective, spr: st.spr, band, hand, commit: yes, hero: d.hero, flop: d.flop },
  };
}

/** Commit and do not commit come up about equally. */
export function nextCommitSpot(round) {
  const yes = evenly(round, 'commits');
  return commitSpot(nextKey(COMMIT_DECK.filter((k) => commits(k) === yes), round, 'commit', 2));
}

// ---- Will he fold? (off the path)

/** The reads of the drill: the book's two lists (p.263), as the app's reads, and its fit-or-fold player in words. */
const READ_IDS = [...WHO_FOLDS.often.types, FIT_OR_FOLD.id, ...WHO_FOLDS.less.types];
const readOf = (id) => (id === FIT_OR_FOLD.id ? { text: FIT_OR_FOLD.text } : { text: OPPONENTS[id].text, tag: OPPONENTS[id].tag });
const foldOf = (id) => (id === FIT_OR_FOLD.id ? FIT_OR_FOLD.fold : Object.keys(WHO_FOLDS).find((f) => WHO_FOLDS[f].types.includes(id)));
const FOLD_WHY = {
  nit: 'A Nit lets go of all but his strongest hands: he folds fairly often.',
  weaktight: 'A weak-tight player gives up unless the flop helps him: he folds fairly often.',
  [FIT_OR_FOLD.id]: 'He gives up when the flop misses him: he folds fairly often.',
  tag: 'A TAG folds less often: bluff him less.',
  lag: 'A LAG folds less often: bluff him less.',
  station: 'A calling station rarely folds. Bluff him rarely.',
  maniac: 'A maniac folds less often: bluff him less.',
};
const FOLD_TITLE = (id) => `Will he fold? ${id === FIT_OR_FOLD.id ? 'He gives up when he misses' : OPPONENTS[id].tag}`;
export const FOLD_DECK = READ_IDS.map((id) => `read:${id}`);
const FOLD_OPTIONS = Object.entries(WHO_FOLDS).map(([id, f]) => ({ id, label: f.label }));

export function foldSpot(key) {
  if (!FOLD_DECK.includes(key)) return null;
  const id = key.split(':')[1];
  const d = dealHand('weak:nothing');
  return {
    key, title: FOLD_TITLE(id), board: d.flop, hero: { cards: d.hero }, pot: 20, checked: true,
    read: readOf(id),
    question: 'You missed. How often will he fold to a bluff?',
    options: FOLD_OPTIONS, shuffle: false, correct: [foldOf(id)], terse: true,
    why: [FOLD_WHY[id]],
    sum: { read: id, fold: foldOf(id) },
  };
}

/** Every read once before any comes again. */
export const nextFoldSpot = (round) => foldSpot(nextKey(FOLD_DECK, round, 'bluff', FOLD_DECK.length - 1));

// ---- Lists

const DRILLS = {
  texture: { keys: TEXTURE_DECK, spot: textureSpot, title: (k) => TEXTURE_TITLE[k], why: (k) => (k === 'turn:none' ? 'Still dry.' : k.startsWith('turn') ? 'Wetter.' : k.startsWith('wet') ? `Wet. ${TEXTURE_PLAY.wet}` : `Dry. ${TEXTURE_PLAY.dry}`) },
  hand: { keys: HAND_FLOP, spot: handSpot, title: (k) => HAND_TITLE[k], why: (k) => `${kindOf(k.split(':')[0]).name}. Usually: ${kindOf(k.split(':')[0]).usually}.` },
  three: { keys: THREE_DECK, spot: threeSpot, title: (k) => THREE_TITLE[k], why: (k) => (k.startsWith('value') ? 'Wet or dry, strong, then three-quarters of the pot.' : k === 'draw' ? 'Wet, a draw, and for a semi-bluff three-quarters of the pot.' : `Wet or dry, then ${k}. Usually: ${kindOf(k).usually}.`) },
  river: { keys: RIVER_DECK, spot: riverSpot, title: (k) => RIVER_TITLE[k], why: (k) => (k.startsWith('bet') ? 'Strong: bet it for value.' : `${SHOWDOWN_WORDS}: check it down.`) },
  commit: { keys: COMMIT_DECK, spot: commitSpot, title: (k) => COMMIT_TITLE[k], why: (k) => (commits(k) ? 'Commit.' : 'Do not commit: only a set or the nuts.') },
  bluff: { keys: FOLD_DECK, spot: foldSpot, title: (k) => FOLD_TITLE(k.split(':')[1]), why: (k) => `He folds ${WHO_FOLDS[foldOf(k.split(':')[1])].label.toLowerCase()}.` },
};
export const BUCKETS = Object.keys(DRILLS);

/**
 * The history a drill's answers are kept under (see js/chapters.js). The hand
 * drill keeps the id the first version of the chapter gave its flop hands, so a
 * tick earned there stands; that version's 'flop/hand' also held river hands.
 */
export const logFor = (bucket) => (bucket === 'hand' ? 'flop/hand@flop' : `${TOPIC}/${bucket}`);

/** The keys a drill deals: what today's practice counts as its items. Anything else kept from an older version is ignored. */
export const keysFor = (bucket) => (DRILLS[bucket] ? DRILLS[bucket].keys : []);

/** The spot for a key from any of the drills, marked with the drill it belongs to. */
export function spotAt(key) {
  for (const [bucket, drill] of Object.entries(DRILLS)) {
    if (drill.keys.includes(key)) return { ...drill.spot(key), topic: TOPIC, bucket };
  }
  return null;
}

/** The items of one drill, for a list: [{ key, title, why }]. No cards are dealt. */
export const itemsOf = (bucket) => keysFor(bucket).map((key) => ({ key, title: DRILLS[bucket].title(key), why: DRILLS[bucket].why(key) }));

/** What an item is called in a list of misses. */
export function labelOf(bucket, key) {
  const drill = DRILLS[bucket];
  return drill && drill.keys.includes(key) ? drill.title(key) : '';
}
