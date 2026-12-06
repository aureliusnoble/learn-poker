// Poker maths: the book's numbers for the chapter between pre-flop and
// post-flop play. Facing a bet with a hand that is not made yet: work out the
// price, work out your chance, call if the chance is greater than the price.
//
// Everything here is the book's, in the app's own short words. The sums are
// reproduced by js/maths.js and checked in test/maths.test.mjs. Amounts are
// plain chip counts: they only need to be numbers to do the sum with.
//
// Cards are two characters, rank then suit: 'Ac', 'Td', '7h', '2s'.

/** The price of a call (the book: pot odds, as a percentage). */
export const PRICE_RULE = 'Your call ÷ the pot after you call';

/**
 * The book's pot-odds sums: { pot, bet, callers, pct, exact }.
 * `pct` is the answer as the book prints it; hand 3 is printed as 14.3% in
 * one place and 14% in another.
 */
export const BOOK_PRICES = [
  { id: 'quick', pot: 10, bet: 10, callers: 0, pct: 33, allIn: true },
  { id: 'hand1', pot: 200, bet: 100, callers: 0, pct: 25 },
  { id: 'hand2', pot: 50, bet: 25, callers: 1, pct: 20 },
  { id: 'hand3', pot: 50, bet: 10, callers: 0, pct: 14, printed: 14.3 },
  { id: 'big', pot: 50, bet: 40, callers: 0, pct: 31 },
];

/**
 * Four prices to know by heart. The book gives the formula and works two of
 * these as examples (25% and 33%); the other two are worked from the same
 * formula. `of` is the bet as a share of the pot: [top, bottom].
 */
export const PRICES = [
  { id: 'quarter', name: 'Quarter pot', bet: 'a quarter of the pot', of: [1, 4], pct: 17 },
  { id: 'half', name: 'Half pot', bet: 'half the pot', of: [1, 2], pct: 25 },
  { id: 'twothirds', name: 'Two-thirds pot', bet: 'two-thirds of the pot', of: [2, 3], pct: 29 },
  { id: 'pot', name: 'Full pot', bet: 'the whole pot', of: [1, 1], pct: 33 },
];

/** The four draws to know by heart, with why each number is what it is. */
export const DRAWS = [
  { id: 'flush', name: 'Flush draw', outs: 9, why: '13 cards of the suit, less the 4 you can see.' },
  { id: 'oesd', name: 'Open-ended straight draw', outs: 8, why: 'Two ranks finish it, four cards of each.' },
  { id: 'over', name: 'Two overcards', outs: 6, why: 'Two ranks pair you, three cards of each.' },
  { id: 'gut', name: 'Gutshot', outs: 4, why: 'One rank fills the gap: four cards.' },
];
export const drawOf = (id) => DRAWS.find((d) => d.id === id);

/**
 * The rule of 2 and 4: what to multiply your outs by. On the flop it is 4
 * only when the money goes all-in; on the turn it is always 2.
 */
export const RULE = { flop: 2, flopAllIn: 4, turn: 2 };
export const RULE_ROWS = [
  ['Flop, more betting to come', 'Outs × 2'],
  ['Flop, all-in', 'Outs × 4'],
  ['Turn, all-in or not', 'Outs × 2'],
];
/** From this many outs the rule is off by 1 to 3 points: × 2 a little low, × 4 a little high. */
export const RULE_LOOSE_FROM = 10;

/**
 * The book's outs chart, as printed:
 * [outs, % flop not all-in, % flop all-in, flop all-in odds, % turn, turn odds].
 * The 15-outs row prints 31.2% for the flop and 32.3% for the turn; every
 * other row has the two equal. It is kept as printed.
 */
export const CHART = [
  [1, 2.1, 4.3, '22.5:1', 2.1, '45:1'],
  [2, 4.3, 8.4, '10.9:1', 4.3, '22:1'],
  [3, 6.4, 12.5, '7:1', 6.4, '14.3:1'],
  [4, 8.5, 16.5, '5.1:1', 8.5, '10.5:1'],
  [5, 10.6, 20.3, '3.9:1', 10.6, '8.2:1'],
  [6, 12.8, 24, '3.1:1', 12.8, '6.7:1'],
  [7, 14.9, 27.8, '2.6:1', 14.9, '5.6:1'],
  [8, 17, 31.5, '2.2:1', 17, '4.8:1'],
  [9, 19.1, 35, '1.9:1', 19.1, '4.1:1'],
  [10, 21.3, 38.4, '1.6:1', 21.3, '3.6:1'],
  [11, 23.4, 41.7, '1.4:1', 23.4, '3.2:1'],
  [12, 25.5, 45, '1.2:1', 25.5, '2.9:1'],
  [13, 27.7, 48.1, '1.1:1', 27.7, '2.6:1'],
  [14, 29.8, 51.2, '.95:1', 29.8, '2.3:1'],
  [15, 31.2, 54.1, '.8:1', 32.3, '2.1:1'],
];

/** The comparison. The book says nothing about a chance equal to the price. */
export const COMPARE = {
  call: 'Chance greater than the price: call.',
  fold: 'Chance less than the price: fold, unless he will pay you off when you hit.',
};

/** The three steps of the decision. */
export const STEPS = [
  ['1. The price', 'Your call ÷ the pot after you call'],
  ['2. Your chance', 'Count your outs. × 2, or × 4 all-in on the flop'],
  ['3. Compare', 'Call if the chance is greater than the price'],
];

/** The six situations in which the book says implied odds are good, each with its reason. */
export const IMPLIED = [
  { id: 'aggressive', name: 'He is aggressive', why: 'He keeps betting, for value and as a bluff, even when you hit.' },
  { id: 'station', name: 'He calls a lot', why: 'A calling station hates to fold and calls with as little as bottom pair.' },
  { id: 'position', name: 'You are in position', why: 'You act last, so you can always bet when you hit.' },
  { id: 'multiway', name: 'Several players are in', why: 'It is more likely that someone has a hand strong enough to pay you.' },
  { id: 'deep', name: 'The stacks are deep', why: 'There is more left to win.' },
  { id: 'hidden', name: 'Your draw is hidden', why: 'A set, or a straight with a gap in your hand, is hard to see coming.' },
];

/**
 * The book's example hands. `outs` is the book's count; `drop` the cards it
 * discounts; `given` what it assumes about the opponent, where it says.
 * `only` names the one draw the book counts, where the hand holds another it
 * leaves out (king-queen is also two overcards to jack-ten-two).
 */
export const BOOK_HANDS = {
  overcards: { hero: ['Qd', 'Js'], board: ['4h', '7s', '4d'], outs: 6 },
  twoDraws: { hero: ['As', 'Tc'], board: ['Qs', 'Jc', '6c'], outs: 5, drop: ['Kc', 'Ac'] },
  smallPair: { hero: ['7c', '7h'], board: ['Td', '5s', '2s'], outs: 1, drop: ['7s'], given: 'He has a pair of tens.' },
  dirtyStraight: { hero: ['Ks', 'Qs'], board: ['Jh', 'Th', '2s'], outs: 6, drop: ['Ah', '9h'], only: 'straight' },
  nutFlush: { hero: ['As', '5s'], board: ['7s', '7c', 'Ts'], outs: 12, given: 'He has no ace-ten, three of a kind or full house.' },
  callOrFold: { hero: ['Ac', 'Tc'], board: ['5c', 'Kc', '8h'], outs: 12, given: 'He has a pair of kings.' },
  hidden: { hero: ['6c', '8c'], board: ['5c', '7d', 'Kh'], outs: 8 },
};

/** The book's two calling exercises with the hand above: price, chance, verdict on the price alone. */
export const BOOK_CALLS = [
  { pot: 50, bet: 10, price: 14, outs: 12, chance: 24, play: 'call' },
  { pot: 50, bet: 40, price: 31, outs: 12, chance: 24, allInChance: 48, play: 'fold' },
];

/** The book's worked examples of the rule: [outs, flop not all-in, flop all-in, turn]. */
export const BOOK_RULE = [
  [4, 8, 16, 8],
  [5, 10, 20, 10],
  [6, 12, 24, 12],
  [8, 16, 32, 16],
  [9, 18, 36, 18],
  [12, 24, 48, 24],
];

/** Being dealt one named pocket pair: 4/52 × 3/51, as the book prints it. */
export const POCKET_ACES = { sum: '4/52 × 3/51', pct: 0.452 };

// ---- The cheat sheet

export const CHEAT = [
  { title: 'He bets. Call or fold?', rows: STEPS },
  {
    title: 'The price (the book: pot odds)',
    rows: [
      ['The sum', `${PRICE_RULE}: the pot, his bet, any calls in front, and your call`],
      ...PRICES.map((p) => [`He bets ${p.bet}`, `${p.pct}%`]),
    ],
    note: 'The book gives the sum. The four prices are worked from it.',
  },
  {
    title: 'Outs by heart',
    rows: DRAWS.map((d) => [d.name, `${d.outs} outs. ${d.why}`]),
  },
  { title: 'The rule of 2 and 4', rows: [...RULE_ROWS, [`${RULE_LOOSE_FROM} outs or more`, '× 2 is a little low and × 4 a little high, by 1 to 3 points. It does not matter']] },
  {
    title: 'Dirty outs',
    rows: [
      ['A card that makes your hand and may make him a better one', 'Do not count it'],
      ['Two cards of one suit on the flop', 'Drop your outs of that suit'],
      ['Not sure', 'Leave it out'],
    ],
  },
  {
    title: 'When a bad price is still a call',
    rows: [
      ['Implied odds', 'What you expect to win on later bets when you hit'],
      ['He pays you off when you hit', 'Call'],
      ['He shuts down when you hit', 'Fold'],
      ...IMPLIED.map((s) => [s.name, s.why]),
    ],
  },
];

export const TRICKS = [
  'Price, chance, compare. Always in that order.',
  'The four draws count down: 9, 8, 6, 4.',
  '× 4 needs both: the flop, and all the money in.',
];
