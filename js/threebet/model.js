// 3-betting: the charts for the cheat sheet, and the drill "Which 3-bet?".
//
// The drill asks the question the lessons teach: this hand, this raiser's seat,
// this read. One function, whichThreeBet, gives the answer from the book's
// data, so the same situation can never get two verdicts:
//   - a hand in the value range for the raiser's seat is always a value 3-bet;
//   - a bluff candidate is a bluff 3-bet only when the read says the raiser folds to 3-bets;
//   - a "maybe" or merged hand is a value 3-bet only when the read says the raiser opens too many hands;
//   - everything else is not a 3-bet.
// Where the book leaves a hand open, whichThreeBet returns null and the hand is not asked.
import { CHARTS as BOOK_CHARTS, VALUE_GROUPS, RAISERS, BLUFFS, BLUFF_TOKENS, MERGED, CALL_OR_FOLD, valueText, rangeText, unbroken } from '../data/threebet.js';
import { VALUE_BY_OPENER } from '../data/squeeze.js';
import { makeChart } from '../charts.js';
import { expand, describeHand } from '../ranges.js';
import { stat } from '../store.js';
import { weightedPick, pick } from '../dom.js';
import { boxWeight, edgeWeight } from '../drill.js';

export const TOPIC = 'threebet';

const setOf = (tokens) => new Set(tokens.flatMap(expand));
const A_RAISE = { UTG: 'a UTG raise', MP: 'an MP raise', CO: 'a cutoff raise', BTN: 'a button raise' };
const capital = (text) => text[0].toUpperCase() + text.slice(1);

// ---- Charts

// One chart for each raiser's seat, straight from the table of value ranges.
// The second colour is the "maybe" hands.
const seatChart = ({ id, name, seats, tokens, optional }) => {
  const chart = makeChart({
    id,
    name,
    title: `Against ${A_RAISE[seats[0]].replace(' raise', '')}${seats[1] ? ` or ${seats[1] === 'BTN' ? 'button' : seats[1]}` : ''} raise`,
    blurb: 'Always 3-bet the value hands. Add the "maybe" hands only against a raiser who opens too many hands.',
    categories: [
      { id: 'value', label: 'Value 3-bet', tokens },
      { id: 'merged', label: 'Maybe', tokens: optional },
    ],
  });
  // The headline counts the hands that always 3-bet, not the "maybe" ones.
  return { ...chart, figure: [`${chart.category('value').pct.toFixed(1)}%`, ' of hands, always'] };
};

const bookChart = (id) => BOOK_CHARTS.find((c) => c.id === id);

/** The charts on the cheat sheet: by raiser, then bluffs, then merged 3-bets. */
export const STUDY_CHARTS = [
  ...VALUE_GROUPS.map((g) => seatChart({ id: g.seats.join('-'), name: g.seats.join(', '), seats: g.seats, tokens: g.default, optional: g.optional })),
  makeChart(bookChart('bluffs')),
  makeChart({
    ...bookChart('merged'),
    title: 'Against a raiser who opens too many hands',
    note: 'These are the hands you add. The value hands for the raiser\'s seat are still 3-bet.',
    categories: [{ id: 'merged', label: 'Merged 3-bet', tokens: [...MERGED.named, ...MERGED.chart] }],
  }),
];

/** One chart a seat, for the map of missed hands. */
export const SEAT_CHARTS = VALUE_BY_OPENER.map((v) => seatChart({ id: v.id, name: v.id, seats: [v.id], tokens: v.default, optional: v.optional }));

// ---- The answer key

/** What is known about the raiser. `type` is the label on the seat, `note` the line under the table. */
export const READS = {
  none: { type: null, note: null },
  folds: { type: 'tag', note: 'Folds to 3-bets often' },
  sticky: { type: 'rec', note: 'Rarely folds to a 3-bet' },
  loose: { type: 'lag', note: 'Opens too many hands' },
};

const VALUE = Object.fromEntries(VALUE_BY_OPENER.map((v) => [v.id, { always: setOf(v.default), maybe: setOf(v.optional) }]));
const BLUFF = setOf(BLUFF_TOKENS);
// TT sits between 99, which the book names as a merged 3-bet, and JJ, so it is one too.
const MERGE = setOf([...MERGED.named, 'TT', ...MERGED.chart]);
const MERGED_TEXT = unbroken(rangeText([...MERGED.named, ...MERGED.chart]));
// The book's merged example is taught against a late raiser, so that is where the read is used.
export const LATE = ['CO', 'BTN'];
// Just below the weakest merged pair: the book's "99 and the like" does not say.
const UNSETTLED = setOf(['88']);

/**
 * The 3-bet this hand is against a raise from `seat` with this read:
 * { answer: 'value' | 'bluff' | 'none', kind }, or null where the book leaves it open.
 */
export function whichThreeBet(seat, read, hand) {
  const v = VALUE[seat];
  if (v.always.has(hand)) return { answer: 'value', kind: 'always' };
  if (read === 'loose') {
    if (v.maybe.has(hand)) return { answer: 'value', kind: 'merged' };
    if (MERGE.has(hand)) return LATE.includes(seat) ? { answer: 'value', kind: 'merged' } : null;
    if (UNSETTLED.has(hand)) return null;
    return { answer: 'none', kind: BLUFF.has(hand) ? 'loose-bluff' : 'loose-weak' };
  }
  // Without that read the "maybe" hands can go either way, so they are not asked.
  if (v.maybe.has(hand)) return null;
  if (BLUFF.has(hand)) return read === 'folds' ? { answer: 'bluff', kind: 'bluff' } : { answer: 'none', kind: read === 'sticky' ? 'no-fold' : 'no-read' };
  return { answer: 'none', kind: 'weak' };
}

const nameOf = (hand) => (hand.length === 2 ? hand : describeHand(hand));
const bluffKind = (hand) => BLUFFS.find((b) => setOf(b.tokens).has(hand));
const BLUFF_HANDS = 'small suited aces, suited connectors and small pairs';

/** The rule that decides the hand, in the lesson's words. */
function reason(seat, read, hand, kind) {
  const name = nameOf(hand);
  const range = `Against ${A_RAISE[seat]} the value range is ${valueText(seat)}.`;
  switch (kind) {
    case 'always':
      return `${range} ${name} is in it: enough worse hands call.${read === 'sticky' ? ' A raiser who rarely folds is just what a value 3-bet wants.' : read === 'folds' ? ' The read does not change a value 3-bet.' : ''}`;
    case 'merged':
      return `This raiser opens too many hands, so you add hands like ${name} to your value 3-bets. It is ahead of enough of the hands that call: a merged 3-bet.`;
    case 'loose-bluff':
      return `${name} is a hand to bluff with, and a bluff needs a raiser who folds. All you know is that this one opens too many hands.`;
    case 'loose-weak':
      return `Even against a raiser who opens too many hands, ${name} is not ahead of enough of the hands that call. The hands you add are ${MERGED_TEXT}.`;
    case 'bluff':
      return `${name} is ${bluffKind(hand).one}: it can still make a strong hand when called. And this raiser folds to 3-bets often, so the bluff can win the pot at once.`;
    case 'no-read':
      return `${name} is a hand to bluff with, but you have no sign that this raiser folds to 3-bets. At the lowest stakes most players call too much.`;
    case 'no-fold':
      return 'A bluff only works if they fold, and this raiser rarely does. Against them, 3-bet for value only.';
    default:
      if (read !== 'folds') return `${range} ${name} is not in it: most of the hands that call a 3-bet are better.`;
      if (STRONG.includes(hand)) return `${range} ${name} is not in it, and it is too good to turn into a bluff. The hands in between do not 3-bet.`;
      if (hand.length === 3 && hand[2] === 'o') return `This raiser folds, but ${name} is the wrong hand to bluff with: offsuit and unpaired, it rarely makes a strong hand when called. Bluff with ${BLUFF_HANDS}.`;
      return `${range} ${name} is not in it, and it is not one of the bluffing hands either: ${unbroken(BLUFF_TOKENS.join(', '))}.`;
  }
}

/** What is wrong with one wrong answer in particular. */
function explainPick(result, hand) {
  return (picked) => ({
    value: {
      bluff: 'A bluff wants better hands to fold. This hand wants worse hands to call.',
      none: 'Not 3-betting wins less with a hand that is ahead of the hands that call.',
    },
    bluff: {
      value: 'For value, worse hands would have to call, and almost nothing worse calls a 3-bet here.',
      none: 'This is the one kind of raiser a bluff works on.',
    },
    none: {
      value: 'For value, worse hands have to call it. Here the hands that call are better.',
      bluff: BLUFF.has(hand) ? 'Right hand, wrong opponent: a bluff needs a raiser who folds.' : 'It is not one of the bluffing hands.',
    },
  })[result.answer][picked];
}

const OPTIONS = [
  { id: 'value', label: 'Value 3-bet' },
  { id: 'bluff', label: 'Bluff 3-bet' },
  { id: 'none', label: "Don't 3-bet" },
];
// The kind of mistake each wrong answer is. Mixing up value and bluff is no habit to name.
const PICK_LEAKS = {
  value: { none: 'passive', bluff: false },
  bluff: { none: 'passive', value: false },
  none: { value: 'wild', bluff: 'wild' },
};

/** The situation as a spot for the drill. */
export function whichSpot(seat, read, hand) {
  const result = whichThreeBet(seat, read, hand);
  if (!result) return null;
  const known = READS[read];
  return {
    key: `${seat}:${read}:${hand}`,
    title: `${capital(A_RAISE[seat])}, ${known.note ? `${known.note[0].toLowerCase()}${known.note.slice(1)}` : 'no read'}`,
    // The button's raise is answered from the blinds; any other raise from the button.
    hero: { seat: seat === 'BTN' ? pick(['SB', 'BB']) : 'BTN', hand },
    reads: known.type ? { [seat]: known.type } : undefined,
    notes: known.note ? { [seat]: known.note } : undefined,
    action: [[seat, 'raise', 3]],
    question: 'Do you 3-bet? For value, as a bluff, or not at all?',
    options: OPTIONS,
    shuffle: false,
    correct: [result.answer],
    leaks: PICK_LEAKS[result.answer],
    why: reason(seat, read, hand, result.kind),
    explain: explainPick(result, hand),
    note: result.answer === 'none' ? CALL_OR_FOLD : undefined,
  };
}

// ---- What the drill deals

// Good hands that are not always a value 3-bet: asked wherever they fall just outside the range.
const STRONG = ['QQ', 'JJ', 'TT', '99', 'AKo', 'AQs', 'AQo', 'AJs', 'AJo', 'ATs', 'KQs', 'KJs', 'KQo'];
// Outside the hands added against a raiser who opens too many hands.
const NOT_MERGED = ['A8s', 'K9s', 'Q9s', 'JTs', 'J9s', 'KJo', 'QJo', 'ATo', 'A4s', '76s', '44'];
// Hands that are wrong for a bluff whoever raises.
const NOT_BLUFFS = ['K7o', 'Q8o', '76o', 'T9o', 'A5o', 'A3o', 'J4s', 'K5s', 'Q6s', '93s'];

const SEAT_DIST = Object.fromEntries(SEAT_CHARTS.map((c) => [c.id, c.dist]));

/**
 * Every situation the drill can ask, in kinds. `part` is the filter it belongs
 * to: 'seat' (no read), 'loose' (opens too many hands) or 'bluff' (folds, or does not).
 */
export const WHICH_DECK = (() => {
  const items = [];
  const add = (kind, part, seat, read, hand, w = 1) => {
    const result = whichThreeBet(seat, read, hand);
    const wanted = { value: 'value', merged: 'value', bluff: 'bluff' }[kind] || 'none';
    if (result && result.answer === wanted) items.push({ kind, part, seat, read, hand, w });
  };
  for (const seat of RAISERS) {
    const late = LATE.includes(seat);
    for (const hand of VALUE[seat].always) {
      // The hands on the edge of the range come up most.
      const w = Math.max(edgeWeight(SEAT_DIST[seat].get(hand)), 0.1);
      add('value', 'seat', seat, 'none', hand, w);
      add('value', 'bluff', seat, 'folds', hand, w / 2);
      add('value', 'bluff', seat, 'sticky', hand, w / 2);
      if (late) add('value', 'loose', seat, 'loose', hand, w / 2);
    }
    for (const hand of STRONG) {
      add('near', 'seat', seat, 'none', hand);
      add('near', 'bluff', seat, 'folds', hand, 0.3);
    }
    for (const hand of BLUFF) {
      add('bluff', 'bluff', seat, 'folds', hand);
      add('unread', 'bluff', seat, 'none', hand, 0.6);
      add('unread', 'bluff', seat, 'sticky', hand, 0.6);
    }
    for (const hand of NOT_BLUFFS) add('wrong-hand', 'bluff', seat, 'folds', hand);
    if (late) {
      for (const hand of MERGE) add('merged', 'loose', seat, 'loose', hand);
      for (const hand of NOT_MERGED) add('not-merged', 'loose', seat, 'loose', hand);
    }
  }
  return items;
})();

// How often each kind comes up: about a third value, a quarter bluff, the rest not a 3-bet.
const MIX = { value: 3, near: 2.5, merged: 2.5, 'not-merged': 1.5, bluff: 4, unread: 2, 'wrong-hand': 1.5 };
// On its own, the loose-raiser part needs more hands that stay out, or "value" is always right.
const MIX_BY_PART = { loose: { value: 1.5, merged: 3, 'not-merged': 3.5 } };

export const WHICH_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'seat', label: 'By seat' },
  { value: 'loose', label: 'Loose raiser' },
  { value: 'bluff', label: 'Bluffs' },
];

/** The next situation for "Which 3-bet?": a kind first, then the least settled hand of that kind. */
export function nextWhichSpot(getFilter) {
  return (round) => {
    const part = getFilter();
    const pool = part === 'ALL' ? WHICH_DECK : WHICH_DECK.filter((x) => x.part === part);
    const kinds = [...new Set(pool.map((x) => x.kind))];
    const kind = weightedPick(kinds, (k) => (MIX_BY_PART[part] || MIX)[k]);
    const keyOf = (x) => `${x.seat}:${x.read}:${x.hand}`;
    const all = pool.filter((x) => x.kind === kind);
    // Not the hand just asked, in any seat.
    const fresh = all.filter((x) => !round.recent.some((key) => key.endsWith(`:${x.hand}`)));
    const item = weightedPick(fresh.length ? fresh : all, (x) => x.w * boxWeight(stat(TOPIC, 'hands', keyOf(x))));
    return whichSpot(item.seat, item.read, item.hand);
  };
}

// ---- The record of missed hands, by raiser

/** Every answer given for this hand against this seat, whatever the read. */
export function statBySeat(seat, hand) {
  let n = 0;
  let c = 0;
  for (const read of Object.keys(READS)) {
    const st = stat(TOPIC, 'hands', `${seat}:${read}:${hand}`);
    if (st) {
      n += st.n;
      c += st.c;
    }
  }
  return n ? { n, c } : null;
}

/** One line on what the hand is against a raise from this seat. */
export function describeAgainst(seat, hand) {
  const v = VALUE[seat];
  if (v.always.has(hand)) return `Always a value 3-bet against ${A_RAISE[seat]}.`;
  if (v.maybe.has(hand) || (LATE.includes(seat) && MERGE.has(hand))) return 'A value 3-bet only against a raiser who opens too many hands.';
  if (BLUFF.has(hand)) return 'A bluff 3-bet, and only against a raiser who folds to 3-bets.';
  return `Not a 3-bet against ${A_RAISE[seat]}.`;
}

// ---- "Play the spot": the written spots, grouped the way the lessons run

export const GROUPS = [
  { value: 'ALL', label: 'All', lessons: null },
  { value: 'bet', label: '3-betting', lessons: ['value', 'narrow', 'merged', 'bluff'] },
  { value: 'face', label: 'Facing a 3-bet', lessons: ['face3', 'adjust'] },
  { value: 'four', label: '4-bets', lessons: ['4bet', 'face4'] },
];
