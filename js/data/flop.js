// Post-flop basics (book chapter 24, pages 245 to 266): the reads to make on
// every flop before deciding anything. Who raised last, how wet the board is,
// what kind of hand you hold, how big to bet, who folds, and how deep the
// stacks are. The book's later chapters decide with them.
//
// Everything here is the book's, in the app's own short words, with the page
// it comes from. The classifiers, the sums and the drills' deals are in
// js/flop.js; test/flop.test.mjs works each answer out again by other means.
// Amounts are plain chip counts, as in the maths chapter.
//
// Cards are two characters, rank then suit: 'Ah', '9s'. The book's own
// "micro stakes" is said here as "most players you will meet", and its HUD
// stats become the reads: this app is for live home games.
import { CHART } from './maths.js';

// ---- The game plan (p.246 to 247)

/** The plan in three lines. */
export const PLAN = [
  ['Win with value bets', 'Most of your profit comes from your good hands'],
  ['Bluff now and then', 'Semi-bluff a good draw when he may fold. Bluff when nobody fights for the pot, or he often folds to a bet'],
  ['Play to his mistakes', 'Exploit what most players do wrong'],
];
/** The book's example of exploiting a weakness (p.247). */
export const EXPLOIT_EXAMPLE = 'Against a calling station: bet bigger for value, rarely bluff, and semi-bluff only with a very strong draw';
/** Balanced play: one step, not drilled (p.247). */
export const BALANCE = 'Against a good, thinking player, mix it up: sometimes c-bet a draw or a weak hand, sometimes check a good one.';

// ---- Who raised last (p.247 to 248)

/**
 * The four situations the book gives, each with its options. Nothing else is
 * dealt: not a limped pot, and not a caller in position who is checked to.
 */
export const ROLES = [
  { id: 'checked', who: 'The aggressor, checked to or first to act', options: 'C-bet or check' },
  { id: 'donked', who: 'The aggressor, facing a donk bet', options: 'Raise, call or fold' },
  { id: 'oop', who: 'The caller, out of position, first to act', options: 'Donk bet, or check: then fold, call or raise his c-bet' },
  { id: 'facing', who: 'The caller, facing a c-bet', options: 'Fold, call or raise' },
];

// ---- Wet or dry (p.249 to 251)

/** The book's example flops. */
export const TEXTURE_BOOK = {
  suited: ['Qs', '7s', '2s'],
  connected: ['Jc', 'Td', '9h'],
  both: ['Qh', 'Jh', 'Th'],
  high: ['Kh', '8d', '2c'],
  paired: ['Kc', '5s', '5d'],
};
/** The book's two turns that change a flop (p.251). */
export const TURN_BOOK = {
  backdoor: { flop: ['Qd', 'Td', '8h'], turn: '4h', hands: 'K♥J♥ and A♥9♥' },
  semiwet: { flop: ['Qh', '7d', '3c'], turn: 'Jd', hands: 'Straight draws for A-T and K-T, a flush draw for A♦3♦' },
};
/** J♣T♦9♥ (p.249): the hands that flop a straight, and the common ones with a straight draw. */
export const CONNECTED_HANDS = {
  straight: ['KQ', 'Q8', '87'],
  draws: ['AK', 'AQ', 'KJ', 'KT', 'K9', 'QJ', 'QT', 'Q9'],
};
/**
 * The one wording of wet and dry, used on every screen. Behind it (js/flop.js):
 * two ranks are close with two or fewer ranks between them (Q-T, Q-9, 7-4, A-2,
 * A-J: the ace counts high and low). Dry is three suits and no two different
 * ranks close (a pair counts once). A flop that is neither (K-Q-4) is never dealt.
 */
export const WET_WORDS = 'two of a suit, or three cards that fit in one straight';
export const DRY_WORDS = 'three suits, and the cards spread out: at least three ranks between any two';
export const TEXTURE_RULE = `Wet: ${WET_WORDS}. Dry: ${DRY_WORDS}.`;
export const TURN_RULE = 'A turn or river card can make a board wetter, and turn a strong hand weak or a draw strong.';
/** What each kind of board asks of a made hand (p.250, 251, 254). */
export const TEXTURE_PLAY = {
  wet: 'Bet your good hands for value and for protection: many draws can catch up.',
  dry: 'Draws can rarely catch up: no need to protect. Get the most value.',
};

// ---- Four kinds of hand (p.251 to 254)

/**
 * The four kinds, each with what it usually does. `name` is the answer's
 * label in the drills; `does` the one clause the feedback adds.
 */
export const KINDS = [
  { id: 'strong', name: 'Strong', term: 'Strong value hand', does: 'bet it for value' },
  { id: 'medium', name: 'Medium', term: 'Medium-strength hand', does: 'on a wet board, protect it with a well-sized bet; otherwise get to showdown cheaply' },
  { id: 'draw', name: 'Drawing', term: 'Drawing hand', does: 'play it by the price, or bet it as a semi-bluff' },
  { id: 'weak', name: 'Weak', term: 'Weak hand', does: 'check and fold to a bet' },
];
export const kindOf = (id) => KINDS.find((k) => k.id === id);

/**
 * What makes each kind, in the tables' words. A good kicker for top pair is a jack or
 * better (both tables); middle pair is medium with an eight or better (98s, 98, T8).
 */
export const KIND_RULES = [
  ['Strong value', 'Top pair with a jack kicker or better, an overpair, two pair with both your cards, a set, a straight'],
  ['Medium', 'Top pair with a ten kicker or lower, a pocket pair between the top two cards, middle pair with a kicker of eight or better'],
  ['Drawing', 'No pair, but a flush draw or a straight draw'],
  ['Weak', 'Bottom pair, a pocket pair below the middle card, or nothing at all'],
];

/**
 * The book's two tables (p.254), as printed. `share` is the share of the pot
 * each kind wins when the four kinds play against each other to the river
 * (the four add up to 100).
 */
export const HAND_TABLES = [
  {
    flop: ['Ah', '9s', '7s'],
    rows: [
      { kind: 'strong', hands: 'AA, 99, 77, AJ+, A9, A7, 97', share: 61.95 },
      { kind: 'medium', hands: 'KK-TT, AT, J9, T9s, 98s', share: 9.42 },
      { kind: 'draw', hands: 'JT, J8, T8, 86, K♠Q♠, K♠J♠, Q♠J♠, K♠T♠, Q♠T♠', share: 23.96 },
      { kind: 'weak', hands: '66-22, KTo+, QTo+', share: 4.68 },
    ],
  },
  {
    flop: ['Kh', '8d', '2c'],
    rows: [
      { kind: 'strong', hands: 'KK+, 88, 22, AK, KJ+', share: 79.98 },
      { kind: 'medium', hands: 'QQ-99, A8, KT-K9, T8, 98', share: 12.17 },
      { kind: 'draw', hands: 'None', share: 0 },
      { kind: 'weak', hands: '77-33, AQ-AT, A2, QT+, JT, 42, 32', share: 7.85 },
    ],
  },
];
export const HAND_RULE = 'Wet: fast-play a strong hand, and protect a medium one with a well-sized bet. Dry: get the most value from a strong hand, and get to showdown cheaply with a medium one.';
/** The book's full house that is only medium (p.252). */
export const RELATIVE = { hero: ['7d', '7c'], board: ['Ah', 'Kd', 'Th', 'Td', 'Tc'] };

// ---- Bet three-quarters (p.258 to 260)

/**
 * The sizes, as a share of the pot, with the price each gives him (your bet ÷
 * the pot after he calls) and, for a bluff, how often it must work (your bet ÷
 * (your bet + the pot)). The book prints 28.5% for two-thirds (it is 28.6%)
 * and 30.3% for three-quarters, from the ratio 2.33:1 rounded to 2.3:1 (it is
 * exactly 30%). It prints no bluff figure for two-thirds.
 */
export const SIZES = [
  { id: 'half', name: 'Half pot', words: 'half the pot', of: [1, 2], price: 25, breakEven: 33 },
  { id: 'twothirds', name: 'Two-thirds pot', words: 'two-thirds of the pot', of: [2, 3], price: 29, printed: 28.5 },
  { id: 'threequarters', name: 'Three-quarters pot', words: 'three-quarters of the pot', of: [3, 4], price: 30, printed: 30.3, breakEven: 43 },
  { id: 'pot', name: 'Full pot', words: 'the whole pot', of: [1, 1], price: 33, breakEven: 50 },
];
export const sizeOf = (id) => SIZES.find((s) => s.id === id);

/** His draws (p.260): the book's table, with the chance on the next card read from the maths chapter's chart. */
const chartPct = (outs) => CHART.find((r) => r[0] === outs)[1];
export const HIS_DRAWS = [
  { name: 'Flush draw and open-ended', outs: 15 },
  { name: 'Two overcards and a flush draw', outs: 15 },
  { name: 'Flush draw and gutshot', outs: 12 },
  { name: 'Flush draw', outs: 9 },
  { name: 'Open-ended straight draw', outs: 8 },
  { name: 'Two overcards', outs: 6 },
  { name: 'Gutshot', outs: 4 },
].map((d) => ({ ...d, pct: chartPct(d.outs) }));

export const VALUE_RULE = 'Bet three-quarters of the pot for value and for semi-bluffs.';
export const VALUE_TRICK = 'Three-quarters of the pot: half the pot, then half of that again.';
/** The app's own tip for live play, marked as such. */
export const CHIPS_TIP = 'With real chips, about three-quarters is fine. (The app\'s tip, not the book\'s.)';

// ---- Showdown value (p.265)

/** The book's three examples, each also dealt as an item of its own. */
export const SHOWDOWN_BOOK = [
  { id: 'qj', hero: ['Qs', 'Js'], board: ['Kh', 'Jd', '3c', '9s', '2h'], what: 'Second pair' },
  { id: 'a3', hero: ['Ac', '3c'], board: ['Ad', '7s', '9c', 'Tc', '6s'], what: 'Top pair, three kicker' },
  { id: '88', hero: ['8d', '8s'], board: ['Jc', '7d', '4s', '9h', '3h'], what: 'Eights, with two cards above them' },
];
/** On the river the four kinds become three. */
export const RIVER_KINDS = [
  { id: 'strong', name: 'Strong', does: 'bet it for value' },
  { id: 'sdv', name: 'Showdown value', does: 'check it down, catch a bluff against an aggressive player, and do not turn it into a bluff' },
  { id: 'none', name: 'Nothing', does: 'give up, or bluff when nobody wants the pot' },
];
export const riverKindOf = (id) => RIVER_KINDS.find((k) => k.id === id);
export const RIVER_RULES = [
  ['Strong', 'The strong hands of the flop: top pair with a jack kicker or better, an overpair, top two pair, a set, a straight'],
  ['Showdown value', 'Top pair with a ten kicker or lower, second pair, or a pocket pair with no more than two board cards above it'],
  ['Nothing', 'No pair: a draw that missed'],
];
export const SHOWDOWN_RULE = 'On the river, think about showdown value before you bet or fold.';

// ---- His range narrows (p.255 to 258)

export const ACTIONS = {
  weak: ['Limp', 'Call'],
  strong: ['Bet', 'Raise', 'Re-raise'],
};
/** Strongest first (p.255). */
export const ACTION_ORDER = ['3-bet', 'Open', 'Cold call'];
export const CHECK_RAISE = {
  dry: 'On a dry board a check/raise shows strength.',
  wet: 'On a wet board it is polarized: very strong, or a draw.',
};
export const FUNNEL_RULE = 'Start from his pre-flop range; cut it with every action.';

/**
 * The book's example hand (p.256 to 258), told through the raiser's range. He
 * is a TAG under the gun; MP calls every street until the river. Each range is
 * the book's. `pct` is the share of all hands the book gives, shown small in
 * the picture and never drilled. On the flop the book keeps one ace-ten: the
 * ace and ten of spades (`one`).
 */
export const FUNNEL = {
  board: ['Qs', 'Th', '4s', '2d', '7d'],
  streets: [
    { id: 'pre', name: 'Before the flop', cards: 0, range: ['66+', 'ATs+', 'KJs+', 'JTs', 'AJo+', 'KQo'], pct: 9.8, said: 'His opening range under the gun' },
    { id: 'flop', name: 'The flop', cards: 3, range: ['QQ+', 'TT', 'AJs+', 'KJs+', 'AJo+', 'KQo'], one: { hand: 'ATs', cards: 'A♠T♠' }, pct: 7.01, said: 'Sets, overpairs, top pair and draws' },
    { id: 'turn', name: 'The turn', cards: 4, range: ['QQ+', 'TT', 'AQs', 'KQs', 'AQo', 'KQo'], pct: 4.22, said: 'Say he rarely bluffs twice: strong hands only' },
    { id: 'river', name: 'The river', cards: 5, range: ['QQ+', 'TT', 'AQs', 'AQo'], pct: 3.02, said: 'He checks back some weaker queens' },
  ],
};

// ---- Bluffing (p.261 to 263)

export const BLUFF_RULE = 'Elastic: bluff bigger. Inelastic: bluff smaller.';
export const BLUFF_SUM = 'Your bet ÷ (your bet + the pot): risk ÷ (risk + reward), as for a steal.';

/** The book's two examples (p.261 to 262): a 50bb pot, three bluffs, and how often each gets a fold. */
export const BLUFF_EV = {
  pot: 50,
  elastic: [
    { size: 'half', bet: 25, fold: 40, ev: 5 },
    { size: 'threequarters', bet: 37.5, fold: 60, ev: 15 },
    { size: 'pot', bet: 50, fold: 80, ev: 30 },
  ],
  inelastic: [
    { size: 'half', bet: 25, fold: 50, ev: 12.5 },
    { size: 'threequarters', bet: 37.5, fold: 50, ev: 6.25 },
    { size: 'pot', bet: 50, fold: 50, ev: 0 },
  ],
};

/**
 * Who folds (p.263). The types are the app's reads (js/opponents.js); this is
 * the one list of who folds after the flop. The book's loose, passive
 * fit-or-fold player is no read of the app's: he is described in words, with no tag.
 */
export const FOLD_EQUITY = {
  decent: { label: 'Decent fold equity', types: ['nit', 'weaktight'] },
  less: { label: 'Less fold equity', types: ['tag', 'lag', 'station', 'maniac'] },
};
export const FIT_OR_FOLD = { id: 'fitfold', text: 'Plays many hands and rarely raises, but folds when the flop misses him', fold: 'decent' };

// ---- How deep (p.263 to 265)

export const POT_TYPES = [
  ['Ranges', 'Weaker', 'Stronger'],
  ['The pot', 'Smaller', 'Larger'],
  ['Commit with a strong hand?', 'Not always', 'Often'],
];
/** The book's three examples: the same pot of 18, three stacks. */
export const SPR_EXAMPLES = [
  { stack: 20, pot: 18, spr: 1.11 },
  { stack: 80, pot: 18, spr: 4.44 },
  { stack: 175, pot: 18, spr: 9.72 },
];
/**
 * The bands, as the book prints them: 2 or less, 3 to 6, 7 or more. The gaps
 * (from 2 to 3, and from 6 to 7) are left as printed: no SPR in them
 * is ever dealt.
 */
export const SPR_BANDS = [
  { id: 'low', name: 'Low', range: '2 or less', max: 2, commit: 'An overpair, top pair, bottom two pair and up' },
  { id: 'medium', name: 'Medium', range: '3 to 6', min: 3, max: 6, commit: 'Top two pair, sets, flushes and straights that are not the nuts' },
  { id: 'high', name: 'High', range: '7 or more', min: 7, commit: 'Sets and the nuts' },
];
export const bandOf = (id) => SPR_BANDS.find((b) => b.id === id);
export const SPR_PRINCIPLE = 'The lower the SPR, the weaker the hand people tend to commit with.';
export const SPR_AT_100 = [
  ['Single-raised pot', 'Usually more than 10 on the flop: commit only with the nuts or very strong hands'],
  ['3-bet pot', 'Usually 4 or less: you often commit with top pair and a good kicker, an overpair or better'],
];
export const SPR_TRICK = 'How many pots are behind you? 2 or less: top pair is enough. 7 or more: a set or the nuts.';

// ---- The cheat sheet

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const noDot = (s) => s.replace(/\.$/, '');

/** Who gives you fold equity, in the words of the lesson and the sheet. */
export const WHO_FOLDS = {
  decent: 'Nit, weak-tight, a loose, passive player who folds when the flop misses him, and anyone you have seen fold to a lot of c-bets',
  less: 'TAG, LAG, calling station, maniac',
};

/** In the order of the chapter's path. `hug`: every value is short, so the labels get the room. */
export const CHEAT = [
  {
    title: 'On every flop, before you decide',
    rows: [
      ['Who raised last before the flop?', 'He is the aggressor. Everyone who called is a caller'],
      ['Wet or dry?', noDot(TEXTURE_RULE)],
      ['What kind of hand?', 'Strong value, medium, drawing or weak'],
    ],
  },
  { title: 'Your options', rows: ROLES.map((r) => [r.who, r.options]) },
  {
    title: 'Wet or dry',
    rows: [
      ['Wet', `${cap(WET_WORDS)} (Q♠7♠2♠, J♣T♦9♥, Q♥J♥T♥)`],
      ['Dry', `${cap(DRY_WORDS)} (K♥8♦2♣, Q♥7♦3♣, or paired: K♣5♠5♦)`],
      ['On a wet board', noDot(TEXTURE_PLAY.wet)],
      ['On a dry board', noDot(TEXTURE_PLAY.dry)],
      ['The turn and river', noDot(TURN_RULE)],
    ],
  },
  {
    title: 'Four kinds of hand',
    rows: [
      ...KIND_RULES.map(([k, v], i) => [k, `${v}. Usually: ${KINDS[i].does}`]),
      ['Wet or dry', noDot(HAND_RULE)],
    ],
  },
  {
    title: 'Bet three-quarters',
    rows: [
      ['Value and semi-bluffs', 'Three-quarters of the pot'],
      ['The trick', noDot(VALUE_TRICK.split(': ')[1])],
      ...SIZES.map((s) => [`You bet ${s.words}`, `He gets ${s.price}%${s.printed ? ` (the book prints ${s.printed}%)` : ''}`]),
      ['Why three-quarters', 'A value bet is as big as he will still call, and most players call it as often as a small bet. It also prices out every draw short of 15 outs'],
    ],
  },
  { title: 'His draws: his chance on the next card', hug: true, rows: HIS_DRAWS.map((d) => [`${d.name}, ${d.outs} outs`, `${d.pct}%`]) },
  {
    title: 'On the river',
    rows: RIVER_RULES.map(([k, v], i) => [k, `${v}. Usually: ${RIVER_KINDS[i].does}`]),
  },
  {
    title: 'His range',
    rows: [
      ['How strong is your hand?', 'It depends on what he holds'],
      ['Weak actions', ACTIONS.weak.join(', ')],
      ['Strong actions', ACTIONS.strong.join(', ')],
      ['Strongest first', ACTION_ORDER.join(', then ')],
      ['A check/raise', 'Dry board: strength. Wet board: polarized, very strong or a draw'],
      ['The funnel', noDot(FUNNEL_RULE)],
    ],
  },
  {
    title: 'Bluffing',
    rows: [
      ['How often it must work', noDot(BLUFF_SUM)],
      ...SIZES.filter((s) => s.breakEven).map((s) => [`You bluff ${s.words}`, `${s.breakEven}%`]),
      [FOLD_EQUITY.decent.label, WHO_FOLDS.decent],
      [FOLD_EQUITY.less.label, WHO_FOLDS.less],
      ['Elastic or inelastic', noDot(BLUFF_RULE)],
    ],
  },
  {
    title: 'How deep: the SPR',
    rows: [
      ['SPR', 'The effective stack ÷ the pot'],
      ...SPR_BANDS.map((b) => [`${b.name}: ${b.range}`, `Commit with ${b.commit.charAt(0).toLowerCase()}${b.commit.slice(1)}`]),
      ...SPR_AT_100,
    ],
  },
];

export const TRICKS = [
  'Three into four: a three-quarters bet gives him 3 in 10 (30%), and as a bluff must work 3 times in 7 (43%).',
  'Three suits and spread out, like K-8-2 or Q-7-3: dry.',
  'How many pots are behind you? That is the SPR. Low is 2 or less, high is 7 or more.',
  'Who raised last? Ask it before anything else.',
];

// ---- Quick facts

/** Flops for "Which flop is dry?": one dry flop and three wet ones are drawn each time (test/flop.test.mjs checks each). */
export const DRY_FLOPS = ['K♥ 8♦ 2♣', 'Q♥ 7♦ 3♣', 'J♠ 6♦ 2♥', 'A♣ T♦ 5♠', 'K♣ 5♠ 5♦', 'Q♠ 8♥ 3♦', 'A♦ 9♣ 5♥', 'K♠ 7♥ 3♣'];
export const WET_FLOPS = ['Q♠ 7♠ 2♠', 'J♣ T♦ 9♥', 'Q♥ J♥ T♥', 'K♥ 8♥ 2♣', 'Q♦ T♣ 8♥', '9♠ 6♥ 5♣', '8♣ 7♦ 4♠', 'A♠ 6♠ 3♦'];

export const FACTS = [
  { id: 'aggressor', q: 'Who is the pre-flop aggressor?', a: 'The last player to raise before the flop', wrong: ['The first player to raise', 'The player in position', 'The player with the most chips'], why: 'You raised and he 3-bet: he raised last, so he is the aggressor.' },
  { id: 'donk', q: 'What is a donk bet?', a: 'A caller bets before the aggressor has acted', wrong: ['The aggressor bets on the flop', 'A bet on the river with nothing', 'A raise of a c-bet'], why: 'The caller is out of position and leads before the aggressor can c-bet.' },
  { id: 'cbet-options', q: 'You are the aggressor and he checks to you. What are your options?', a: 'C-bet or check', wrong: ['Raise, call or fold', 'Donk bet or check', 'Fold, call or raise'], why: 'Nobody has bet, so you bet or you check.' },
  { id: 'donk-options', q: 'You are the aggressor and he donk bets. What are your options?', a: 'Raise, call or fold', wrong: ['C-bet or check', 'Check or fold', 'Call only'], why: 'You face a bet: raise it, call it, or fold.' },
  { id: 'wet', q: 'What makes a board wet?', a: cap(WET_WORDS), wrong: ['A pair on the board', 'An ace on the board', 'Three cards above a ten'], why: 'Flush draws or straight draws are possible.' },
  { id: 'dry', q: 'Which flop is dry?', a: DRY_FLOPS[0], wrong: WET_FLOPS.slice(0, 3), from: { a: DRY_FLOPS, wrong: WET_FLOPS }, why: `Dry: ${DRY_WORDS}. Only backdoor draws, or a few gutshots.` },
  { id: 'backdoor', q: 'What is a backdoor draw?', a: 'A draw that needs both the turn and the river', wrong: ['A draw to the nuts', 'A draw with two ways to win', 'A draw he cannot see'], why: 'Two specific cards must come, one after the other.' },
  { id: 'good-kicker', q: 'From what card is a kicker good with top pair?', a: 'A jack', wrong: ['A ten', 'A queen', 'A king'], why: 'Both of the book\'s tables put ace-jack strong and ace-ten medium.' },
  { id: 'medium-play', q: 'Against a strong range, how do you usually play a medium-strength hand?', a: 'Get to showdown cheaply', wrong: ['Bet for value every time', 'Fold to any bet', 'Raise as a bluff'], why: 'It is behind many hands that play on. Against weak, loose callers it can bet for value.' },
  { id: 'weak-play', q: 'How do you usually play a weak hand?', a: 'Check, and fold to a bet', wrong: ['Call to see the turn', 'Bet for protection', 'Raise for value'], why: 'When nobody wants the pot, it can bluff.' },
  { id: 'price-34', q: 'You bet three-quarters of the pot. What price does he get?', a: '30%', wrong: ['25%', '33%', '43%'], why: '3 into 4: the pot after he calls is 4 + 3 + 3 = 10, and he pays 3. The book prints 30.3%.' },
  { id: 'price-12', q: 'You bet half the pot. What price does he get?', a: '25%', wrong: ['20%', '30%', '33%'], why: 'The pot is two of your bets, add two: 1 in 4.' },
  { id: 'value-size', q: 'How big is a value bet?', a: 'Three-quarters of the pot', wrong: ['Half the pot', 'The whole pot', 'A third of the pot'], why: 'As big as he will still call: it prices out his draws, and most players call it as often as a smaller bet.' },
  { id: 'monster', q: 'Which draws still have a good price against a three-quarters bet?', a: 'Only 15-out draws', wrong: ['Flush draws', 'Open-ended straight draws', 'Every draw'], why: 'A flush draw and open-ended, or two overcards and a flush draw: 31%. They are rare, and usually raise.' },
  { id: 'flush-draw', q: 'His flush draw: what is his chance on the next card?', a: '19%', wrong: ['17%', '25%', '36%'], why: '9 outs: 19.1% on the book\'s chart.' },
  { id: 'inelastic', q: 'An inelastic player calls...', a: 'With the same hands whatever the size', wrong: ['More against big bets', 'Less against big bets', 'Only with the nuts'], why: 'Most players you will meet are inelastic, so bet the bigger size for value.' },
  { id: 'be-12', q: 'You bluff half the pot. How often must it work?', a: '33%', wrong: ['25%', '43%', '50%'], why: '1 ÷ (1 + 2): one time in three.' },
  { id: 'be-34', q: 'You bluff three-quarters of the pot. How often must it work?', a: '43%', wrong: ['30%', '33%', '50%'], why: 'Bet 3 into 4: 3 ÷ 7.' },
  { id: 'be-1', q: 'You bluff the whole pot. How often must it work?', a: '50%', wrong: ['33%', '43%', '67%'], why: 'You risk the pot to win the pot: one time in two.' },
  { id: 'elastic', q: 'He is elastic. Which size do you bluff?', a: 'Bigger', wrong: ['Smaller', 'Half the pot always', 'No bluff at all'], why: 'He folds more to bigger bets. In the book\'s example the pot-sized bluff made 30bb, the half-pot one 5bb.' },
  { id: 'fe-station', q: 'Against a calling station, how much fold equity do you have?', a: 'Less', wrong: ['Decent', 'As much as against a Nit', 'More than against a weak-tight player'], why: 'TAGs, LAGs, stations and maniacs fold less.' },
  { id: 'fe-nit', q: 'Against a Nit, how much fold equity do you have?', a: 'Decent', wrong: ['Less', 'As little as against a station', 'Less than against a TAG'], why: 'Nits, weak-tight players and loose, passive players who fold when they miss.' },
  { id: 'showdown', q: 'What is a hand with showdown value?', a: 'Too weak to bet for value, too strong to bluff', wrong: ['A hand that always wins', 'A missed draw', 'The nuts'], why: 'It wins often enough when the hand is checked down.' },
  { id: 'catcher', q: 'What is a bluff catcher?', a: 'A hand that beats only bluffs', wrong: ['A hand that bluffs', 'A strong value hand', 'A draw'], why: 'Against an aggressive player it can call a river bet.' },
  { id: 'spr', q: 'What is the SPR?', a: 'The effective stack ÷ the pot', wrong: ['The pot ÷ your stack', 'Your bet ÷ the pot', 'His stack ÷ your stack'], why: 'How many pots you have behind.' },
  { id: 'spr-low', q: 'Low SPR (2 or less): what is the least you commit with?', a: 'Top pair', wrong: ['A set', 'The nuts', 'Top two pair'], why: 'An overpair, top pair, bottom two pair and up.' },
  { id: 'spr-high', q: 'High SPR (7 or more): what do you commit with?', a: 'Sets and the nuts', wrong: ['Top pair or better', 'Top two pair or better', 'Any made hand'], why: 'The deeper the stacks, the stronger the hand you need.' },
  { id: 'pot-3bet', q: 'A 3-bet pot, 100bb deep. What is the SPR on the flop?', a: 'Usually 4 or less', wrong: ['Usually more than 10', 'Usually 7 to 10', 'Always 1'], why: 'So you often commit with top pair and a good kicker, an overpair or better.' },
  { id: 'strong-action', q: 'Which shows the most strength before the flop?', a: 'A 3-bet', wrong: ['An open', 'A cold call', 'A limp'], why: 'A 3-bet, then an open, then a cold call.' },
  { id: 'funnel', q: 'What happens to his range as he acts?', a: 'It gets narrower, never wider', wrong: ['It gets wider', 'It stays the same', 'It resets each street'], why: 'Each action cuts it. Start from his pre-flop range.' },
  { id: 'checkraise-dry', q: 'He check/raises a dry flop. What does it usually say?', a: 'Strength', wrong: ['A draw', 'A bluff', 'Nothing'], why: 'On a dry board there are few draws to raise with.' },
  { id: 'checkraise-wet', q: 'He check/raises a wet flop. What does it usually say?', a: 'Very strong, or a draw', wrong: ['Strength only', 'A medium hand', 'A weak pair'], why: 'Polarized: very strong or a draw, with little in between.' },
  { id: 'utg-tight', q: 'Whose open is tighter?', a: 'Under the gun', wrong: ['The button', 'The cutoff', 'The small blind'], why: 'Under the gun opens about 1 hand in 10, the button 1 in 3.' },
];
