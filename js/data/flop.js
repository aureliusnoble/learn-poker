// Post-flop basics (book chapter 24, pages 245 to 266). One question runs
// through the chapter: what have I got, and what does it usually do? The four
// kinds of hand and their usual plays are the base; the board, the bet size,
// the river, the player and the stacks each adjust it.
//
// Everything here is the book's, in the app's own short words, with the page
// it comes from. The classifiers and the drills' deals are in js/flop.js;
// test/flop.test.mjs works each answer out again by other means. Amounts are
// plain chip counts, as in the maths chapter.
//
// Cards are two characters, rank then suit: 'Ah', '9s'. The book's own
// "micro stakes" is said here as "most players you will meet", and its HUD
// stats become the reads: this app is for live home games.
import { CHART } from './maths.js';

// ---- Who raised last (p.247 to 248)

/** The four situations the book gives, each with its options. */
export const ROLES = [
  ['You raised last, he checks', 'C-bet or check'],
  ['You raised last, he bets', 'Raise, call or fold'],
  ['He raised last, you act first', 'Donk bet or check'],
  ['He raised last and bets', 'Fold, call or raise'],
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
/** The book's dry flop and the turn that changes it (p.251). */
export const TURN_BOOK = { flop: ['Qh', '7d', '3c'], turn: 'Jd' };
/**
 * The rule in the book's loose words, on every screen that states it. The
 * drills deal only clear flops (js/flop.js keeps the cut-offs); a rule with
 * rank counts in it is never printed.
 */
export const TEXTURE_RULE = 'Wet: flush draws or straight draws are possible. Dry: little or nothing to draw to.';
/** What each kind of board asks of you (p.250, 251, 254). */
export const TEXTURE_PLAY = {
  wet: 'Bet your good hands now, for value and for protection.',
  dry: 'No need to protect a good hand: get the most value from it.',
};

// ---- Four kinds of hand (p.251 to 254)

/**
 * The four kinds: one name each, what makes it, the play on its button, and
 * the play as the feedback says it after "Usually:".
 */
export const KINDS = [
  { id: 'strong', name: 'Strong', what: 'Top pair with a good kicker (a jack or better), or anything stronger', play: 'bet for value', usually: 'bet for value' },
  { id: 'medium', name: 'Medium', what: 'Top pair with a weaker kicker, a good second pair, or a big pocket pair under one higher card', play: 'get to showdown cheaply', usually: 'get to showdown cheaply, and fold if he keeps betting' },
  { id: 'draw', name: 'Draw', what: 'No pair yet, but one card from a flush or a straight', play: 'the price, or a semi-bluff', usually: 'play it by the price, or bet it as a semi-bluff' },
  { id: 'weak', name: 'Weak', what: 'Bottom pair, a small pocket pair, or nothing', play: 'check, fold to a bet', usually: 'check, and fold to a bet' },
];
export const kindOf = (id) => KINDS.find((k) => k.id === id);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * The book's two tables (p.254), as printed. `share` is the share of the pot
 * each kind wins when the four kinds play against each other to the river
 * (the four add up to 100).
 */
export const HAND_TABLES = [
  {
    flop: ['Ah', '9s', '7s'],
    name: 'A wet board',
    rows: [
      { kind: 'strong', hands: 'AA, 99, 77, AJ+, A9, A7, 97', share: 61.95 },
      { kind: 'medium', hands: 'KK-TT, AT, J9, T9s, 98s', share: 9.42 },
      { kind: 'draw', hands: 'JT, J8, T8, 86, K♠Q♠, Q♠J♠, K♠J♠, K♠T♠, Q♠T♠', share: 23.96 },
      { kind: 'weak', hands: '66-22, KTo+, QTo+', share: 4.68 },
    ],
  },
  {
    flop: ['Kh', '8d', '2c'],
    name: 'A dry board',
    rows: [
      { kind: 'strong', hands: 'KK+, 88, 22, AK, KJ+', share: 79.98 },
      { kind: 'medium', hands: 'QQ-99, A8, KT-K9, T8, 98', share: 12.17 },
      { kind: 'draw', hands: 'None', share: 0 },
      { kind: 'weak', hands: '77-33, AQ-AT, A2, QT+, JT, 42, 32', share: 7.85 },
    ],
  },
];
/** What wet or dry changes for a strong hand (p.254). */
export const BOARD_PLAY = {
  wet: 'On a wet board, bet it now.',
  dry: 'On a dry board there is no need to protect it: get the most value.',
};
/** The book's full house that is only medium (p.252). */
export const RELATIVE = { hero: ['7d', '7c'], board: ['Ah', 'Kd', 'Th', 'Td', 'Tc'] };

// ---- Bet three-quarters (p.258 to 260)

/**
 * The sizes the book compares, with the price each gives him (your bet ÷ the
 * pot after he calls) and, for a bluff, how often it must work (your bet ÷
 * (your bet + the pot)). The prices are as the book prints them.
 */
export const SIZES = [
  { id: 'half', words: 'half the pot', price: '25%', breakEven: 33 },
  { id: 'twothirds', words: 'two-thirds of the pot', price: '28.5%' },
  { id: 'threequarters', words: 'three-quarters of the pot', price: '30.3%', breakEven: 43 },
  { id: 'pot', words: 'the whole pot', price: '33.3%', breakEven: 50 },
];
/** The price of a three-quarter bet, as the lesson draws it: 3 in 10. */
export const PRICE_LINE = 30;

/** His draws (p.260): the book's table, with the chance on the next card read from the maths chapter's chart. */
const chartPct = (outs) => CHART.find((r) => r[0] === outs)[1];
export const HIS_DRAWS = [
  { name: 'Gutshot', outs: 4 },
  { name: 'Two overcards', outs: 6 },
  { name: 'Open-ended straight draw', outs: 8 },
  { name: 'Flush draw', outs: 9 },
  { name: 'Flush draw and gutshot', outs: 12 },
  { name: 'Flush draw and open-ended, or two overcards and a flush draw', short: 'The two 15-out draws', outs: 15 },
].map((d) => ({ ...d, pct: chartPct(d.outs) }));

export const VALUE_RULE = 'Bet three-quarters of the pot for value and for semi-bluffs.';
/** The app's own tip for live play, marked as such. */
export const CHIPS_TIP = 'With real chips, about three-quarters is fine. (The app\'s tip, not the book\'s.)';

// ---- On the river (p.265)

/** The book's three hands with showdown value, each also dealt as an item of its own. */
export const SHOWDOWN_BOOK = [
  { id: 'qj', hero: ['Qs', 'Js'], board: ['Kh', 'Jd', '3c', '9s', '2h'], what: 'Second pair' },
  { id: 'a3', hero: ['Ac', '3c'], board: ['Ad', '7s', '9c', 'Tc', '6s'], what: 'Top pair, but a three kicker' },
  { id: '88', hero: ['8d', '8s'], board: ['Jc', '7d', '4s', '9h', '3h'], what: 'Eights, with two bigger cards on the board' },
];
/** The book's own hedge is kept: such hands "usually" are not worth a bet. */
export const SHOWDOWN_WORDS = 'Usually too weak to bet for value, too strong to bluff';
export const SHOWDOWN_RULE = 'On the river, think about showdown value before you bet or fold.';

// ---- What can he have? (p.255 to 258)

/**
 * The book's example hand (p.256 to 258), told through the raiser's range. He
 * is a TAG under the gun; one player calls every street until the river. Each
 * range is the book's. `pct` is the share of all hands the book gives, shown
 * small in the picture and never asked. On the flop the book keeps one
 * ace-ten: the ace and ten of spades (`one`).
 */
export const FUNNEL = {
  board: ['Qs', 'Th', '4s', '2d', '7d'],
  streets: [
    { id: 'pre', name: 'Before', range: ['66+', 'ATs+', 'KJs+', 'JTs', 'AJo+', 'KQo'], pct: 9.8 },
    { id: 'flop', name: 'Flop', range: ['QQ+', 'TT', 'AJs+', 'KJs+', 'AJo+', 'KQo'], one: 'ATs', pct: 7.01 },
    { id: 'turn', name: 'Turn', range: ['QQ+', 'TT', 'AQs', 'KQs', 'AQo', 'KQo'], pct: 4.22 },
    { id: 'river', name: 'River', range: ['QQ+', 'TT', 'AQs', 'AQo'], pct: 3.02 },
  ],
};
export const FUNNEL_RULE = 'Start from his range before the flop. Every action cuts it. It never grows.';

// ---- Bluffing (p.246 to 247, 261 to 263)

/** Against a calling station (p.247). */
export const STATION = 'Against a calling station: bet good hands bigger for value, rarely bluff, and semi-bluff only with a very strong draw.';
/** Balanced play (p.247). */
export const BALANCE = 'Against a good, thinking player, mix it up: sometimes c-bet a draw or a weak hand, sometimes check a good one.';
export const BLUFF_RULE = 'If he folds more to big bets, bigger bluffs tend to pay more. If the size makes no difference to him, smaller ones do.';

/** The book's two examples (p.261 to 262): a pot of 50, three bluffs, and how often each gets a fold. */
export const BLUFF_EV = {
  pot: 50,
  more: [
    { size: 'half', bet: 25, fold: 40, ev: 5 },
    { size: 'threequarters', bet: 37.5, fold: 60, ev: 15 },
    { size: 'pot', bet: 50, fold: 80, ev: 30 },
  ],
  same: [
    { size: 'half', bet: 25, fold: 50, ev: 12.5 },
    { size: 'threequarters', bet: 37.5, fold: 50, ev: 6.25 },
    { size: 'pot', bet: 50, fold: 50, ev: 0 },
  ],
};

/**
 * Who folds (p.263). The types are the app's reads (js/opponents.js). The
 * book's loose, passive fit-or-fold player is no read of the app's: he is
 * described in words, with no tag.
 */
export const WHO_FOLDS = {
  often: { label: 'Fairly often', types: ['nit', 'weaktight'], short: 'A Nit, a weak-tight player, anyone who gives up when he misses', who: 'A Nit, a weak-tight player, a loose player who gives up when the flop misses him, anyone you have seen fold to c-bets' },
  less: { label: 'Less often', types: ['tag', 'lag', 'station', 'maniac'], who: 'A TAG, a LAG, a calling station, a maniac' },
};
export const FIT_OR_FOLD = { id: 'fitfold', text: 'Plays many hands and rarely raises, but folds when the flop misses him', fold: 'often' };

// ---- Worth your whole stack? (p.263 to 265)

/** The book's three examples: the same pot of 18, three stacks. */
export const SPR_EXAMPLES = [
  { stack: 20, pot: 18, spr: 1.11 },
  { stack: 80, pot: 18, spr: 4.44 },
  { stack: 175, pot: 18, spr: 9.72 },
];
/**
 * The book's table (p.265), by its counts: 2 or fewer, 3 to 6, 7 or more. It
 * is a guide to what people tend to commit with; the drill deals only its two
 * clear ends.
 */
export const SPR_BANDS = [
  { id: 'low', range: '2 or fewer', commit: 'Top pair, an overpair, bottom two pair and up' },
  { id: 'medium', range: '3 to 6', commit: 'Top two pair, a set, a straight or flush that is not the nuts' },
  { id: 'high', range: '7 or more', commit: 'A set, or the nuts' },
];
export const POT_TYPES = [
  ['Single-raised pot', 'Weaker ranges, a smaller pot. From 100bb stacks, usually more than 10 pots behind on the flop: commit only with the nuts or a very strong hand'],
  ['3-bet pot', 'Stronger ranges, a bigger pot. From 100bb stacks, usually 4 pots or fewer behind: you often commit with top pair and a good kicker, an overpair or better'],
];

// ---- The cheat sheet

const noDot = (s) => s.replace(/\.$/, '');
const sign = (c) => `${c[0]}${{ s: '♠', h: '♥', d: '♦', c: '♣' }[c[1]]}`;
const pct = (n) => `${n}%`;
const sizeOf = (id) => SIZES.find((s) => s.id === id);
const evSum = (x) => `${x.fold / 100} × ${BLUFF_EV.pot} − ${Math.round(100 - x.fold) / 100} × ${x.bet} = ${x.ev}`;

/**
 * The sheet in three layers. `base`: the four kinds and what adjusts them, on
 * the first screen. `lookup`: lists to look up. `folded`: the book's tables
 * and its own words, each behind a tap.
 */
export const CHEAT = {
  base: [
    {
      title: 'The base: your hand, and its usual play',
      rows: [
        ...KINDS.map((k) => [k.name, `${k.what}. Usually: ${k.usually}`]),
        ['Wet board', `Flush draws or straight draws are possible. ${noDot(TEXTURE_PLAY.wet)}`],
        ['Dry board', `Little or nothing to draw to. ${noDot(TEXTURE_PLAY.dry)}`],
        ['How much', 'Three-quarters of the pot: half, then half of that again'],
        ['On the river', `${SHOWDOWN_WORDS}: check it down`],
      ],
    },
  ],
  lookup: [
    {
      title: 'To look up: your options',
      rows: ROLES,
    },
    {
      title: 'Will a bluff work?',
      rows: [
        [`He folds ${WHO_FOLDS.often.label.toLowerCase()}`, WHO_FOLDS.often.short],
        [`He folds ${WHO_FOLDS.less.label.toLowerCase()}`, WHO_FOLDS.less.who],
        ['It must work', `${sizeOf('half').breakEven}% of the time for half the pot, ${sizeOf('threequarters').breakEven}% for three-quarters, ${sizeOf('pot').breakEven}% for the whole pot`],
        ['How big', noDot(BLUFF_RULE)],
      ],
    },
    {
      title: 'Worth your whole stack? Pots behind',
      rows: SPR_BANDS.map((b) => [b.range, b.commit]),
    },
  ],
  folded: [
    {
      title: 'The two example flops',
      blocks: HAND_TABLES.map((t) => ({
        title: `${t.flop.map(sign).join(' ')}: ${t.name.toLowerCase()}`,
        rows: t.rows.map((r) => [kindOf(r.kind).name, `${r.hands}. Wins ${r.share}% of the pot by the river`]),
      })),
    },
    {
      title: 'More on the four kinds',
      blocks: [
        {
          title: 'What else the book says of each',
          rows: [
            ['Strong', 'Some are worth one bet for value, others several, to play for stacks. Anything from top pair with a good kicker up'],
            ['Medium', 'Kings on an ace-high flop, a good second pair. Can sometimes bet for value against weaker players who call with a lot. You are fairly sure it is behind much of what he can hold'],
            ['Draw', 'A semi-bluff, or check, call or fold by the price and the implied odds: it depends on the spot and on how strong the draw is'],
            ['Weak', 'When nobody is fighting for the pot, it can bluff'],
            ['On a wet board', 'Strong and medium hands are much easier to beat. Bet strong hands at once, and protect medium hands with a bet of the right size'],
            ['A full house can be medium', `${RELATIVE.hero.map(sign).join(' ')} on ${RELATIVE.board.map(sign).join(' ')} in a 3-bet pot: several bigger full houses are possible`],
            ['On the river', noDot(SHOWDOWN_RULE.replace('On the river, t', 'T'))],
          ],
        },
      ],
    },
    {
      title: 'Draws and prices',
      blocks: [
        { title: 'The price your bet gives him', hug: true, rows: SIZES.map((s) => [`You bet ${s.words}`, s.price]) },
        { title: 'His chance on the next card', hug: true, rows: HIS_DRAWS.map((d) => [`${d.name}, ${d.outs} outs`, pct(d.pct)]) },
        {
          title: 'Why three-quarters',
          rows: [
            ['A bet has three goals', 'Get the most value from made hands. Make draws pay to see the next card. Bluff as cheaply as still gets the folds'],
            ['The 15-out draws', 'They alone beat the price. They are rare, and most players raise with them: do not size your bet for them'],
          ],
        },
      ],
    },
    {
      title: 'His range',
      blocks: [
        {
          title: 'What can he have?',
          rows: [
            ['Your hand', 'Only as strong as what he holds lets it be'],
            ['Before the flop', 'A 3-bet shows more strength than an open, an open more than a call. Under the gun is tighter than the button, a Nit tighter than a LAG'],
            ['A check/raise', 'Dry board: strength. Wet board: very strong, or a draw'],
            ['Street by street', noDot(FUNNEL_RULE)],
          ],
        },
      ],
    },
    {
      title: 'More on bluffing',
      blocks: [
        {
          title: 'The plan',
          rows: [
            [`Folds ${WHO_FOLDS.often.label.toLowerCase()}`, WHO_FOLDS.often.who],
            ['A small bluff', 'Must work less often, but may get called more'],
            ['A calling station', noDot(STATION.replace('Against a calling station: b', 'B'))],
            ['A good, thinking player', `${noDot(BALANCE.replace('Against a good, thinking player, m', 'M'))}: play balanced. Everyone else: play to their mistakes`],
          ],
        },
        { title: 'A pot of 50. He folds more to bigger bets', rows: BLUFF_EV.more.map((x) => [`${cap(sizeOf(x.size).words)}: he folds ${x.fold}%`, evSum(x)]) },
        { title: 'He folds half the time at every size', rows: BLUFF_EV.same.map((x) => [cap(sizeOf(x.size).words), evSum(x)]) },
      ],
    },
    {
      title: 'More on pots behind',
      blocks: [
        {
          title: 'The stacks, and the kind of pot',
          rows: [
            ['Pots behind', 'The smaller of your stack and his, counted in pots. The book calls it the SPR, the stack-to-pot ratio'],
            ['Risk against reward', 'You risk that stack to win the pot: little when few pots are behind, a lot when many are'],
            ...POT_TYPES,
          ],
        },
      ],
    },
    {
      title: 'The book\'s words',
      blocks: [
        {
          title: 'What the lessons say in plain words',
          rows: [
            ['Aggressor', 'Whoever raised last before the flop. Every raise you have learned makes you the aggressor, unless someone raises after you'],
            ['Combo draw', 'A hand with more than one way to improve: two draws, or a pair and a draw'],
            ['Fast-play', 'Bet and raise a strong hand now, not later'],
            ['Inelastic, elastic', 'Inelastic: calls the same hands whatever the size. Elastic: calls less when the bet is bigger'],
            ['Fold equity', 'How often he folds to your bet'],
            ['Exploit', 'Play to a mistake he makes'],
            ['Polarized', 'Very strong, or a draw: little in between'],
            ['Bluff catcher', 'A hand that beats only his bluffs'],
            ['Effective stack', 'The smaller of your stack and his'],
            ['Semi-wet', 'A dry flop a turn made wetter: Q♥ 7♦ 3♣, then the J♦'],
            ['Hand reading', 'Not guessing his two cards: narrowing his range with each thing he does'],
          ],
        },
        {
          title: 'More on the board',
          rows: [
            ['Texture', 'Three things: the suits, how close the cards are, and whether high cards are out'],
            ['The low end', 'You usually do not want the low end of a straight draw when higher straights are possible'],
            ['A wet flop changes too', 'Q♦ T♦ 8♥, then the 4♥: no draw gets there, but K♥J♥ and A♥9♥ had a straight draw and now have a flush draw too'],
            ['Backdoor draw', 'A draw that needs both the turn and the river'],
          ],
        },
      ],
    },
  ],
};

// ---- Quick facts
//
// The meanings of the words that keep their names, and the chapter's few
// one-line rules. No sums, and nothing a drill already asks.

export const FACTS = [
  { id: 'aggressor', q: 'Who is the aggressor?', a: 'The last player to raise before the flop', wrong: ['The first player to raise', 'The player in position', 'The player with the most chips'], why: 'You raised and he 3-bet: he raised last, so he is the aggressor.' },
  { id: 'cbet', q: 'What is a c-bet?', a: 'A bet by the aggressor, carrying on from his raise', wrong: ['A caller bets before the aggressor', 'A bet as big as the pot', 'A raise after a check'], why: 'A continuation bet: he carries on from his raise before the flop.' },
  { id: 'donk', q: 'What is a donk bet?', a: 'A caller bets before the aggressor has acted', wrong: ['The aggressor bets the flop', 'A bet on the river with nothing', 'A raise of a c-bet'], why: 'The caller acts first and bets before the aggressor can c-bet.' },
  { id: 'checkraise', q: 'What is a check/raise?', a: 'A raise after you checked', wrong: ['A raise before the flop', 'A check after you raised', 'A bet into the aggressor'], why: 'You check, he bets, and you raise.' },
  { id: 'protection', q: 'What is a bet for protection?', a: 'A bet that makes draws pay to see the next card', wrong: ['A bet that hides your hand', 'A small bet to see where you stand', 'A bet with a draw'], why: 'Without the bet, a draw sees the next card for nothing.' },
  { id: 'backdoor', q: 'What is a backdoor draw?', a: 'A draw that needs both the turn and the river', wrong: ['A draw to the nuts', 'A draw with two ways to win', 'A draw he cannot see'], why: 'Two cards must come, one after the other.' },
  { id: 'semibluff', q: 'What is a semi-bluff?', a: 'A bet with a draw', wrong: ['A small bluff', 'A bluff on the river', 'A bet with a medium hand'], why: 'He may fold, and if he calls you can still hit.' },
  { id: 'showdown', q: 'What is a hand with showdown value?', a: 'Too weak to bet for value, too strong to bluff', wrong: ['A hand that always wins', 'A missed draw', 'The nuts'], why: 'It wins often enough when the hand is checked down.' },
  { id: 'range-narrows', q: 'What happens to his range as he acts?', a: 'It gets narrower, never wider', wrong: ['It gets wider', 'It stays the same', 'It starts again on each card'], why: 'Start from his range before the flop. Every action cuts it.' },
  { id: 'commit', q: 'What is it to commit?', a: 'To play for your whole stack', wrong: ['To call one bet', 'To bet the flop', 'To show your cards'], why: 'You are ready to put all your chips in.' },
  { id: 'spr', q: 'What does the SPR count?', a: 'How many pots the smaller stack is', wrong: ['How many bets are in the pot', 'How many players are left', 'How many outs you have'], why: 'The stack-to-pot ratio: the smaller stack, yours or his, against the pot.' },
  { id: 'nuts', q: 'What is the nuts?', a: 'The best hand possible on this board', wrong: ['Any flush', 'Top pair with an ace', 'A hand that cannot improve'], why: 'Nothing on this board can beat it.' },
];
