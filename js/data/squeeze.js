// Squeezing and over-calling (chapter 21 of the source book).
// The chart and the table of squeezing ranges are transcribed exactly. Spots
// marked source: 'book' are its practice hands; 'derived' ones follow directly
// from a rule it states. Everything the chapter's pages say about a range or a
// size is built from the constants in this file, so no two screens can differ.
// (It imports only the shared cards: the 3-betting data reads VALUE_BY_OPENER from here.)

import { SIZES_CARD } from './cards.js';

/**
 * Value 3-bets by the seat the raise comes from. With a caller in between they
 * are squeezes: the default range always, the optional one against a raiser
 * who plays a lot of hands and a caller who calls with weak ones.
 * The 3-betting chapter reads this table too.
 */
export const VALUE_BY_OPENER = [
  { id: 'UTG', default: ['KK+', 'AKs'], optional: ['QQ', 'AKo'] },
  { id: 'MP', default: ['QQ+', 'AKs'], optional: ['JJ', 'AKo', 'AQs'] },
  { id: 'CO', default: ['JJ+', 'AQs+', 'AQo+', 'AJs'], optional: ['AJo', 'ATs', 'KQs'] },
  { id: 'BTN', default: ['JJ+', 'AQs+', 'AQo+', 'AJs'], optional: ['AJo', 'ATs', 'KQs'] },
];

/** The potential over-calling range: suited hands and pairs only. */
export const OVER_CALL = ['TT-55', 'A5s-A2s', 'KJs', 'KTs', 'QJs', 'QTs', 'JTs', 'J9s', 'T9s', 'T8s', '98s', '87s', '76s'];
/** Shaded on the same chart as hands that over-call or 3-bet for value, depending on who raised. */
export const OVER_CALL_OR_3BET = ['JJ', 'AQs', 'AJs', 'ATs', 'KQs', 'AQo'];

/**
 * The one optional hand that never over-calls: the book names it, with KQo and
 * ATo, as an offsuit hand that squeezes or folds. So the only offsuit hands
 * that over-call are AQo (on the chart above) and AKo (optional against an
 * early raise, and a call there in the chapter on calling a raise).
 */
export const NEVER_OVER_CALL = ['AJo'];
export const OFFSUIT_OVER_CALLS = ['AKo', 'AQo'];

/**
 * A squeeze is a 3-bet plus this much for every caller.
 * The 3-bet multiples themselves live in threebet.js (THREE_BET_SIZE), which
 * sizing.js works from. The book prints them the other way round (3.5 times
 * out of position, 3 in position); this app uses the owner's choice of the
 * bigger raise in position.
 */
export const SQUEEZE_PER_CALLER = 3;
/**
 * The same two multiples, for the sums this file writes out. They are repeated
 * here because threebet.js imports this file; the tests hold the two together.
 */
export const SQUEEZE_MULTIPLE = { inPosition: 3.5, outOfPosition: 3 };
/** Against a min-raise the squeeze is sized as if the raise had been this big. */
export const MIN_RAISE = { size: 2, sizeAs: 3 };

const bb = (n) => `${n}bb`;
const squeezeTo = (multiple, callers, raise = 3) => bb(multiple * raise + callers * SQUEEZE_PER_CALLER);
const { inPosition: IP, outOfPosition: OOP } = SQUEEZE_MULTIPLE;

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

/** The squeezing range by raiser, one row for each different range: { seats, label, hands, optional }. */
export const VALUE_ROWS = VALUE_BY_OPENER.reduce((rows, v) => {
  const same = rows.find((r) => r.hands === rangeText(v.default));
  if (same) same.seats.push(v.id);
  else rows.push({ seats: [v.id], hands: rangeText(v.default), optional: rangeText(v.optional) });
  return rows;
}, []).map((r) => ({ ...r, label: `${r.seats.join(' or ')} raises` }));

// The over-calling chart in four lines, cut from the tokens above.
const RANKS = 'AKQJT98765432';
const isPair = (t) => t[0] === t[1];
const gapOf = (t) => RANKS.indexOf(t[1]) - RANKS.indexOf(t[0]);
const pairs = OVER_CALL.filter(isPair);
const aces = OVER_CALL.filter((t) => t[0] === 'A');
const connectors = OVER_CALL.filter((t) => !isPair(t) && t[0] !== 'A' && gapOf(t) === 1);
const others = OVER_CALL.filter((t) => !isPair(t) && t[0] !== 'A' && gapOf(t) !== 1);
const spell = (token) => token.replace('-', ' to ');
export const OVER_CALL_ROWS = [
  ['Pairs', pairs.map(spell).join(', ')],
  ['Suited aces', aces.map(spell).join(', ')],
  ['Suited connectors', `${connectors[0]} down to ${connectors[connectors.length - 1]}`],
  ['Other suited hands', others.join(', ')],
];
/** The weakest pair and the weakest suited connector on the chart. */
export const FLOOR = {
  pair: pairs[pairs.length - 1].split('-').pop(),
  connector: connectors[connectors.length - 1],
};

// The themes the written spots are filed under.
export const LESSONS = [
  { id: 'value', title: 'Squeezing' },
  { id: 'size', title: 'How big' },
  { id: 'overcall', title: 'Over-calling' },
  { id: 'behind', title: 'Look behind you' },
];

// The cheat sheet, most used rule first. The page puts the charts after the second block.
export const CHEAT = [
  {
    title: 'How big is a squeeze',
    rows: [
      ['In position', `${IP} × their raise, + ${bb(SQUEEZE_PER_CALLER)} per caller`],
      ['Out of position', `${OOP} × their raise, + ${bb(SQUEEZE_PER_CALLER)} per caller`],
      ['3bb raise, one caller', `${squeezeTo(IP, 1)} in position · ${squeezeTo(OOP, 1)} out`],
      ['3bb raise, two callers', `${squeezeTo(IP, 2)} in position · ${squeezeTo(OOP, 2)} out`],
      [`A min-raise (${bb(MIN_RAISE.size)})`, `Size it as if they had raised to ${bb(MIN_RAISE.sizeAs)}`],
    ],
  },
  {
    title: 'Which hands squeeze',
    rows: [
      ...VALUE_ROWS.map((r) => [r.label, r.hands]),
      ['As a bluff', 'Never at small stakes'],
      ['Optional hands', VALUE_ROWS.map((r) => `${r.seats.join(' or ')}: ${r.optional}`).join(' · ')],
      ['Squeeze the optional hands', 'Only when the raiser opens many hands and the caller calls a lot'],
    ],
  },
  {
    title: 'Which hands over-call',
    rows: [
      ...OVER_CALL_ROWS,
      ['Strong, but outside the squeezing range', OVER_CALL_OR_3BET.join(', ')],
      [`Pairs below ${FLOOR.pair}`, 'Fold'],
      ['Offsuit hands', `Fold. Only ${OFFSUIT_OVER_CALLS.join(' and ')} over-call`],
    ],
  },
  {
    title: 'Look behind you',
    rows: [
      ['A player still to act who 3-bets a lot', 'Fold the over-calls'],
      ['The same, holding JJ or AQs', 'Still over-call: they can carry on against a 3-bet'],
      ['Players still to act who call a lot', 'Over-call as usual'],
    ],
  },
  SIZES_CARD,
];

/** Why two of the book's own hands show a different size. Shown under the first block. */
export const SIZE_NOTE = `The book prints the two multiples the other way round. This app uses the bigger raise in position everywhere, so two of the book's hands show ${squeezeTo(IP, 1)} where the app says ${squeezeTo(OOP, 1)}.`;

export const TRICKS = [
  `A squeeze is a 3-bet with a toll: add ${bb(SQUEEZE_PER_CALLER)} for every caller.`,
  'The earlier the raiser, the fewer hands squeeze: KK+ against UTG, QQ+ against MP, JJ+ against the cutoff or button.',
  `Suited or paired to over-call. Offsuit hands squeeze or fold, bar ${OFFSUIT_OVER_CALLS.join(' and ')}.`,
  `An over-call costs three limps, so the list is shorter than for limping behind: no pair below ${FLOOR.pair}, no connector below ${FLOOR.connector}.`,
  'Look behind you before you over-call. One player who 3-bets a lot turns an over-call into a fold.',
];

/** The squeezing range against a raise from one seat, as text. */
export const rangeOf = (seat) => rangeText(VALUE_BY_OPENER.find((v) => v.id === seat).default);

export const FACTS = [
  { id: 'def', q: 'What is a squeeze?', a: 'A re-raise after a raise and at least one call', wrong: ['Any raise from the blinds', 'A call behind another caller', 'An all-in over a limp'], why: 'One player raises, another calls, and you re-raise them both.' },
  { id: 'overcall', q: 'What is an over-call?', a: 'Calling a raise after someone else has called it', wrong: ['Calling a 3-bet', 'Calling the big blind after a limper', 'Calling out of position'], why: 'You are the second or later caller of the same raise.' },
  { id: 'per-caller', q: 'How much do you add to a 3-bet for each caller?', a: bb(SQUEEZE_PER_CALLER), wrong: ['1bb', '2bb', '5bb'], why: `A squeeze is your normal 3-bet plus ${bb(SQUEEZE_PER_CALLER)} per caller.` },
  { id: 'size-ip', q: 'They raise to 3bb and one player calls. Your squeeze in position?', a: squeezeTo(IP, 1), wrong: [squeezeTo(OOP, 0), squeezeTo(IP, 0), squeezeTo(OOP, 1)], why: `${IP} × 3bb, plus ${bb(SQUEEZE_PER_CALLER)} for the caller.` },
  { id: 'size-oop', q: 'They raise to 3bb and one player calls. Your squeeze out of position?', a: squeezeTo(OOP, 1), wrong: [squeezeTo(OOP, 0), squeezeTo(IP, 0), squeezeTo(IP, 1)], why: `${OOP} × 3bb, plus ${bb(SQUEEZE_PER_CALLER)} for the caller.` },
  { id: 'size-two', q: 'They raise to 3bb and two players call. Your squeeze in position?', a: squeezeTo(IP, 2), wrong: [squeezeTo(IP, 0), squeezeTo(IP, 1), squeezeTo(OOP, 2)], why: `${IP} × 3bb is ${squeezeTo(IP, 0)}, plus ${bb(SQUEEZE_PER_CALLER)} for each of the two callers.` },
  { id: 'minraise', q: `They min-raise to ${bb(MIN_RAISE.size)} and get a caller. Size your squeeze as if the raise was...`, a: bb(MIN_RAISE.sizeAs), wrong: ['2bb', '4bb', '2.5bb'], why: `Working from ${bb(MIN_RAISE.sizeAs)} makes them fold more often and wins more when they call.` },
  { id: 'bluff', q: 'Squeezing as a bluff at small stakes?', a: 'Leave it out', wrong: ['With any suited connector', 'Whenever there are two callers', 'Every time from the blinds'], why: 'Players call re-raises too often, so squeeze with strong hands only.' },
  { id: 'two-ways', q: 'You squeeze and both players fold. A good result?', a: 'Yes: you win the pot at once', wrong: ['No: a strong hand always wants a call', 'No: you should have called instead', 'Only if you held aces'], why: 'A squeeze wins two ways: they fold now, or you play a big pot with a strong hand.' },
  { id: 'val-utg', q: 'Which hands always squeeze against a UTG raise and a caller?', a: rangeOf('UTG'), wrong: [rangeOf('MP'), rangeOf('CO'), 'Any pair'], why: 'UTG raises only strong hands, so few of yours are ahead.' },
  { id: 'val-mp', q: 'Which hands always squeeze against an MP raise and a caller?', a: rangeOf('MP'), wrong: [rangeOf('UTG'), rangeOf('CO'), 'TT+, AJ+'], why: 'One seat later than UTG, and one more pair: queens.' },
  { id: 'val-late', q: 'Which hands always squeeze against a cutoff or button raise and a caller?', a: rangeOf('CO'), wrong: [rangeOf('UTG'), rangeOf('MP'), 'Any pair'], why: 'Late seats raise a lot of hands, so more of yours are ahead.' },
  { id: 'optional', q: 'When do you squeeze the optional hands?', a: 'The raiser opens many hands and the caller calls a lot', wrong: ['Always', 'Whenever you are in position', 'Only from the blinds'], why: 'Against a raiser who opens few hands they are not far enough ahead. Over-call them instead.' },
  { id: 'caller', q: 'What does a player who just calls a raise usually hold?', a: 'A middling hand', wrong: ['Aces or kings', 'Nothing at all', 'The same hands as the raiser'], why: 'With a big hand they would usually have re-raised.' },
  { id: 'pair-floor', q: 'The smallest pair that over-calls?', a: FLOOR.pair, wrong: ['22', '77', 'TT'], why: `The pairs on the over-calling chart run from TT down to ${FLOOR.pair}.` },
  { id: 'connector-floor', q: 'The lowest suited connector that over-calls?', a: FLOOR.connector, wrong: ['54s', '65s', '98s'], why: `Suited connectors over-call from ${connectors[0]} down to ${FLOOR.connector}.` },
  { id: 'offsuit', q: 'Which offsuit hands may over-call?', a: `Only ${OFFSUIT_OVER_CALLS.join(' and ')}`, wrong: ['Any two cards ten or higher', 'KQo and AJo', 'Any offsuit ace'], why: 'Offsuit hands squeeze or fold. These two are strong enough to call when they are outside the squeezing range.' },
  { id: 'cost', q: 'Why do fewer hands over-call than limp behind?', a: 'A call costs about three times as much', wrong: ['Suited hands are worse against raises', 'You are always out of position', 'Raisers never pay off'], why: 'Calling 3bb is three times the price of limping for 1bb.' },
  { id: 'behind', q: 'A player who 3-bets a lot is still to act. You hold 98s, an over-calling hand.', a: 'Fold', wrong: ['Call as usual', 'Squeeze as a bluff', 'Go all-in'], why: 'If you call they can squeeze, and you would have to fold.' },
];

// Actions run in table order. Seats not listed before the hero have folded.
// `judgement: true` marks a hand the book plays against its own chart; such a
// spot carries a `note` saying why, and does not name the chart play a habit.
export const SPOTS = [
  {
    id: 'sq-book-1',
    source: 'book',
    lesson: 'value',
    title: 'A button raise and a call',
    hero: { seat: 'BB', hand: 'AQs', stack: 102 },
    stacks: { BTN: 100, SB: 582 },
    action: [['BTN', 'raise', 3], ['SB', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['3bet'],
    why: `AQ suited is in the squeezing range against a button raise (${rangeOf('BTN')}). The small blind's call does not change that. It only adds to the size.`,
  },
  {
    id: 'sq-book-2',
    source: 'book',
    lesson: 'size',
    title: 'A min-raise and a call',
    players: 4,
    hero: { seat: 'SB', hand: 'TT' },
    stacks: { CO: 50 },
    reads: { CO: 'rec' },
    notes: { CO: 'Calls a lot: min-raises hands too weak to raise properly' },
    action: [['CO', 'raise', MIN_RAISE.size], ['BTN', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['3bet'],
    judgement: true,
    leaks: { call: false },
    sizeBase: MIN_RAISE.sizeAs,
    why: 'By the chart, pocket tens over-call a cutoff raise. This hand is an exception: squeeze.',
    note: 'Three things change the play. A min-raise from a player who calls a lot means a weak hand. The big blind can call cheaply behind you. And you would be first to act after the flop, against three players. Squeeze, and you win the pot now or play it against one opponent.',
  },
  {
    id: 'sq-book-3',
    source: 'book',
    lesson: 'overcall',
    title: 'Last to act in the big blind',
    hero: { seat: 'BB', hand: '76s', stack: 116 },
    stacks: { BTN: 108, SB: 104 },
    reads: { BTN: 'lag', SB: 'passive' },
    notes: { BTN: 'Opens many hands: bets half of all flops', SB: 'Calls a lot' },
    action: [['BTN', 'raise', 3], ['SB', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: '76 suited is far too weak to squeeze, and a bluff squeeze does not work at small stakes. But calling costs only 2bb more, nobody is left to re-raise, and the hand can make a straight or a flush against a raiser who opens many hands and a caller who calls a lot.',
  },
  {
    id: 'sq-book-4',
    source: 'book',
    lesson: 'behind',
    title: 'A small pair on the button',
    hero: { seat: 'BTN', hand: '55', stack: 104 },
    stacks: { UTG: 188, MP: 60, SB: 49, BB: 86 },
    reads: { SB: 'passive', BB: 'lag' },
    notes: { SB: 'Calls a lot: has yet to raise a hand', BB: 'Opens many hands: but 3-bets only 4% of the time' },
    action: [['UTG', 'raise', 3], ['MP', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: `Pocket fives are nowhere near the squeezing range against a UTG raise (${rangeOf('UTG')}). They are the smallest pair that over-calls. Neither blind is likely to re-raise behind you, so call in position and hope to flop a set in a pot of four or five players.`,
  },
  {
    id: 'sq-derived-3bettor',
    source: 'derived',
    lesson: 'behind',
    title: 'A 3-bettor waiting behind',
    hero: { seat: 'BTN', hand: '98s' },
    reads: { BB: 'aggro3b' },
    action: [['UTG', 'raise', 3], ['MP', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: '98 suited is an over-calling hand, but the big blind 3-bets a lot. If you call, they see a raise and two callers: a big pot to steal. You would have to fold to their squeeze, so fold now.',
  },
  {
    id: 'sq-derived-offsuit',
    source: 'derived',
    lesson: 'overcall',
    title: 'Two big offsuit cards',
    hero: { seat: 'BTN', hand: 'KQo' },
    action: [['MP', 'raise', 3], ['CO', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: `Offsuit hands do not over-call: they rarely make flushes and play badly against several players. KQ offsuit is not in the squeezing range against an MP raise (${rangeOf('MP')}) either, so fold.`,
  },
  {
    id: 'sq-derived-aqo',
    source: 'derived',
    lesson: 'overcall',
    title: 'An offsuit hand that does call',
    hero: { seat: 'BTN', hand: 'AQo' },
    action: [['UTG', 'raise', 3], ['MP', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: `AQ offsuit is not in the squeezing range against a UTG raise (${rangeOf('UTG')}), but it is too strong to fold. It and AK offsuit are the only offsuit hands that over-call.`,
  },
  {
    id: 'sq-derived-jj-utg',
    source: 'derived',
    lesson: 'overcall',
    title: 'Jacks against an early raise',
    hero: { seat: 'BTN', hand: 'JJ' },
    action: [['UTG', 'raise', 3], ['MP', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: `Against a UTG raise the squeezing range is ${rangeOf('UTG')}. Pocket jacks are not in it, but they are too strong to fold.`,
  },
  {
    id: 'sq-derived-jj-co',
    source: 'derived',
    lesson: 'value',
    title: 'Jacks against a late raise',
    hero: { seat: 'BB', hand: 'JJ' },
    action: [['CO', 'raise', 3], ['BTN', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['3bet'],
    why: `Against a cutoff raise the squeezing range is wider: ${rangeOf('CO')}. Pocket jacks are in it, so squeeze.`,
  },
  {
    id: 'sq-derived-two-callers',
    source: 'derived',
    lesson: 'size',
    title: 'Two callers',
    hero: { seat: 'BTN', hand: 'AA' },
    action: [['UTG', 'raise', 3], ['MP', 'call'], ['CO', 'call']],
    question: 'A raise and two callers. What is your play?',
    options: ['fold', 'call', '3bet'],
    correct: ['3bet'],
    why: 'Aces squeeze against anyone. Count the callers before you size it: each one adds 3bb.',
  },
  {
    id: 'sq-derived-optional',
    source: 'derived',
    lesson: 'value',
    title: 'Queens against a raiser who opens many hands',
    hero: { seat: 'BTN', hand: 'QQ' },
    reads: { UTG: 'lag', MP: 'passive' },
    notes: { UTG: 'Opens many hands: from every seat', MP: 'Calls a lot: calls raises with weak hands' },
    action: [['UTG', 'raise', 3], ['MP', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['3bet'],
    why: 'Pocket queens are an optional squeeze against a UTG raise, and this is the time for it: the raiser opens many hands and the caller calls a lot.',
  },
  {
    id: 'sq-derived-optional-tight',
    source: 'derived',
    lesson: 'value',
    title: 'Queens against a raiser who opens few hands',
    hero: { seat: 'BTN', hand: 'QQ' },
    reads: { UTG: 'nit' },
    notes: { UTG: 'Opens few hands: only strong ones from the early seats' },
    action: [['UTG', 'raise', 3], ['MP', 'call']],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: 'Pocket queens are an optional squeeze against a UTG raise, and this is not the time for it: a player who opens few hands and raises from the first seat has a strong hand. Queens are still too strong to fold, so over-call.',
  },
];
