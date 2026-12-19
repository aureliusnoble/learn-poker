// 3-betting, facing a 3-bet, and 4-betting.
//
// The value range by raiser is kept in one place: VALUE_BY_OPENER in squeeze.js.
// Every range this chapter quotes (lesson, cheat sheet, drill, spot, fact) is
// written from it by the helpers below, so no two screens can disagree.
// The four charts are transcribed exactly. Lessons are the core points in short
// form, not the source's text. Every spot follows from a rule the source states;
// the two places where the app adds a rule of thumb of its own say so.
import { VALUE_BY_OPENER } from './squeeze.js';
import { LADDER_CARD, SIZES_CARD, POSITION_RULE } from './cards.js';


// ---- Ranges as text

/**
 * A range the way people write it. A suited and an offsuit token for the same
 * hands merge: ['JJ+', 'AQs+', 'AQo+', 'AJs'] reads 'JJ+, AQ+, AJs'.
 */
export function rangeText(tokens) {
  const out = [];
  for (const token of tokens) {
    const m = /^(\w\w)([so])(\+?)$/.exec(token);
    const twin = m ? `${m[1]}${m[2] === 's' ? 'o' : 's'}${m[3]}` : null;
    const text = twin && tokens.includes(twin) ? `${m[1]}${m[3]}` : token;
    if (!out.includes(text)) out.push(text);
  }
  return out.join(', ');
}

/** Keeps a range such as A5s-A2s on one line: no break after its hyphen. */
export const unbroken = (text) => String(text).replace(/-/g, '-\u2060');

const BY_RAISER = Object.fromEntries(VALUE_BY_OPENER.map((v) => [v.id, v]));
export const RAISERS = VALUE_BY_OPENER.map((v) => v.id);

/** The hands always 3-bet for value against a raise from this seat: 'QQ+, AKs'. */
export const valueText = (seat) => rangeText(BY_RAISER[seat].default);
/** The same table with seats that share a range on one line: UTG, MP, CO or BTN. */
export const VALUE_GROUPS = VALUE_BY_OPENER.reduce((groups, v) => {
  const key = `${v.default}|${v.optional}`;
  const same = groups.find((g) => g.key === key);
  if (same) same.seats.push(v.id);
  else groups.push({ key, seats: [v.id], default: v.default, optional: v.optional });
  return groups;
}, []);

/** [['UTG raises', 'KK+, AKs'], ['MP raises', 'QQ+, AKs'], ['CO or BTN raises', 'JJ+, AQ+, AJs']] */
export const VALUE_ROWS = VALUE_GROUPS.map((g) => [`${g.seats.join(' or ')} raises`, rangeText(g.default)]);

// ---- Bluffs and optional 3-bets

/** Where 3-bet bluffs come from: the book's chart of candidates, by kind. */
export const BLUFFS = [
  { id: 'aces', name: 'Small suited aces', one: 'a small suited ace', tokens: ['A5s-A2s'] },
  { id: 'connectors', name: 'Suited connectors', one: 'a suited connector', tokens: ['T9s-65s'] },
  { id: 'pairs', name: 'Small pairs', one: 'a small pair', tokens: ['55-22'] },
];
export const BLUFF_TOKENS = BLUFFS.flatMap((b) => b.tokens);

/**
 * Hands added to the value range against a raiser who opens many hands.
 * `chart` is what the book's merged chart shades. `named` are hands its text
 * names as merged 3-bets without shading them.
 */
export const MERGED = { chart: ['ATs-A9s', 'KTs+', 'QTs+', 'AJo', 'KQo'], named: ['99', 'AJs'] };

/**
 * The optional 3-bets: just outside the value range, 3-bet for value only
 * against a raiser who opens many hands. Against UTG and MP they are the
 * table's own optional column. Against the cutoff and button they are that
 * column plus the hands of the book's merged chart and text (TT sits between
 * 99 and JJ, so it is one too). One name and one list for both.
 */
export const OPTIONAL_LATE = ['TT', '99', 'ATs-A9s', 'KTs+', 'QTs+', 'AJo', 'KQo'];
export const optionalTokens = (seat) => (['CO', 'BTN'].includes(seat) ? OPTIONAL_LATE : BY_RAISER[seat].optional);
export const optionalText = (seat) => rangeText(optionalTokens(seat));
/** [['UTG raises', 'QQ, AKo'], ['MP raises', 'JJ, AK, AQs'], ['CO or BTN raises', 'TT, 99, ...']] */
export const OPTIONAL_ROWS = VALUE_GROUPS.map((g) => [`${g.seats.join(' or ')} raises`, unbroken(optionalText(g.seats[0]))]);

// ---- The book's four charts
//
// Two of them are examples of a shape, not the answer to a situation: the
// "general" value range and the polarized range. They are kept here as printed
// and are not shown or drilled, because they give different value ranges from
// the table by raiser, which is what the chapter teaches.

export const CHARTS = [
  {
    id: 'depolarized',
    name: 'Value',
    title: 'Value 3-bets (general example)',
    blurb: 'Strong hands only. Narrow it against an early-seat raise and widen it against a late one.',
    example: true,
    categories: [{ id: 'value', label: 'Value 3-bet', tokens: ['JJ+', 'AQs+', 'AKo'] }],
  },
  {
    id: 'polarized',
    name: 'Polarized',
    title: 'Polarized example',
    blurb: 'Strong hands plus a few bluffs, with nothing in between. The middle hands just call.',
    example: true,
    categories: [
      { id: 'value', label: 'Value 3-bet', tokens: ['TT+', 'AJs+', 'AQo+'] },
      { id: 'bluff', label: 'Bluff 3-bet', tokens: ['44-22', 'A4s-A2s', '87s', '76s'] },
    ],
  },
  {
    id: 'bluffs',
    name: 'Bluffs',
    title: '3-bet bluff candidates',
    blurb: 'Hands to bluff with, and only against a raiser you have seen fold to 3-bets.',
    categories: [{ id: 'bluff', label: 'Bluff candidate', tokens: BLUFF_TOKENS }],
  },
  {
    id: 'merged',
    name: 'Merged',
    title: 'Merged example',
    blurb: 'Against someone who opens many hands, hands that would usually just call become value 3-bets.',
    // The source chart shades only the hands that get added.
    categories: [{ id: 'merged', label: 'Merged 3-bet', tokens: MERGED.chart }],
  },
];

// ---- Sizes

/** How big to make a 3-bet, as a multiple of the raise it answers. */
export const THREE_BET_SIZE = { inPosition: 3, outOfPosition: 3.5 };

export const FOUR_BET = {
  value: ['KK+'], // the core at the lowest stakes
  versusLoose: ['AKs', 'AKo', 'QQ', 'JJ'], // added against weaker, looser opponents
  sizeInPosition: [2, 2.2], // times the 3-bet
  sizeOutOfPosition: [2.2, 2.5],
  smallerOpen: [2, 2.5], // open size from CO and BTN against aggressive 3-bettors, down from 3bb
};

// ---- The reasoning in full (the cheat sheet folds these away at the bottom)

export const LESSONS = [
  {
    id: 'ladder',
    title: 'Counting the bets',
    points: [
      'The blinds count as the first bet. The first raise is the second. Raising the raiser is the third: a 3-bet.',
      'Raise again and it is a 4-bet. A raise over that is the 5th bet, and by then it is usually all-in.',
    ],
  },
  {
    id: 'value',
    title: 'Value 3-bets',
    points: [
      '3-bet your strongest hands to get more money in while you are ahead.',
      'A 3-bet is for value only when worse hands call it.',
    ],
  },
  {
    id: 'narrow',
    title: 'Fit the range to the raiser',
    points: [
      'The fewer hands a player raises, the stronger the hands that call your 3-bet, and the fewer of your hands are ahead of them.',
      `So the range follows the raiser's seat: ${VALUE_GROUPS.map((g) => `${rangeText(g.default)} against ${g.seats.join(' or ')}`).join('; ')}.`,
      'Each raiser also has a few optional 3-bets. 3-bet them only against a raiser who opens many hands.',
    ],
  },
  {
    id: 'size',
    title: 'How big',
    points: [
      '3-bet to 3 times their raise in position and 3.5 times out of position.',
      POSITION_RULE,
    ],
  },
  {
    id: 'merged',
    title: 'Optional 3-bets',
    points: [
      'Against a raiser who opens many hands, add the optional 3-bets to your value 3-bets: good hands you would normally just call, such as KQ suited, AJ offsuit and 99 against the cutoff. (The book calls these merged 3-bets.)',
      'You are still betting for value. Their range is weak enough that these hands are now ahead of the hands that call.',
    ],
  },
  {
    id: 'bluff',
    title: 'Bluff 3-bets',
    points: [
      'Use them rarely. A bluff wins when a better hand folds.',
      `Pick hands that can still make something when called: small suited aces (${BLUFFS[0].tokens}), suited connectors (${BLUFFS[1].tokens}), small pairs (${BLUFFS[2].tokens}).`,
      'A bluff needs an opponent who folds. At the lowest stakes most players call a lot, so bluff only against a raiser you have seen fold to 3-bets.',
    ],
  },
  {
    id: 'face3',
    title: 'When they 3-bet you',
    points: [
      'You can fold, call or 4-bet. First ask: do they 3-bet few hands, or a lot, bluffs included?',
      'Few hands, strong ones only: fold when your hand is behind their range, 4-bet for value when it is ahead. QJ suited is behind QQ+ and AKs. KK is ahead.',
      'A player who 3-bets a lot, bluffs included: play more hands. KQ and AJ become calls, and JJ becomes a value 4-bet.',
    ],
  },
  {
    id: 'adjust',
    title: 'When they keep 3-betting you',
    points: [
      'Open fewer, stronger hands first. It is the easiest fix: a stronger range has to fold less often.',
      'From the cutoff and button, open smaller than 3bb (the book says 2bb to 2.5bb, the app uses 2.5bb), so each raise risks less. Chapter 7 has the rule.',
      'Call and 4-bet with more hands against a player who 3-bets a lot, most of all when you have position.',
    ],
  },
  {
    id: '4bet',
    title: '4-betting at the lowest stakes',
    points: [
      '4-bet for value, not as a bluff. Players who 3-bet at the lowest stakes usually hold strong hands and will often put in their whole stack.',
      'Mainly KK+. Add AK, QQ and JJ against weaker, looser opponents.',
      'The test: will they put in more money with a worse hand?',
      'Size: 2.2 times their 3-bet in position, 2.5 times out of position. The book gives 2 to 2.2 and 2.2 to 2.5; this app takes the top of each.',
    ],
  },
  {
    id: 'face4',
    title: 'When they 4-bet you',
    points: [
      'If they 4-bet only KK+, which is very common at the lowest stakes, fold JJ and QQ unless stacks are deep.',
      'If they 4-bet with bluffs too, call or go all-in with JJ and QQ.',
      'The book does not choose between the two. As a rule of thumb of this app: call in position, go all-in out of position.',
    ],
  },
  {
    id: 'words',
    title: 'Two words the book uses',
    points: [
      ['Depolarized', 'A 3-betting range of strong hands only.'],
      ['Polarized', 'A 3-betting range of strong hands plus a few bluffs, with nothing in between. The hands in the middle just call.'],
    ],
  },
];

// ---- Practice spots
//
// Actions run in table order. Seats not listed before the hero have folded.
// `pass` is "Don't 3-bet": the spot decides only whether to 3-bet, and the
// feedback says that calling or folding instead is chapter 4.
// Opponents size their bets by the rule the chapter teaches: a 3-bet over a 3bb
// raise is 9bb from the button and 10.5bb from the blinds; a 4-bet is 2.5 times
// the 3-bet out of position and 2.2 times in position.

/** Shown under every spot whose answer is not to 3-bet. */
export const CALL_OR_FOLD = 'Whether to call or fold is chapter 4.';

/** The app's own default where the book allows a call or an all-in. */
export const FACING_4BET_DEFAULT = 'The book allows a call or an all-in. Rule of thumb for this app: call in position, go all-in out of position.';

const THREE_BET = ['pass', '3bet'];
const FACING_3BET = ['fold', 'call', '4bet'];
const FACING_4BET = ['fold', 'call', 'jam'];

const SPOT_LIST = [
  // ---- Choosing a 3-bet: the range follows the raiser's seat
  {
    id: 'tb-value-qq',
    lesson: 'narrow',
    title: 'An MP raise, no read',
    hero: { seat: 'BTN', hand: 'QQ' },
    action: [['MP', 'raise', 3]],
    options: THREE_BET,
    correct: ['3bet'],
    why: `Against an MP raise the value range is ${valueText('MP')}. QQ is the weakest pair in it.`,
  },
  {
    id: 'tb-value-jj-utg',
    lesson: 'narrow',
    title: 'A UTG raise, no read',
    hero: { seat: 'BTN', hand: 'JJ' },
    action: [['UTG', 'raise', 3]],
    options: THREE_BET,
    correct: ['pass'],
    why: `Against a UTG raise the value range is ${valueText('UTG')}. UTG raises few hands, and most of the ones that call a 3-bet are better than JJ.`,
  },
  {
    id: 'tb-value-jj-sb',
    lesson: 'narrow',
    title: 'A button raise, you in the small blind',
    hero: { seat: 'SB', hand: 'JJ' },
    action: [['BTN', 'raise', 3]],
    options: THREE_BET,
    correct: ['3bet'],
    why: `Against a button raise the value range is ${valueText('BTN')}. The button raises so many hands that JJ is well ahead of the ones that call.`,
  },
  {
    id: 'tb-value-ajs-bb',
    lesson: 'narrow',
    title: 'A cutoff raise, you in the big blind',
    hero: { seat: 'BB', hand: 'AJs' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['3bet'],
    why: `Against a cutoff raise the value range is ${valueText('CO')}. AJ suited is the weakest ace in it.`,
  },
  {
    id: 'tb-narrow-utg',
    lesson: 'narrow',
    title: 'A UTG raise, no read',
    hero: { seat: 'BTN', hand: 'AQo' },
    action: [['UTG', 'raise', 3]],
    options: THREE_BET,
    correct: ['pass'],
    why: `Against a UTG raise the value range narrows to ${valueText('UTG')}. UTG raises few hands, and the ones that call a 3-bet beat AQ offsuit.`,
  },
  {
    id: 'tb-narrow-co',
    lesson: 'narrow',
    title: 'A cutoff raise, no read',
    hero: { seat: 'BTN', hand: 'AQo' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['3bet'],
    why: `The cutoff raises far more hands than UTG, so the value range widens to ${valueText('CO')}. AQ offsuit is ahead of enough of the hands that call.`,
  },

  // ---- Value means worse hands call
  {
    id: 'tb-worse-kk',
    lesson: 'value',
    title: 'A raiser who calls 3-bets with worse',
    hero: { seat: 'BTN', hand: 'KK' },
    notes: { CO: 'Calls 3-bets with TT+ and AQ+' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['3bet'],
    why: 'Almost every hand that calls is worse than kings. When worse hands call, the 3-bet is for value.',
  },
  {
    id: 'tb-worse-jj',
    lesson: 'value',
    title: 'A raiser who calls only with better',
    hero: { seat: 'BTN', hand: 'JJ' },
    reads: { MP: 'nit' },
    notes: { MP: 'Folds a lot: calls a 3-bet only with QQ+ and AK' },
    action: [['MP', 'raise', 3]],
    options: THREE_BET,
    correct: ['pass'],
    why: 'Every hand that calls beats jacks or is about even with them, and every worse hand folds. A 3-bet is for value only when worse hands call it.',
  },
  {
    id: 'tb-worse-aqs',
    lesson: 'value',
    title: 'A raiser who calls with almost anything',
    hero: { seat: 'BTN', hand: 'AQs' },
    reads: { CO: 'rec' },
    notes: { CO: 'Calls a lot: any ace or pair calls a 3-bet' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['3bet'],
    why: 'This player calls with plenty of worse aces and small pairs, so AQ suited is well ahead of the hands that call. That makes it a value 3-bet.',
  },

  // ---- Merged 3-bets: the same hand against three raisers
  {
    id: 'tb-merged-kqs-wide',
    lesson: 'merged',
    title: 'A cutoff who opens many hands',
    hero: { seat: 'BTN', hand: 'KQs' },
    reads: { CO: 'lag' },
    notes: { CO: 'Opens many hands' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['3bet'],
    why: 'This cutoff opens many hands. Against a range that wide, KQ suited is ahead of enough of the hands that call to 3-bet for value. It is an optional 3-bet.',
  },
  {
    id: 'tb-merged-kqs-noread',
    lesson: 'merged',
    title: 'A cutoff raise, no read',
    hero: { seat: 'BTN', hand: 'KQs' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['pass'],
    why: `With no read, keep to the usual range against a cutoff raise: ${valueText('CO')}. KQ suited is an optional 3-bet: you add it only against a raiser who opens many hands.`,
  },
  {
    id: 'tb-merged-kqs-tight',
    lesson: 'merged',
    title: 'A cutoff who opens few hands',
    hero: { seat: 'BTN', hand: 'KQs' },
    reads: { CO: 'nit' },
    notes: { CO: 'Opens few hands' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['pass'],
    why: `Against a cutoff raise the value range is ${valueText('CO')}, and this cutoff opens fewer hands than most. KQ suited becomes a 3-bet only against a raiser who opens many hands.`,
  },
  {
    id: 'tb-merged-ajo-wide',
    lesson: 'merged',
    title: 'A cutoff who opens many hands',
    hero: { seat: 'BTN', hand: 'AJo' },
    reads: { CO: 'lag' },
    notes: { CO: 'Opens many hands' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['3bet'],
    why: 'AJ offsuit is an optional 3-bet: you add it against a raiser who opens many hands. It is ahead of enough of the hands that call.',
  },

  // ---- Bluffs: the right hand and the right opponent
  {
    id: 'tb-bluff-a4s-folder',
    lesson: 'bluff',
    title: 'A cutoff who folds a lot to 3-bets',
    hero: { seat: 'BTN', hand: 'A4s' },
    reads: { CO: 'tag' },
    notes: { CO: 'Folds a lot to 3-bets' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['3bet'],
    why: 'A4 suited is a hand to bluff with, and this raiser folds a lot to 3-bets. This is the spot a bluff 3-bet is for. Use it rarely.',
  },
  {
    id: 'tb-bluff-a4s-station',
    lesson: 'bluff',
    title: 'A cutoff who calls a lot',
    hero: { seat: 'BTN', hand: 'A4s' },
    reads: { CO: 'rec' },
    notes: { CO: 'Calls a lot: rarely folds to a 3-bet' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['pass'],
    why: 'A bluff only works if they fold, and this player does not. Against them, 3-bet for value only.',
  },
  {
    id: 'tb-bluff-76s-unknown',
    lesson: 'bluff',
    title: 'A cutoff raise, no read',
    hero: { seat: 'BTN', hand: '76s' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['pass'],
    why: '76 suited is a hand to bluff with, but you have not seen this player fold to a 3-bet, and at the lowest stakes many do not. Wait for a better target.',
  },
  {
    id: 'tb-bluff-k7o-folder',
    lesson: 'bluff',
    title: 'A cutoff who folds a lot to 3-bets',
    hero: { seat: 'BTN', hand: 'K7o' },
    reads: { CO: 'tag' },
    notes: { CO: 'Folds a lot to 3-bets' },
    action: [['CO', 'raise', 3]],
    options: THREE_BET,
    correct: ['pass'],
    why: 'The opponent is right for a bluff but the hand is not. Bluff with small suited aces, suited connectors and small pairs: hands that can still make something when called.',
  },

  // ---- Facing a 3-bet
  {
    id: 'f3-qjs-strong',
    lesson: 'face3',
    title: 'A 3-bet from a player who 3-bets few hands',
    hero: { seat: 'CO', hand: 'QJs' },
    reads: { BTN: 'nit' },
    notes: { BTN: '3-bets few hands: only QQ+ and AKs' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9]],
    options: FACING_3BET,
    correct: ['fold'],
    why: 'QJ suited is far behind QQ+ and AKs. Against strong hands only, a hand that is behind folds.',
  },
  {
    id: 'f3-kk-strong',
    lesson: 'face3',
    title: 'A 3-bet from a player who 3-bets few hands',
    hero: { seat: 'CO', hand: 'KK' },
    reads: { BTN: 'nit' },
    notes: { BTN: '3-bets few hands: only QQ+ and AKs' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9]],
    options: FACING_3BET,
    correct: ['4bet'],
    why: 'KK is ahead of QQ+ and AKs: only aces beat it. Against strong hands only, a hand that is ahead 4-bets for value.',
  },
  {
    id: 'f3-ajo-strong',
    lesson: 'face3',
    title: 'A 3-bet from a player who 3-bets few hands',
    hero: { seat: 'BTN', hand: 'AJo' },
    reads: { BB: 'nit' },
    notes: { BB: '3-bets few hands: only QQ+ and AKs' },
    action: [['BTN', 'raise', 3], ['BB', 'raise', 10.5]],
    options: FACING_3BET,
    correct: ['fold'],
    why: 'AJ offsuit loses to every hand this player 3-bets. Position does not rescue a hand that is this far behind. Fold.',
  },
  {
    id: 'f3-kqs-strong',
    lesson: 'face3',
    title: 'A 3-bet from a player who 3-bets few hands',
    hero: { seat: 'CO', hand: 'KQs' },
    reads: { BB: 'nit' },
    notes: { BB: '3-bets few hands: only QQ+ and AKs' },
    action: [['CO', 'raise', 3], ['BB', 'raise', 10.5]],
    options: FACING_3BET,
    correct: ['fold'],
    why: 'Against QQ+ and AKs, KQ suited is far behind. It is a call only against a player who 3-bets a lot.',
  },
  {
    id: 'f3-kqs-aggro',
    lesson: 'face3',
    title: 'A 3-bet from a player who 3-bets a lot',
    hero: { seat: 'CO', hand: 'KQs' },
    reads: { BB: 'aggro3b' },
    notes: { BB: 'Raises a lot: 3-bets often, bluffs included' },
    action: [['CO', 'raise', 3], ['BB', 'raise', 10.5]],
    options: FACING_3BET,
    correct: ['call'],
    why: 'Their 3-bets include bluffs, so KQ suited wins often enough against the hands they 3-bet, and you have position. Call.',
  },
  {
    id: 'f3-kqo-aggro',
    lesson: 'face3',
    title: 'A 3-bet from a player who 3-bets a lot',
    hero: { seat: 'BTN', hand: 'KQo' },
    reads: { BB: 'aggro3b' },
    notes: { BB: 'Raises a lot: 3-bets often, bluffs included' },
    action: [['BTN', 'raise', 3], ['BB', 'raise', 10.5]],
    options: FACING_3BET,
    correct: ['call'],
    why: 'Against a player who 3-bets a lot, KQ becomes a call, most of all in position. It is not strong enough to 4-bet: worse hands would fold.',
  },
  {
    id: 'f3-ajs-aggro',
    lesson: 'face3',
    title: 'A 3-bet from a player who 3-bets a lot',
    hero: { seat: 'BTN', hand: 'AJs' },
    reads: { SB: 'aggro3b' },
    notes: { SB: 'Raises a lot: 3-bets often, bluffs included' },
    action: [['BTN', 'raise', 3], ['SB', 'raise', 10.5]],
    options: FACING_3BET,
    correct: ['call'],
    why: 'Against a player who 3-bets a lot, AJ suited is ahead often enough to call, and you have position. Against strong hands only it would fold.',
  },
  {
    id: 'f3-jj-aggro',
    lesson: 'face3',
    title: 'A 3-bet from a player who 3-bets a lot',
    hero: { seat: 'CO', hand: 'JJ' },
    reads: { BTN: 'aggro3b' },
    notes: { BTN: 'Raises a lot: 3-bets often, bluffs included' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9]],
    options: FACING_3BET,
    correct: ['4bet'],
    why: 'Against a player who 3-bets a lot, bluffs included, JJ is ahead of their range and worse hands call. It becomes a value 4-bet.',
  },
  {
    id: 'f3-qq-aggro',
    lesson: 'face3',
    title: 'A 3-bet from a player who 3-bets a lot',
    hero: { seat: 'BTN', hand: 'QQ' },
    reads: { SB: 'aggro3b' },
    notes: { SB: 'Raises a lot: 3-bets often, bluffs included' },
    action: [['BTN', 'raise', 3], ['SB', 'raise', 10.5]],
    options: FACING_3BET,
    correct: ['4bet'],
    why: 'If JJ is a value 4-bet against a player who 3-bets a lot, QQ is too. Worse hands and bluffs put in more money.',
  },

  // ---- When they keep 3-betting you
  {
    id: 'adj-tighten',
    lesson: 'adjust',
    title: 'They keep 3-betting you: the easiest fix',
    question: 'The blinds 3-bet your cutoff and button raises again and again. What is the easiest fix?',
    options: [
      { id: 'tight', label: 'Open fewer, stronger hands' },
      { id: 'loose', label: 'Open more hands' },
      { id: 'limp', label: 'Stop raising and just call' },
      { id: 'big', label: 'Raise bigger' },
    ],
    correct: ['tight'],
    why: 'A range of fewer, stronger hands can call or 4-bet more often, so it has to fold less.',
  },
  {
    id: 'adj-size',
    lesson: 'adjust',
    title: 'They keep 3-betting you: your raise size',
    question: 'The blinds 3-bet a lot. How big should you open from the cutoff and button?',
    options: [
      { id: 'small', label: '2bb to 2.5bb' },
      { id: 'same', label: '3bb, as usual' },
      { id: 'four', label: '4bb' },
      { id: 'five', label: '5bb' },
    ],
    correct: ['small'],
    why: 'A smaller raise loses less each time you have to fold to a 3-bet.',
  },
  {
    id: 'adj-defend',
    lesson: 'adjust',
    title: 'A player who 3-bets a lot: what changes',
    question: 'An opponent 3-bets a lot, bluffs included. What do you change when they 3-bet you?',
    options: [
      { id: 'more', label: 'Call and 4-bet with more hands' },
      { id: 'less', label: 'Fold everything but AA and KK' },
      { id: 'same', label: 'Change nothing' },
    ],
    correct: ['more'],
    why: 'The more hands they 3-bet, the more of your hands are ahead of their range. Call and 4-bet with more of them, most of all in position.',
  },

  // ---- 4-betting
  {
    id: '4b-kk',
    lesson: '4bet',
    title: 'A 3-bet, no read',
    hero: { seat: 'CO', hand: 'KK' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9]],
    options: FACING_3BET,
    correct: ['4bet'],
    why: 'KK+ always 4-bets for value. At the lowest stakes a player who 3-bets will often put in their whole stack with a worse hand.',
  },
  {
    id: '4b-aa-ip',
    lesson: '4bet',
    title: 'A 3-bet from the big blind, no read',
    hero: { seat: 'BTN', hand: 'AA' },
    action: [['BTN', 'raise', 3], ['BB', 'raise', 10.5]],
    options: FACING_3BET,
    correct: ['4bet'],
    why: 'KK+ always 4-bets for value. Calling keeps the pot small with the best hand there is.',
  },
  {
    id: '4b-qq-loose',
    lesson: '4bet',
    title: 'A 3-bet from a player who calls a lot',
    hero: { seat: 'CO', hand: 'QQ' },
    reads: { BTN: 'rec' },
    notes: { BTN: 'Calls a lot: 3-bets and calls with weak hands' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9]],
    options: FACING_3BET,
    correct: ['4bet'],
    why: 'Against weaker, looser players the value range widens to AK, QQ and JJ. The test is whether they put in more money with a worse hand, and this player does.',
  },
  {
    id: '4b-ak-loose',
    lesson: '4bet',
    title: 'A 3-bet from a player who calls a lot',
    hero: { seat: 'CO', hand: 'AKs' },
    reads: { BTN: 'rec' },
    notes: { BTN: 'Calls a lot: 3-bets and calls with weak hands' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9]],
    options: FACING_3BET,
    correct: ['4bet'],
    why: 'AK joins the value 4-bets against a weaker, looser player: they put in more money with worse aces.',
  },
  {
    id: '4b-qq-nit',
    lesson: '4bet',
    title: 'A 3-bet from a player who 3-bets few hands',
    hero: { seat: 'CO', hand: 'QQ' },
    reads: { BTN: 'nit' },
    notes: { BTN: '3-bets few hands: only QQ+ and AKs' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9]],
    options: FACING_3BET,
    correct: ['fold'],
    // The book gives the test for a 4-bet and the rule "behind their range: fold". It does not spell out queens.
    leaks: { call: false },
    why: 'A 4-bet is for value only when worse hands put in more money, and here only aces and kings would. Queens are also behind QQ+ and AKs, and a hand that is behind a range of strong hands folds.',
  },
  {
    id: '4b-bluff',
    lesson: '4bet',
    title: 'A 3-bet from a player who 3-bets few hands',
    hero: { seat: 'CO', hand: 'A5s' },
    reads: { BTN: 'tag' },
    notes: { BTN: '3-bets few hands' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9]],
    options: FACING_3BET,
    correct: ['fold'],
    why: 'At the lowest stakes you 4-bet for value only: a strong 3-betting range does not fold. A5 suited is far behind that range, so it folds.',
  },

  // ---- Facing a 4-bet
  {
    id: 'f4-qq-tight',
    lesson: 'face4',
    title: 'A 4-bet from a player who 4-bets few hands',
    hero: { seat: 'BTN', hand: 'QQ' },
    reads: { CO: 'nit' },
    notes: { CO: '4-bets few hands: only KK+' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9], ['CO', 'raise', 23]],
    options: FACING_4BET,
    correct: ['fold'],
    why: 'Against aces and kings, queens are far behind. This is very common at the lowest stakes: fold QQ and JJ unless stacks are deep.',
  },
  {
    id: 'f4-jj-tight',
    lesson: 'face4',
    title: 'A 4-bet from a player who 4-bets few hands',
    hero: { seat: 'BTN', hand: 'JJ' },
    reads: { CO: 'nit' },
    notes: { CO: '4-bets few hands: only KK+' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9], ['CO', 'raise', 23]],
    options: FACING_4BET,
    correct: ['fold'],
    why: 'Jacks almost never win against aces and kings. Fold, as with queens.',
  },
  {
    id: 'f4-qq-light',
    lesson: 'face4',
    title: 'A 4-bet from a player who bluffs',
    hero: { seat: 'BTN', hand: 'QQ' },
    reads: { CO: 'lag' },
    notes: { CO: 'Raises a lot: 4-bets with bluffs too' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9], ['CO', 'raise', 23]],
    options: FACING_4BET,
    correct: ['call', 'jam'],
    why: `When their 4-bets include bluffs, QQ is too strong to fold. ${FACING_4BET_DEFAULT} Here you are in position.`,
  },
  {
    id: 'f4-jj-light',
    lesson: 'face4',
    title: 'A 4-bet from a player who bluffs',
    hero: { seat: 'BTN', hand: 'JJ' },
    reads: { CO: 'lag' },
    notes: { CO: 'Raises a lot: 4-bets with bluffs too' },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 9], ['CO', 'raise', 23]],
    options: FACING_4BET,
    correct: ['call', 'jam'],
    why: `Against 4-bets that include bluffs, JJ is too strong to fold. ${FACING_4BET_DEFAULT} Here you are in position.`,
  },
  {
    id: 'f4-qq-light-oop',
    lesson: 'face4',
    title: 'A 4-bet from a player who bluffs, you out of position',
    hero: { seat: 'BB', hand: 'QQ' },
    reads: { CO: 'lag' },
    notes: { CO: 'Raises a lot: 4-bets with bluffs too' },
    action: [['CO', 'raise', 3], ['BB', 'raise', 10.5], ['CO', 'raise', 23]],
    options: FACING_4BET,
    correct: ['call', 'jam'],
    why: `When their 4-bets include bluffs, QQ is too strong to fold. ${FACING_4BET_DEFAULT} Here you are out of position.`,
  },
];

// A spot that only decides whether to 3-bet asks just that, and one whose answer is "don't" says where the rest is taught.
export const SPOTS = SPOT_LIST.map((s) => {
  if (s.options !== THREE_BET) return s;
  return s.correct.includes('pass') ? { ...s, question: '3-bet, or not?', note: CALL_OR_FOLD } : { ...s, question: '3-bet, or not?' };
});

// ---- The short version: what to know, and how to remember it
//
// The cheat sheet opens with CHEAT_FIRST, then the charts, then CHEAT.

// The sizes are the card every cheat sheet shares; the ladder is the card
// chapters 4 and 6 show under the same name.

export const CHEAT_FIRST = [
  SIZES_CARD,
  {
    title: 'The sizes, worked out',
    rows: [
      ['They raise to 3bb', '3-bet to 9bb in position · 10.5bb out'],
      ['They 3-bet to 10.5bb, you in position', '4-bet to about 23bb (2.2 ×)'],
      ['They 3-bet to 9bb, you out of position', '4-bet to about 23bb (2.5 ×)'],
    ],
  },
  LADDER_CARD,
  {
    title: 'Value 3-bets, by who raised',
    rows: [
      ...VALUE_ROWS,
      ['Not a 3-bet?', 'Call or fold: chapter 4'],
    ],
  },
  {
    title: 'Optional 3-bets',
    rows: [
      ['When', 'Add them only against a raiser who opens many hands'],
      ...OPTIONAL_ROWS,
    ],
  },
];

export const CHEAT = [
  {
    title: 'Is it for value?',
    rows: [
      ['The test', 'Worse hands call it'],
      ['The raiser opens few hands', 'Fewer of your hands pass'],
    ],
  },
  {
    title: 'Bluffs',
    rows: [
      ['Bluff with', unbroken(BLUFF_TOKENS.join(' · '))],
      ['Bluff against', 'Only a raiser who folds a lot to 3-bets. Rarely.'],
    ],
  },
  {
    title: 'When they 3-bet you',
    rows: [
      ['First ask', 'Do they 3-bet few hands, or a lot, bluffs included?'],
      ['They 3-bet few hands', 'Ahead of their range: 4-bet. Behind: fold.'],
      ['They 3-bet a lot', 'KQ and AJ call · JJ 4-bets'],
      ['They keep 3-betting you', 'Open fewer hands · open to 2.5bb from CO and BTN'],
    ],
  },
  {
    title: '4-bets at the lowest stakes',
    rows: [
      ['For value', rangeText(FOUR_BET.value)],
      ['Add against players who raise a lot or call a lot', 'AK, QQ, JJ'],
      ['As a bluff', 'Never'],
    ],
  },
  {
    title: 'When they 4-bet you',
    rows: [
      ['They 4-bet only KK+', 'Fold JJ and QQ, unless stacks are deep'],
      ['They 4-bet with bluffs too', 'Call or go all-in with JJ and QQ'],
      ['Which one (app rule of thumb)', 'Call in position · all-in out of position'],
    ],
  },
];

export const TRICKS = [
  `${LADDER_CARD.title}: ${LADDER_CARD.text[0].toLowerCase()}${LADDER_CARD.text.slice(1)}`,
  `3-bet sizes: three in position, three and a half out. ${POSITION_RULE}`,
  'Value means worse hands call. If only better hands call, it is not a value bet.',
  'Bluff with hands that can still hit: small suited aces, suited connectors, small pairs.',
  '4-bets are a little over double: 2.2 in position, 2.5 out.',
];

// ---- Quick-fire facts. `a` is the answer, `wrong` the other choices.

export const FACTS = [
  { id: 'size-ip', q: 'How big is a 3-bet in position?', a: '3 × their raise', wrong: ['2 × their raise', '3.5 × their raise', '5 × their raise'], why: 'In position, 3 times their raise.' },
  { id: 'size-oop', q: 'How big is a 3-bet out of position?', a: '3.5 × their raise', wrong: ['2.5 × their raise', '3 × their raise', '4.5 × their raise'], why: `Out of position, 3.5 times their raise. ${POSITION_RULE}` },
  { id: 'size-ip-3', q: 'They raise to 3bb. How big is your 3-bet in position?', a: '9bb', wrong: ['6bb', '10.5bb', '12bb'], why: 'In position, 3 × 3bb = 9bb.' },
  { id: 'size-oop-3', q: 'They raise to 3bb. How big is your 3-bet out of position?', a: '10.5bb', wrong: ['7.5bb', '9bb', '12bb'], why: 'Out of position, 3.5 × 3bb = 10.5bb.' },
  { id: 'size-4ip', q: 'How big is a 4-bet in position?', a: '2.2 × their 3-bet', wrong: ['1.5 × their 3-bet', '2.5 × their 3-bet', '3.5 × their 3-bet'], why: 'In position, 2.2 times their 3-bet: the top of the book\'s 2 to 2.2.' },
  { id: 'size-4oop', q: 'How big is a 4-bet out of position?', a: '2.5 × their 3-bet', wrong: ['2.2 × their 3-bet', '3 × their 3-bet', '1.5 × their 3-bet'], why: 'Out of position, 2.5 times their 3-bet: the top of the book\'s 2.2 to 2.5.' },
  { id: 'val-utg', seats: ['UTG'], q: 'Which hands do you always 3-bet for value against a UTG raise?', a: valueText('UTG'), wrong: [valueText('MP'), valueText('CO'), 'TT+, AJs+'], why: 'UTG raises the fewest hands, so the value range is the narrowest.' },
  { id: 'val-mp', seats: ['MP'], q: 'Which hands do you always 3-bet for value against an MP raise?', a: valueText('MP'), wrong: [valueText('UTG'), valueText('CO'), '99+, AJs+'], why: 'One more pair than against UTG.' },
  { id: 'val-co', seats: ['CO', 'BTN'], q: 'Which hands do you always 3-bet for value against a cutoff or button raise?', a: valueText('CO'), wrong: [valueText('UTG'), valueText('MP'), 'AA only'], why: 'The cutoff and button raise many hands, so more of yours are ahead of the hands that call.' },
  { id: 'val-test', q: 'What makes a 3-bet a value bet?', a: 'Worse hands call it', wrong: ['Better hands fold', 'You hold a pair', 'You have position'], why: 'The hands that call have to be weaker than yours.' },
  { id: 'bluff-from', q: 'Which hands do you 3-bet as a bluff?', a: 'Small suited aces, suited connectors, small pairs', wrong: ['Any two cards', 'Offsuit kings and queens', 'Your best hands'], why: `${unbroken(BLUFF_TOKENS.join(', '))}: hands that can still make something when called.` },
  { id: 'bluff-who', q: 'Which raiser do you 3-bet as a bluff?', a: 'One you have seen fold to 3-bets', wrong: ['One who calls everything', 'One who opens few hands', 'One with a short stack'], why: 'A bluff needs a fold. At the lowest stakes most players call a lot, so pick the target.' },
  { id: 'merged-who', q: 'Against which raiser do you 3-bet the optional 3-bets?', a: 'One who opens many hands', wrong: ['One who opens few hands', 'One who folds to 3-bets', 'One you have no read on'], why: 'Against a wide range, hands like KQ suited and AJ offsuit are ahead of enough of the hands that call.' },
  { id: 'type-nit', q: 'What is a nit?', a: 'A player who opens few hands, only the strongest', wrong: ['A player who raises a lot', 'A player who calls a lot', 'A player who opens many hands'], why: 'A nit plays very few hands, so their raises and 3-bets mean strength.' },
  { id: 'type-lag', q: 'What does LAG stand for?', a: 'Loose and aggressive', wrong: ['Tight and aggressive', 'Loose and passive', 'Tight and passive'], why: 'A LAG opens many hands and keeps betting. A TAG is tight and aggressive.' },
  { id: 'f3-ask', q: 'They 3-bet you. What do you ask first?', a: 'Strong hands only, or bluffs too?', wrong: ['How big is my stack?', 'Is my hand suited?', 'How many players are left?'], why: 'What they 3-bet with decides whether your hand is ahead of their range.' },
  { id: 'f3-ahead', q: 'They 3-bet strong hands only and your hand is behind their range. What do you do?', a: 'Fold', wrong: ['Call', '4-bet', 'Go all-in'], why: 'Behind a range of strong hands: fold. Ahead of it: 4-bet for value.' },
  { id: '4b-core', q: 'Which hands do you always 4-bet for value at the lowest stakes?', a: rangeText(FOUR_BET.value), wrong: ['TT+', 'Any ace', 'JJ+, AQ+'], why: 'KK+ always. Add AK, QQ and JJ against weaker, looser players.' },
  { id: '4b-bluff', q: 'How often do you 4-bet as a bluff at the lowest stakes?', a: 'Never', wrong: ['Half the time', 'With any suited ace', 'Whenever in position'], why: 'Players who 3-bet at the lowest stakes usually hold strong hands, and strong hands do not fold.' },
  { id: 'f4-tight', q: 'They 4-bet only KK+. What do you do with QQ?', a: 'Fold', wrong: ['Call', 'Go all-in'], why: 'Queens are far behind aces and kings. Fold unless stacks are deep.' },
];
