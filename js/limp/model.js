// Raise, limp or fold: what the book says to do, and spots that test it.
//
// Every hand sits in one of five tiers, and the tier plus the table decide the play:
//   default          raise
//   the six          optional raises the book calls the stronger ones: limp
//                    behind by default, raise a tight limper
//   other optional   limp behind; raising a tight limper is fine too
//   limp only        limp behind, never raise
//   the rest         fold
// The table can move a hand: a crowd or a blind tightens the raises, a calling
// station takes the optional raises away, a short stack leaves only the hands
// that call an all-in, and a raiser behind rules out limping.
import { ISO, OVER_LIMP, LIMP_ONLY, LIMPER_PROFILES, SHORT_STACK, APP_LINE } from '../data/limpers.js';
import { expand, describeHand, rankWord, rankPlural, RANKS } from '../ranges.js';
import { makeChart, handsIn } from '../charts.js';
import { readSpot, bb, SEATS_BY_COUNT } from '../table.js';
import { isoSize } from '../sizing.js';
import { stat } from '../store.js';
import { weightedPick } from '../dom.js';
import { boxWeight, edgeWeight } from '../drill.js';
import { limperType, behindThreat, LIMPER_TIGHT_TO, LIMPER_LOOSE_FROM } from '../opponents.js';

export const TOPIC = 'limp';

/** The drills' names, as the chapter page lists them. */
export const TITLES = { drill: 'Raise, limp or fold', spots: 'Read the table' };

const set = (tokens) => new Set(tokens.flatMap(expand));
const DEFAULT = set(ISO.default);
const STRONG = set(ISO.strong);
const OPTIONAL = set(ISO.optional);
const SIX = set(ISO.strongerOptional);
const OVER = set(OVER_LIMP);
const ONLY_LIMP = set(LIMP_ONLY);
const SHOVE_CALL = set(SHORT_STACK.raise);
const PLAYABLE = new Set([...DEFAULT, ...OPTIONAL, ...OVER]);
const SIX_LIST = ISO.strongerOptional.join(', ');

/** Everything playable behind a limper on one chart. The cheat sheet and "Your misses" use it. */
export const LIMP_CHART = makeChart({
  id: 'limped',
  name: 'Your play',
  title: 'With a limper in front',
  blurb: 'What to do with each hand behind a limper you have no read on. Dark blue raises. Light blue is the optional raises: limp behind, or raise a limper who folds a lot. Green limps behind. The rest fold.',
  categories: [
    { id: 'value', label: 'Raise', tokens: ISO.default },
    { id: 'merged', label: 'Optional raises', tokens: ISO.optional },
    { id: 'weaker', label: 'Limp behind only', tokens: LIMP_ONLY },
  ],
});
// The headline is the share raised by default, not the share played.
LIMP_CHART.figure = [`${LIMP_CHART.category('value').pct.toFixed(1)}%`, ' of hands raise by default'];

/** The rule for each tier in a sentence, for the record of a hand on "Your misses". */
export const TIER_RULE = {
  value: 'Raise.',
  six: 'One of the six stronger optional raises: limp behind by default, and always raise a limper who folds a lot.',
  merged: 'An optional raise: limp behind by default. Raising a limper who folds a lot is fine too.',
  weaker: 'Limp behind only: it never raises.',
  fold: 'Fold.',
};
export const tierRule = (hand) => TIER_RULE[SIX.has(hand) ? 'six' : LIMP_CHART.categoryOf(hand) || 'fold'];

const span = (stats, at) => {
  const nums = stats.map((s) => Number(s.split('/')[at]));
  return `${Math.min(...nums)}% to ${Math.max(...nums)}%`;
};

// The charts for the study page: the play for each hand, the book's chart of
// limping hands, and an example range for each kind of limper.
export const STUDY_CHARTS = [
  LIMP_CHART,
  makeChart({
    id: 'overlimp',
    name: 'Limp',
    title: 'Limping behind',
    blurb: 'The book\'s own chart of hands to limp behind with: weak hands that can make something big. Most of them are optional raises as well. Only behind other limpers, and never with a raiser still to act.',
    categories: [{ id: 'weaker', label: 'Limp behind', tokens: OVER_LIMP }],
  }),
  ...LIMPER_PROFILES.map((p) => {
    const chart = makeChart({
      id: p.id,
      name: p.name,
      title: p.title,
      blurb: `${p.blurb} Players of this kind play ${span(p.stats, 0)} of hands and raise ${span(p.stats, 1)}. This is one example.`,
      categories: [
        { id: 'raise', label: 'They raise', cls: 'is-c-value', tokens: p.raise },
        { id: 'limp', label: 'They limp', cls: 'is-c-call2', tokens: p.limp },
      ],
    });
    chart.figure = [`${Math.round(chart.pct)}%`, ' of hands played'];
    return chart;
  }),
];

// A limper who plays this share of hands or less is tight; this share or more, loose.
// The numbers live in the one opponent model (opponents.js).
export const TIGHT_TO = LIMPER_TIGHT_TO;
export const LOOSE_FROM = LIMPER_LOOSE_FROM;

/** The kind of limper in a seat: from the tag on the seat, or from the numbers given for it. */
export function limperKind(spot, seat) {
  return limperType((spot.reads || {})[seat], (spot.stats || {})[seat] || null);
}

/** 'K9 suited' or 'pocket sixes', as it reads in the middle of a sentence. */
const inSentence = (hand) => (hand.length === 2 ? `pocket ${rankPlural(hand[0])}` : describeHand(hand));

/** Where the playable hands stop in this hand's row of the chart, for a fold. */
export function edgeOf(hand) {
  if (hand.length === 2) return '';
  const [top, , kind] = hand;
  const word = kind === 's' ? 'suited' : 'offsuit';
  const row = [...RANKS.slice(RANKS.indexOf(top) + 1)].map((k) => top + k + kind).filter((x) => PLAYABLE.has(x));
  if (row.length) return `The weakest ${word} ${rankWord(top)} that plays behind a limper is ${describeHand(row[row.length - 1])}.`;
  return kind === 's' ? 'No suited hand below 54 suited plays behind a limper.' : 'No offsuit hand below JT offsuit plays behind a limper.';
}

/**
 * The play with limpers in front and no raise yet. One answer wherever the
 * book gives one. Where it leaves a choice, both plays are accepted, the
 * default comes first in `correct`, and the reason says which it is.
 */
export function adviseLimped(spot, info = readSpot(spot)) {
  const hand = spot.hero.hand;
  const name = describeHand(hand);
  const mid = inSentence(hand);
  // "Pocket sixes are", "K9 suited is".
  // The trailing space is part of the word: every use is `${name} ${be}next word`.
  const be = hand.length === 2 ? 'are ' : 'is ';
  const inBlind = spot.hero.seat === 'BB';
  const passive = inBlind ? 'check' : 'limp';
  const options = inBlind ? ['check', 'iso'] : ['fold', 'limp', 'iso'];
  const limpWord = inBlind ? 'check' : info.toCall < 1 ? `limp behind for ${bb(info.toCall)}` : 'limp behind';
  const limping = inBlind ? 'Checking' : info.toCall < 1 ? `Limping behind for ${bb(info.toCall)}` : 'Limping behind';
  const reads = spot.reads || {};
  const seats = info.frames[info.frames.length - 1].seats;
  const n = info.limpers.length;
  const many = ['no', 'one', 'two', 'three', 'four'][n] || String(n);
  const crowd = n >= 2;
  const oop = !info.inPosition;
  const raiserBehind = !inBlind && info.order.some((s) => behindThreat(reads[s]) === 'raises-limpers' && seats[s].status === 'toact');
  const kinds = info.limpers.map((s) => limperKind(spot, s));
  const station = kinds.includes('station');
  const tight = n === 1 && kinds[0] === 'weaktight';
  // A read given as numbers has to be spelled out: the seat carries no tag.
  const numbers = info.limpers.map((s) => (reads[s] ? null : (spot.stats || {})[s])).find(Boolean);
  const readLine = numbers && (station || tight)
    ? `A player who plays ${numbers[0]}% of hands ${station ? 'calls a lot' : 'folds a lot'}. `
    : '';

  const out = (correct, leaks, why, note) => ({
    options,
    correct,
    // Only answers on offer, and never one that is also right.
    leaks: Object.fromEntries(Object.entries(leaks).filter(([id]) => options.includes(id) && !correct.includes(id))),
    why,
    ...(note ? { note } : {}),
  });

  if (!PLAYABLE.has(hand)) {
    return out([inBlind ? 'check' : 'fold'], { limp: 'loose', iso: 'loose' }, inBlind
      ? `${name} ${be}not a hand to raise limpers with. Your 1bb is already in: check and see the flop for free.`
      : `${name} ${be}not a raise behind a limper, and it is not a limping hand either. ${edgeOf(hand)}`.trim());
  }

  // A short-stacked limper can go all-in over a raise, so only hands that call it may raise.
  const short = info.limpers.find((s) => info.stackOf(s) <= SHORT_STACK.max);
  if (short) {
    const lead = `${short} has only ${bb(info.stackOf(short))} and can go all-in over a raise. Against ${bb(SHORT_STACK.max)} or less, raise only hands you would call that with: ${SHORT_STACK.text}.`;
    if (SHOVE_CALL.has(hand)) {
      return out(['iso'], { fold: 'tight', limp: 'passive', check: 'passive' },
        `${lead} ${name} ${be}one of them: raise the normal size, and call if they go all-in.`);
    }
    const though = DEFAULT.has(hand) ? ', although it is in the default range' : '';
    if (inBlind) return out(['check'], { iso: 'wild' }, `${lead} ${name} ${be}not one of them${though}: check.`);
    if (raiserBehind) {
      return out(['fold'], { iso: 'wild', limp: 'limpraise' },
        `${lead} ${name} ${be}not one of them${though}, so it cannot raise. And a player who raises limpers is still to act, so it cannot limp either: fold.`);
    }
    return out(['limp', 'fold'], { iso: 'wild' },
      `${lead} ${name} ${be}not one of them${though}. Limp behind, or fold. The mistake is to raise.`);
  }

  if (DEFAULT.has(hand)) {
    if ((crowd || oop) && !STRONG.has(hand)) {
      return out(['iso', passive], { fold: 'tight' },
        `${name} ${be}in the default range, so raising is the default. But ${crowd ? `against ${many} limpers` : 'out of position'} the book wants a stronger hand, and only JJ+ and AQ+ are certain raises. ${limping} is fine too${crowd ? ', more so the more limpers there are' : ''}.`);
    }
    const unmoved = raiserBehind ? 'The raiser behind changes nothing: a hand this strong raises anyway.'
      : station ? 'A limper who calls a lot changes nothing: these hands win at showdown.'
        : tight ? 'A limper who folds a lot changes nothing: these hands raise against every limper.'
          : null;
    const why = crowd || oop
      ? `JJ+ and AQ+ raise ${crowd ? `however many players limp${oop ? ', and from any seat' : ''}` : 'from any seat'}: they are still well ahead when called. ${name} ${be}one of them.`
      : `${name} ${be}in the default range for raising a limper: 88 or better, and any two cards jack or better (QJ only when suited).`;
    return out(['iso'], { fold: 'tight', limp: 'passive', check: 'passive' }, crowd || oop ? why : `${readLine}${why}`, unmoved);
  }

  // What is left is an optional raise, a limping hand, or both.
  const six = SIX.has(hand);
  const onlyLimp = ONLY_LIMP.has(hand);
  const tier = six ? 'one of the six stronger optional raises' : onlyLimp ? 'a limping hand' : 'an optional raise';

  if (raiserBehind) {
    if (six && !crowd && !oop) {
      return out(['iso'], { limp: 'limpraise', fold: 'tight' },
        `A player who raises limpers is still to act, so limping is out. ${name} ${be}one of the six stronger optional raises (${SIX_LIST}): raise it yourself.`, APP_LINE);
    }
    return out(['fold'], { limp: 'limpraise', iso: 'wild' },
      `A player who raises limpers is still to act, so limping is out. ${name} ${be}${tier}${six ? ', but not strong enough to raise here' : ', not one of the six stronger optional raises'}: fold.`, APP_LINE);
  }

  if (crowd || oop || station) {
    const because = crowd ? `With ${many} limpers in, they will rarely all fold to a raise, so only JJ+ and AQ+ are certain raises.`
      : oop ? 'Out of position you raise a stronger range: only JJ+ and AQ+ are certain raises.'
        : 'A limper who calls a lot does not fold, so raise only the default range: hands that win at showdown.';
    // Against a station the six need a word: they are the hands a learner most wants to raise.
    const aside = six && !crowd && !oop ? ` ${name} ${be}one of the six stronger optional raises, but the six raise only against a limper who folds a lot.` : '';
    return out([passive], { iso: 'wild', fold: 'tight' },
      `${readLine}${because}${aside} With ${mid}, ${limpWord}${inBlind ? ' and see the flop for free' : onlyLimp || OVER.has(hand) ? ' and try to make something big' : ''}.`);
  }

  if (onlyLimp) {
    return out(['limp'], { iso: 'wild', fold: 'tight' },
      `${readLine}${name} ${be}a limping hand: it is not on the raising chart at all, even as an optional raise. Limp behind and try to make something big.`);
  }

  if (tight) {
    if (six) {
      return out(['iso'], { limp: 'passive', fold: 'tight' },
        `${readLine}A limper who folds a lot gives up to most raises and flop bets, so add the six stronger optional raises to your raises: ${SIX_LIST}. ${name} ${be}one of them.`);
    }
    return out(['limp', 'iso'], { fold: 'tight' },
      `${readLine}${name} ${be}an optional raise, but not one of the six stronger ones. Limping behind is the default. Raising is fine too against a limper who folds this much, as long as the players behind you do not call a lot.`);
  }

  // Said in full, because the second set of the drill deals these before lesson 3 has named the optional raises.
  const what = OVER.has(hand) ? 'a limping hand, and the book also marks it as an optional raise' : 'an optional raise: the book lets you raise it or limp behind';
  return out(['limp', 'iso'], { fold: 'tight' },
    `${name} ${be}${what}. With no read on the limper, limping behind is the default. Raising is fine too in position, and becomes the better play once you know the limper folds a lot.`);
}

/**
 * The size question for a raise over limpers. The formula is the answer against
 * limpers nobody has seen call more, which is every limper the drill deals.
 */
export function sizeFor(spot, info = readSpot(spot)) {
  const size = isoSize(spot);
  const hand = spot.hero.hand;
  const short = info.limpers.some((s) => info.stackOf(s) <= SHORT_STACK.max);
  const more = short ? ' A short stack does not change the size.'
    : STRONG.has(hand) ? ' With JJ+ and AQ+ you go bigger only once you have seen this limper call more.'
      : '';
  return more ? { ...size, why: `${size.why}${more}` } : size;
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const sample = (list, k) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, k).map((x) => x[1]);

/** What a round can be narrowed to: everything, or what one lesson taught. */
export const THEMES = [
  { value: 'ALL', label: 'All' },
  { value: 'raise', label: 'Raising', banner: 'From lesson 1: no read on the limpers. Every hand here is a raise or a fold.' },
  { value: 'limp', label: 'Limping', banner: 'From lesson 2: no read on the limpers. Raise, limp behind or fold.' },
  { value: 'reads', label: 'Reads', banner: 'From lesson 3: look at who limped, how big their stack is, and who is still to act.' },
];

// How often each kind of table comes up, and each kind of hand, by theme.
const KIND_W = {
  ALL: { single: 2.25, tight: 1.1, station: 1.15, crowd: 2.5, blind: 1.5, raiser: 1.5, short: 1.5 },
  raise: { single: 5, crowd: 2.5, blind: 2.5 },
  limp: { single: 4, crowd: 3.5, blind: 2.5 },
  reads: { tight: 3, station: 3, short: 2.5, raiser: 2.5 },
};
const TIER_W = {
  ALL: { raise: 3, spec: 4, fold: 3 },
  raise: { raise: 5.5, spec: 0, fold: 4.5 },
  limp: { raise: 2, spec: 5.5, fold: 2.5 },
  reads: { raise: 2.5, spec: 5.5, fold: 2 },
};
const NUMBERS = Object.fromEntries(LIMPER_PROFILES.map((p) => [p.kind, p.stats.map((s) => s.split('/').map(Number))]));
const JUNK = handsIn(LIMP_CHART, null);

/**
 * How near a folding hand sits to the hands that play: 1 for the next kicker
 * down from the weakest playable hand of its row (T7s under T8s, A9o under
 * ATo), or the next rung down a ladder of connectors (43s under 54s, T9o
 * under JTo). The folds worth asking are the near ones.
 */
export function foldGap(hand) {
  if (hand.length === 2) return 9;
  const top = RANKS.indexOf(hand[0]);
  const low = RANKS.indexOf(hand[1]);
  const kind = hand[2];
  let gap = 9;
  // Along the row: the kickers between this hand and the weakest one that plays.
  for (let k = low - 1; k > top; k--) if (PLAYABLE.has(RANKS[top] + RANKS[k] + kind)) { gap = low - k; break; }
  // Down the ladder, for connectors and hands one apart: the rungs below the lowest one that plays.
  const apart = low - top;
  if (apart <= 2) {
    for (let t = top - 1; t >= 0; t--) if (PLAYABLE.has(RANKS[t] + RANKS[t + apart] + kind)) { gap = Math.min(gap, top - t); break; }
  }
  return gap;
}
const SPEC = [...PLAYABLE].filter((h) => !DEFAULT.has(h));

// Which kinds of table a count can hold: a crowd needs three seats before the blinds, the
// others but the blind one need two (a limper and you), and a blind needs one limper.
const kindAt = (kind, n) => (kind === 'crowd' ? n >= 5 : kind === 'blind' ? n >= 3 : n >= 4);

/**
 * Whether the hand under `limped:<hand>` can be dealt at a table of n. Only a
 * blind can face a limp at three players, out of position: there the firm hands
 * are dealt (STRONG, OVER and the folds).
 */
export function limpFits(hand, n) {
  if (n >= 4) return true;
  if (n < 3) return false;
  return STRONG.has(hand) || OVER.has(hand) || JUNK.includes(hand);
}
const count = (n) => (n === 1 ? 'A limper' : n === 2 ? 'Two limpers' : 'Three limpers');

/**
 * A table with limpers in front of you, weighted towards the decisions the
 * book is firm about. `theme` narrows it to what one lesson taught.
 */
export function nextLimpSpot(round, theme = 'ALL', table = 6) {
  let kinds = KIND_W[theme] || KIND_W.ALL;
  let at = table;
  if (at < 6) {
    // At a smaller table only the kinds that fit it; a theme with none there is dealt as at six.
    const here = Object.fromEntries(Object.entries(kinds).filter(([k]) => kindAt(k, at)));
    if (Object.keys(here).length) kinds = here;
    else at = 6;
  }
  const kind = weightedPick(Object.keys(kinds), (k) => kinds[k]);
  // A crowd needs two seats in front of the hero, so it is not dealt four-handed.
  const players = at < 6 ? at : kind === 'crowd' ? pick([6, 6, 5]) : pick([6, 6, 5, 4]);
  const order = SEATS_BY_COUNT[players];
  const early = order.filter((s) => s !== 'SB' && s !== 'BB');

  let hero;
  let limpers;
  const reads = {};
  if (kind === 'blind') {
    hero = pick(['SB', 'BB']);
    limpers = sample(early, Math.min(early.length, pick([1, 1, 2])));
  } else {
    // The hero needs someone in front to limp, two for a crowd, and for 'raiser' someone behind.
    hero = pick(early.slice(kind === 'crowd' ? 2 : 1));
    const before = early.slice(0, early.indexOf(hero));
    limpers = sample(before, kind === 'crowd' ? Math.min(before.length, pick([2, 2, 3])) : 1);
    if (kind === 'raiser') reads[pick(order.slice(order.indexOf(hero) + 1))] = 'isoraiser';
  }
  limpers.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const spot = { players, hero: { seat: hero }, reads, action: limpers.map((s) => [s, 'limp']) };
  const [first] = limpers;
  if (kind === 'tight' || kind === 'station') {
    const type = kind === 'tight' ? 'weaktight' : 'station';
    // Half the time the read is given as numbers, and the kind of limper is left to work out.
    if (Math.random() < 0.5) {
      const [played, raised] = pick(NUMBERS[type]);
      spot.stats = { [first]: [played, raised] };
      spot.notes = { [first]: `Plays ${played}% of hands, raises ${raised}%` };
    } else {
      reads[first] = type;
    }
  }
  if (kind === 'short') {
    const stack = pick([18, 22, 25, 28, 30]);
    spot.stacks = { [first]: stack };
    spot.notes = { [first]: `Started the hand with ${bb(stack)}` };
  }
  const info = readSpot({ ...spot, hero: { seat: hero, hand: 'AA' } });
  const n = info.limpers.length;
  // In a crowd or out of position, only JJ+ and AQ+ are certain raises.
  const firm = n >= 2 || !info.inPosition;

  const tiers = TIER_W[theme] || TIER_W.ALL;
  const tier = weightedPick(Object.keys(tiers), (t) => tiers[t]);
  let pool;
  if (tier === 'fold') pool = JUNK;
  else if (kind === 'short') pool = tier === 'raise' ? [...SHOVE_CALL] : [...PLAYABLE].filter((h) => !SHOVE_CALL.has(h));
  else if (tier === 'raise') pool = [...(firm ? STRONG : DEFAULT)];
  else if (firm) pool = [...OVER];
  // Against a tight limper the six raise and the limp-only hands limp: the other optional raises could do either.
  else if (kind === 'tight') pool = [...SIX, ...SIX, ...ONLY_LIMP];
  else if (kind === 'single') pool = [...OVER];
  else pool = SPEC;
  const fresh = pool.filter((h) => !round.recent.includes(`limped:${h}`));
  const near = tier === 'fold' ? foldGap : (h) => LIMP_CHART.dist.get(h);
  const hand = weightedPick(fresh.length ? fresh : pool,
    (h) => edgeWeight(near(h)) * boxWeight(stat(TOPIC, 'hands', `limped:${h}`)));

  spot.hero.hand = hand;
  const advice = adviseLimped(spot);
  const where = kind === 'blind' ? `${count(n)}, you are in the ${hero === 'SB' ? 'small' : 'big'} blind`
    : kind === 'raiser' ? `${count(n)}, a raiser behind`
      : kind === 'short' ? `A short stack limps (${bb(spot.stacks[first])})`
        : kind === 'tight' ? 'A limper who folds a lot'
          : kind === 'station' ? 'A limper who calls a lot'
            : `${count(n)} in front`;
  const full = {
    ...spot,
    ...advice,
    topic: TOPIC,
    bucket: 'hands',
    key: `limped:${hand}`,
    title: where,
  };
  if (advice.correct.includes('iso')) full.size = sizeFor(spot);
  return full;
}

/** A written spot made ready for the drill: its size question, and what is wrong with each wrong answer. */
export function dressed(spot) {
  const out = { ...spot };
  if (spot.wrong) out.explain = (id) => spot.wrong[id] || '';
  // A spot whose one answer is the raise also asks for its size.
  if (spot.hero && spot.correct.length === 1 && spot.correct[0] === 'iso') out.size = sizeFor(spot);
  return out;
}
