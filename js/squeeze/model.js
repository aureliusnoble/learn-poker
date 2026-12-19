// A raise and a caller in front: squeeze, over-call or fold.
import {
  VALUE_BY_OPENER, OVER_CALL, OVER_CALL_OR_3BET, NEVER_OVER_CALL, OFFSUIT_OVER_CALLS, MIN_RAISE, FLOOR, rangeText,
} from '../data/squeeze.js';
import { DEFENCE } from '../data/blinds.js';
import { expand, describeHand, rankPlural, rankWord, RANKS } from '../ranges.js';
import { makeChart } from '../charts.js';
import { readSpot, tablesWith } from '../table.js';
import { seatAt } from '../players.js';
import { threeBetSize } from '../sizing.js';
import { stat } from '../store.js';
import { weightedPick, pick } from '../dom.js';
import { boxWeight, edgeWeight } from '../drill.js';
import { typesWhere, behindThreat } from '../opponents.js';

export const TOPIC = 'squeeze';

const set = (tokens) => new Set(tokens.flatMap(expand));
const PLAIN = set(OVER_CALL); // the hands that only ever over-call
const SIX = set(OVER_CALL_OR_3BET); // stronger: they squeeze or over-call, depending on who raised
const OVER = new Set([...PLAIN, ...SIX]);
const NEVER = set(NEVER_OVER_CALL);
// With a 3-bettor behind, these two can still call: they can carry on against the 3-bet.
// The chapter on calling a raise names the same two hands for the same reason.
const STANDS = new Set(['JJ', 'AQs']);
const VALUE = Object.fromEntries(VALUE_BY_OPENER.map((v) => [v.id, {
  default: set(v.default),
  optional: set(v.optional),
  label: rangeText(v.default),
}]));

// What a read says about a raiser, and about a caller.
// Read from the one opponent model (opponents.js).
const LOOSE_RAISER = typesWhere((t) => t.opens === 'many');
const TIGHT_RAISER = typesWhere((t) => t.opens === 'few');
const WEAK_CALLER = typesWhere((t) => t.calls);
const STRONG_CALLER = typesWhere((t) => t.tightCaller);

// A raise by the seat it comes from, as it reads in a sentence.
const RAISE = { UTG: 'a UTG raise', MP: 'an MP raise', CO: 'a cutoff raise', BTN: 'a button raise' };
const capital = (text) => text[0].toUpperCase() + text.slice(1);

/** One chart per seat the raise can come from. Feedback and progress use them. */
export const CHARTS = VALUE_BY_OPENER.map((v) => makeChart({
  id: v.id,
  name: `vs ${v.id}`,
  title: `Against ${RAISE[v.id]}`,
  categories: [
    { id: 'value3bet', label: 'Squeeze', tokens: v.default },
    { id: 'merged', label: 'Optional squeezes', tokens: v.optional },
    { id: 'gap', label: 'Over-call', tokens: [...OVER_CALL_OR_3BET, ...OVER_CALL] },
  ],
}));
const CHART = Object.fromEntries(CHARTS.map((c) => [c.id, c]));

/**
 * The same charts for the cheat sheet: one for each different range, so the
 * cutoff and the button share a tab. The headline is the share of hands that
 * always squeeze.
 */
export const STUDY_CHARTS = VALUE_BY_OPENER
  .filter((v, i, all) => all.findIndex((x) => rangeText(x.default) === rangeText(v.default)) === i)
  .map((v) => {
    const seats = VALUE_BY_OPENER.filter((x) => rangeText(x.default) === rangeText(v.default)).map((x) => x.id);
    const chart = makeChart({
      id: v.id,
      name: `${seats.join(' or ')} raises`,
      title: `${seats.join(' or ')} raises, and someone calls`,
      categories: [
        { id: 'value3bet', label: 'Squeeze', tokens: v.default },
        { id: 'merged', label: 'Optional squeezes', tokens: v.optional },
        { id: 'gap', label: 'Over-call', tokens: [...OVER_CALL_OR_3BET, ...OVER_CALL] },
      ],
    });
    return { ...chart, figure: [`${chart.category('value3bet').pct.toFixed(1)}%`, ' of hands always squeeze'] };
  });

// The key a hand's answers are kept under. The play can turn on a 3-bettor
// behind (':3b') or on a loose raiser and a weak caller (':w'), so those are
// kept apart, and added together again for the "Your misses" chart.
const SUFFIXES = ['', ':3b', ':w'];

/** Every answer given with one hand against one raiser, whatever else was at the table. */
export function handStat(chart, hand) {
  let total = null;
  for (const suffix of SUFFIXES) {
    const st = stat(TOPIC, 'hands', `${chart.id}:${hand}${suffix}`);
    if (st) total = { n: (total ? total.n : 0) + st.n, c: (total ? total.c : 0) + st.c };
  }
  return total;
}

/** What the chart says to do with a hand, in a sentence, for the "Your misses" page. */
export function describePlay(chart, hand) {
  const cat = chart.categoryOf(hand);
  const where = `against ${RAISE[chart.id]} and a caller`;
  if (cat === 'value3bet') return `Squeeze ${where}.`;
  if (cat === 'merged') return `An optional squeeze ${where}: squeeze only when the raiser opens many hands and the caller calls a lot.`;
  if (cat === 'gap') return `Over-call ${where}.`;
  return `Fold ${where}.`;
}

const PLAYS = ['fold', 'call', '3bet'];
// Said after the reason when an answer is missed, and only where the rule is
// exactly one already learned (test/r4-content.test.mjs computes both).
export const LINKS = {
  sameRange: 'It is the same range as your 3-bet against this raiser.',
  sameBehind: 'It is the same rule as for calling a raise.',
};
const isOffsuit = (hand) => hand.length === 3 && hand[2] === 'o';
const isPair = (hand) => hand.length === 2;
// "Pocket kings are", "K9 suited is".
const named = (hand) => `${describeHand(hand)} ${isPair(hand) ? 'are' : 'is'}`;
const listed = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const offsuitTwo = OFFSUIT_OVER_CALLS.map((h) => describeHand(h)).join(' and ');
// A read as it completes "UTG is ...", and a seat as it reads in a sentence.
const IS_A = {
  lag: 'a player who opens many hands', rec: 'a player who calls a lot', maniac: 'a player who raises a lot',
  passive: 'a player who calls a lot', station: 'a player who calls a lot',
};
const THE = { UTG: 'UTG', MP: 'MP', CO: 'the cutoff', BTN: 'the button', SB: 'the small blind', BB: 'the big blind' };
const The = (seat) => THE[seat][0].toUpperCase() + THE[seat].slice(1);

/** Why a hand on the over-calling chart is there, in a clause. */
function overReason(hand) {
  if (isPair(hand)) return `pairs from tens down to ${rankPlural(FLOOR.pair[0])} over-call, hoping to flop a set`;
  if (hand[0] === 'A') return 'small suited aces (A5s to A2s) over-call';
  const gap = RANKS.indexOf(hand[1]) - RANKS.indexOf(hand[0]);
  if (gap === 1) return `suited connectors over-call, down to ${FLOOR.connector}`;
  return 'it is one of the suited hands on the over-calling chart';
}

/**
 * Why a hand folds, naming the edge of the chart it falls outside.
 * `blunt` leaves the edge out: for the blinds against a late raise, where the
 * chapter on the blinds draws its own, wider lines.
 */
function foldReason(hand, opener, blunt) {
  const value = VALUE[opener];
  if (blunt) return `${named(hand)} not in the squeezing range against ${RAISE[opener]}, and not on the over-calling chart.`;
  if (isOffsuit(hand)) {
    return `${named(hand)} not in the squeezing range against ${RAISE[opener]} (${value.label}), and offsuit hands do not over-call. Only ${offsuitTwo} are strong enough to.`;
  }
  if (isPair(hand)) return `${named(hand)} below the over-calling range: the pairs stop at ${FLOOR.pair}.`;
  const top = hand[0];
  if (top === 'A') return `${named(hand)} not on the over-calling chart. The suited aces that play are ATs and better, and A5s to A2s.`;
  const row = [...OVER].filter((h) => h.length === 3 && h[0] === top && h[2] === 's')
    .sort((a, b) => RANKS.indexOf(a[1]) - RANKS.indexOf(b[1]));
  if (row.length > 1) return `${named(hand)} below the over-calling range. The suited ${rankPlural(top)} that play are ${listed(row)}.`;
  if (row.length === 1 && RANKS.indexOf(hand[1]) - RANKS.indexOf(top) > 1) return `${named(hand)} not on the over-calling chart. The only suited ${rankWord(top)} that plays is ${row[0]}.`;
  return `${named(hand)} below the over-calling range: the suited connectors stop at ${FLOOR.connector}.`;
}

/**
 * The play with a raise and at least one caller in front.
 * Where the book leaves a choice, both plays are accepted and the reason says
 * which is the default.
 */
export function adviseSqueeze(spot, info = readSpot(spot)) {
  const hand = spot.hero.hand;
  const hero = spot.hero.seat;
  const opener = info.villain;
  const value = VALUE[opener];
  const reads = spot.reads || {};
  const seats = info.frames[info.frames.length - 1].seats;
  const behind = info.order.find((s) => behindThreat(reads[s]) === '3bets' && seats[s].status === 'toact');
  const vs = `against ${RAISE[opener]}`;
  const out = { options: PLAYS };

  if (value.default.has(hand)) {
    return {
      ...out,
      correct: ['3bet'],
      leaks: { fold: 'tight', call: 'passive' },
      why: `${named(hand)} in the squeezing range ${vs} (${value.label}).${behind ? ` The player behind who 3-bets a lot changes nothing: you are raising anyway.` : ''}`,
      link: LINKS.sameRange,
    };
  }

  if (value.optional.has(hand)) {
    const other = NEVER.has(hand) ? 'fold' : 'call';
    const otherwise = other === 'fold' ? 'fold: offsuit hands do not over-call' : 'over-call';
    const loose = LOOSE_RAISER.has(reads[opener]);
    const weak = info.callers.length > 0 && info.callers.every((s) => WEAK_CALLER.has(reads[s]));
    const strongCaller = info.callers.find((s) => STRONG_CALLER.has(reads[s]));
    const lead = `${named(hand)} an optional squeeze ${vs}: squeeze only when the raiser opens many hands and the caller calls a lot.`;
    if (loose && weak) {
      return {
        ...out,
        correct: ['3bet'],
        leaks: { fold: 'tight', call: 'passive' },
        why: `${lead} That is this table: ${The(opener)} is ${IS_A[reads[opener]]} and ${listed(info.callers.map((s) => THE[s]))} ${info.callers.length > 1 ? 'call a lot' : `is ${IS_A[reads[info.callers[0]]]}`}. Squeeze.`,
      };
    }
    if (TIGHT_RAISER.has(reads[opener]) || strongCaller) {
      const because = strongCaller
        ? `${THE[strongCaller]} opens few hands and may be calling with a big hand`
        : `${THE[opener]} opens few hands, so the raise means a strong hand`;
      return {
        ...out,
        correct: [other],
        leaks: other === 'call' ? { fold: 'tight', '3bet': 'wild' } : { call: 'loose', '3bet': 'wild' },
        why: `${lead} Not here: ${because}. So ${otherwise}.`,
      };
    }
    return {
      ...out,
      correct: ['3bet', other],
      leaks: other === 'fold' ? { call: 'loose' } : { fold: 'tight' },
      why: `${lead} With no read on either player, the default is to ${otherwise}. A squeeze is fine too.`,
    };
  }

  if (OVER.has(hand)) {
    const strong = SIX.has(hand);
    const base = strong
      ? `${named(hand)} not in the squeezing range ${vs} (${value.label}), but ${isPair(hand) ? 'they are' : 'it is'} too strong to fold`
      : `${named(hand)} too weak to squeeze, but ${overReason(hand)}`;
    if (behind && STANDS.has(hand)) {
      return {
        ...out,
        correct: ['call', 'fold'],
        leaks: { '3bet': 'wild' },
        why: `${base}. ${The(behind)} 3-bets a lot and is still to act, but this hand can carry on against a 3-bet, so it still over-calls. A fold is accepted too.`,
      };
    }
    if (behind) {
      return {
        ...out,
        correct: ['fold'],
        leaks: { call: 'loose', '3bet': 'loose' },
        why: `${describeHand(hand)} would over-call, but ${THE[behind]} 3-bets a lot and is still to act. If you call, they can squeeze, and you would have to fold. Fold now.`,
        link: LINKS.sameBehind,
      };
    }
    return {
      ...out,
      correct: ['call'],
      leaks: { fold: 'tight', '3bet': 'wild' },
      why: strong && isOffsuit(hand)
        ? `${base}. It and ${describeHand(OFFSUIT_OVER_CALLS.find((h) => h !== hand))} are the only offsuit hands that over-call.`
        : `${base}.`,
    };
  }

  // The blinds against a late raise are the next chapter's ground: its lines are wider than this chart's.
  const blunt = (hero === 'SB' || hero === 'BB') && (opener === 'CO' || opener === 'BTN');
  return {
    ...out,
    correct: ['fold'],
    leaks: { call: 'loose', '3bet': 'loose' },
    why: foldReason(hand, opener, blunt),
  };
}

// ---- The hands the drill deals

// Where the hero sits. The book's own over-calls are made on the button, in
// position, or in the big blind, last to act. From the cutoff and the small
// blind, with players still to come, only squeezes and folds are dealt (`firm`).
const SHAPES = [
  { opener: 'UTG', callers: ['MP'], hero: 'BTN', w: 2 },
  { opener: 'UTG', callers: ['CO'], hero: 'BTN', w: 1.5 },
  { opener: 'MP', callers: ['CO'], hero: 'BTN', w: 2 },
  { opener: 'UTG', callers: ['MP', 'CO'], hero: 'BTN', w: 1.6 },
  { opener: 'UTG', callers: ['BTN'], hero: 'BB', w: 1 },
  { opener: 'MP', callers: ['BTN'], hero: 'BB', w: 1 },
  { opener: 'UTG', callers: ['MP', 'BTN'], hero: 'BB', w: 0.8 },
  { opener: 'MP', callers: ['CO', 'BTN'], hero: 'BB', w: 0.8 },
  { opener: 'CO', callers: ['BTN'], hero: 'BB', w: 1.5 },
  { opener: 'CO', callers: ['SB'], hero: 'BB', w: 1 },
  { opener: 'BTN', callers: ['SB'], hero: 'BB', w: 2 },
  { opener: 'CO', callers: ['BTN', 'SB'], hero: 'BB', w: 1 },
  { opener: 'UTG', callers: ['MP'], hero: 'CO', w: 0.8, firm: true },
  { opener: 'MP', callers: ['CO'], hero: 'SB', w: 0.6, firm: true },
  { opener: 'CO', callers: ['BTN'], hero: 'SB', w: 1, firm: true },
];

// Folds worth asking: one step outside a hand that plays, and the offsuit hands that look playable.
const NEAR_FOLDS = ['44', 'A9s', 'A6s', 'K9s', 'Q9s', 'J8s', 'T7s', '97s', '86s', '75s', '65s', 'KQo', 'KJo', 'QJo', 'JTo', 'AJo', 'ATo'];
// The same for a blind against a late raise: hands the chapter on the blinds folds too.
const BLIND_FOLDS = ['K8s', 'Q8s', 'J8s', 'T7s', '96s', '85s', '75s', '54s', 'A6o', 'K8o', 'Q8o', '98o'];
// An obvious fold, at most once a round.
export const EASY_FOLDS = ['J7o', 'T6o', '94s', '83s', 'K5o', 'Q6o', '82o', '73s', '96o', 'J5s', 'T4s', 'Q4s'];
const BLIND_PLAYS = {
  SB: set([...DEFENCE.value3bet, ...DEFENCE.SB.call]),
  BB: set([...DEFENCE.value3bet, ...DEFENCE.BB.call]),
};
// The hands the first lesson shows just outside the squeezing range.
const NEAR_VALUE = ['JJ', 'TT', 'AQs', 'AJs'];

/** The drill's filters, one for each lesson. The weights say how often each kind of hand comes up. */
export const FILTERS = [
  { value: 'ALL', label: 'All', tiers: { value: 2.6, optional: 1.1, six: 0.8, over: 3, fold: 2.7 } },
  // The first lesson teaches the hands and the second the size, so the first set asks no size.
  { value: 'hands', label: 'Which hands', tiers: { value: 3, optional: 1.2, near: 1.2 }, noSize: true, banner: 'Strong hands only. Is it in the squeezing range?' },
  { value: 'squeeze', label: 'Hand and size', tiers: { value: 3, optional: 1.2, near: 1.2 }, banner: 'Strong hands only. Is it in the squeezing range, and how big?' },
  { value: 'overcall', label: 'Over-calling', tiers: { over: 3.2, six: 1.2, fold: 3, optional: 0.6 }, banner: 'Hands on the over-calling chart and around its edges.' },
];

const plays = (opener, hand) => VALUE[opener].default.has(hand) || VALUE[opener].optional.has(hand) || OVER.has(hand);

/** The hands a tier can deal for one shape. */
function poolFor(tier, shape) {
  const value = VALUE[shape.opener];
  const inValue = (h) => value.default.has(h) || value.optional.has(h);
  const late = shape.opener === 'CO' || shape.opener === 'BTN';
  const blind = (shape.hero === 'SB' || shape.hero === 'BB') && late ? BLIND_PLAYS[shape.hero] : null;
  switch (tier) {
    case 'value': return [...value.default];
    // AJo is left out: its other play is a fold, and it is optional only where the hero is in a blind.
    case 'optional': return [...value.optional].filter((h) => !NEVER.has(h));
    case 'six': return [...SIX].filter((h) => !inValue(h));
    case 'near': return NEAR_VALUE.filter((h) => !inValue(h));
    case 'over': return [...PLAIN];
    case 'easy': return EASY_FOLDS.filter((h) => !plays(shape.opener, h) && !(blind && blind.has(h)));
    default: return (blind && shape.hero === 'BB' ? BLIND_FOLDS : NEAR_FOLDS)
      .filter((h) => !plays(shape.opener, h) && !(blind && blind.has(h)));
  }
}

const FIRM_TIERS = new Set(['value', 'fold', 'easy']);

// Whether every seat of a shape sits at a table of n (js/players.js).
const shapeAt = (shape, n) => [shape.opener, ...shape.callers, shape.hero].every((seat) => seatAt(seat, n));

/** The raisers the drill can deal at a table of n: the first part of its keys, `<opener>:<hand>`. */
export const openersAt = (n) => [...new Set(SHAPES.filter((s) => n >= 6 || shapeAt(s, n)).map((s) => s.opener))];

/**
 * A raise, one or two callers and a hand, weighted towards the decisions the
 * book is firm about. `filter` narrows it to what one lesson teaches.
 */
export function nextSqueezeSpot(round, filter = 'ALL', table = 6) {
  const dealt = FILTERS.find((f) => f.value === filter) || FILTERS[0];
  // At a smaller table only the shapes whose seats all sit there, and the tiers they can deal.
  const here = (s) => table >= 6 || shapeAt(s, table);
  const can = (t) => SHAPES.some((s) => here(s) && (FIRM_TIERS.has(t) || !s.firm) && poolFor(t, s).length);
  const weights = table >= 6 ? dealt.tiers : Object.fromEntries(Object.entries(dealt.tiers).filter(([t]) => can(t)));
  let tier = weightedPick(Object.keys(weights), (t) => weights[t]);
  // One obvious fold a round keeps the easy ones honest without wasting questions.
  if (tier === 'fold' && !round.easyFold && Math.random() < 0.15 && (table >= 6 || can('easy'))) {
    tier = 'easy';
    round.easyFold = true;
  }
  const shapes = SHAPES.filter((s) => here(s) && (FIRM_TIERS.has(tier) || !s.firm) && poolFor(tier, s).length);
  const shape = weightedPick(shapes, (s) => s.w);
  const chart = CHART[shape.opener];
  const late = shape.opener === 'CO' || shape.opener === 'BTN';

  // What is known about the players, where it decides the hand.
  const reads = {};
  let suffix = '';
  if (tier === 'optional') {
    if (Math.random() < 0.5) {
      reads[shape.opener] = pick(['lag', 'rec']);
      for (const seat of shape.callers) reads[seat] = pick(['passive', 'rec']);
      suffix = ':w';
    } else {
      reads[shape.opener] = pick(['tag', 'nit']);
      if (Math.random() < 0.4) reads[shape.callers[0]] = 'passive';
    }
  } else if (shape.hero === 'BTN') {
    // On the button the blinds are still to act: sometimes one of them 3-bets a lot.
    const roll = Math.random();
    // The first lesson has not met the player behind yet, so its filter leaves them out.
    const danger = filter === 'squeeze' || filter === 'hands' ? 0 : tier === 'over' || tier === 'six' ? 0.4 : tier === 'value' ? 0.12 : 0;
    if (roll < danger) {
      reads[pick(['SB', 'BB'])] = 'aggro3b';
      if (tier !== 'value') suffix = ':3b';
    } else if (roll < danger + 0.15 && danger > 0 && tier !== 'value') {
      reads.SB = 'passive';
      reads.BB = 'passive';
    }
  }

  // The size of the raise. A min-raise is dealt only where the cheaper call cannot change the play.
  const roll = Math.random();
  let to = 3;
  if (late && roll < 0.35) to = 2.5;
  else if (roll > (tier === 'value' ? 0.75 : 0.88) && (tier === 'value' || tier === 'over')) to = MIN_RAISE.size;

  const pool = poolFor(tier, shape);
  const key = (h) => `${shape.opener}:${h}${suffix}`;
  const fresh = pool.filter((h) => !round.recent.includes(key(h)));
  // Within a tier the hands at the edge of a range come up most, but every hand has a turn.
  const edge = (h) => (tier === 'value' || tier === 'over' ? Math.max(edgeWeight(chart.dist.get(h)), 0.35) : 1);
  const hand = weightedPick(fresh.length ? fresh : pool, (h) => edge(h) * boxWeight(stat(TOPIC, 'hands', key(h))));

  const spot = {
    players: table < 6 ? table : pick(tablesWith(shape.opener)),
    hero: { seat: shape.hero, hand },
    reads,
    action: [[shape.opener, 'raise', to], ...shape.callers.map((seat) => [seat, 'call'])],
  };
  if (to === MIN_RAISE.size) spot.sizeBase = MIN_RAISE.sizeAs;
  const advice = adviseSqueeze(spot);
  const full = {
    ...spot,
    ...advice,
    topic: TOPIC,
    bucket: 'hands',
    key: key(hand),
    title: `${capital(RAISE[shape.opener])} and ${shape.callers.length === 1 ? 'a caller' : 'two callers'}`,
    lens: { chart, hand },
    quick: true,
  };
  if (shape.callers.length === 2) full.question = 'A raise and two callers. What is your play?';
  if (advice.correct.includes('3bet') && !dealt.noSize) full.size = threeBetSize(spot);
  return full;
}

/**
 * The key a table's answer is kept under, worked out from the table alone: the
 * same key nextSqueezeSpot gives the spots it deals.
 */
export function squeezeKey(spot, info = readSpot(spot)) {
  const hand = spot.hero.hand;
  const opener = info.villain;
  const reads = spot.reads || {};
  const value = VALUE[opener];
  const seats = info.frames[info.frames.length - 1].seats;
  const behind = info.order.some((s) => behindThreat(reads[s]) === '3bets' && seats[s].status === 'toact');
  let suffix = '';
  if (value.optional.has(hand) && !NEVER.has(hand)) {
    if (LOOSE_RAISER.has(reads[opener]) && info.callers.every((s) => WEAK_CALLER.has(reads[s]))) suffix = ':w';
  } else if (behind && !value.default.has(hand)) suffix = ':3b';
  return `${opener}:${hand}${suffix}`;
}

/** The chart for the seat the raise comes from. */
export const chartFor = (opener) => CHART[opener] || null;

/** A written spot, with the size question added where its one answer is a squeeze. */
export function dressed(spot) {
  const squeeze = spot.hero && spot.correct.length === 1 && spot.correct[0] === '3bet' && spot.options.includes('3bet');
  return squeeze ? { ...spot, size: threeBetSize(spot) } : spot;
}
