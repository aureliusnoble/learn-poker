// Stealing the blinds and defending them: what the book says to do, and spots that test it.
//
// One rule decides a steal, and the lessons, the drills and the cheat sheet all
// read it from here:
//   the hand   three layers. "Wants a call" raises against anyone. The rest of
//              the seat's normal range raises by default. The optional steals come
//              in only when every blind left is known to fold a lot.
//   the size   3bb by default, 2.5bb against blinds who fold a lot or 3-bet a
//              lot. It goes by the blinds, never by the cards.
import {
  MODERATE_ADDS, MODERATE_PCT, PREFER_CALL, STEAL_REWARD, BREAK_EVEN, SMALL_STEAL, POT_ODDS, DEFENCE, whole,
} from '../data/blinds.js';
import { expand, POS, OPEN_SIZE_BB, ROW_KEYS, describeHand, rowOf, rowHands, rowNoun, rankPlural } from '../ranges.js';
import { makeChart, handsIn } from '../charts.js';
import { readSpot, tablesWith, bb } from '../table.js';
import { seatAt, dealAt } from '../players.js';
import { threeBetSize, stealSize } from '../sizing.js';
import { stat } from '../store.js';
import { weightedPick, pick } from '../dom.js';
import { boxWeight, edgeWeight } from '../drill.js';
import { againstSteal } from '../opponents.js';
import { readThreeBet } from '../threebet/model.js';

export const TOPIC = 'blinds';

const set = (tokens) => new Set(tokens.flatMap(expand));
const WANT = set(PREFER_CALL);
const WIDER = Object.fromEntries(Object.entries(MODERATE_ADDS).map(([seat, tokens]) => [seat, set(tokens)]));
const SEAT = { CO: 'cutoff', BTN: 'button', SB: 'small blind', BB: 'big blind' };
const SMALL = bb(SMALL_STEAL[SMALL_STEAL.length - 1]);
const STD = bb(OPEN_SIZE_BB);
const barFor = (size) => whole(BREAK_EVEN.find((b) => b[0] === size)[1]);
// 'K9 suited is', 'Pocket sixes are'
const isAre = (hand) => (hand.length === 2 ? 'are' : 'is');
const itThem = (hand) => (hand.length === 2 ? 'them' : 'it');

// ---- Stealing

/**
 * A set of hands in the notes' shorthand, pairs first, then suited, then
 * offsuit: ['66-22', 'A8s-A2s', 'K9s', 'J9s+', ...]. Used for a layer of a
 * chart that is "the rest of the range", so its legend lists only its own hands.
 */
export function shortTokens(hands) {
  const out = [];
  const kind = (key) => (key === 'pairs' ? 0 : key[1] === 's' ? 1 : 2);
  for (const key of [...ROW_KEYS].sort((a, b) => kind(a) - kind(b))) {
    const all = rowHands(key);
    let run = [];
    const flush = () => {
      if (run.length === 1) out.push(run[0]);
      else if (run.length) out.push(run[0] === all[0] ? `${run[run.length - 1]}+` : `${run[0]}-${run[run.length - 1]}`);
      run = [];
    };
    for (const hand of all) {
      if (hands.has(hand)) run.push(hand); else flush();
    }
    flush();
  }
  return out;
}
const restOf = (seat) => shortTokens(new Set([...POS[seat].hands].filter((hand) => !WANT.has(hand))));

/** Each stealing seat's range in three layers: wants a call, hopes for a fold, only against blinds that fold a lot. */
export const STEAL_CHARTS = ['CO', 'BTN', 'SB'].map((seat) => makeChart({
  id: seat,
  name: seat,
  title: `Stealing from the ${SEAT[seat]}`,
  // The headline is the range you open with no read. The whole chart is that plus the optional steals.
  figure: [whole(POS[seat].pct), ' of hands by default'],
  blurb: `Raise the first two layers by default. Add the ${MODERATE_ADDS[seat].length} optional steals (${whole(MODERATE_PCT[seat])} of hands in all) only when you know ${seat === 'SB' ? 'the big blind folds' : 'both blinds fold'} a lot.`,
  categories: [
    { id: 'value', label: 'Raise: wants a call', tokens: PREFER_CALL },
    { id: 'merged', label: 'Raise: hopes they fold', tokens: restOf(seat) },
    { id: 'bluff', label: 'Optional steals: only if they fold a lot', tokens: MODERATE_ADDS[seat] },
  ],
}));
const STEAL_CHART = Object.fromEntries(STEAL_CHARTS.map((c) => [c.id, c]));

// The kinds of blinds a steal can meet, and how often the drill deals each.
const MOODS = { unknown: 3, tight: 3, sticky: 2.5, aggro: 1.5 };
export const STEAL_MOODS = Object.keys(MOODS);
// Reads that mean "folds a lot", from the one opponent model (opponents.js).
const FOLDS = { has: (type) => againstSteal(type) === 'folds' };
const TIGHT_NOTE = 'Folds a lot: 80% of steals';

const blindsLeft = (spot, info) => info.order.filter((s) => (s === 'SB' || s === 'BB') && s !== spot.hero.seat);

/** What the blinds left to act mean for a steal. One read on two blinds is no read. */
function moodOf(spot, info) {
  const reads = spot.reads || {};
  const blinds = blindsLeft(spot, info);
  if (blinds.some((s) => againstSteal(reads[s]) === 'calls')) return 'sticky';
  if (blinds.some((s) => againstSteal(reads[s]) === '3bets')) return 'aggro';
  if (blinds.every((s) => FOLDS.has(reads[s]))) return 'tight';
  return 'unknown';
}

/**
 * The play when it is folded to you in a stealing seat.
 * Where the book leaves a choice, both plays are accepted.
 */
export function adviseSteal(spot, info = readSpot(spot)) {
  const { seat, hand } = spot.hero;
  const mood = moodOf(spot, info);
  const reads = spot.reads || {};
  const blinds = blindsLeft(spot, info);
  const two = blinds.length === 2;
  const name = describeHand(hand);
  const out = { options: ['fold', 'open'], mood };

  if (WANT.has(hand)) {
    return {
      ...out,
      layer: 'value',
      correct: ['open'],
      leaks: { fold: 'tight' },
      why: `${name} ${isAre(hand)} strong enough to want a call: about the top 10% of hands. Raise ${itThem(hand)} against anyone.`,
    };
  }
  if (POS[seat].hands.has(hand)) {
    // The book tightens the bottom of the range here without saying how far.
    if (mood === 'sticky' || mood === 'aggro') {
      return {
        ...out,
        layer: 'merged',
        correct: ['open', 'fold'],
        leaks: {},
        why: `${name} ${isAre(hand)} in your normal ${SEAT[seat]} range, but ${hand.length === 2 ? 'they hope' : 'it hopes'} for folds and these blinds give few. The book says to play fewer hands here without saying how many, so raising and folding are both fine.`,
      };
    }
    return {
      ...out,
      layer: 'merged',
      correct: ['open'],
      leaks: { fold: 'tight' },
      link: mood === 'tight' ? null : LINKS.sameOpen,
      why: seat === 'SB'
        ? `${name} ${isAre(hand)} in your normal small blind range, which is the cutoff's. You hope the big blind folds.`
        : `${name} ${isAre(hand)} in your normal ${SEAT[seat]} range. You hope the blinds fold, and you act last after the flop if one of them calls.`,
    };
  }
  if (WIDER[seat].has(hand)) {
    const extra = `${name} ${isAre(hand)} one of the ${SEAT[seat]}'s optional steals`;
    if (mood === 'tight') {
      return {
        ...out,
        layer: 'bluff',
        correct: ['open'],
        leaks: { fold: 'tight' },
        link: LINKS.plusSteal,
        // From the small blind half a blind is already in, so the button's break-even figures do not apply.
        why: two
          ? `Each blind folds 80% of the time, so both fold 64% of the time. A ${SMALL} raise needs ${barFor(2.5)}, so it pays for itself. ${extra}, and against blinds that fold this much they come in.`
          : `Only the big blind has to fold, and it folds four times in five. ${extra}, and against a blind that folds this much they come in.`,
      };
    }
    const station = blinds.find((s) => againstSteal(reads[s]) === 'calls');
    const bettor = blinds.find((s) => againstSteal(reads[s]) === '3bets');
    const oneTight = two && blinds.some((s) => FOLDS.has(reads[s]));
    return {
      ...out,
      layer: 'bluff',
      correct: ['fold'],
      leaks: { open: 'loose' },
      why: mood === 'sticky'
        ? `${extra}. They need ${two ? 'both blinds to fold a lot (together about two times in three)' : 'the big blind to fold a lot'}, and the ${SEAT[station]} calls a lot: it rarely folds.`
        : mood === 'aggro'
          ? `${extra}, for blinds that fold a lot. The ${SEAT[bettor]} 3-bets a lot, and a re-raise takes the pot away from a weak hand.`
          : oneTight
            ? `${extra}. They come in only when both blinds fold a lot, and you have a read on just one of them.`
            : `${extra}, just outside your normal range. They come in only when you know the ${two ? 'blinds fold' : 'big blind folds'} a lot, and here you have no read.`,
    };
  }
  return {
    ...out,
    layer: null,
    correct: ['fold'],
    leaks: { open: 'loose' },
    why: `${name} ${isAre(hand)} not a raise from the ${SEAT[seat]}, even with the optional steals.`,
  };
}

/** The reason for the size. One reason: a hand that wants a call is sized by the blinds like any other. */
function sizeWhy(advice, two) {
  const those = two ? 'These blinds fold' : 'The big blind folds';
  if (advice.mood === 'tight') {
    return advice.layer === 'value'
      ? `The size goes by the blinds, not by your cards. ${those} a lot, so it is ${SMALL} with every hand you raise.`
      : `${those} a lot, so raise to ${SMALL}: it wins the same ${bb(STEAL_REWARD)} and risks less.`;
  }
  if (advice.mood === 'aggro') {
    return advice.layer === 'value'
      ? `The size goes by the blinds, not by your cards. Against a blind who 3-bets a lot it is ${SMALL} with every hand you raise.`
      : `Against a blind who 3-bets a lot, raise to ${SMALL}: each time you fold to a 3-bet you lose less.`;
  }
  if (advice.mood === 'sticky') return `The raise stays ${STD}. The small raise is for blinds who fold a lot or 3-bet a lot, and a blind who calls a lot does neither.`;
  return `The small raise needs a read that ${two ? 'the blinds fold a lot or 3-bet' : 'the big blind folds a lot or 3-bets'} a lot. Without one, the raise is your normal ${STD}.`;
}

function stealSized(spot, advice, info = readSpot(spot)) {
  if (!advice.correct.includes('open')) return null;
  const small = advice.mood === 'tight' || advice.mood === 'aggro';
  return stealSize(spot, small, sizeWhy(advice, blindsLeft(spot, info).length === 2));
}

/**
 * A stealing seat, the players in the blinds, and a hand. The chapter's drill
 * asks for six seats every time: the table size changes nothing here, and the
 * blinds stay where the eye expects them. The simulator leaves it open.
 */
// Who steals, and who raises into the blinds: the button most often.
const STEALERS = ['CO', 'BTN', 'BTN', 'SB'];
const OPENERS = ['BTN', 'BTN', 'CO'];

export function nextStealSpot(round, players = null, filter = 'ALL') {
  // The set after the first lesson: the button only, and no blind who 3-bets a lot yet.
  const first = filter === 'who';
  // At a smaller table (js/players.js), only the stealing seats that sit there.
  const seat = first ? 'BTN' : pick(players && players < 6 ? STEALERS.filter((s) => seatAt(s, players)) : STEALERS);
  const blinds = seat === 'SB' ? ['BB'] : ['SB', 'BB'];
  const two = blinds.length === 2;
  const mood = weightedPick(STEAL_MOODS.filter((m) => !first || m !== 'aggro'), (m) => MOODS[m]);
  const reads = {};
  const notes = {};
  const tight = (s) => { reads[s] = 'nit'; notes[s] = TIGHT_NOTE; };
  let title = two ? 'No read on the blinds' : 'No read on the big blind';
  if (mood === 'tight') {
    blinds.forEach(tight);
    title = two ? 'Both blinds fold a lot' : 'The big blind folds a lot';
  } else if (mood === 'sticky' || mood === 'aggro') {
    // The awkward player is in either blind. The other one may well be tight: it makes no difference.
    const who = pick(blinds);
    reads[who] = mood === 'sticky' ? 'station' : 'aggro3b';
    notes[who] = mood === 'sticky' ? 'Calls a lot: rarely folds to a steal' : 'Raises a lot: 3-bets steals often';
    for (const s of blinds) if (s !== who && Math.random() < 0.5) tight(s);
    title = `The ${SEAT[who]} ${mood === 'sticky' ? 'calls a lot' : '3-bets a lot'}`;
  } else if (two && Math.random() < 0.35) {
    // A read on one blind only is still no read: both have to fold.
    tight(pick(blinds));
    title = 'Only one blind folds a lot';
  }

  const chart = STEAL_CHART[seat];
  // Only hands the book is firm about for this kind of blind.
  const tiers = mood === 'unknown' ? { value: 2, merged: 3, bluff: 3, none: 2 }
    : mood === 'tight' ? { value: 1.5, merged: 2, bluff: 4.5, none: 2.5 }
    : { value: 4, bluff: 4, none: 2.5 };
  const tier = weightedPick(Object.keys(tiers), (t) => tiers[t]);
  const pool = handsIn(chart, tier === 'none' ? null : tier);
  const key = (h) => `${seat}:${mood}:${h}`;
  const fresh = pool.filter((h) => !round.recent.includes(key(h)));
  const hand = weightedPick(fresh.length ? fresh : pool,
    (h) => edgeWeight(chart.dist.get(h)) * boxWeight(stat(TOPIC, 'steal', key(h))));

  const spot = { players: players || pick(tablesWith(seat)), hero: { seat, hand }, reads, notes };
  const info = readSpot(spot);
  const advice = adviseSteal(spot, info);
  return {
    ...spot,
    ...advice,
    topic: TOPIC,
    bucket: 'steal',
    key: key(hand),
    title,
    size: stealSized(spot, advice, info),
    lens: { chart, hand },
  };
}

/** One hand's record in the steal drill at one seat, over every kind of blinds. */
export function stealStat(seat, hand) {
  let n = 0;
  let c = 0;
  for (const mood of STEAL_MOODS) {
    const st = stat(TOPIC, 'steal', `${seat}:${mood}:${hand}`);
    if (st) {
      n += st.n;
      c += st.c;
    }
  }
  return n ? { n, c } : null;
}

// ---- Defending

/** The two defending ranges against a late-position raise. */
export const DEFEND_CHARTS = ['SB', 'BB'].map((seat) => {
  const chart = makeChart({
    id: seat,
    name: DEFENCE[seat].name,
    title: `${DEFENCE[seat].name} against a late raise`,
    blurb: 'Against a raise from the cutoff or the button, when everyone between has folded.',
    note: 'Against a raiser who opens many hands, half of them or more, 3-bet more hands.',
    categories: [
      { id: 'value3bet', label: '3-bet', tokens: DEFENCE.value3bet },
      { id: 'gap', label: 'Call', tokens: DEFENCE[seat].call },
    ],
  });
  return { ...chart, figure: [whole(chart.pct), ' of hands played'] };
});
const DEFEND_CHART = Object.fromEntries(DEFEND_CHARTS.map((c) => [c.id, c]));
const VALUE_LABEL = DEFENCE.value3bet.join(', ');

/**
 * What a blind calls in one row of the chart, in words. `range` reads after
 * "you call": 'offsuit aces from AJ offsuit down to A7 offsuit'. `only` is set
 * when the row has one calling hand: 'the only offsuit ten you call is T9 offsuit'.
 */
function callLine(seat, key) {
  const all = rowHands(key);
  const calls = all.filter((hand) => DEFEND_CHART[seat].categoryOf(hand) === 'gap');
  if (!calls.length) return null;
  const name = (hand) => (key === 'pairs' ? rankPlural(hand[0]) : describeHand(hand));
  const noun = rowNoun(key, true);
  const low = name(calls[calls.length - 1]);
  if (calls.length === 1) return { only: `the only ${rowNoun(key)} you call is ${low}` };
  return { range: calls[0] === all[0] ? `${noun} down to ${low}` : `${noun} from ${name(calls[0])} down to ${low}` };
}

// The two hands that break the small blind's "two cards ten or higher" rule.
const SB_ODD = ['QTo', 'JTo'].filter((hand) => !DEFEND_CHART.SB.hands.has(hand));
const SB_ODD_WORDS = SB_ODD.map(describeHand).join(' and ');

/** The clause a miss carries where the rule is one already learned. */
export const LINKS = {
  sameThreeBet: 'They are the same hands you 3-bet in chapter 3 against a cutoff or button raise.',
  sameOpen: 'With no read, a steal is the same as your opening raise.',
  plusSteal: 'It is your opening chart, plus the optional steals.',
};

/** The play in a blind when a cutoff or button raise is folded round to you. */
export function adviseDefend(spot) {
  const { seat, hand } = spot.hero;
  const cat = DEFEND_CHART[seat].categoryOf(hand);
  const name = describeHand(hand);
  const line = callLine(seat, rowOf(hand));
  const out = { options: ['fold', 'call', '3bet'] };
  if (cat === 'value3bet') {
    return {
      ...out,
      correct: ['3bet'],
      leaks: { fold: 'tight', call: 'passive' },
      why: `${name} ${isAre(hand)} a 3-bet from either blind: ${VALUE_LABEL}. ${hand.length === 2 ? 'They are' : 'It is'} ahead of most of what a late raiser holds.`,
      link: LINKS.sameThreeBet,
    };
  }
  // Chapter 3's reads on the raiser: the same answer here as in its own drill.
  const opener = (spot.action.find(([, what]) => what === 'raise') || [])[0];
  const added = readThreeBet(spot, opener, hand);
  if (added) {
    return {
      ...out,
      correct: ['3bet'],
      leaks: added.kind === 'bluff' ? { fold: false, call: false } : { fold: 'tight', call: 'passive' },
      why: added.why,
      read: added.read,
      key: added.key,
    };
  }
  if (cat === 'gap') {
    return {
      ...out,
      correct: ['call'],
      leaks: { fold: 'tight', '3bet': 'wild' },
      why: seat === 'SB'
        ? `From the small blind you call 77 to TT, and two cards ten or higher that are not 3-bets. ${name} ${isAre(hand)} one of those hands.`
        : `Nobody can raise behind you and your price is the best at the table, so the big blind calls many hands. ${line.only
          ? `${name} is the only ${rowNoun(rowOf(hand))} it calls.`
          : `It calls ${line.range}.`}`,
    };
  }
  out.correct = ['fold'];
  out.leaks = { call: 'loose', '3bet': 'loose' };
  if (seat === 'SB' && SB_ODD.includes(hand)) {
    return {
      ...out,
      why: `${name} is one of the two big-card hands the small blind folds: ${SB_ODD_WORDS}.`,
      note: 'An exception. Every other hand of two cards ten or higher calls or 3-bets from the small blind.',
    };
  }
  return {
    ...out,
    why: line
      ? `From the ${SEAT[seat]} ${line.only || `you call ${line.range}`}. ${name} ${isAre(hand)} below that line.`
      : `No ${rowNoun(rowOf(hand), true)} call from the ${SEAT[seat]}${seat === 'BB' ? ', many as its calls are' : ': its calls are 77 to TT and two cards ten or higher'}.`,
  };
}

// The question says what happened, so nothing has to be read off the table first.
function defendQuestion(spot) {
  const [opener, , size] = spot.action[0];
  return `The ${SEAT[opener]} raises to ${bb(size)}${spot.hero.seat === 'BB' ? ' and the small blind folds' : ''}. What do you do?`;
}

/** A late-position raise with you in one of the blinds. `players` fixes the table size, as for a steal. */
export function nextDefendSpot(round, players = null) {
  const seat = pick(['SB', 'BB', 'BB']);
  const opener = pick(players && players < 6 ? OPENERS.filter((s) => seatAt(s, players)) : OPENERS);
  const size = pick([2.5, 3, 3]);
  const chart = DEFEND_CHART[seat];
  const want = weightedPick([[null, 4], ['gap', 4], ['value3bet', 2]], (w) => w[1])[0];
  const pool = handsIn(chart, want);
  const key = (h) => `${seat}:${h}`;
  const fresh = pool.filter((h) => !round.recent.includes(key(h)));
  const hand = weightedPick(fresh.length ? fresh : pool,
    (h) => edgeWeight(chart.dist.get(h)) * boxWeight(stat(TOPIC, 'defend', key(h))));
  const spot = { players: players || pick(tablesWith(opener)), hero: { seat, hand }, action: [[opener, 'raise', size]] };
  const advice = adviseDefend(spot);
  const full = {
    ...spot,
    ...advice,
    topic: TOPIC,
    bucket: 'defend',
    key: key(hand),
    title: `The ${SEAT[opener]} raises to ${bb(size)}`,
    question: defendQuestion(spot),
    lens: { chart, hand },
    quick: true,
  };
  if (advice.correct.includes('3bet')) full.size = threeBetSize(spot);
  return full;
}

/** The size question for a steal, for any table the steal rule gives a raise at. */
export const stealSizeFor = (spot, advice = adviseSteal(spot)) => stealSized(spot, advice);
export const stealChart = (seat) => STEAL_CHART[seat] || null;
export const defendChart = (seat) => DEFEND_CHART[seat] || null;

/** A written spot as it is played: with its chart, and the size question where its one answer is a raise. */
export function dressed(spot) {
  if (!spot.hero || !spot.hero.hand || !spot.options.every((o) => typeof o === 'string')) return spot;
  const { seat, hand } = spot.hero;
  const steal = spot.options.includes('open');
  const full = { ...spot, lens: { chart: (steal ? STEAL_CHART : DEFEND_CHART)[seat], hand } };
  if (!steal && !spot.question) full.question = defendQuestion(spot);
  if (spot.correct.length !== 1) return full;
  if (spot.correct[0] === '3bet') full.size = threeBetSize(spot);
  if (spot.correct[0] === 'open') full.size = stealSized(spot, adviseSteal(spot));
  return full;
}

// ---- The sums
//
// Whole numbers, as the lessons say them, and answers far enough apart that the
// question is which sum to do, not how many decimals to carry. A sum has no
// cards: the hand is not what is being asked.

const SUM = { topic: TOPIC, bucket: 'sums', players: 6 };
// The sums are dealt at your table when the chapter has a path there (js/players.js).
const sumBase = () => ({ ...SUM, players: dealAt('blinds').n });
const BARS = BREAK_EVEN.map(([size, pct]) => ({ size, pct, shown: Math.round(pct) })).sort((a, b) => a.size - b.size);
const FOLD_RATES = [60, 70, 80, 90];
const opt = (n) => ({ id: String(n), label: `${n}%` });
const up = (a, b) => a - b;

/** How often a raise of one size must work, asked forwards (the size is given) or backwards (the figure is). */
function evenSum(size) {
  const bar = BARS.find((b) => b.size === size);
  const base = {
    ...sumBase(),
    key: `even:${size}`,
    title: `The folds a ${bb(size)} raise needs`,
    why: `Risk ÷ (risk + reward): ${size} ÷ (${size} + ${STEAL_REWARD}) = ${size} ÷ ${size + STEAL_REWARD} = ${bar.shown}%${size === OPEN_SIZE_BB ? ', two times in three' : ''}.`,
  };
  if (Math.random() < 0.5) {
    return {
      ...base,
      hero: { seat: 'BTN' },
      question: `Which raise breaks even when the blinds fold ${bar.shown}% of the time?`,
      options: BARS.map((b) => ({ id: `to${b.size}`, label: bb(b.size) })),
      correct: [`to${size}`],
      explain: (id) => {
        const b = BARS.find((x) => `to${x.size}` === id);
        return b ? `A ${bb(b.size)} raise needs ${b.shown}%.` : '';
      },
    };
  }
  // The three real figures, with one that is too low or one that is too high.
  const figures = BARS.map((b) => b.shown);
  const big = OPEN_SIZE_BB + 1.5;
  const high = Math.round((big / (big + STEAL_REWARD)) * 100);
  return {
    ...base,
    hero: { seat: 'BTN' },
    action: [['BTN', 'raise', size]],
    question: `You raise to ${bb(size)}. How often must the blinds fold for you to break even?`,
    options: pick([[50, ...figures], [...figures, high]]).sort(up).map(opt),
    correct: [String(bar.shown)],
    explain: (id) => {
      const n = Number(id);
      const other = BARS.find((b) => b.shown === n);
      if (other) return `That is the figure for a ${bb(other.size)} raise. This one risks ${bb(size)}.`;
      if (n === 50) return `That would be right if you risked ${bb(STEAL_REWARD)} to win ${bb(STEAL_REWARD)}. You risk more than you win, so it has to work more than half the time.`;
      return `That is what a ${bb(big)} raise would need.`;
    },
  };
}

const foldSpot = (a, b) => ({
  ...sumBase(),
  hero: { seat: 'BTN' },
  reads: { ...(a >= 80 ? { SB: 'nit' } : {}), ...(b >= 80 ? { BB: 'nit' } : {}) },
  notes: { SB: `Folds to ${a}% of steals`, BB: `Folds to ${b}% of steals` },
});

/** Two blinds, two fold rates: how often do both fold? The wrong answers are the natural slips. */
function bothSum() {
  const a = pick(FOLD_RATES);
  const b = pick(FOLD_RATES);
  const both = (a * b) / 100;
  const mid = (a + b) / 2;
  const wrong = [...new Set([Math.min(a, b), mid, Math.max(a, b)])];
  // With two equal rates the only slip is "one blind alone": add the halfway guess.
  if (wrong.length < 2) wrong.unshift(Math.round((both + a) / 2));
  return {
    ...foldSpot(a, b),
    key: 'both',
    title: 'How often both blinds fold',
    question: 'How often do both blinds fold?',
    options: [both, ...wrong].sort(up).map(opt),
    correct: [String(both)],
    why: `Of 100 steals the small blind folds ${a} times. In ${b}% of those ${a}, the big blind folds too: ${both}. So both fold ${both}% of the time.`,
    explain: (id) => {
      const n = Number(id);
      if (a === b) return n === a ? 'That is one blind alone. The other has to fold too.' : 'Multiply the two: both folding is rarer than you would guess.';
      if (n === a) return 'That is the small blind alone. The big blind has to fold too.';
      if (n === b) return 'That is the big blind alone. The small blind has to fold too.';
      return 'That is the average of the two. Both have to fold, so multiply: the answer is lower than either one.';
    },
  };
}

// Every pair of fold rates against every raise size, leaving out the close calls:
// nobody should need 57.1% to the decimal.
const ENOUGH = BARS.flatMap((bar) => FOLD_RATES.flatMap((a) => FOLD_RATES.map((b) => ({ bar, a, b, both: (a * b) / 100 }))))
  .filter((c) => Math.abs(c.both - c.bar.pct) >= 5)
  .map((c) => ({ ...c, enough: c.both > c.bar.pct }));

/** The decision the sums are for: do both blinds fold often enough for this raise? */
function enoughSum() {
  const side = Math.random() < 0.5;
  const { bar, a, b, both, enough } = pick(ENOUGH.filter((c) => c.enough === side));
  const hi = Math.max(a, b);
  return {
    ...foldSpot(a, b),
    key: 'enough',
    title: 'Do they fold often enough?',
    question: `Do both blinds fold often enough for a ${bb(bar.size)} raise to pay on folds alone?`,
    options: [{ id: 'enough', label: 'Often enough' }, { id: 'short', label: 'Not often enough' }],
    shuffle: false,
    correct: [enough ? 'enough' : 'short'],
    why: `Both fold ${both}% of the time (${a}% of ${b}%). A ${bb(bar.size)} raise needs ${bar.shown}%, so ${enough ? 'the folds alone pay for it' : 'it falls short'}.`,
    explain: () => (enough ? `The bar for ${bb(bar.size)} is ${bar.shown}%, and together they clear it.`
      : hi > bar.pct ? `One blind alone folds often enough (${hi}%). Both have to fold, and together they do not.`
        : 'Work out how often both fold first. It is always less than either one alone.'),
  };
}

const PRICE_SHAPES = {
  sb: { seat: 'SB', title: "The small blind's price", who: 'the small blind', field: 'sb' },
  bb: { seat: 'BB', title: "The big blind's price", who: 'the big blind when the small blind folds', field: 'bbAfterFold' },
  bbcall: { seat: 'BB', title: "The big blind's price after a call", who: 'the big blind after the small blind calls', field: 'bbAfterCall' },
};

/** The price of a call: your call ÷ the pot after you call. The table works it out from the pot. */
function priceSum(shape) {
  const { seat, title, field } = PRICE_SHAPES[shape];
  const size = pick([3, 3, 2.5, 2]);
  const table = dealAt('blinds').n;
  const opener = pick(table < 6 ? OPENERS.filter((s) => seatAt(s, table)) : OPENERS);
  const spot = {
    ...SUM,
    players: table,
    hero: { seat },
    action: shape === 'bbcall' ? [[opener, 'raise', size], ['SB', 'call']] : [[opener, 'raise', size]],
  };
  const info = readSpot(spot);
  const after = info.pot + info.toCall;
  const right = Math.round((info.toCall / after) * 100);
  const row = POT_ODDS.find((r) => r.steal === size);
  // The natural slips, most telling first: leaving your own call out of the pot,
  // then another seat's price. Kept only when they are clearly apart.
  const slips = [
    { n: Math.round((info.toCall / info.pot) * 100), why: `That is your call against the pot before you call: ${info.toCall} ÷ ${info.pot}. Your own ${bb(info.toCall)} goes into the pot too.` },
    ...Object.values(PRICE_SHAPES).filter((s) => s.field !== field)
      .map((s) => ({ n: Math.round(row[s.field]), why: `That is the price for ${s.who}.` })),
    { n: 50, why: 'A price of 50% would mean a call as big as the whole pot in front of you.' },
  ];
  const wrong = [];
  for (const slip of slips) {
    if (wrong.length < 3 && [right, ...wrong.map((w) => w.n)].every((n) => Math.abs(n - slip.n) >= 5)) wrong.push(slip);
  }
  return {
    ...spot,
    key: `price:${shape}`,
    title,
    question: `The ${SEAT[opener]} raises to ${bb(size)}${shape === 'bb' ? ' and the small blind folds' : shape === 'bbcall' ? ' and the small blind calls' : ''}. You are in the ${SEAT[seat]}. What is the price of a call?`,
    options: [right, ...wrong.map((w) => w.n)].sort(up).map(opt),
    correct: [String(right)],
    why: `The pot is ${bb(info.pot)}. Your ${bb(info.toCall)} call makes it ${bb(after)}: ${info.toCall} ÷ ${after} = ${right}%.`,
    explain: (id) => (wrong.find((w) => String(w.n) === id) || { why: '' }).why,
  };
}

const priceWhy = (shape) => {
  const spot = { hero: { seat: PRICE_SHAPES[shape].seat }, action: shape === 'bbcall' ? [['BTN', 'raise', OPEN_SIZE_BB], ['SB', 'call']] : [['BTN', 'raise', OPEN_SIZE_BB]] };
  const info = readSpot(spot);
  const after = info.pot + info.toCall;
  return `Your call ÷ the pot after you call. Against a ${STD} raise${shape === 'bbcall' ? ' and a call' : ''}: ${info.toCall} ÷ ${after} = ${Math.round((info.toCall / after) * 100)}%.`;
};

/**
 * The kinds of sum, one row each on "Your misses". `group` is the half of the
 * chapter a sum belongs to; `make()` writes a fresh question of that kind.
 */
export const SUM_KINDS = [
  ...[...BARS].reverse().map((bar) => ({
    key: `even:${bar.size}`,
    group: 'steal',
    title: `The folds a ${bb(bar.size)} raise needs`,
    why: `Risk ÷ (risk + reward): ${bar.size} ÷ ${bar.size + STEAL_REWARD} = ${bar.shown}%.`,
    make: () => evenSum(bar.size),
  })),
  { key: 'both', group: 'steal', title: 'How often both blinds fold', why: 'Multiply the two: 80% of 80% is 64%. Both folding is rarer than either one.', make: bothSum },
  { key: 'enough', group: 'steal', title: 'Do they fold often enough?', why: `Work out how often both fold, then compare it with what the raise needs: ${[...BARS].reverse().map((b) => `${b.shown}% at ${bb(b.size)}`).join(', ')}.`, make: enoughSum },
  ...Object.keys(PRICE_SHAPES).map((shape) => ({
    key: `price:${shape}`,
    group: 'call',
    title: PRICE_SHAPES[shape].title,
    why: priceWhy(shape),
    make: () => priceSum(shape),
  })),
].map((kind) => ({ ...kind, topic: TOPIC, bucket: 'sums' }));

/** One sum, of any kind or of one half of the chapter ('steal' or 'call'). */
export function nextBlindSum(group = 'ALL') {
  return pick(SUM_KINDS.filter((k) => group === 'ALL' || k.group === group)).make();
}
