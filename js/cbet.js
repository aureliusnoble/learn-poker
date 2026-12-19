// Continuation betting: what the chapter adds to the classifiers of post-flop
// basics (js/flop.js), and the spots its two drills deal. No DOM, so it also
// runs under Node (test/cbet.test.mjs).
//
// THE CLASSIFIERS. The four kinds of hand, wet and dry, outs and straight
// draws are read by js/flop.js and js/maths.js. Added here:
//   drawKind(hero, flop)   a draw on the flop: strong (14 outs or more), weak
//                          (the book's weak draws), or in between
//   monster(hero, flop)    a flop so big and so safe that the book considers a check
//   kindOn(hero, board)    the kind of hand on any street, where it is clear
// Each returns null for a case the book's words do not decide.
//
// WHAT IS MARKED. Only what the book states as a rule:
//   flop    strong hand: bet. Weak hand: check. Medium hand against two or
//           more players: check. A draw of 14 outs or more against one player:
//           bet. A weak draw: check.
//   later   a hand still strong: bet. A strong hand the card turned medium:
//           check. A missed draw on the river after two called bets: check.
// Everything else is a lean, a hand that a card has just made strong among
// them. "Bet or check?" never deals one. "Play the hand"
// shows it, accepts either answer and says which way the book leans.
//
// THE SPOTS.
//   nextBetSpot / betSpot(key)     Bet or check?  (the flop, dealt at random)
//   nextHandSpot / handSpot(key)   Play the hand  (the hands of js/data/cbet.js)
import { STRONG_OUTS, READS, HANDS } from './data/cbet.js';
import { rankOf, handClass, improvers, SUITS, SUIT_SIGN } from './maths.js';
import {
  handKind, texture, fourToStraight, maxSuit, straightOuts, flushDraw, openEnded,
  until, cardsOf, sortCards, dealHand, handLine, handMark, evenly, sign,
} from './flop.js';
import { rankWord } from './ranges.js';
import { pick, shuffle, weightedPick } from './dom.js';
import { stat } from './store.js';
import { boxWeight } from './drill.js';

export const TOPIC = 'cbet';

const ORDER = '23456789TJQKA';
const rankAt = (v) => ORDER[(v === 1 ? 14 : v) - 2];
const named = (v) => rankWord(rankAt(v));
const a = (word) => `${/^[ae]/.test(word) ? 'an' : 'a'} ${word}`;
const span = (lo, hi) => Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => lo + i);
const some = (list, n) => shuffle(list).slice(0, n);
const SUIT_WORD = { s: 'spade', h: 'heart', d: 'diamond', c: 'club' };
const NUMBER = ['no', 'one', 'two', 'three'];

/** The highest card of the best straight in these ranks (5 for A-2-3-4-5), or 0. */
function straightTop(ranks) {
  const set = new Set(ranks);
  if (set.has(14)) set.add(1);
  for (let lo = 10; lo >= 1; lo--) if ([0, 1, 2, 3, 4].every((i) => set.has(lo + i))) return lo + 4;
  return 0;
}

/** True when two more cards of a suit would give you a flush: a backdoor flush draw. */
export function backdoorFlush(hero, flop) {
  return SUITS.some((s) => {
    const mine = hero.filter((c) => c[1] === s).length;
    return mine > 0 && mine + flop.filter((c) => c[1] === s).length === 3;
  });
}

// ---- A draw on the flop

/**
 * A draw on the flop, with no pair: { strength, sub, outs, ... } or null when
 * the hand is no draw.
 *   strength  'strong'   14 outs or more (flushes, straights and overcard pairs,
 *                        counted as the maths chapter counts them)
 *             'weak'     a gutshot with no overcard and no backdoor flush draw
 *                        (`lowEnd` when the card that makes it also puts a bigger
 *                        straight one card away), or one low card of the suit on
 *                        a flop of one suit
 *             null       in between: the book bets or checks it by the spot
 *   sub       'nutflush' (ace-high flush draw and two overcards), 'combo'
 *             (open-ended and a flush draw), 'gutshot', 'lowflush', 'between'
 */
export function drawKind(hero, flop) {
  if (flop.length !== 3 || handClass([...hero, ...flop]) !== 0) return null;
  const ranks = flop.map(rankOf);
  const top = Math.max(...ranks);
  if (maxSuit(flop) === 3) {
    const mine = hero.filter((c) => c[1] === flop[0][1]);
    if (mine.length !== 1) return null;
    // The cut-off is the app's and is never printed: the book's example is a three.
    const low = rankOf(mine[0]) <= 7 && !straightOuts(hero, flop).length;
    return low ? { strength: 'weak', sub: 'lowflush', outs: 9, card: mine[0] } : { strength: null, sub: 'between', outs: 9 };
  }
  const fd = flushDraw(hero, flop);
  const run = straightOuts(hero, flop);
  if (!fd && run.length < 4) return null;
  const outs = improvers(hero, flop).length;
  const over = hero.filter((c) => rankOf(c) > top).length;
  const backdoor = backdoorFlush(hero, flop);
  if (outs >= STRONG_OUTS) {
    const sub = fd && over === 2 && !run.length && hero.some((c) => c[0] === 'A') ? 'nutflush' : fd && openEnded(hero, flop) ? 'combo' : 'other';
    return { strength: 'strong', sub, outs };
  }
  if (!fd && run.length === 4 && over === 0 && !backdoor) {
    const out = rankOf(run[0]);
    const mine = straightTop([...hero.map(rankOf), ...ranks, out]);
    const lowEnd = span(2, 14).some((r) => straightTop([...ranks, out, r]) > mine);
    return { strength: 'weak', sub: 'gutshot', outs: 4, out, lowEnd, bigger: lowEnd ? span(2, 14).find((r) => straightTop([...ranks, out, r]) > mine) : null };
  }
  return { strength: null, sub: 'between', outs, backdoor };
}

/**
 * True for a flop the book would consider checking: quads, a full house, a
 * straight flush, the nut flush, or top set on a board that is not wet.
 */
export function monster(hero, flop) {
  const cls = handClass([...hero, ...flop]);
  if (cls >= 6) return true;
  if (cls === 5) {
    const suit = flop[0][1];
    const missing = [...ORDER].reverse().find((r) => !flop.includes(r + suit));
    return hero.includes(missing + suit);
  }
  const top = Math.max(...flop.map(rankOf));
  return hero[0][0] === hero[1][0] && rankOf(hero[0]) === top && cls === 3 && texture(flop).wet !== true;
}

// ---- The kind of hand on any street

const MADE = { 5: ['flush', 'A flush'], 6: ['fullhouse', 'A full house'], 7: ['quads', 'Four of a kind'], 8: ['straightflush', 'A straight flush'] };

/** One pair or none, read as post-flop basics reads it, from the ranks on the board. */
function pairKind(hero, board) {
  const br = [...new Set(board.map(rankOf))].sort((x, y) => y - x);
  const [hi, lo] = hero.map(rankOf).sort((x, y) => y - x);
  const [top, second] = br;
  if (hi === lo) {
    const above = br.filter((v) => v > hi).length;
    if (!above) return { kind: 'strong', sub: 'overpair', words: 'An overpair' };
    if (above === 1) return top >= 12 ? { kind: 'medium', sub: 'underpair', words: `A pair under ${a(named(top))}` } : null;
    return { kind: 'weak', sub: 'smallpair', words: 'A small pair' };
  }
  const paired = br.includes(hi) ? hi : br.includes(lo) ? lo : null;
  if (!paired) return { kind: 'weak', sub: 'nothing', words: 'No pair' };
  const kicker = paired === hi ? lo : hi;
  if (paired === top) return top < 12 ? null : { kind: kicker >= 11 ? 'strong' : 'medium', sub: 'toppair', words: `Top pair, ${named(kicker)} kicker` };
  if (paired === second) return kicker >= 8 ? { kind: 'medium', sub: 'midpair', words: 'Second pair' } : null;
  return { kind: 'weak', sub: 'bottom', words: 'A small pair' };
}

/**
 * The kind of your hand on a flop, a turn or a river: { kind, sub, words } or
 * null where it is not clear. `kind` is 'strong' | 'medium' | 'draw' | 'weak'.
 * On the flop it is handKind's reading, and on the two flops handKind does not
 * read (one suit, or paired) a made flush or better, a set, or a draw. Later:
 *   strong  a full house or better; a flush (with four of the suit on the board,
 *           only the ace-high one); a straight, a set or two pair with both your
 *           cards, while the board has not weakened it; top pair with a good
 *           kicker or an overpair on a quiet board
 *   medium  what the book's three run-outs show: a straight when the board has
 *           four to a bigger one, a set or two pair when it has four of a suit or
 *           four to a straight, two pair on a river where a flush is possible.
 *           And one pair as on the flop: top pair with a weaker kicker, second
 *           pair, a pocket pair under one bigger card
 *   draw    on the turn: no pair, and a flush draw or a straight draw
 *   weak    a small pair, or no pair and (on the river) nothing made
 */
export function kindOn(hero, board) {
  const all = [...hero, ...board];
  const cls = handClass(all);
  const br = board.map(rankOf);
  const [hi, lo] = hero.map(rankOf).sort((x, y) => y - x);
  const pocket = hi === lo;
  if (board.length === 3) {
    const k = handKind(hero, board);
    if (k) return k;
    if (cls >= 5) return { kind: 'strong', sub: MADE[cls][0], words: MADE[cls][1] };
    if (cls === 3 && pocket && br.includes(hi)) return { kind: 'strong', sub: 'set', words: 'A set' };
    const d = drawKind(hero, board);
    return d ? { kind: 'draw', sub: d.sub, words: 'A draw' } : null;
  }
  if (cls >= 6) return handClass(board) < cls ? { kind: 'strong', sub: MADE[cls][0], words: MADE[cls][1] } : null;
  const most = maxSuit(board);
  if (cls === 5) {
    if (most < 4) return { kind: 'strong', sub: 'flush', words: 'A flush' };
    const suit = SUITS.find((s) => board.filter((c) => c[1] === s).length >= 4);
    return hero.includes(`A${suit}`) ? { kind: 'strong', sub: 'flush', words: 'The ace-high flush' } : { kind: 'medium', sub: 'flush', words: 'A small flush' };
  }
  // Below a full house, a board with a pair on it is not read.
  if (new Set(br).size !== br.length) return null;
  if (cls === 4) {
    if (most >= 3) return null;
    const mine = straightTop(all.map(rankOf));
    const beaten = span(2, 14).some((r) => straightTop([...br, r]) > mine);
    return { kind: beaten ? 'medium' : 'strong', sub: 'straight', words: 'A straight', ...(beaten ? { weakened: 'straight' } : {}) };
  }
  const set = pocket && br.includes(hi);
  if (set || (!pocket && br.includes(hi) && br.includes(lo))) {
    const base = { sub: set ? 'set' : 'twopair', words: set ? 'A set' : 'Two pair' };
    if (most >= 4) return { kind: 'medium', ...base, weakened: 'flush' };
    if (fourToStraight(br)) return { kind: 'medium', ...base, weakened: 'straight' };
    // Three of a suit: the book still bets a set on the turn, and checks two pair on the river.
    if (most === 3) return set && board.length === 4 ? { kind: 'strong', ...base } : !set && board.length === 5 ? { kind: 'medium', ...base, weakened: 'flush' } : null;
    return { kind: 'strong', ...base };
  }
  if (cls === 0) {
    if (board.length === 5) return { kind: 'weak', sub: 'nothing', words: 'No pair' };
    const suited = hero[0][1] === hero[1][1] && board.filter((c) => c[1] === hero[0][1]).length === 2;
    return suited || straightOuts(hero, board).length >= 4 ? { kind: 'draw', sub: suited ? 'flush' : 'straight', words: 'A draw' } : { kind: 'weak', sub: 'nothing', words: 'No pair' };
  }
  const k = pairKind(hero, board);
  // A strong pair on a board where a flush or a four-card straight is possible is not read.
  if (k && k.kind === 'strong' && (most >= 3 || fourToStraight(br))) return null;
  return k;
}

// ---- Dealing from a deck of keys

function nextKey(keys, round, bucket, avoid = 3) {
  const recent = (round && round.recent) || [];
  const fresh = keys.filter((k) => !recent.slice(-avoid).includes(k));
  return weightedPick(fresh.length ? fresh : keys, (k) => boxWeight(stat(TOPIC, bucket, k)));
}

// The passive answer first, as everywhere in the app.
const OPTIONS = [{ id: 'check', label: 'Check' }, { id: 'bet', label: 'Bet' }];
const ACTS = { you: 'raised', him: 'called' };
/** The pot on the flop: your raise and each call, in plain chips. */
const potFor = (villains) => 4 + 4 * villains;
const players = (n) => `${NUMBER[n]} players`;

// ---- Bet or check?

/**
 * The items of the drill: '<kind>:<who is left, or which draw>'. Five are a
 * bet and six a check. Every one is a rule of the book: a lean is never dealt
 * (a medium hand against one player, a draw in between, a weak hand against
 * someone who folds a lot, a monster on a dry board).
 */
export const BET_DECK = [
  'strong:one', 'strong:crowd', 'strong:station', 'draw:nutflush', 'draw:combo',
  'weak:one', 'weak:crowd', 'weak:station', 'medium:crowd', 'draw:gutshot', 'draw:lowflush',
];
export const bets = (key) => key.startsWith('strong:') || key === 'draw:nutflush' || key === 'draw:combo';
const BET_TITLE = {
  'strong:one': 'A strong hand, one player', 'strong:crowd': 'A strong hand, several players', 'strong:station': 'A strong hand, and he calls a lot',
  'draw:nutflush': 'A nut flush draw and two overcards', 'draw:combo': 'A straight draw and a flush draw',
  'weak:one': 'A weak hand, one player', 'weak:crowd': 'A weak hand, several players', 'weak:station': 'A weak hand, and he calls a lot',
  'medium:crowd': 'A medium hand, several players', 'draw:gutshot': 'A gutshot with no overcards', 'draw:lowflush': 'One low card of the suit',
};
const BET_WHY = {
  strong: 'Strong: bet it for value.', weak: 'Weak: check, and fold to a bet.', medium: 'Medium, and several players: check.',
  'draw:nutflush': '14 outs or more: bet, a semi-bluff.', 'draw:combo': '14 outs or more: bet, a semi-bluff.',
  'draw:gutshot': 'A weak draw: check.', 'draw:lowflush': 'A weak draw: check.',
};

const STRONG_KEYS = ['strong:toppair', 'strong:overpair', 'strong:twopair', 'strong:set', 'strong:straight'];
const MEDIUM_KEYS = ['medium:toppair', 'medium:underpair', 'medium:midpair'];
// A marked weak hand is no pair and no draw. The book's two chapters disagree on bottom pair
// and small pocket pairs (weak there, medium here), so they are not dealt.
const WEAK_KEYS = ['weak:nothing'];

/** A made or a missed hand of one kind, as post-flop basics deals it. No monster is dealt. */
function dealMade(kind) {
  const keys = kind === 'strong' ? STRONG_KEYS : kind === 'medium' ? MEDIUM_KEYS : WEAK_KEYS;
  return until(() => {
    const d = dealHand(pick(keys));
    return monster(d.hero, d.flop) ? null : d;
  }, `a ${kind} hand`);
}

/** An ace-high flush draw with two overcards and no straight draw: 15 outs. */
function dealNutFlush() {
  return until(() => {
    const [s, t] = some(SUITS, 2);
    const other = pick(span(10, 13));
    const flopRanks = some(span(2, other - 1), 3);
    const hero = [`A${s}`, rankAt(other) + s];
    const flop = cardsOf(flopRanks, shuffle([s, s, t]));
    if (!flop) return null;
    const d = drawKind(hero, flop);
    return d && d.sub === 'nutflush' && d.outs === 15 ? { hero, flop: sortCards(flop), draw: d } : null;
  }, 'a nut flush draw');
}

/** Four in a row and four of a suit, with no overcard: 15 outs. */
function dealCombo() {
  return until(() => {
    const [s, t] = some(SUITS, 2);
    const lo = 3 + Math.floor(Math.random() * 8);
    const four = shuffle(span(lo, lo + 3));
    const rest = pick(span(2, 14).filter((v) => v < lo - 2 || v > lo + 5));
    const hero = cardsOf(four.slice(0, 2), [s, s]);
    const flop = cardsOf([...four.slice(2), rest], shuffle([s, s, t]));
    if (!flop) return null;
    const d = drawKind(hero, flop);
    return d && d.sub === 'combo' && d.outs === 15 ? { hero: sortCards(hero), flop: sortCards(flop), draw: d } : null;
  }, 'a straight and flush draw');
}

/** Four to a straight with a gap in it, no overcard, three suits on the flop. */
function dealGutshot() {
  return until(() => {
    const lo = 1 + Math.floor(Math.random() * 10);
    const run = span(lo, lo + 4).filter((_, i) => i !== 1 + Math.floor(Math.random() * 3)).map((v) => (v === 1 ? 14 : v));
    const four = shuffle(run);
    const rest = pick(span(2, 14).filter((v) => !run.includes(v)));
    const hero = cardsOf(four.slice(0, 2), some(SUITS, 2));
    const flop = cardsOf([...four.slice(2), rest], some(SUITS, 3));
    if (!flop || new Set([...hero, ...flop]).size !== 5) return null;
    const d = drawKind(hero, flop);
    const k = handKind(hero, flop);
    return d && d.sub === 'gutshot' && k && k.kind === 'draw' ? { hero: sortCards(hero), flop: sortCards(flop), draw: d, kind: k } : null;
  }, 'a gutshot');
}

/** A flop of one suit, and one low card of it in your hand: the book's A♠ 3♣ on K♣ T♣ 7♣. */
function dealLowFlush() {
  return until(() => {
    const [s, t] = some(SUITS, 2);
    const flopRanks = some(span(2, 14), 3);
    const low = pick(span(2, 7).filter((v) => !flopRanks.includes(v)));
    const other = pick(span(2, 14).filter((v) => v !== low && !flopRanks.includes(v)));
    const hero = [rankAt(other) + t, rankAt(low) + s];
    const flop = cardsOf(flopRanks, [s, s, s]);
    const d = drawKind(hero, flop);
    // With two cards above the flop it would count 14 outs: not dealt as a weak draw.
    return d && d.sub === 'lowflush' && improvers(hero, flop).length < STRONG_OUTS ? { hero: sortCards(hero), flop: sortCards(flop), draw: d } : null;
  }, 'a low flush card');
}

/** The two sentences on a draw: after the right answer, and after the wrong one. */
function drawWords(hero, flop, d) {
  const suit = (n = 2) => `${SUIT_WORD[flop.find((c) => flop.filter((x) => x[1] === c[1]).length >= 2)[1]]}${n === 1 ? '' : 's'}`;
  if (d.sub === 'nutflush') {
    const other = named(Math.min(...hero.map(rankOf)));
    const count = `15 outs: nine ${suit()}, three aces, three ${other}s`;
    return [`No pair, but ${count}. With 14 or more, bet: a semi-bluff.`, `No pair, but ${count}. A strong draw: you hit more often than not by the river, and he may fold now. Bet.`];
  }
  if (d.sub === 'combo') {
    // Nine cards of the suit, and the eight that make the straight less the two counted already.
    const count = `15 outs: nine ${suit()}, and six more cards for the straight`;
    return [`A flush draw and an open-ended straight draw. That is ${count}. With 14 or more, bet: a semi-bluff.`, `Two draws at once. That is ${count}. You hit more often than not by the river, and he may fold now. Bet.`];
  }
  if (d.sub === 'gutshot') {
    const only = `Only ${a(named(d.out))} makes your straight`;
    return d.lowEnd
      ? [`${only}, and ${a(named(d.bigger))} would then make a bigger one. A weak draw: check.`, `Four outs, and when ${a(named(d.out))} comes ${a(named(d.bigger))} makes a bigger straight. A weak draw can lose when it hits. Check.`]
      : [`${only}, and you have no overcards. A weak draw: check.`, `A gutshot: four outs, and no overcards. Too weak for a semi-bluff. Check.`];
  }
  const card = sign(d.card);
  return [`One small ${suit(1)}, the ${card}. A fourth ${suit(1)} gives you a flush that any bigger ${suit(1)} beats. A weak draw: check.`, `Your only ${suit(1)} is the ${card}. When the flush comes, a bigger ${suit(1)} beats it. A weak draw: check.`];
}

/** The second sentence on a made or a missed hand: its plan here, after the right answer and after the wrong one. */
function planWords(kind, villains, read) {
  if (kind === 'strong') {
    if (read === 'station') return ['He calls a lot, so he pays you with worse. Bet for value.', 'He calls a lot: a check wins nothing from the worse hands he would call with. Bet.'];
    if (villains > 1) return [`A strong hand bets against any number of players. Bet.`, `Even against ${players(villains)}, a strong hand bets for value. Bet.`];
    return ['You likely have the best hand: bet it for value.', 'A check wins nothing from the worse hands that would call. Bet.'];
  }
  if (kind === 'medium') return [`Against ${players(villains)} someone often has better. Check.`, `With ${players(villains)} in, you need a stronger hand to bet. Check.`];
  if (read === 'station') return ['He calls a lot: a bluff will not work. Check, and fold if he bets.', 'A bet here is a bluff, and he calls a lot. Check, and fold if he bets.'];
  if (villains > 1) return ['Check, and fold to a bet.', `A bet here is a bluff, and ${players(villains)} rarely all fold. Check.`];
  return ['Check, and fold if he bets.', 'A bet here is a bluff, and most players call too much. Check, and fold if he bets.'];
}

/** The table of a flop spot: who is left, whose turn it is, and what you have seen of him. */
function flopTable(villains, read = null) {
  const first = Math.random() < 0.3;
  return {
    pot: potFor(villains), acts: ACTS,
    ...(villains > 1 ? { villains } : {}),
    ...(first ? { lines: ['You are first to act.'] } : { checked: true }),
    ...(read ? { read: READS[read] } : {}),
  };
}

/** One flop as the player who raised before it: bet or check. */
export function betSpot(key, count = 6) {
  if (!BET_DECK.includes(key)) return null;
  const [kind, who] = key.split(':');
  const read = who === 'station' ? 'station' : null;
  // A crowd is two or three callers; at three players only two others can call (js/players.js).
  const villains = who === 'crowd' ? (count === 3 ? 2 : pick([2, 3])) : 1;
  let d;
  let words;
  let mark;
  let what;
  if (kind === 'draw') {
    d = who === 'nutflush' ? dealNutFlush() : who === 'combo' ? dealCombo() : who === 'gutshot' ? dealGutshot() : dealLowFlush();
    words = drawWords(d.hero, d.flop, d.draw);
    const suit = d.flop.find((c) => d.flop.filter((x) => x[1] === c[1]).length >= 2);
    mark = who === 'gutshot' ? handMark(d.hero, d.flop, d.kind) : [...d.hero, ...d.flop].filter((c) => c[1] === suit[1]);
    what = { kind: 'draw', sub: d.draw.sub, draw: d.draw.strength, outs: d.draw.outs };
  } else {
    d = dealMade(kind);
    const plan = planWords(kind, villains, read);
    const line = handLine(d.hero, d.flop, d.kind);
    words = plan.map((p) => `${line} ${p}`);
    mark = handMark(d.hero, d.flop, d.kind);
    what = { kind, sub: d.kind.sub, draw: null, outs: null };
  }
  // A strong draw sometimes meets a player who folds a lot: one more reason to bet.
  const folder = bets(key) && kind === 'draw' && Math.random() < 0.3;
  const answer = bets(key) ? 'bet' : 'check';
  return {
    key, title: BET_TITLE[key], board: d.flop, hero: { cards: d.hero }, ...flopTable(villains, folder ? 'folder' : read),
    question: 'Bet or check?', options: OPTIONS, shuffle: false,
    correct: [answer], terse: true,
    // `why` answers a miss; `whyAll` follows the right answer.
    why: folder ? `${words[1].replace(/ Bet\.$/, '')} He folds a lot, too. Bet.` : words[1],
    whyAll: folder ? `${words[0]} He folds a lot: the bet often wins at once.` : words[0],
    mark,
    sum: { hero: d.hero, flop: d.flop, villains, read: folder ? 'folder' : read, answer, ...what },
  };
}

/** Bet and check come up about equally. */
export function nextBetSpot(round, count = 6) {
  const bet = evenly(round, 'cbets');
  return betSpot(nextKey(BET_DECK.filter((k) => bets(k) === bet && (count >= 3 || cbetFits('bet', k, count))), round, 'bet', 2), count);
}

/**
 * Whether an item can be dealt at a table of `count` players: a pot holds at
 * most count - 1 others. Heads-up there is no crowd; at three, no hand against three.
 */
export function cbetFits(bucket, key, count) {
  if (count >= 4) return true;
  if (bucket === 'bet') return count >= 3 || !String(key).endsWith(':crowd');
  if (bucket === 'hand') { const hand = handOf(key); return !!hand && (hand.opponents || 1) <= count - 1; }
  return true;
}

// ---- Play the hand

export const HAND_DECK = HANDS.map((x) => `hand:${x.id}`);
const handOf = (key) => HANDS.find((x) => `hand:${x.id}` === key) || null;
const STREET = ['flop', 'turn', 'river'];

/** What the hand does on a street: the rule, or the way the book leans. Null where it gives neither (`open`). */
export const lineOf = (street) => street.rule || street.lean || null;

/** A way to turn the four suits: { s: 'h', ... }. */
function freshSuits() {
  const to = shuffle(SUITS);
  return Object.fromEntries(SUITS.map((s, i) => [s, to[i]]));
}
const turned = (card, map) => card[0] + map[card[1]];
/** The words of a street with its cards and suits turned: {Qs} is a card, {spade} and {spades} a suit. */
export function turnWords(text, map) {
  return text.replace(/\{([2-9TJQKA])([shdc])\}/g, (_, r, s) => `${r}${SUIT_SIGN[map[s]]}`)
    .replace(/\{(spade|heart|diamond|club)(s?)\}/g, (_, word, s) => `${SUIT_WORD[map[word[0]]]}${s}`);
}

/**
 * How the players and the pot stand on each street of a hand: [{ villains, pot, went, say }].
 * A bet is three-quarters of the pot, called once: against several players one
 * calls and the rest fold. `went` says how the street before went; `say` says
 * the same to a player who tapped the other answer there.
 */
export function courseOf(hand) {
  const out = [];
  let villains = hand.opponents || 1;
  let pot = potFor(villains);
  let went = null;
  let say = null;
  hand.streets.forEach((street, i) => {
    out.push({ villains, pot, went, say });
    const before = STREET[i];
    if (lineOf(street) === 'bet') {
      went = villains > 1 ? `The ${before} went bet, one call.` : `The ${before} went bet, call.`;
      say = villains > 1 ? 'Say you bet and one player called.' : 'Say you bet and he called.';
      pot += 2 * Math.round((3 * pot) / 4);
      villains = 1;
    } else {
      went = villains > 1 ? `The ${before} was checked round.` : `The ${before} went check, check.`;
      say = villains > 1 ? 'Say everyone checked.' : 'Say you both checked.';
    }
  });
  return out;
}

/**
 * One hand as the player who raised before the flop, from the flop on: the
 * spot of its first street, each street's spot holding the next (`next`, see
 * `chain` in js/spotdrill.js). The suits are turned at random (`suits` gives
 * the turn to use). A rule is marked; a lean accepts both answers (`either`).
 * `line` is what the hand does next whatever was tapped, and `storyOther` the
 * next street's story for a player who tapped the other answer.
 */
export function handSpot(key, suits = freshSuits()) {
  const hand = handOf(key);
  if (!hand) return null;
  const hero = hand.hero.map((c) => turned(c, suits));
  const board = hand.board.map((c) => turned(c, suits));
  const course = courseOf(hand);
  const said = (text) => turnWords(text, suits);
  const spots = hand.streets.map((street, i) => {
    const at = course[i];
    const cards = board.slice(0, 3 + i);
    const marked = !!street.rule;
    return {
      key, title: hand.title, chain: true, street: STREET[i],
      board: cards, hero: { cards: hero }, ...(i ? { gap: true } : {}),
      pot: at.pot, acts: ACTS, checked: true,
      ...(at.villains > 1 ? { villains: at.villains } : {}),
      ...(hand.read ? { read: READS[hand.read] } : {}),
      ...(i ? { story: [at.went, `Pot ${at.pot}.`, again(hand, i, at)], storyOther: [at.say, `Pot ${at.pot}.`, again(hand, i, at)] } : {}),
      ...(i < hand.streets.length - 1 ? { line: lineOf(street) } : {}),
      question: i ? `The ${STREET[i]}. Bet or check?` : 'Bet or check?', options: OPTIONS, shuffle: false,
      correct: marked ? [street.rule] : ['bet', 'check'],
      ...(marked ? { terse: true, why: said(street.miss), whyAll: said(street.right) } : { either: true, why: said(street.say) }),
      ...(street.mark ? { mark: street.mark.map((c) => turned(c, suits)) } : {}),
    };
  });
  for (let i = spots.length - 2; i >= 0; i--) spots[i].next = spots[i + 1];
  // In a list of misses the hand is one row: its marked streets, in order.
  const rules = hand.streets.map((s, i) => (s.rule ? `${STREET[i]}: ${s.rule}` : null)).filter(Boolean);
  const cap = (text) => text.replace(/^./, (c) => c.toUpperCase());
  spots[0].recap = { play: cap(rules.join(', ')), why: hand.streets.map((s, i) => `${cap(STREET[i])}: ${s.kind === 'draw' ? 'a draw' : s.kind}.`).join(' ') };
  spots[0].sum = { id: hand.id, suits, hero, board, lines: hand.streets.map(lineOf) };
  return spots[0];
}

/** "He checks again." on a later street: who checks, and whether it is again. */
function again(hand, i, at) {
  const before = lineOf(hand.streets[i - 1]) === 'check';
  if (at.villains > 1) return at.villains === 2 ? 'They both check again.' : 'All three check again.';
  return before && (hand.opponents || 1) === 1 ? 'He checks again.' : 'He checks.';
}

/** Hands never met come first, then the least settled. No hand twice in a round until all have come. */
export function nextHandSpot(round, count = 6) {
  const r = round || {};
  if (!Array.isArray(r.hands) || !r.hands.length) {
    const order = HAND_DECK.filter((key) => count >= 4 || cbetFits('hand', key, count)).map((key) => ({ key, at: (stat(TOPIC, 'hand', key) ? 0 : 1) + Math.random() ** (1 / boxWeight(stat(TOPIC, 'hand', key))) })).sort((x, y) => y.at - x.at).map((x) => x.key);
    const last = (r.recent || [])[(r.recent || []).length - 1];
    if (order.length > 1 && order[0] === last) order.push(order.shift());
    r.hands = order;
  }
  return handSpot(r.hands.shift());
}

// ---- Lists

const DRILLS = {
  bet: { keys: BET_DECK, spot: (k, count) => betSpot(k, count), title: (k) => BET_TITLE[k], why: (k) => BET_WHY[k] || BET_WHY[k.split(':')[0]] },
  hand: { keys: HAND_DECK, spot: (k) => handSpot(k), title: (k) => handOf(k).title, why: (k) => handOf(k).streets.map((s, i) => `${STREET[i][0].toUpperCase()}${STREET[i].slice(1)}: ${s.rule || (s.lean ? `${s.lean} or ${s.lean === 'bet' ? 'check' : 'bet'}` : 'no rule')}`).join('. ') + '.' },
};
export const BUCKETS = Object.keys(DRILLS);
export const logFor = (bucket) => `${TOPIC}/${bucket}`;
export const keysFor = (bucket, count = 6) => (DRILLS[bucket] ? DRILLS[bucket].keys.filter((key) => count >= 4 || cbetFits(bucket, key, count)) : []);

/** The spot for a key from either drill, marked with the drill it belongs to. */
export function spotAt(key, count = 6) {
  for (const [bucket, drill] of Object.entries(DRILLS)) {
    if (drill.keys.includes(key)) return { ...drill.spot(key, count), topic: TOPIC, bucket };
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
