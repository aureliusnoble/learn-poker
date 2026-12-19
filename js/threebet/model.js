// 3-betting: the charts for the cheat sheet, and the drill "3-bet or not".
//
// The drill asks the question the lessons teach: this hand, this raiser's seat,
// this read. One function, whichThreeBet, gives the answer from the book's
// data, so the same situation can never get two verdicts:
//   - a hand in the value range for the raiser's seat is always a value 3-bet;
//   - a bluff candidate is a bluff 3-bet only when the read says the raiser folds to 3-bets;
//   - an optional 3-bet is a value 3-bet only when the read says the raiser opens many hands;
//   - everything else is not a 3-bet.
// Where the book leaves a hand open, whichThreeBet returns null and the hand is not asked.
import { SPOTS, CHARTS as BOOK_CHARTS, VALUE_GROUPS, RAISERS, BLUFFS, BLUFF_TOKENS, MERGED, CALL_OR_FOLD, valueText, optionalText, optionalTokens, unbroken } from '../data/threebet.js';
import { VALUE_BY_OPENER } from '../data/squeeze.js';
import { makeChart } from '../charts.js';
import { expand, describeHand } from '../ranges.js';
import { stat } from '../store.js';
import { weightedPick, pick } from '../dom.js';
import { boxWeight, edgeWeight } from '../drill.js';
import { readSpot } from '../table.js';
import { seatAt } from '../players.js';
import { opensMany, callsALot } from '../opponents.js';

export const TOPIC = 'threebet';

const setOf = (tokens) => new Set(tokens.flatMap(expand));
const A_RAISE = { UTG: 'a UTG raise', MP: 'an MP raise', CO: 'a cutoff raise', BTN: 'a button raise' };
const capital = (text) => text[0].toUpperCase() + text.slice(1);

// ---- Charts

// One chart for each raiser's seat, straight from the table of value ranges.
// The second marking is the optional 3-bets.
const seatChart = ({ id, name, seats, tokens, optional }) => {
  const chart = makeChart({
    id,
    name,
    title: `Against ${A_RAISE[seats[0]].replace(' raise', '')}${seats[1] ? ` or ${seats[1] === 'BTN' ? 'button' : seats[1]}` : ''} raise`,
    blurb: 'Always 3-bet the value hands. Add the optional 3-bets only against a raiser who opens many hands.',
    categories: [
      { id: 'value', label: 'Value 3-bet', tokens },
      { id: 'merged', label: 'Optional 3-bets', tokens: optional },
    ],
  });
  // The headline counts the hands that always 3-bet, not the optional ones.
  return { ...chart, figure: [`${chart.category('value').pct.toFixed(1)}%`, ' of hands, always'] };
};

const bookChart = (id) => BOOK_CHARTS.find((c) => c.id === id);

/** The charts on the cheat sheet: by raiser (value and optional 3-bets on one chart), then bluffs. */
export const STUDY_CHARTS = [
  ...VALUE_GROUPS.map((g) => seatChart({ id: g.seats.join('-'), name: g.seats.join(', '), seats: g.seats, tokens: g.default, optional: optionalTokens(g.seats[0]) })),
  makeChart(bookChart('bluffs')),
];

/** One chart a seat, for the map of missed hands. */
export const SEAT_CHARTS = VALUE_BY_OPENER.map((v) => seatChart({ id: v.id, name: v.id, seats: [v.id], tokens: v.default, optional: optionalTokens(v.id) }));

// ---- The answer key

/** What is known about the raiser. `type` is the label on the seat, `note` the line under the table. */
export const READS = {
  none: { type: null, note: null },
  folds: { type: 'tag', note: 'Folds a lot to 3-bets' },
  sticky: { type: 'rec', note: 'Calls a lot: rarely folds to a 3-bet' },
  loose: { type: 'lag', note: 'Opens many hands' },
};

const VALUE = Object.fromEntries(VALUE_BY_OPENER.map((v) => [v.id, { always: setOf(v.default), maybe: setOf(v.optional) }]));
const BLUFF = setOf(BLUFF_TOKENS);
// The book's chart of hands to add against a raiser who opens many hands (it
// calls them merged 3-bets; the app calls every such hand optional). TT sits
// between 99, which the book names, and JJ, so it is one too.
const MERGE = setOf([...MERGED.named, 'TT', ...MERGED.chart]);
// The book's example is taught against a late raiser, so that is where the read is used.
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
  // Without that read the optional 3-bets can go either way, so they are not asked.
  if (v.maybe.has(hand)) return null;
  if (BLUFF.has(hand)) return read === 'folds' ? { answer: 'bluff', kind: 'bluff' } : { answer: 'none', kind: read === 'sticky' ? 'no-fold' : 'no-read' };
  return { answer: 'none', kind: 'weak' };
}

const nameOf = (hand) => (hand.length === 2 ? hand : describeHand(hand));
const bluffKind = (hand) => BLUFFS.find((b) => setOf(b.tokens).has(hand));

/** The rule that decides the hand, in the lesson's words. */
function reason(seat, read, hand, kind) {
  const name = nameOf(hand);
  const range = `Against ${A_RAISE[seat]} the value range is ${valueText(seat)}.`;
  switch (kind) {
    case 'always':
      return `${range} ${name} is in it: enough worse hands call.${read === 'sticky' ? ' A raiser who rarely folds is just what a value 3-bet wants.' : read === 'folds' ? ' The read does not change a value 3-bet.' : ''}`;
    case 'merged':
      return `${name} is an optional 3-bet against ${A_RAISE[seat]}. This raiser opens many hands, so it is ahead of enough of the hands that call: 3-bet it for value.`;
    case 'loose-bluff':
      return `${name} is a hand to bluff with, and a bluff needs a raiser who folds a lot. All you know is that this one opens many hands.`;
    case 'loose-weak':
      return `Even against a raiser who opens many hands, ${name} is not ahead of enough of the hands that call. It is not an optional 3-bet against ${A_RAISE[seat]}.`;
    case 'bluff':
      return `${name} is ${bluffKind(hand).one}: it can still make a strong hand when called. This raiser folds a lot to 3-bets, so the bluff often wins at once.`;
    case 'no-read':
      return `${name} is a hand to bluff with, but you have no read that this raiser folds a lot to 3-bets. At the lowest stakes most players call a lot.`;
    case 'no-fold':
      return 'A bluff only works if they fold, and this raiser rarely does. Against them, 3-bet for value only.';
    default:
      if (read !== 'folds') return `${range} ${name} is not in it: most of the hands that call a 3-bet are better.`;
      if (STRONG.includes(hand)) return `${range} ${name} is not in it, and it is too good to turn into a bluff. The hands in between do not 3-bet.`;
      if (hand.length === 3 && hand[2] === 'o') return `This raiser folds, but ${name} is the wrong hand to bluff with: offsuit and unpaired, it rarely makes a strong hand when called.`;
      return `${range} ${name} is not in it, and it is not one of the bluffing hands either: ${unbroken(BLUFF_TOKENS.join(', '))}.`;
  }
}

/**
 * The read of chapter 3 that a table gives on the raiser in `seat`:
 * 'folds' | 'sticky' | 'loose' | 'none'. The note under the table decides when
 * it is one of this chapter's; otherwise the kind of player does. Nothing but
 * the note says a raiser folds to 3-bets.
 */
export function raiserRead(spot, seat) {
  const note = (spot.notes || {})[seat];
  const byNote = Object.keys(READS).find((id) => READS[id].note && READS[id].note === note);
  if (byNote) return byNote;
  const type = (spot.reads || {})[seat];
  if (callsALot(type)) return 'sticky';
  if (opensMany(type)) return 'loose';
  return 'none';
}

/**
 * What a read on the raiser adds to another chapter's chart: the optional
 * 3-bets against a raiser who opens many hands, and the bluffs against one who
 * folds a lot to 3-bets. Null when the read changes nothing, so the chapter's
 * own chart decides. The drill "Value, bluff or neither" and every other
 * engine then give the same answer on the same table.
 */
export function readThreeBet(spot, seat, hand) {
  if (!VALUE[seat]) return null;
  const read = raiserRead(spot, seat);
  if (read === 'none') return null;
  const result = whichThreeBet(seat, read, hand);
  if (!result || (result.kind !== 'merged' && result.kind !== 'bluff')) return null;
  return { read, kind: result.kind, key: `${seat}:${read}:${hand}`, why: reason(seat, read, hand, result.kind) };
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
      bluff: BLUFF.has(hand) ? 'Right hand, wrong opponent: a bluff needs a raiser who folds a lot.' : 'It is not one of the bluffing hands.',
    },
  })[result.answer][picked];
}

// In a fixed order, from doing least to doing most.
const OPTIONS = [
  { id: 'none', label: "Don't 3-bet" },
  { id: 'bluff', label: 'Bluff 3-bet' },
  { id: 'value', label: 'Value 3-bet' },
];
// The kind of mistake each wrong answer is. Mixing up value and bluff is no habit to name.
const PICK_LEAKS = {
  value: { none: 'passive', bluff: false },
  bluff: { none: 'passive', value: false },
  none: { value: 'wild', bluff: 'wild' },
};

/** The situation as a spot for the drill. */
export function whichSpot(seat, read, hand, table = 6) {
  const result = whichThreeBet(seat, read, hand);
  if (!result) return null;
  const known = READS[read];
  return {
    // At a smaller table the same hand is dealt there (js/players.js).
    ...(table < 6 ? { players: table } : {}),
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
// Just outside the optional 3-bets against a raiser who opens many hands.
const NOT_MERGED = ['A8s', 'K9s', 'Q9s', 'JTs', 'J9s', 'KJo', 'QJo', 'ATo', 'A4s', '76s', '44'];
// Hands that are wrong for a bluff whoever raises.
const NOT_BLUFFS = ['K7o', 'Q8o', '76o', 'T9o', 'A5o', 'A3o', 'J4s', 'K5s', 'Q6s', '93s'];

const SEAT_DIST = Object.fromEntries(SEAT_CHARTS.map((c) => [c.id, c.dist]));

/**
 * Every situation the drill can ask, in kinds. `part` is the filter it belongs
 * to: 'seat' (no read), 'loose' (opens many hands) or 'bluff' (folds a lot, or does not).
 * The filter 'reads' is the last two together: the lesson "Reading the raiser".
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
  { value: 'seat', label: 'By raiser' },
  { value: 'reads', label: 'With a read' },
  { value: 'loose', label: 'Opens many hands' },
  { value: 'bluff', label: 'Bluffs' },
];

/** The next situation for "3-bet or not": a kind first, then the least settled hand of that kind. */
export function nextWhichSpot(getFilter, table = 6) {
  return (round) => {
    const part = getFilter();
    const every = part === 'ALL' ? WHICH_DECK
      : part === 'reads' ? WHICH_DECK.filter((x) => x.part !== 'seat')
      : WHICH_DECK.filter((x) => x.part === part);
    // At a smaller table, the raisers who sit there.
    const here = table < 6 ? every.filter((x) => seatAt(x.seat, table)) : every;
    const at = here.length ? table : 6;
    const pool = here.length ? here : every;
    const kinds = [...new Set(pool.map((x) => x.kind))];
    const kind = weightedPick(kinds, (k) => (MIX_BY_PART[part] || MIX)[k]);
    const keyOf = (x) => `${x.seat}:${x.read}:${x.hand}`;
    const all = pool.filter((x) => x.kind === kind);
    // Not the hand just asked, in any seat.
    const fresh = all.filter((x) => !round.recent.some((key) => key.endsWith(`:${x.hand}`)));
    const item = weightedPick(fresh.length ? fresh : all, (x) => x.w * boxWeight(stat(TOPIC, 'hands', keyOf(x))));
    return whichSpot(item.seat, item.read, item.hand, at);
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
  if (v.maybe.has(hand) || (LATE.includes(seat) && MERGE.has(hand))) return 'An optional 3-bet: a value 3-bet only against a raiser who opens many hands.';

  if (BLUFF.has(hand)) return 'A bluff 3-bet, and only against a raiser who folds to 3-bets.';
  return `Not a 3-bet against ${A_RAISE[seat]}.`;
}

// ---- When they re-raise you
//
// The book gives no chart for facing a 3-bet or a 4-bet: it gives a question
// (strong hands only, or bluffs too?) and worked hands. So the rule is kept as
// those hands. A table is answered by the written spot with the same hand, the
// same number of raises, the same read on the player who re-raised, and the
// same side of position. Anything else the book does not decide.

const plainSpot = (s) => s.hero && s.hero.hand && s.options.every((o) => typeof o === 'string');
/** The written spots where the hero has raised and been re-raised. */
export const FACING_SPOTS = SPOTS.filter((s) => plainSpot(s) && (s.action || []).length >= 2 && !s.options.includes('pass'));

/**
 * The play when your raise has been re-raised: the written spot that matches
 * this table, as { ...spot, key }, or null where the book has none.
 */
export function adviseFacing(spot, info = readSpot(spot)) {
  if (info.level < 3 || !info.villain) return null;
  const type = (spot.reads || {})[info.villain] || 'unknown';
  const match = FACING_SPOTS.find((s) => {
    if (s.hero.hand !== spot.hero.hand) return false;
    const at = readSpot(s);
    return at.level === info.level && ((s.reads || {})[at.villain] || 'unknown') === type && at.inPosition === info.inPosition;
  });
  return match ? { ...match, key: match.id } : null;
}

// ---- "Read the table": the written spots, grouped the way the lessons run

export const GROUPS = [
  { value: 'ALL', label: 'All', lessons: null },
  { value: 'bet', label: '3-betting', lessons: ['value', 'narrow', 'merged', 'bluff'] },
  { value: 'face', label: 'Facing a 3-bet', lessons: ['face3', 'adjust'] },
  { value: 'four', label: '4-bets', lessons: ['4bet', 'face4'] },
];
