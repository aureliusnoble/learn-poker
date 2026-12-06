// Bet sizes as a second question: once the right raise is chosen, how big?
//
// Each function returns { when, key, question, options, correct, why, rule, explain }:
//   why      the sum, worked through
//   rule     the rule in one line, for the end-of-round summary
//   explain  (pickedId) => what the wrong size picked would have been right for
// The sizes offered move about from one question to the next, so the right one
// is never always the second button.
import { pick } from './dom.js';
import { THREE_BET_SIZE, FOUR_BET } from './data/threebet.js';
import { ISO_SIZE } from './data/limpers.js';
import { SQUEEZE_PER_CALLER } from './data/squeeze.js';
import { SMALL_STEAL } from './data/blinds.js';
import { OPEN_SIZE_BB } from './ranges.js';
import { readSpot, bb } from './table.js';

const where = (inPosition) => (inPosition ? 'In position' : 'Out of position');
const half = (x) => Math.round(x * 2) / 2; // bets are made in half big blinds
const whole = (x) => Math.round(x);
const times = (m) => `${m} times`;
// "3.5 × 2.5bb = 8.75bb, so 9bb" when the sum does not land on a half.
const sum = (text, exact, round = half) => (round(exact) === exact ? `${text} = ${bb(exact)}` : `${text} = ${bb(exact)}, so ${bb(round(exact))}`);

export const SIZE_RULES = {
  threeBet: `3-bets: ${THREE_BET_SIZE.inPosition} times their raise in position, ${THREE_BET_SIZE.outOfPosition} times out of position.`,
  squeeze: `Squeezes: the 3-bet size, plus ${bb(SQUEEZE_PER_CALLER)} for each caller.`,
  fourBet: `4-bets: a little over twice their 3-bet in position (up to ${FOUR_BET.sizeInPosition[1]} times), up to ${FOUR_BET.sizeOutOfPosition[1]} times out of position.`,
  iso: `Raising limpers: ${bb(ISO_SIZE.base)}, plus ${bb(ISO_SIZE.perLimper)} for each limper, plus ${bb(ISO_SIZE.outOfPosition)} out of position.`,
  steal: `Opening: ${bb(OPEN_SIZE_BB)} by default. ${SMALL_STEAL[0]}bb to ${SMALL_STEAL[1]}bb only against blinds who fold a lot or 3-bet a lot.`,
};

// Four neighbouring multiples that always hold both real 3-bet sizes.
const THREE_BET_SETS = [[2, 2.5, 3, 3.5], [2.5, 3, 3.5, 4], [3, 3.5, 4, 4.5], [2.5, 3, 3.5, 4.5]];

/**
 * The size question for a spot where the hero 3-bets an open-raise. With
 * callers in between it is a squeeze, and each caller adds to the size.
 * `spot.sizeBase` sizes it from a different raise than the one made (a min-raise).
 */
export function threeBetSize(spot) {
  const info = readSpot(spot);
  const open = spot.sizeBase || info.high;
  const ip = info.inPosition;
  const { inPosition: big, outOfPosition: small } = THREE_BET_SIZE;
  const mult = ip ? big : small;
  const other = ip ? small : big;
  const n = info.callers.length;
  const here = ip ? 'in position' : 'out of position';
  if (n) {
    const extra = n * SQUEEZE_PER_CALLER;
    const based = spot.sizeBase ? ` Size it from a ${bb(open)} raise, not their ${bb(info.high)} one.` : '';
    const size = (m, add) => half(m * open + add);
    // The right size, the other position's size, both without the callers, and
    // both with the limper rule's 1bb a caller in place of 3bb.
    const all = [
      { id: 'right', v: size(mult, extra) },
      { id: 'other', v: size(other, extra) },
      { id: 'bare', v: size(mult, 0) },
      { id: 'bare-other', v: size(other, 0) },
      { id: 'limp', v: size(mult, n) },
      { id: 'over', v: size(mult, extra + SQUEEZE_PER_CALLER) },
    ];
    // Against a min-raise the likely slip is to work from the raise they made: offer that one.
    const made = spot.sizeBase ? { id: 'made', v: half(mult * info.high + extra) } : null;
    const keep = made ? [all[0], made, all[1], all[2]] : [all[0], all[1], all[2], pick(all.slice(3))];
    const seen = new Set();
    const options = keep.filter((o) => !seen.has(o.v) && seen.add(o.v)).sort((a, b) => a.v - b.v).map((o) => ({ id: o.id, label: bb(o.v) }));
    return {
      when: '3bet',
      key: `squeeze:${ip ? 'ip' : 'oop'}:${n}`,
      question: 'How big is your squeeze?',
      options,
      correct: 'right',
      rule: `${SIZE_RULES.threeBet} ${SIZE_RULES.squeeze}`,
      why: `${where(ip)}, 3-bet to ${times(mult)} their raise and add ${bb(SQUEEZE_PER_CALLER)} for each caller: ${sum(`${mult} × ${bb(open)} + ${bb(extra)}`, mult * open + extra)}.${based}`,
      explain: (id) => ({
        other: `That uses ${times(other)}, the size ${ip ? 'out of position' : 'in position'}. You are ${here}, so it is ${times(mult)}.`,
        bare: `That is the 3-bet with nothing added for the ${n === 1 ? 'caller' : 'callers'}.`,
        'bare-other': `That is ${times(other)} their raise with nothing added for the ${n === 1 ? 'caller' : 'callers'}.`,
        limp: `That adds 1bb a caller, which is the rule for limpers. A caller of a raise adds ${bb(SQUEEZE_PER_CALLER)}.`,
        over: `That adds ${bb(SQUEEZE_PER_CALLER)} too many: there ${n === 1 ? 'is one caller' : `are ${n} callers`}.`,
        made: `That is worked from their ${bb(info.high)} raise. Against a raise that small, work from ${bb(open)}.`,
      })[id],
    };
  }
  return {
    when: '3bet',
    key: `3bet:${ip ? 'ip' : 'oop'}`,
    question: 'How big is your 3-bet?',
    options: pick(THREE_BET_SETS).map((m) => ({ id: String(m), label: bb(half(open * m)) })),
    correct: String(mult),
    rule: SIZE_RULES.threeBet,
    why: `${where(ip)}, 3-bet to ${times(mult)} their raise: ${sum(`${mult} × ${bb(open)}`, open * mult)}.`,
    explain: (id) => (Number(id) === other
      ? `That is ${times(other)} their raise, the size ${ip ? 'out of position' : 'in position'}. You are ${here}.`
      : `That is ${times(Number(id))} their raise.`),
  };
}

const FOUR_BET_SETS = [[1.5, 1.8, 'ip', 'oop'], [1.8, 'ip', 'oop', 3], ['ip', 'oop', 3, 3.5], [1.5, 'ip', 'oop', 3.5]];

/** The size question for a spot where the hero 4-bets a 3-bet. */
export function fourBetSize(spot) {
  const info = readSpot(spot);
  const x = info.high;
  const ip = info.inPosition;
  const top = { ip: FOUR_BET.sizeInPosition[1], oop: FOUR_BET.sizeOutOfPosition[1] };
  const [lo, hi] = ip ? FOUR_BET.sizeInPosition : FOUR_BET.sizeOutOfPosition;
  const mult = (m) => top[m] || m;
  return {
    when: '4bet',
    key: `4bet:${ip ? 'ip' : 'oop'}`,
    question: 'How big is your 4-bet?',
    options: pick(FOUR_BET_SETS).map((m) => ({ id: String(m), label: bb(whole(x * mult(m))) })),
    correct: ip ? 'ip' : 'oop',
    rule: SIZE_RULES.fourBet,
    why: `${where(ip)}, 4-bet to ${lo} to ${hi} times their 3-bet: ${hi} × ${bb(x)} is about ${bb(whole(x * hi))}.`,
    explain: (id) => (top[id]
      ? `That is ${times(top[id])} their 3-bet, the size ${id === 'ip' ? 'in position' : 'out of position'}. You are ${ip ? 'in position' : 'out of position'}.`
      : `That is ${times(Number(id))} their 3-bet. ${Number(id) < lo ? 'Too small: it gives them a cheap call.' : 'Too big: it risks more than it needs to.'}`),
  };
}

/** The size question for a spot where the hero raises one or more limpers. */
export function isoSize(spot) {
  const info = readSpot(spot);
  const n = info.limpers.length;
  const oop = !info.inPosition;
  const size = ISO_SIZE.base + n * ISO_SIZE.perLimper + (oop ? ISO_SIZE.outOfPosition : 0);
  // Four sizes in a row, starting one or two below the right one.
  const from = Math.max(ISO_SIZE.base, size - pick([1, 2]));
  const limpers = n === 1 ? 'the limper' : `the ${n} limpers`;
  return {
    when: 'iso',
    key: `iso:${n}:${oop ? 'oop' : 'ip'}`,
    question: 'How big is the raise?',
    options: [0, 1, 2, 3].map((d) => ({ id: String(from + d), label: bb(from + d) })),
    correct: String(size),
    rule: SIZE_RULES.iso,
    why: `3bb, plus 1bb for each limper${oop ? ', plus 1bb out of position' : ''}: 3 + ${n}${oop ? ' + 1' : ''} = ${bb(size)}.`,
    explain: (id) => {
      const v = Number(id);
      if (oop && v === size - 1) return 'That is the size in position. Out of position, add 1bb more.';
      if (!oop && v === size + 1) return 'That adds 1bb for being out of position, and here you are in position.';
      if (v === ISO_SIZE.base) return `That is a plain opening raise, with nothing added for ${limpers}.`;
      return v < size ? `Too small. Count again: 3bb, then 1bb for ${n === 1 ? 'the limper' : `each of the ${n} limpers`}${oop ? ', then 1bb for being out of position' : ''}.`
        : `Too big. Count again: 3bb, then 1bb for ${n === 1 ? 'the limper' : `each of the ${n} limpers`}${oop ? ', then 1bb for being out of position' : ''}.`;
    },
  };
}

/**
 * The size question for an open-raise that is a steal. `small` is true against
 * blinds that fold a lot or 3-bet a lot, where the raise should risk less. The
 * book gives the small raise as a range (SMALL_STEAL); the app asks for the top
 * of it, so there is one small size and one normal size to choose between.
 */
export function stealSize(spot, small, why) {
  const low = bb(SMALL_STEAL[SMALL_STEAL.length - 1]);
  const std = bb(OPEN_SIZE_BB);
  // The two real sizes, then one or two bigger ones that no steal uses.
  const bigger = pick([[OPEN_SIZE_BB + 1], [OPEN_SIZE_BB + 0.5, OPEN_SIZE_BB + 1.5], [OPEN_SIZE_BB + 1.5]]);
  return {
    when: 'open',
    key: `steal:${small ? 'small' : 'std'}`,
    question: 'How big do you open?',
    options: [
      { id: 'small', label: low },
      { id: 'std', label: std },
      ...bigger.map((v) => ({ id: `big${v}`, label: bb(v) })),
    ],
    correct: small ? 'small' : 'std',
    rule: `Steals: ${std} by default. ${low} only against blinds you know fold a lot or 3-bet a lot. The size never depends on your cards.`,
    why,
    explain: (id) => (id === 'small' ? `${low} is for blinds you know fold a lot or 3-bet a lot. Without that read, open ${std}.`
      : id === 'std' ? `${std} is the size when you have no such read. Here you have one, so the raise is ${low}.`
        : 'A bigger raise risks more to win the same 1.5bb, so it needs more folds.'),
  };
}

/**
 * The size question for a plain open-raise: 3bb from every seat, whatever the
 * cards. It offers the same sizes as a steal's question, so the buttons say
 * nothing about which kind of hand this is.
 */
export function openSize(spot) {
  const std = bb(OPEN_SIZE_BB);
  const size = stealSize(spot, false, `An opening raise is ${std}, from every seat and with every hand you open.`);
  return {
    ...size,
    when: 'raise',
    key: 'open:std',
    rule: `Opening: ${std} from every seat. The size never depends on your cards.`,
    explain: (id) => (id === 'small' ? `An opening raise is ${std}. Nothing here calls for a smaller one.`
      : 'A bigger raise risks more to win the same 1.5bb.'),
  };
}
