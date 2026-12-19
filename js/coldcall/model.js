// Calling a raise and set mining: the charts as drillable objects, the one
// place that says why a hand is played the way it is, and the generators that
// turn the charts and the 15-times rule into questions at the table.
import { CALL_CHARTS, CALLER_SEATS, SET_MINING, CALL_SPOTS, SET_SPOTS, SET_CRITERIA, RULES } from '../data/coldcall.js';
import { makeChart, handsIn } from '../charts.js';
import { stat } from '../store.js';
import { weightedPick, pick } from '../dom.js';
import { boxWeight, edgeWeight } from '../drill.js';
import { bb, tablesWith, readSpot } from '../table.js';
import { seatAt, dealAt } from '../players.js';
import { threeBetSize } from '../sizing.js';
import { readThreeBet } from '../threebet/model.js';
import { behindThreat } from '../opponents.js';
import { RANKS, expand, describeHand, rankPlural, rowOf, rowHands, rowNoun } from '../ranges.js';

export const TOPIC = 'coldcall';

// The words for the two kinds of call are the first lesson's: a hand is ahead
// of the raiser, or it calls to win a big pot when it hits.
export const CHARTS = CALL_CHARTS.map((c) => makeChart({
  id: c.id,
  name: `vs ${c.id}`,
  title: c.name,
  optional: c.optional3bet,
  source: c,
  categories: [
    { id: 'value3bet', label: '3-bet', tokens: c.value3bet },
    { id: 'gap', label: 'Call: ahead of the raiser', tokens: c.gap },
    { id: 'weaker', label: 'Call: behind, but can win a big pot', tokens: c.weaker },
  ],
}));

const WHO = { UTG: 'UTG', MP: 'MP', CO: 'the cutoff' };
const SEAT_WORD = { MP: 'MP', CO: 'cutoff', BTN: 'button', SB: 'small blind', BB: 'big blind' };
// The two hands the book names as able to carry on against a 3-bet.
const STANDS = new Set(['JJ', 'AQs']);
const A_RAISE = { UTG: 'a UTG raise', MP: 'an MP raise', CO: 'a cutoff raise' };

const PAIRS = rowHands('pairs');
const CONNECTORS = [...RANKS.slice(0, 12)].map((r, i) => `${r}${RANKS[i + 1]}s`);
const isConnector = (hand) => CONNECTORS.includes(hand);

/** The lowest pair and the lowest suited connector a chart plays: the two edges worth knowing by heart. */
export function edgesOf(chart) {
  return {
    pair: PAIRS.filter((h) => chart.hands.has(h)).at(-1),
    connector: CONNECTORS.filter((h) => chart.hands.has(h)).at(-1),
  };
}

/** Where the chart stops in this hand's family: 'Against MP the suited connectors stop at 76 suited.' */
export function lineFor(chart, hand) {
  const who = WHO[chart.id];
  const key = rowOf(hand);
  const edges = edgesOf(chart);
  if (key === 'pairs') {
    return edges.pair === '22' ? `Against ${who} every pair plays.` : `Against ${who} the pairs stop at ${rankPlural(edges.pair[0])}.`;
  }
  // A connector below the last one on the chart is best placed among the connectors.
  if (isConnector(hand) && CONNECTORS.indexOf(hand) > CONNECTORS.indexOf(edges.connector)) {
    return `Against ${who} the suited connectors stop at ${describeHand(edges.connector)}.`;
  }
  const inside = rowHands(key).filter((h) => chart.hands.has(h));
  if (!inside.length) return `No ${rowNoun(key, true)} play against ${A_RAISE[chart.id]}.`;
  return `Against ${who} the ${rowNoun(key, true)} stop at ${describeHand(inside.at(-1))}.`;
}

// A call that sits on the edge of the chart says so, because the edges are what to memorise.
function edgeNote(chart, hand) {
  const edges = edgesOf(chart);
  if (hand === edges.pair && hand !== '22') return ` ${rankPlural(hand[0])[0].toUpperCase()}${rankPlural(hand[0]).slice(1)} are the smallest pair that calls ${A_RAISE[chart.id]}.`;
  if (hand === edges.connector) return ` It is the lowest suited connector that calls ${A_RAISE[chart.id]}.`;
  return '';
}

/**
 * What the chart says about one hand, and why, in the lesson's words. The drill
 * feedback, the cheat sheet and "Your misses" all read this.
 * Returns { plays: ['call'], play: 'Call', why }.
 */
export function explain(chart, hand) {
  const who = WHO[chart.id];
  const name = describeHand(hand);
  const pair = hand.length === 2;
  const is = pair ? 'are' : 'is';
  const cat = chart.categoryOf(hand);
  if (cat === 'value3bet') {
    return {
      plays: ['3bet'],
      play: '3-bet',
      why: `${name} ${is} strong enough to 3-bet ${A_RAISE[chart.id]} for value. Against ${who} the 3-bets are ${chart.source.value3bet.join(', ')}.`,
    };
  }
  if (cat === 'gap' && chart.optional.has(hand)) {
    return {
      plays: ['call', '3bet'],
      play: 'Call or 3-bet',
      why: `${name} ${is} ahead of the hands ${who} raises. It is an optional 3-bet: call by default, and 3-bet it for value against a raiser who opens many hands. Both plays are marked right.`,
    };
  }
  if (cat === 'gap') {
    return {
      plays: ['call'],
      play: 'Call',
      why: `${name} ${is} ahead of the hands ${who} raises. That is enough to call, and not enough to 3-bet for value.${edgeNote(chart, hand)}`,
    };
  }
  if (cat === 'weaker') {
    return {
      plays: ['call'],
      play: 'Call',
      why: `${name} ${is} not ahead of the hands ${who} raises. ${pair ? 'You call to flop a set and win a big pot.' : 'It calls to win a big pot when it hits.'}${edgeNote(chart, hand)}`,
    };
  }
  return { plays: ['fold'], play: 'Fold', why: lineFor(chart, hand) };
}

/** The small pairs each chart calls. The set-mining sums use only these, so they never argue with the chart. */
export const SMALL_PAIRS = expand(SET_MINING.smallPairs);
export const setPairs = (chart) => SMALL_PAIRS.filter((hand) => chart.categoryOf(hand));

// Folds are most of the chart, so they are asked a little more than each other answer.
const WANT = [[null, 4], ['gap', 2.5], ['weaker', 2.5], ['value3bet', 1.5]];
// A fold is worth asking only when it sits next to a hand that plays.
const FOLD_W = [0, 1, 0.3];
const foldWeight = (dist) => FOLD_W[dist] || 0;
// ...and only when someone might really play it: a pair, two high cards, or
// suited cards close together. Nobody needs asking about six-five offsuit.
export function temptingFold(hand) {
  if (hand.length === 2) return true;
  const hi = RANKS.indexOf(hand[0]);
  const lo = RANKS.indexOf(hand[1]);
  const ten = RANKS.indexOf('T');
  if (hand[2] === 'o') return lo <= ten || (hi === 0 && lo <= ten + 1);
  return hi <= 1 || (lo - hi <= 3 && hi <= RANKS.indexOf('5'));
}

// What each wrong answer says about how you are playing.
function leaksFor(correct, sim) {
  if (correct.includes('call') && correct.includes('3bet')) return { fold: 'tight' };
  if (correct[0] === 'fold') return { call: 'loose', '3bet': 'loose' };
  if (correct[0] === 'call') return { fold: 'tight', '3bet': 'wild' };
  // Folding aces is a slip, not a habit of playing too few hands.
  return { fold: sim ? 'tight' : false, call: 'passive' };
}

/** The chart for the seat the raise comes from, or null when the book has none. */
export const chartFor = (opener) => CHARTS.find((c) => c.id === opener) || null;

/**
 * The set-mining rule on a table where the stacks are given: a small pair the
 * chart calls is a call only with 15 times the call in the smaller stack.
 * Returns { enough, shape, short, need, call, correct, why, key }. `shape` says
 * who is short ('raiser' or 'you'), or 'deep' when there is enough.
 */
export function adviseSetMine(spot, info = readSpot(spot)) {
  const call = info.toCall;
  const need = call * SET_MINING.ruleMultiple;
  const yours = info.stackOf(spot.hero.seat);
  const theirs = info.stackOf(info.villain);
  const short = Math.min(yours, theirs);
  const youShort = yours < theirs;
  const enough = short >= need;
  const whose = youShort ? 'your own' : "the raiser's";
  return {
    enough,
    shape: enough ? 'deep' : youShort ? 'you' : 'raiser',
    short,
    need,
    call,
    correct: [enough ? 'call' : 'fold'],
    key: `sum:enough:${enough ? 'deep' : youShort ? 'you' : 'raiser'}`,
    why: enough
      ? `A ${bb(call)} call needs ${bb(need)} to win. The smaller stack is ${whose} ${bb(short)}, so it is there. With no read on the raiser, call.`
      : `A ${bb(call)} call needs ${bb(need)} to win. The most you can win is the smaller stack, ${whose} ${bb(short)}. Fold.`,
  };
}

/**
 * The play against one raise from UTG, MP or the cutoff, with nobody else in:
 * the chart, and the set-mining rule where the stacks are given and the hand
 * is a small pair the chart calls. Null where the book has no chart.
 * Returns { options, correct, leaks, why, note, lens, key, bucket, math? }.
 */
export function adviseCall(spot, info = readSpot(spot), { sim = false } = {}) {
  const chart = chartFor(info.villain);
  const { seat, hand } = spot.hero;
  if (!chart || !CALLER_SEATS[chart.id].includes(seat)) return null;
  const stacked = !!(spot.stacks || spot.hero.stack);
  const cat = chart.categoryOf(hand);
  if (stacked && SMALL_PAIRS.includes(hand) && cat) {
    const sum = adviseSetMine(spot, info);
    return {
      options: ['fold', 'call'],
      correct: sum.correct,
      leaks: { fold: false, call: false },
      why: sum.why,
      note: null,
      lens: null,
      math: { call: sum.call, effective: sum.short },
      key: sum.key,
      bucket: 'sets',
      shape: sum.shape,
    };
  }
  // A hand that calls to win a big pot needs the stacks for it. With short stacks the chart alone does not decide.
  if (stacked && info.effective < 100 && cat === 'weaker') return null;
  const verdict = explain(chart, hand);
  const smallOffChart = SMALL_PAIRS.includes(hand) && !cat;
  // Chapter 3's reads on the raiser: the same answer here as in its own drill.
  const added = readThreeBet(spot, chart.id, hand);
  const reads = spot.reads || {};
  const behind = info.order.find((s) => behindThreat(reads[s]) === '3bets' && info.frames[info.frames.length - 1].seats[s].status === 'toact');
  const base = { options: ['fold', 'call', '3bet'], note: null, lens: null, bucket: 'hands' };
  if (added && !(behind && added.kind === 'bluff')) {
    return {
      ...base,
      correct: ['3bet'],
      leaks: added.kind === 'bluff' ? { fold: false, call: false } : { fold: 'tight', call: 'passive' },
      why: added.why,
      key: added.key,
      read: added.read,
    };
  }
  // A 3-bettor still to act takes away the calls that cannot carry on.
  if (behind && (added || verdict.plays.includes('call'))) {
    const who = `The ${SEAT_WORD[behind]} 3-bets a lot and is still to act`;
    if (STANDS.has(hand)) {
      return { ...base, correct: verdict.plays, leaks: leaksFor(verdict.plays, sim), key: `${chart.id}:${hand}:3b`, lens: { chart, hand },
        why: `${verdict.why} ${who}, but this hand can carry on against a 3-bet.` };
    }
    return {
      ...base,
      correct: added ? ['3bet', 'fold'] : ['fold'],
      leaks: { call: 'loose', ...(added ? {} : { '3bet': 'loose' }) },
      key: `${chart.id}:${hand}:3b`,
      why: added
        ? `${who}, so calling is out. ${RULES.bluff} This raiser does, so both plays are fine.`
        : `${describeHand(hand)} would call by the chart. But ${who.replace(/^T/, 't')}, and this hand cannot carry on against a 3-bet. Fold.`,
    };
  }
  return {
    options: ['fold', 'call', '3bet'],
    correct: verdict.plays,
    leaks: leaksFor(verdict.plays, sim),
    why: verdict.why,
    // The one place the chart and the set-mining rule seem to disagree.
    note: smallOffChart ? SET_MINING.chartFirst : null,
    lens: { chart, hand },
    key: `${chart.id}:${hand}`,
    bucket: 'hands',
  };
}

/**
 * A raise in front of you and a hand: call, 3-bet or fold by the chart.
 * `getFilter` names the raiser (or 'ALL'). In the chapter's own drill the table
 * always has six seats and the answer is the play alone. `sim: true` is the
 * pre-flop simulator's version: any table size, the 3-bet sized, the decision timed.
 */
export function nextCallSpot(getFilter, { sim = false, count = 6 } = {}) {
  return (round) => {
    // At a smaller table, the raisers someone can cold-call there; one who is not there plays as at six.
    const here = count < 6 ? CHARTS.filter((c) => callAt(c.id, count)) : CHARTS;
    const asked = CHARTS.find((c) => c.id === getFilter());
    const at = !here.length || (asked && !here.includes(asked)) ? 6 : count;
    const chart = asked || pick(at < 6 ? here : CHARTS);
    const callers = at < 6 ? CALLER_SEATS[chart.id].filter((seat) => seatAt(seat, at)) : CALLER_SEATS[chart.id];
    const want = weightedPick(WANT, (w) => w[1])[0];
    const weigh = want ? edgeWeight : foldWeight;
    const pool = handsIn(chart, want)
      .filter((hand) => weigh(chart.dist.get(hand)) > 0 && (want || temptingFold(hand)));
    const fresh = pool.filter((hand) => !round.recent.includes(`${chart.id}:${hand}`));
    const hand = weightedPick(fresh.length ? fresh : pool,
      (x) => weigh(chart.dist.get(x)) * boxWeight(stat(TOPIC, 'hands', `${chart.id}:${x}`)));
    const table = {
      players: at < 6 ? at : sim ? pick(tablesWith(chart.id)) : 6,
      hero: { seat: pick(callers), hand },
      action: [[chart.id, 'raise', 3]],
    };
    const advice = adviseCall(table, readSpot(table), { sim });
    const spot = {
      topic: TOPIC,
      bucket: 'hands',
      key: advice.key,
      title: `Against ${A_RAISE[chart.id]}`,
      ...table,
      options: advice.options,
      correct: advice.correct,
      leaks: advice.leaks,
      why: advice.why,
      note: advice.note,
      lens: advice.lens,
    };
    if (sim) {
      spot.quick = true;
      if (advice.correct.includes('3bet')) spot.size = threeBetSize(spot);
    }
    return spot;
  };
}

// ---- Set mining

const RAISES = [2, 2.5, 3, 4];
const NO_TIPS = { fold: false, call: false };
// A wrong fold or call here is a slip in the sum, not a habit with the charts.
const quiet = (spot) => ({ ...spot, leaks: NO_TIPS });

/** The book's hands and the ones written from its rules, as the set drill deals them. */
export const SET_HANDS = SET_SPOTS.map((s) => quiet({ ...s, topic: TOPIC, bucket: 'sets', criteria: SET_CRITERIA }));

const between = (lo, hi) => lo + Math.random() * (hi - lo);

// A small pair the chart calls, against a raise of some size from a seat in front.
function setTable(call, table = 6) {
  if (table < 6) {
    const chart = pick(CHARTS.filter((c) => callAt(c.id, table)));
    return { chart, call, hand: pick(setPairs(chart)), seat: pick(CALLER_SEATS[chart.id].filter((seat) => seatAt(seat, table))) };
  }
  const chart = pick(CHARTS);
  return { chart, call, hand: pick(setPairs(chart)), seat: pick(CALLER_SEATS[chart.id]) };
}

/** Whether a raise from `raiser` can be cold-called at a table of n: the raiser and a caller both sit there. */
export const callAt = (raiser, n) => seatAt(raiser, n) && (CALLER_SEATS[raiser] || []).some((seat) => seatAt(seat, n));

/**
 * The arithmetic of set mining on its own. Three kinds of sum:
 *   need    what a call needs: 15 times the call
 *   even    what one hit must win to break even: 9 times the call
 *   enough  call or fold, from the two stacks alone. `shape` says who is short:
 *           'raiser', 'you', or 'deep' when there is enough.
 * Each is kept under one key (see SUM_KINDS), so "Your misses" can list them.
 */
export function nextSetSum(kind = pick(['need', 'even', 'enough', 'enough', 'enough']), shape = pick(['raiser', 'you', 'deep', 'deep']), count = dealAt('coldcall').n) {
  const { chart, call, hand, seat } = setTable(pick(RAISES), count);
  const need = call * SET_MINING.ruleMultiple;
  const even = call * SET_MINING.breakEvenMultiple;
  const base = {
    topic: TOPIC,
    bucket: 'sets',
    players: count,
    hero: { seat, hand },
    action: [[chart.id, 'raise', call]],
    leaks: NO_TIPS,
  };
  const amounts = (multiples) => multiples.map((m) => ({ id: String(m), label: bb(call * m) }));

  if (kind === 'need') {
    return {
      ...base,
      key: 'sum:need',
      title: `What a ${bb(call)} call needs`,
      question: `You call ${bb(call)} to hit a set. How much must there be to win?`,
      options: amounts([9, 12, 15, 20]),
      correct: [String(SET_MINING.ruleMultiple)],
      why: `Call for a set only if there is at least ${SET_MINING.ruleMultiple} times the call to win. ${SET_MINING.ruleMultiple} times ${bb(call)} is ${bb(need)}.`,
      math: { call, effective: 100 },
    };
  }
  if (kind === 'even') {
    return {
      ...base,
      key: 'sum:even',
      title: `Break-even on a ${bb(call)} call`,
      question: `You call ${bb(call)} to hit a set. What must one hit win, just to break even?`,
      options: amounts([6, 9, 12, 15]),
      correct: [String(SET_MINING.breakEvenMultiple)],
      why: `You flop a set about 1 time in ${SET_MINING.hitOneIn}, which the book rounds up to 1 in 9. So one hit has to pay for ${SET_MINING.breakEvenMultiple} calls: ${bb(even)}. That only breaks even, which is why the rule asks for ${SET_MINING.ruleMultiple} times.`,
      math: { call, effective: 100 },
    };
  }

  // Clear of the line either way, so the sum decides it and not a rounding.
  const short = Math.round(need * (shape === 'deep' ? between(1.15, 1.8) : between(0.4, 0.85)));
  const other = Math.max(short + 20, pick([100, 100, 120, 150, 200]));
  // In a deep hand either player may hold the smaller stack.
  const youShort = shape === 'you' || (shape === 'deep' && Math.random() < 0.5);
  const yours = youShort ? short : other;
  const theirs = youShort ? other : short;
  // The verdict comes from the one rule (adviseSetMine), read off the table as dealt.
  const table = { ...base, hero: { seat, hand, stack: yours }, stacks: { [chart.id]: theirs } };
  const sum = adviseSetMine(table);
  return {
    ...table,
    key: `sum:enough:${shape}`,
    title: `A ${bb(call)} call, ${bb(short)} to win`,
    question: 'Call for a set, or fold?',
    options: ['fold', 'call'],
    correct: sum.correct,
    why: sum.why,
    math: { call, effective: short },
    // Working out which stack counts is the question, so the answer is not printed under the table.
    hideDepth: true,
  };
}

/** The sums by kind, as rows for "Your misses". `make()` deals a fresh sum of that kind. */
export const SUM_KINDS = [
  { key: 'sum:need', title: 'What a call needs: 15 times the call', why: `Call for a set only if there is at least ${SET_MINING.ruleMultiple} times the call to win.`, make: () => nextSetSum('need') },
  { key: 'sum:even', title: 'Break-even: 9 times the call', why: `One hit has to pay for ${SET_MINING.breakEvenMultiple} calls just to break even.`, make: () => nextSetSum('even') },
  { key: 'sum:enough:raiser', title: 'Call or fold: the raiser is short', why: 'The most you can win is the smaller stack. When that is less than 15 times the call, fold.', make: () => nextSetSum('enough', 'raiser') },
  { key: 'sum:enough:you', title: 'Call or fold: you are short', why: 'The smaller stack can be your own. You can only win what you can match.', make: () => nextSetSum('enough', 'you') },
  { key: 'sum:enough:deep', title: 'Call or fold: enough to win', why: 'With 15 times the call in the smaller stack, a small pair on the chart calls.', make: () => nextSetSum('enough', 'deep') },
].map((k) => ({ ...k, topic: TOPIC, bucket: 'sets' }));

/** "Read the table" as dealt: the first lesson's own example is left to the lesson. */
export const READ_DECK = CALL_SPOTS.filter((s) => !s.walked);

/** Everything "Your misses" can send back for practice, each kept under its own bucket. */
export const PRACTICE_POOL = [...CALL_SPOTS, ...SET_HANDS, ...SUM_KINDS];
