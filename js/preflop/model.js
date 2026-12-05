// Opening ranges: what to ask next, and how well each seat is known.
import {
  POS, POSITIONS, SEAT_IDS, ALL_HANDS, LADDER, NOTE_ROWS, RANKS, explain, rowHands, rowOf, cellOf, firstSeat, OPEN_SIZE_BB, rowNoun, rowRule, atSeat,
} from '../ranges.js';
import { HOOKS } from '../data/preflop-ranges.js';
import { stat, bucketOf, logOf } from '../store.js';
import { weightedPick, shuffle } from '../dom.js';
import { boxWeight, SOLID } from '../drill.js';

export const TOPIC = 'open';

export const handStat = (seat, hand) => stat(TOPIC, 'hands', `${seat}:${hand}`);
export const edgeStat = (seat, row) => stat(TOPIC, 'edges', `${seat}:${row}`);

/**
 * The rows worth asking a seat about: every row down to its last one with a
 * hand in it, plus the first empty row beyond, so "none" is sometimes the
 * right answer.
 */
export function quizRows(seatId) {
  const pos = POS[seatId];
  const lastTop = (kind) => {
    let last = -1;
    for (const key of NOTE_ROWS) if (key[1] === kind && pos.rows[key].label) last = RANKS.indexOf(key[0]);
    return last;
  };
  const limit = { s: lastTop('s') + 1, o: lastTop('o') + 1 };
  return ['pairs', ...['s', 'o'].flatMap((kind) =>
    [...RANKS.slice(0, Math.min(limit[kind], 11) + 1)].map((r) => r + kind))];
}

// ---- Raise or fold

const memo = (fn) => {
  const seen = {};
  return (seat) => seen[seat] || (seen[seat] = fn(seat));
};

/**
 * The hands worth asking a seat about. Raises: the lowest hand of each row and
 * the one above it. Folds: the two hands below the lowest, and the best hand
 * of each row the seat does not open at all.
 */
export const borderline = memo((seatId) => {
  const pos = POS[seatId];
  const raise = [];
  const fold = [];
  for (const key of quizRows(seatId)) {
    const all = rowHands(key);
    const low = pos.rows[key].lowest;
    if (!low) {
      fold.push(all[0]);
      continue;
    }
    const at = all.indexOf(low);
    raise.push(...all.slice(Math.max(0, at - 1), at + 1).filter((hand) => pos.hands.has(hand)));
    fold.push(...all.slice(at + 1, at + 3));
  }
  return { raise, fold };
});

/** Hands nobody should have to think about: far inside the range, or far outside it. */
const obvious = memo((seatId) => {
  const pos = POS[seatId];
  const near = new Set([...borderline(seatId).raise, ...borderline(seatId).fold]);
  const far = ALL_HANDS.filter((hand) => !near.has(hand) && pos.dist.get(hand) >= 3);
  return { raise: far.filter((hand) => pos.hands.has(hand)), fold: far.filter((hand) => !pos.hands.has(hand)) };
});

/**
 * A seat and a hand to ask about. Seats you know less well come up more, raise
 * and fold are equally likely, and the hand sits next to the lowest hand of
 * its row. `avoid` lists keys ('CO:K9s') not to ask again. `easy` asks for one
 * of the obvious hands instead: a round has a couple of those and no more.
 */
export function pickHand(seats, avoid = [], { easy = false } = {}) {
  const skip = new Set(avoid);
  const weight = (seat, hand) => boxWeight(handStat(seat, hand));
  const seat = weightedPick(seats, (s) => {
    const all = [...borderline(s).raise, ...borderline(s).fold];
    return all.reduce((sum, hand) => sum + weight(s, hand), 0) / all.length;
  });
  const side = Math.random() < 0.5 ? 'raise' : 'fold';
  const other = side === 'raise' ? 'fold' : 'raise';
  const from = easy ? obvious(seat) : borderline(seat);
  const fresh = (list) => list.filter((hand) => !skip.has(`${seat}:${hand}`));
  // The wanted side first, then the other, and only then a hand already asked.
  const pool = [fresh(from[side]), fresh(from[other]), from[side], from[other], borderline(seat)[side]].find((list) => list.length);
  return { seat, hand: weightedPick(pool, (hand) => weight(seat, hand)) };
}

/**
 * The nearest hand a seat plays the other way: for a hand it folds, the lowest
 * hand of the same row; for a hand it opens, the first one below the lowest.
 */
export function neighbour(seatId, hand) {
  const pos = POS[seatId];
  const inside = pos.hands.has(hand);
  const all = rowHands(rowOf(hand));
  const low = pos.rows[rowOf(hand)].lowest;
  if (!inside && low) return low;
  if (inside && all[all.indexOf(low) + 1]) return all[all.indexOf(low) + 1];
  // No line to cross in this row: take the closest square on the chart instead.
  const [r, c] = cellOf(hand);
  const gap = (other) => Math.max(Math.abs(cellOf(other)[0] - r), Math.abs(cellOf(other)[1] - c));
  const across = ALL_HANDS.filter((other) => pos.hands.has(other) !== inside);
  const kind = (h) => h[2] || 'p';
  return across.sort((a, b) => gap(a) - gap(b) || (kind(a) === kind(hand) ? 0 : 1) - (kind(b) === kind(hand) ? 0 : 1))[0];
}

/**
 * A round made of the hands given: each once, with its neighbour on the other
 * side of the line, so the right answer is not the same every time.
 */
export function weakDeck(items) {
  const deck = new Map();
  for (const { seat, hand } of items) deck.set(`${seat}:${hand}`, { seat, hand });
  for (const { seat, hand } of items) {
    const near = neighbour(seat, hand);
    if (!deck.has(`${seat}:${near}`)) deck.set(`${seat}:${near}`, { seat, hand: near });
  }
  return shuffle([...deck.values()]);
}

/** 'CO:K9s' keys back to { seat, hand }, leaving out anything that is not a hand at a seat. */
export const fromKeys = (keys) => (keys || [])
  .map((key) => String(key).split(':'))
  .filter(([seat, hand]) => POS[seat] && POS[seat].dist.has(hand))
  .map(([seat, hand]) => ({ seat, hand }));

// ---- Lowest hand

export function pickRow(seats, avoid = []) {
  const all = seats.flatMap((seat) => quizRows(seat).map((row) => ({ kind: 'row', seat, row })));
  const fresh = all.filter((it) => !avoid.includes(`${it.seat}:${it.row}`));
  // A row the seat does not open at all is worth asking, but less often.
  return weightedPick(fresh.length ? fresh : all,
    (it) => boxWeight(edgeStat(it.seat, it.row)) * (POS[it.seat].rows[it.row].lowest ? 1 : 0.5));
}

/**
 * The lowest-hand question for one row at one seat, as a spot for the shared drill.
 * Going below the lowest hand is opening too many hands; stopping above it, too few.
 */
export function edgeSpot(seat, row, chart = null) {
  const pos = POS[seat];
  if (!pos || !pos.rows[row]) return null;
  const all = rowHands(row);
  const low = pos.rows[row].lowest;
  const at = low ? all.indexOf(low) : -1;
  const options = [...all.map((hand) => ({ id: hand, label: hand })), ...(row === 'pairs' ? [] : [{ id: 'none', label: 'None' }])];
  const leaks = {};
  all.forEach((hand, i) => { if (hand !== low) leaks[hand] = i > at ? 'loose' : 'tight'; });
  if (low) leaks.none = 'tight';
  return {
    topic: TOPIC,
    bucket: 'edges',
    key: `${seat}:${row}`,
    title: `${seat}: lowest ${rowNoun(row)}`,
    question: `What is the lowest ${rowNoun(row)} you open ${atSeat(seat, false)}?`,
    options,
    correct: [low || 'none'],
    shuffle: false,
    leaks,
    why: rowRule(seat, row) + (pos.sameAs ? " The small blind uses the cutoff's hands." : ''),
    lens: chart ? { chart, hand: low || all[0] } : null,
  };
}

/**
 * Hands for the question the other way round, "which seat opens this first?":
 * the lowest hand of every row at every seat, and the first hand the button folds.
 * `first` is the index of the seat in LADDER, or -1 when no seat opens it.
 */
export const SEAT_QUIZ = (() => {
  const out = new Map();
  for (const key of NOTE_ROWS) {
    const all = rowHands(key);
    for (const id of LADDER) {
      const low = POS[id].rows[key].lowest;
      if (low) out.set(low, firstSeat(low));
    }
    const last = POS[LADDER[LADDER.length - 1]].rows[key].lowest;
    const below = last ? all[all.indexOf(last) + 1] : null;
    if (below) out.set(below, -1);
  }
  return [...out].map(([hand, first]) => ({ kind: 'seat', hand, first }));
})();

export function pickSeatQuestion(avoid = []) {
  const fresh = SEAT_QUIZ.filter((it) => !avoid.includes(`first:${it.hand}`));
  return weightedPick(fresh.length ? fresh : SEAT_QUIZ,
    (it) => boxWeight(stat(TOPIC, 'edges', `first:${it.hand}`)) * (it.first < 0 ? 0.5 : 1));
}

// ---- Ways to remember

const oneApart = (hand) => hand.length === 3 && RANKS.indexOf(hand[1]) - RANKS.indexOf(hand[0]) === 1;

/**
 * The ways to remember that bear on one row at one seat, the most specific
 * first. With no hand given, the row's lowest hand stands in for it.
 */
export function hooksFor(seatId, row, hand = null) {
  const seat = POS[seatId].sameAs || seatId;
  const probe = hand || POS[seat].rows[row].lowest || rowHands(row)[0];
  const fits = HOOKS.filter((k) => k.rows && k.rows.includes(row)
    && (!k.seats || k.seats.includes(seat)) && (!k.connectors || oneApart(probe)));
  return [...fits.filter((k) => k.seats), ...fits.filter((k) => !k.seats)].map((k) => k.text);
}

// ---- How well it is known

/** One seat: answers, how many were right, and how many of its borderline hands are known. */
export function seatSummary(seat) {
  let n = 0;
  let c = 0;
  for (const hand of ALL_HANDS) {
    const st = handStat(seat, hand);
    if (st) {
      n += st.n;
      c += st.c;
    }
  }
  const near = [...borderline(seat).raise, ...borderline(seat).fold];
  const known = near.filter((hand) => (handStat(seat, hand) || { b: 0 }).b >= SOLID).length;
  return { n, c, known, near: near.length };
}

/** The drills of this chapter, by the id their answers are kept under. */
export const LOGS = ['open/drill', 'open/edges', 'open/layers', 'open/paint', 'open/facts'];

/**
 * Questions answered in this chapter's drills and how many were right. Read
 * from the history, where a painted chart is one answer, not one per square.
 */
export function totals() {
  let n = 0;
  let c = 0;
  for (const id of LOGS) {
    for (const day of Object.values((logOf(id) || {}).d || {})) {
      n += Number(day[0]) || 0;
      c += Number(day[1]) || 0;
    }
  }
  return { n, c };
}

/** Hands missed and not yet known again, worst first. */
export function weakest(limit = 8) {
  const out = [];
  for (const [key, st] of Object.entries(bucketOf(TOPIC, 'hands'))) {
    const [seat, hand] = key.split(':');
    const misses = st.n - st.c;
    if (!misses || st.b >= SOLID || !POS[seat] || !POS[seat].dist.has(hand)) continue;
    out.push({ key, seat, hand, n: st.n, misses, b: st.b, t: st.t || 0 });
  }
  out.sort((a, b) => a.b - b.b || b.misses / b.n - a.misses / a.n || b.misses - a.misses || b.t - a.t);
  return out.slice(0, limit);
}

/** Rows of the Lowest hand drill answered right twice running, out of all it asks. */
export function lowestKnown() {
  let total = 0;
  let known = 0;
  for (const seat of SEAT_IDS) {
    for (const row of quizRows(seat)) {
      total += 1;
      const st = edgeStat(seat, row);
      if (st && st.b >= SOLID) known += 1;
    }
  }
  return { known, total };
}

export const play = (inside) => (inside ? `Raise to ${OPEN_SIZE_BB}bb` : 'Fold');

/** The correct play and the rule behind it, as one line. */
export function verdictLine(seat, hand) {
  const info = explain(seat, hand);
  return `${play(info.inRange)}. ${info.rule}`;
}

export const SEAT_OPTIONS = [{ value: 'ALL', label: 'All' }, ...POSITIONS.map((p) => ({ value: p.id, label: p.id }))];
export const seatsFor = (filter) => (filter === 'ALL' ? SEAT_IDS : [filter]);
export const isSeatFilter = (v) => SEAT_OPTIONS.some((o) => o.value === v);
export { LADDER };
