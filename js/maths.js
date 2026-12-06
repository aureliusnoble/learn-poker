// Poker maths: the sums of the chapter, and the spots its four drills deal.
// No DOM, so it also runs under Node (test/maths.test.mjs).
//
// THE SUMS (the book's, see js/data/maths.js)
//   price(pot, betsInFront, call)   your call as a share of the pot after you call
//   pricePct(pot, bet, callers)     the same as a whole per cent, as the book prints it
//   chance(outs, street, allIn)     the rule of 2 and 4, in per cent
//   chartPct(outs, street, allIn)   the book's chart for the same question
//
// THE CARDS. A card is rank then suit: 'Ac', 'Td'. handClass(cards) names the
// best five-card hand in up to seven cards, well enough to tell a draw from a
// made hand. improvers(hero, board) lists every unseen card that makes a
// straight or a flush, or pairs a card of yours that is higher than the board.
//
// THE SPOTS. Each drill has a deck of items (a key each) and a function that
// deals one item as a spot for the drill frame (js/spotdrill.js, js/table.js):
//   nextPriceSpot(round) / priceSpot(key)            Name the price
//   nextOutsSpot(round, filter) / outsSpot(key)      Count the outs
//   nextChanceSpot(round) / chanceSpot(key)          Your chance
//   nextCallSpot(round, filter) / callSpot(key)      Call or fold
// A spot is built by structure (a flush draw is two of your suit and two on
// the flop), then checked by enumeration (improvers): a flop with a second
// draw in it is thrown back. Every spot carries `sum`, the numbers behind its
// answer, so the tests can work the answer out again from the cards alone.
//
// What Call or fold never deals: a chance equal to the price, a gap under 3
// points, or a spot where the rule of 2 and 4 and the book's chart disagree.
import { DRAWS, PRICES, CHART, RULE } from './data/maths.js';
import { rankWord, rankPlural } from './ranges.js';
import { pick, shuffle, weightedPick } from './dom.js';
import { stat } from './store.js';
import { boxWeight } from './drill.js';

export const TOPIC = 'maths';

// ---- The sums

/** Your call as a share of the pot after you call: the pot, the bets in front of you, your call. */
export const price = (pot, betsInFront, call) => call / (pot + betsInFront + call);

/** The price as a whole per cent, for one bet and any callers in front of you. */
export const pricePct = (pot, bet, callers = 0) => Math.round(100 * price(pot, bet * (1 + callers), bet));

/** The rule of 2 and 4: outs × 4 on the flop when the money goes all-in, otherwise outs × 2. */
export const chance = (outs, street, allIn = false) => outs * (street === 'flop' && allIn ? RULE.flopAllIn : street === 'flop' ? RULE.flop : RULE.turn);

/** The book's chart for the same question, or null past its last row. */
export function chartPct(outs, street, allIn = false) {
  const row = CHART.find((r) => r[0] === outs);
  if (!row) return null;
  return street === 'flop' ? (allIn ? row[2] : row[1]) : row[4];
}

// ---- Cards

export const SUITS = ['s', 'h', 'd', 'c'];
const ORDER = '23456789TJQKA';
export const SUIT_SIGN = { s: '♠', h: '♥', d: '♦', c: '♣' };
const SUIT_NAME = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
export const rankOf = (card) => ORDER.indexOf(card[0]) + 2;
const rankAt = (v) => ORDER[v - 2];
export const DECK = SUITS.flatMap((s) => [...ORDER].map((r) => r + s));
/** A card as it is written in a sentence: 'A♥'. */
export const sign = (card) => `${card[0]}${SUIT_SIGN[card[1]]}`;

export const HAND_CLASS = ['high card', 'pair', 'two pair', 'three of a kind', 'straight', 'flush', 'full house', 'four of a kind', 'straight flush'];

const hasStraight = (ranks) => {
  const set = new Set(ranks);
  if (set.has(14)) set.add(1); // the ace is also low
  for (let low = 1; low <= 10; low++) {
    if ([0, 1, 2, 3, 4].every((i) => set.has(low + i))) return true;
  }
  return false;
};

/** The best hand in five to seven cards, as an index into HAND_CLASS. */
export function handClass(cards) {
  const counts = new Map();
  const suits = new Map();
  for (const c of cards) {
    counts.set(c[0], (counts.get(c[0]) || 0) + 1);
    suits.set(c[1], [...(suits.get(c[1]) || []), rankOf(c)]);
  }
  const groups = [...counts.values()].sort((a, b) => b - a);
  const flush = [...suits.values()].find((ranks) => ranks.length >= 5);
  if (flush && hasStraight(flush)) return 8;
  if (groups[0] === 4) return 7;
  if (groups[0] === 3 && groups[1] >= 2) return 6;
  if (flush) return 5;
  if (hasStraight(cards.map(rankOf))) return 4;
  if (groups[0] === 3) return 3;
  if (groups[0] === 2 && groups[1] === 2) return 2;
  return groups[0] === 2 ? 1 : 0;
}

/** The cards not in your hand or on the board. */
export const unseen = (hero, board) => DECK.filter((c) => !hero.includes(c) && !board.includes(c));

/**
 * Every unseen card that helps, and what it makes: [{ card, makes }].
 *   'flush' | 'straight'   the card completes one
 *   'pair'                 it pairs a card of yours that is higher than every card on the board
 *   'set'                  you hold a pair and it is the third of them
 * A card that only makes a smaller pair is not listed: the book does not count those.
 */
export function improvers(hero, board) {
  const before = handClass([...hero, ...board]);
  const top = Math.max(...board.map(rankOf));
  const pocket = hero[0][0] === hero[1][0];
  const out = [];
  for (const card of unseen(hero, board)) {
    const after = handClass([...hero, ...board, card]);
    if ((after === 5 || after === 8) && before < 5) out.push({ card, makes: 'flush' });
    else if (after === 4 && before < 4) out.push({ card, makes: 'straight' });
    else if (pocket && card[0] === hero[0][0]) out.push({ card, makes: 'set' });
    else if (!pocket && hero.some((h) => h[0] === card[0]) && rankOf(card) > top) out.push({ card, makes: 'pair' });
  }
  return out;
}

/** The suit two (and only two) cards of the board share, or null. */
export function twoToneSuit(board) {
  const n = {};
  for (const c of board) n[c[1]] = (n[c[1]] || 0) + 1;
  const pairs = Object.keys(n).filter((s) => n[s] === 2);
  return pairs.length === 1 && Object.values(n).every((x) => x <= 2) ? pairs[0] : null;
}

// ---- Dealing a draw

// What each kind of hand is made of: the draws in it, its outs clean, and the
// outs dropped when two cards of another suit are on the flop.
const KINDS = {
  flush: { draw: 'flush', outs: 9, makes: { flush: 9 } },
  oesd: { draw: 'oesd', outs: 8, makes: { straight: 8 }, drop: 2 },
  over: { draw: 'over', outs: 6, makes: { pair: 6 }, drop: 2 },
  gut: { draw: 'gut', outs: 4, makes: { straight: 4 }, drop: 1 },
  // The book's two hands with two draws in them. An ace to pair counts when he has top pair.
  flushAce: { draw: 'flush', outs: 12, makes: { flush: 9, pair: 3 }, ace: true },
  gutAce: { draw: 'gut', outs: 7, makes: { straight: 4, pair: 3 }, drop: 2, ace: true },
};

const rnd = (n) => Math.floor(Math.random() * n);
const span = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const some = (list, n) => shuffle(list).slice(0, n);

/** The ranks of a hand of this kind: { hero: [v, v], board: [v, v, v] }, or null to try again. */
function ranksFor(kind) {
  if (kind === 'flush') {
    const r = some(span(2, 14), 5);
    return { hero: r.slice(0, 2), board: r.slice(2) };
  }
  if (kind === 'flushAce') {
    const r = some(span(2, 13), 4);
    return { hero: [14, r[0]], board: r.slice(1) };
  }
  if (kind === 'oesd' || kind === 'gut') {
    const low = 2 + rnd(9);
    // Four in a row; or five in a row with one of the middle three missing.
    const run = kind === 'oesd' ? span(low, low + 3) : span(low, low + 4).filter((_, i) => i !== 1 + rnd(3));
    const four = shuffle(run);
    const rest = span(2, 14).filter((v) => !run.includes(v));
    return { hero: four.slice(0, 2), board: [...four.slice(2), pick(rest)] };
  }
  if (kind === 'gutAce') {
    // Ten to ace with one of the middle three missing, and the ace in your hand.
    const broadway = shuffle([10, 11, 12, 13]).slice(0, 3);
    return { hero: [14, broadway[0]], board: [broadway[1], broadway[2], 2 + rnd(8)] };
  }
  // Two overcards: both of yours above all three of theirs.
  const r = some(span(2, 14), 5).sort((a, b) => b - a);
  return { hero: r.slice(0, 2), board: r.slice(2) };
}

/** Suits for those ranks: your flush suit, a rainbow flop, or a flop with two of a suit you do not hold. */
function suitsFor(kind, dirty) {
  const [a, b, c, d] = shuffle(SUITS);
  if (KINDS[kind].makes.flush) return { hero: [a, a], board: shuffle([a, a, b]) };
  if (dirty) return { hero: some([b, c, d], 2), board: shuffle([a, a, b]) };
  return { hero: some([a, b, c, d], 2), board: [a, b, c] };
}

const sameCards = (a, b) => a.length === b.length && a.every((c) => b.includes(c));

/** Counts what a list of improvers makes: { flush, straight, pair, set }. */
const tally = (list) => list.reduce((n, x) => ({ ...n, [x.makes]: (n[x.makes] || 0) + 1 }), {});

/** True when the cards hold exactly the draws this kind names, and nothing else. */
function isKind(kind, hero, board, helps = improvers(hero, board)) {
  const want = KINDS[kind].makes;
  const got = tally(helps);
  if (handClass([...hero, ...board]) !== 0) return false;
  if (['flush', 'straight', 'pair', 'set'].some((m) => (got[m] || 0) !== (want[m] || 0))) return false;
  const straights = new Set(helps.filter((x) => x.makes === 'straight').map((x) => x.card[0]));
  if (want.straight && straights.size !== want.straight / 4) return false;
  // The one overcard of a two-draw hand is the ace.
  if (KINDS[kind].ace && helps.some((x) => x.makes === 'pair' && x.card[0] !== 'A')) return false;
  return true;
}

/**
 * Deals a flop of one kind: { kind, dirty, hero, board, outs, cards, dropped, suit }.
 * `cards` are the outs that count, `dropped` the dirty ones, `suit` the suit
 * that makes them dirty. `dirty` asks for two cards of a suit you do not hold.
 */
export function dealDraw(kind, dirty = false) {
  const def = KINDS[kind];
  if (!def) throw new Error(`No such draw: ${kind}`);
  if (dirty && !def.drop) throw new Error(`${kind} has no dirty form`);
  for (let i = 0; i < 2000; i++) {
    const r = ranksFor(kind);
    const s = suitsFor(kind, dirty);
    const hero = r.hero.map((v, k) => rankAt(v) + s.hero[k]).sort((x, y) => rankOf(y) - rankOf(x));
    const board = r.board.map((v, k) => rankAt(v) + s.board[k]);
    if (new Set([...hero, ...board]).size !== 5) continue;
    const helps = improvers(hero, board);
    if (!isKind(kind, hero, board, helps)) continue;
    const suit = dirty ? twoToneSuit(board) : null;
    if (dirty && (!suit || hero.some((c) => c[1] === suit))) continue;
    // A clean straight or overcard draw has three suits on the flop: nothing to drop.
    if (!dirty && !def.makes.flush && new Set(board.map((c) => c[1])).size !== 3) continue;
    const dropped = helps.filter((x) => suit && x.card[1] === suit).map((x) => x.card);
    const cards = helps.filter((x) => !dropped.includes(x.card)).map((x) => x.card);
    const outs = def.outs - (dirty ? def.drop : 0);
    if (cards.length !== outs) continue;
    return { kind, dirty, hero, board, outs, cards, dropped, suit, helps };
  }
  throw new Error(`Could not deal ${kind}`);
}

/** The same hand a card later: a turn card that changes nothing about the draw. */
export function withTurn(d) {
  const def = KINDS[d.kind];
  const flopSuits = new Set(d.board.map((c) => c[1]));
  const all = [...d.cards, ...d.dropped];
  const pool = shuffle(unseen(d.hero, d.board)).filter((c) => {
    if (all.includes(c)) return false;
    // Always a suit the flop does not have: a draw stays a draw, and no second suit comes near a flush.
    return !flopSuits.has(c[1]);
  });
  for (const card of pool) {
    const board = [...d.board, card];
    const helps = improvers(d.hero, board);
    if (handClass([...d.hero, ...board]) === 0 && sameCards(helps.map((x) => x.card), all)) return { ...d, board, helps };
  }
  return null;
}

// ---- Words

const DRAW = Object.fromEntries(DRAWS.map((d) => [d.id, d]));
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const ranksOf = (cards) => [...new Set(cards.map((c) => c[0]))].sort((a, b) => ORDER.indexOf(b) - ORDER.indexOf(a));
const anA = (r) => (r === 'A' || r === '8' ? 'an' : 'a');
const listed = (xs) => (xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** The name of what you hold: 'Flush draw', 'Gutshot and an ace to pair'. */
export function drawName(kind) {
  const name = DRAW[KINDS[kind].draw].name;
  return KINDS[kind].ace ? `${name} and an ace to pair` : name;
}

/** Which cards a draw is waiting for, as a sentence. */
function cardsLine(d) {
  const helps = d.helps.filter((x) => d.cards.includes(x.card) || d.dropped.includes(x.card));
  const of = (makes) => ranksOf(helps.filter((x) => x.makes === makes).map((x) => x.card));
  const parts = [];
  if (KINDS[d.kind].makes.flush) parts.push(`13 ${SUIT_NAME[d.hero[0][1]]}, less the 4 you can see`);
  const straight = of('straight');
  if (straight.length === 2) parts.push(`${anA(straight[1])} ${rankWord(straight[1])} or ${anA(straight[0])} ${rankWord(straight[0])} makes the straight`);
  if (straight.length === 1) parts.push(`only ${anA(straight[0])} ${rankWord(straight[0])} fills the gap`);
  const pair = of('pair');
  if (pair.length === 2) parts.push(`three ${rankPlural(pair[0])} and three ${rankPlural(pair[1])}`);
  if (pair.length === 1) parts.push(`three ${rankPlural(pair[0])} to pair you`);
  return `${cap(parts.join(', and '))}.`;
}

/** The two lines that explain a count of outs. */
function outsWhy(d, { mixed = false } = {}) {
  const def = KINDS[d.kind];
  const name = drawName(d.kind);
  const sum = def.ace ? `${DRAW[def.draw].name} (${DRAW[def.draw].outs}) and an ace to pair (3)` : name;
  if (!d.dirty) {
    const clear = mixed && !def.makes.flush ? ' Three suits on the flop: nothing to drop.' : '';
    return [`${def.ace ? `${sum}: ${d.outs} outs.` : `${name}: ${d.outs} outs.`}`, `${cardsLine(d)}${clear}`];
  }
  const n = d.dropped.length;
  return [
    `${sum}: ${def.outs}, less ${n} dirty ${n === 1 ? 'out' : 'outs'}. ${d.outs} outs.`,
    `${cap(listed(d.dropped.map((c) => `the ${sign(c)}`)))} could make him a flush.`,
  ];
}

/** "He has a pair of kings.": the book's assumption when an ace to pair is counted. */
const topPair = (board) => `He has a pair of ${rankPlural(rankAt(Math.max(...board.map(rankOf))))}.`;

const pct = (n) => `${n}%`;
const percentOptions = (list) => list.map((n) => ({ id: `p${n}`, label: pct(n) }));

// ---- Name the price

/** How big a bet is, with pots that keep the sum easy: bet = pot × top ÷ bottom. */
export const BETS = {
  eighth: { of: [1, 8], name: 'an eighth of the pot', pots: [40, 80, 160, 200] },
  fifth: { of: [1, 5], name: 'a fifth of the pot', pots: [50, 100, 150, 250] },
  quarter: { of: [1, 4], name: 'a quarter of the pot', pots: [40, 80, 120, 200] },
  third: { of: [1, 3], name: 'a third of the pot', pots: [30, 60, 90, 150] },
  half: { of: [1, 2], name: 'half the pot', pots: [20, 40, 60, 100, 200] },
  twothirds: { of: [2, 3], name: 'two-thirds of the pot', pots: [30, 60, 90, 150] },
  threequarters: { of: [3, 4], name: 'three-quarters of the pot', pots: [40, 80, 200] },
  pot: { of: [1, 1], name: 'the whole pot', pots: [10, 30, 50, 80, 100] },
};
const betOf = (id, pot) => (pot * BETS[id].of[0]) / BETS[id].of[1];

/** The answers of Name the price, in their fixed order. */
export const PRICE_ANSWERS = [14, 17, 20, 25, 29, 33];

/**
 * The items of Name the price: the four prices to know by heart, and three of
 * them with a caller in front. (Two-thirds of the pot with a caller is 22%,
 * too close to 20% to tell apart in the head: it is left out.)
 */
export const PRICE_DECK = [
  ...PRICES.map((p) => ({ key: `${p.id}:0`, bet: p.id, callers: 0 })),
  { key: 'quarter:1', bet: 'quarter', callers: 1 },
  { key: 'half:1', bet: 'half', callers: 1 },
  { key: 'pot:1', bet: 'pot', callers: 1 },
];

const priceTitle = (item) => `He bets ${BETS[item.bet].name}${item.callers ? ', one caller' : ''}`;

export function priceSpot(key) {
  const item = PRICE_DECK.find((x) => x.key === key);
  if (!item) return null;
  const pot = pick(BETS[item.bet].pots);
  const bet = betOf(item.bet, pot);
  const total = pot + bet * (item.callers + 2);
  const answer = pricePct(pot, bet, item.callers);
  const byHeart = PRICES.find((p) => p.id === item.bet);
  return {
    key,
    title: priceTitle(item),
    board: [],
    hero: {},
    pot,
    bet,
    callers: item.callers,
    story: [`Pot ${pot}.`, `He bets ${bet}.`, ...(item.callers ? ['Another player calls.'] : [])],
    question: 'What is the price of your call?',
    options: percentOptions(PRICE_ANSWERS),
    correct: [`p${answer}`],
    why: item.callers
      ? [`${bet} ÷ ${total} = ${answer}%.`, `The pot after you call: ${pot}, his bet, the call in front and your call (${bet} each).`]
      : [`${bet} ÷ ${total} = ${answer}%.`, `The pot after you call: ${pot} + ${bet} + ${bet}. He bets ${BETS[item.bet].name}: always ${byHeart.pct}%.`],
    sum: { pot, bet, callers: item.callers, total, answer },
  };
}

// ---- Dealing from a deck of keys

/** One key from a list: not one just asked, and the less settled the more likely. */
function nextKey(keys, round, bucket) {
  const recent = (round && round.recent) || [];
  const fresh = keys.filter((k) => !recent.slice(-3).includes(k));
  return weightedPick(fresh.length ? fresh : keys, (k) => boxWeight(stat(TOPIC, bucket, k)));
}

export const nextPriceSpot = (round) => priceSpot(nextKey(PRICE_DECK.map((x) => x.key), round, 'price'));

// ---- Count the outs

/** The answers of Count the outs, in their fixed order. */
export const OUTS_ANSWERS = [3, 4, 5, 6, 8, 9];
const CLEAN = ['flush', 'oesd', 'over', 'gut'];
const DIRTY = ['oesd', 'over', 'gut', 'gutAce'];
/** The items of Count the outs: 'clean:<kind>' and 'dirty:<kind>'. */
export const OUTS_DECK = [...CLEAN.map((k) => `clean:${k}`), ...DIRTY.map((k) => `dirty:${k}`)];
export const OUTS_FILTERS = [
  { value: 'ALL', label: 'Everything' },
  { value: 'clean', label: 'Clean draws', banner: 'From lesson 2: one draw on each flop. Which is it, and how many outs?' },
  { value: 'dirty', label: 'Dirty outs', banner: 'From lesson 5: look for two cards of one suit on the flop.' },
];

const outsTitle = (key) => {
  const [how, kind] = String(key).split(':');
  return how === 'dirty' ? `${drawName(kind)}, two of one suit on the flop` : drawName(kind);
};

/** One flop to count. `mixed` is true when clean and dirty flops are dealt together. */
export function outsSpot(key, { mixed = false } = {}) {
  const [how, kind] = String(key).split(':');
  if (!OUTS_DECK.includes(key)) return null;
  const d = dealDraw(kind, how === 'dirty');
  const given = KINDS[kind].ace ? topPair(d.board) : null;
  return {
    key,
    title: outsTitle(key),
    board: d.board,
    hero: { cards: d.hero },
    story: ['The flop.', ...(given ? [given] : [])],
    question: 'How many outs do you count?',
    options: OUTS_ANSWERS.map((n) => ({ id: `n${n}`, label: String(n) })),
    correct: [`n${d.outs}`],
    why: outsWhy(d, { mixed }),
    sum: { kind, dirty: d.dirty, outs: d.outs, cards: d.cards, dropped: d.dropped, suit: d.suit, given },
  };
}

export function nextOutsSpot(round, filter = 'ALL') {
  const clean = OUTS_DECK.filter((k) => k.startsWith('clean'));
  const dirty = OUTS_DECK.filter((k) => k.startsWith('dirty'));
  if (filter === 'clean') return outsSpot(nextKey(clean, round, 'outs'));
  // After the dirty-outs lesson a clean flop still comes up, so the suits have to be looked at.
  const share = filter === 'dirty' ? 0.7 : 0.5;
  return outsSpot(nextKey(Math.random() < share ? dirty : clean, round, 'outs'), { mixed: true });
}

// ---- Your chance

/** The answers of Your chance, in their fixed order. */
export const CHANCE_ANSWERS = [8, 12, 16, 18, 24, 32, 36];
const MOMENTS = [['flop', 'bet'], ['flop', 'allin'], ['turn', 'bet'], ['turn', 'allin']];
/** The items of Your chance: '<draw>:<street>:<bet|allin>'. */
export const CHANCE_DECK = CLEAN.flatMap((k) => MOMENTS.map(([street, how]) => `${k}:${street}:${how}`));

const dealOn = (kind, dirty, street) => {
  for (let i = 0; i < 50; i++) {
    const d = dealDraw(kind, dirty);
    if (street === 'flop') return d;
    const later = withTurn(d);
    if (later) return later;
  }
  throw new Error(`Could not deal ${kind} on the ${street}`);
};

const chanceTitle = (key) => {
  const [kind, street, how] = String(key).split(':');
  return `${drawName(kind)}, ${street}${how === 'allin' ? ', all-in' : ''}`;
};

export function chanceSpot(key) {
  if (!CHANCE_DECK.includes(key)) return null;
  const [kind, street, how] = key.split(':');
  const allIn = how === 'allin';
  const d = dealOn(kind, false, street);
  const size = pick(['half', 'twothirds', 'pot']);
  const pot = pick(BETS[size].pots);
  const bet = betOf(size, pot);
  const times = street === 'flop' && allIn ? RULE.flopAllIn : RULE[street];
  const answer = chance(d.outs, street, allIn);
  const name = drawName(kind);
  return {
    key,
    title: chanceTitle(key),
    board: d.board,
    hero: { cards: d.hero },
    pot,
    bet,
    allIn,
    story: [`${name}: ${d.outs} outs.`, `On the ${street} he ${allIn ? 'goes all-in' : `bets ${bet}`}.`],
    question: 'What is your chance of hitting?',
    options: percentOptions(CHANCE_ANSWERS),
    correct: [`p${answer}`],
    why: [
      `${d.outs} outs × ${times} = ${answer}%.`,
      street === 'turn' ? `On the turn one card is left${allIn ? ', all-in or not' : ''}: × 2.`
        : allIn ? 'All-in on the flop: you see two cards for one payment, so × 4.'
          : 'On the flop with more betting to come, your call buys one card: × 2.',
    ],
    sum: { kind, outs: d.outs, street, allIn, answer, cards: d.cards, dropped: [] },
  };
}

export const nextChanceSpot = (round) => chanceSpot(nextKey(CHANCE_DECK, round, 'chance'));

// ---- Call or fold

/** The smallest gap between chance and price that is ever dealt. */
export const MIN_GAP = 3;
/**
 * The widest gap at which a spot says how he plays when you hit. The book's
 * own example is 24% against 31%; it gives no number for how bad a price
 * implied odds can make up for, so the drill stays close to the example.
 */
export const IMPLIED_MAX_GAP = 10;

// The hands of Call or fold: the four draws, the book's flush draw with an ace
// to pair, and (after the dirty-outs lesson) the same draws with outs dropped.
const CALL_HANDS = [
  { id: 'flush', kind: 'flush', dirty: false },
  { id: 'oesd', kind: 'oesd', dirty: false },
  { id: 'over', kind: 'over', dirty: false },
  { id: 'gut', kind: 'gut', dirty: false },
  { id: 'flushAce', kind: 'flushAce', dirty: false },
  { id: 'oesdDirty', kind: 'oesd', dirty: true },
  { id: 'overDirty', kind: 'over', dirty: true },
  { id: 'gutDirty', kind: 'gut', dirty: true },
  { id: 'gutAceDirty', kind: 'gutAce', dirty: true },
];
const outsIn = (hand) => KINDS[hand.kind].outs - (hand.dirty ? KINDS[hand.kind].drop : 0);

/**
 * One hand against one size of bet, when the two are far enough apart to ask:
 * { hand, bet, outs, chance, price, play }, or null. Not all-in, so the chance
 * is outs × 2 on either street.
 */
export function callCase(hand, betId) {
  const outs = outsIn(hand);
  const [top, bottom] = BETS[betId].of;
  const exact = (100 * top) / (2 * top + bottom);
  const mine = chance(outs, 'flop', false);
  const cost = Math.round(exact);
  if (Math.abs(mine - cost) < MIN_GAP) return null;
  // The book's chart must give the same answer as the rule, on the flop and on the turn.
  const play = mine > cost ? 'call' : 'fold';
  for (const street of ['flop', 'turn']) {
    const chart = chartPct(outs, street, false);
    if (chart == null || (chart > exact ? 'call' : 'fold') !== play || Math.abs(chart - exact) < 1) return null;
  }
  return { hand, bet: betId, outs, chance: mine, price: cost, play };
}

const CASES = CALL_HANDS.flatMap((hand) => Object.keys(BETS).map((b) => callCase(hand, b)).filter(Boolean));

/**
 * The items of Call or fold.
 *   '<hand>:<bet>'           on the price alone
 *   '<hand>:<bet>:pays'      the spot says he pays you off when you hit
 *   '<hand>:<bet>:shuts'     the spot says he shuts down when you hit
 * A spot says how he plays only when the price is good, or bad by no more
 * than IMPLIED_MAX_GAP points.
 */
export const CALL_DECK = CASES.flatMap((c) => {
  const key = `${c.hand.id}:${c.bet}`;
  const told = c.play === 'call' || c.price - c.chance <= IMPLIED_MAX_GAP;
  const item = (read) => ({
    key: read ? `${key}:${read}` : key,
    ...c,
    read,
    // Good price: call whatever he does later. Bad price: call only when he pays you off.
    answer: c.play === 'call' || read === 'pays' ? 'call' : 'fold',
  });
  return [item(null), ...(told ? [item('pays'), item('shuts')] : [])];
});

export const CALL_FILTERS = [
  { value: 'ALL', label: 'Everything' },
  { value: 'price', label: 'On the price alone', banner: 'From lesson 4: price, chance, compare.' },
  { value: 'implied', label: 'Implied odds', banner: 'From lesson 6: when the price is bad, does he pay you off when you hit?' },
];

// How he plays when you hit, in the book's cases: a calling station and an
// aggressive bettor pay; the third shuts down.
const READS = {
  pays: [
    { text: 'Calls a lot: pays you off when you hit', tag: 'Station' },
    { text: 'Raises a lot: keeps betting when you hit' },
  ],
  shuts: [{ text: 'Shuts down when you hit: no more money goes in' }],
};

const callTitle = (item) => `${drawName(item.hand.kind)}${item.hand.dirty ? ', dirty outs' : ''}. He bets ${BETS[item.bet].name}${
  item.read === 'pays' ? '. He pays you off' : item.read === 'shuts' ? '. He shuts down' : ''}`;

export function callSpot(key) {
  const item = CALL_DECK.find((x) => x.key === key);
  if (!item) return null;
  const street = Math.random() < 0.65 ? 'flop' : 'turn';
  const d = dealOn(item.hand.kind, item.hand.dirty, street);
  const pot = pick(BETS[item.bet].pots);
  const bet = betOf(item.bet, pot);
  const total = pot + 2 * bet;
  const def = KINDS[item.hand.kind];
  const given = def.ace ? topPair(d.board) : null;
  const read = item.read ? pick(READS[item.read]) : null;
  const name = drawName(item.hand.kind);
  const good = item.play === 'call';
  const than = `${item.chance}% is ${good ? 'greater' : 'less'} than ${item.price}%`;
  const verdict = good ? `${than}: call.${item.read === 'shuts' ? ' The price alone is enough.' : ''}`
    : item.read === 'pays' ? `${than}, but he pays you off when you hit: call.`
      : item.read === 'shuts' ? `${than}, and he shuts down when you hit: fold.`
        : `${than}: fold on the price alone.`;
  return {
    key,
    title: callTitle(item),
    board: d.board,
    hero: { cards: d.hero },
    pot,
    bet,
    story: [`Pot ${pot}.`, `He bets ${bet}.`, ...(given ? [given] : [])],
    ...(read ? { read } : {}),
    question: item.read ? 'Call or fold?' : 'On the price alone: call or fold?',
    options: [{ id: 'fold', label: 'Fold' }, { id: 'call', label: `Call ${bet}` }],
    correct: [item.answer],
    // A wrong answer here is a slip in the sum, not a habit to name.
    leaks: { fold: false, call: false },
    why: [
      `Price: ${bet} ÷ ${total} = ${item.price}%.`,
      `Chance: ${name[0].toLowerCase()}${name.slice(1)}${d.dirty ? `, less ${d.dropped.length} dirty` : ''}, ${d.outs} outs × 2 = ${item.chance}%.`,
      verdict,
    ],
    sum: {
      hand: item.hand.id, kind: item.hand.kind, dirty: d.dirty, outs: d.outs, cards: d.cards, dropped: d.dropped,
      street, pot, bet, total, price: item.price, chance: item.chance, read: item.read, answer: item.answer, given,
    },
  };
}

const cleanHand = (x) => !x.hand.dirty;

/** Deals so that calls and folds come about equally, and no hand takes over a round. */
export function nextCallSpot(round, filter = 'ALL') {
  const all = filter === 'ALL';
  const told = filter === 'implied' || (all && Math.random() < 0.5);
  let pool = CALL_DECK.filter((x) => (told ? !!x.read : !x.read) && (filter !== 'price' || cleanHand(x)));
  if (told) {
    // Fold only when the price is bad and he shuts down: a little under half the time.
    const roll = Math.random();
    pool = pool.filter((x) => (roll < 0.45 ? x.answer === 'fold' : roll < 0.78 ? x.play === 'fold' && x.read === 'pays' : x.play === 'call'));
  } else {
    const want = Math.random() < 0.45 ? 'call' : 'fold';
    pool = pool.filter((x) => x.answer === want);
  }
  // One hand first, then one of its bets: the hand with the most prices does not crowd the others out.
  const hand = pick([...new Set(pool.map((x) => x.hand.id))]);
  return callSpot(nextKey(pool.filter((x) => x.hand.id === hand).map((x) => x.key), round, 'call'));
}

/**
 * The items of one drill, for a list: [{ key, title, why }]. No cards are
 * dealt: an item is a kind of spot, and its cards are new each time.
 */
export function itemsOf(bucket) {
  if (bucket === 'price') {
    return PRICE_DECK.map((x) => ({ key: x.key, title: priceTitle(x), why: `The price is ${pricePct(BETS[x.bet].of[1], BETS[x.bet].of[0], x.callers)}%.` }));
  }
  if (bucket === 'outs') {
    return OUTS_DECK.map((key) => {
      const [how, kind] = key.split(':');
      const def = KINDS[kind];
      return { key, title: outsTitle(key), why: how === 'dirty' ? `${def.outs}, less ${def.drop} dirty: ${def.outs - def.drop} outs.` : `${def.outs} outs.` };
    });
  }
  if (bucket === 'chance') {
    return CHANCE_DECK.map((key) => {
      const [kind, street, how] = key.split(':');
      const allIn = how === 'allin';
      return { key, title: chanceTitle(key), why: `${KINDS[kind].outs} outs × ${street === 'flop' && allIn ? RULE.flopAllIn : RULE[street]} = ${chance(KINDS[kind].outs, street, allIn)}%.` };
    });
  }
  if (bucket === 'call') {
    return CALL_DECK.map((x) => ({ key: x.key, title: callTitle(x), why: `Price ${x.price}%, chance ${x.chance}%: ${x.answer}.` }));
  }
  return [];
}

/** What an item is called in a list of misses. */
export function labelOf(bucket, key) {
  const item = itemsOf(bucket).find((x) => x.key === key);
  return item ? item.title : '';
}
