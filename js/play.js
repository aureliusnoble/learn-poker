// The pre-flop simulator and the other game drills that cut across the
// tutorials: finding your seat, sizing a raise, and quick-fire facts.
import { h, fill, weightedPick, pick, shuffle } from './dom.js';
import { shell } from './components.js';
import { explain, inRange } from './ranges.js';
import { POSITIONS as OPEN_RANGES, FACTS as OPEN_FACTS } from './data/preflop-ranges.js';
import { FACTS as THREEBET_FACTS, SPOTS as TB_SPOTS, FACING_4BET_DEFAULT } from './data/threebet.js';
import { FACTS as CALL_FACTS, CALL_SPOTS, SET_SPOTS, CRITERIA, SET_CRITERIA, SET_MINING } from './data/coldcall.js';
import { FACTS as LIMP_FACTS, SPOTS as LIMP_SPOTS } from './data/limpers.js';
import { FACTS as SQUEEZE_FACTS, SPOTS as SQUEEZE_SPOTS } from './data/squeeze.js';
import { FACTS as BLIND_FACTS, SPOTS as BLIND_SPOTS } from './data/blinds.js';
import { makeChart } from './charts.js';
import { pickHand } from './preflop/model.js';
import { nextCallSpot } from './coldcall/model.js';
import { nextLimpSpot } from './limp/model.js';
import { nextSqueezeSpot } from './squeeze/model.js';
import { nextStealSpot, nextDefendSpot, dressed as dressBlind } from './blinds/model.js';
import { SEATS_BY_COUNT, tablesWith, hasPosition, bb } from './table.js';
import { threeBetSize, fourBetSize, isoSize } from './sizing.js';
import { spotDrill, deckOf } from './spotdrill.js';
import { record, stat } from './store.js';
import { boxWeight } from './drill.js';
import { CHAPTERS, chapterStarted } from './chapters.js';


// Each seat's opening range as a chart, so feedback can show it with the hand marked.
const byId = Object.fromEntries(OPEN_RANGES.map((p) => [p.id, p]));
export const OPEN_CHARTS = Object.fromEntries(OPEN_RANGES.map((p) => {
  const src = p.sameAs ? byId[p.sameAs] : p;
  return [p.id, makeChart({
    id: p.id,
    name: p.id,
    title: `${p.name} opening range`,
    categories: [{ id: 'value', label: 'Open', tokens: [...src.pairs, ...src.suited, ...src.offsuit] }],
  })];
}));

// ---- The situations the simulator deals

/** Everyone before you folds: open or fold. */
function openSpot(round) {
  const n = pick([6, 6, 5, 4]);
  const { seat, hand } = pickHand(SEATS_BY_COUNT[n].filter((s) => s !== 'BB'), round.recent);
  return openSpotAt(seat, hand, n);
}

/** The opening decision for one hand in one seat, at a table of `n`. */
export function openSpotAt(seat, hand, n = 6) {
  const info = explain(seat, hand);
  return {
    topic: 'open',
    bucket: 'hands',
    key: `${seat}:${hand}`,
    // With no seat in front of you, nobody has folded.
    title: SEATS_BY_COUNT[n][0] === seat ? 'First to act' : 'Folded to you',
    players: n,
    hero: { seat, hand },
    options: ['fold', 'raise'],
    correct: [info.inRange ? 'raise' : 'fold'],
    leaks: info.inRange ? { fold: 'tight' } : { raise: 'loose' },
    why: info.rule,
    lens: { chart: OPEN_CHARTS[seat], hand },
    quick: true,
  };
}

const defaultVsRaise = nextCallSpot(() => 'ALL', { sim: true });

/**
 * A raise in front of you. Now and then the raiser is short-stacked while you
 * hold a pair that calls only to flop a set, and the 15-times rule turns the
 * usual call into a fold.
 */
function facingRaise(round) {
  const spot = defaultVsRaise(round);
  const hand = spot.hero.hand;
  if (hand.length !== 2 || spot.lens.chart.categoryOf(hand) !== 'weaker' || Math.random() > 0.4) return spot;
  const opener = spot.action[0][0];
  const call = spot.action[0][2];
  const effective = pick([15, 18, 22, 25, 28]);
  return {
    ...spot,
    bucket: 'sets',
    key: `short:${hand}`,
    title: 'A short stack raises',
    stacks: { [opener]: effective },
    correct: ['fold'],
    leaks: { call: 'loose', '3bet': 'loose' },
    why: `This pair calls a raise only to flop a set, and the most you can win here is the raiser's ${bb(effective)}. A ${bb(call)} call needs ${SET_MINING.ruleMultiple} times the call to win: ${bb(call * SET_MINING.ruleMultiple)}. Fold.`,
    math: { call, effective },
    note: null,
    lens: null,
    size: null,
  };
}

// Hands the book names as behind a strong 3-betting range.
const BEHIND = ['QJs', 'KQs', 'KQo', 'AJs', 'AJo', 'KJs', 'ATs', 'QTs', 'JTs'];
const VS_STRONG = [['AA', '4bet'], ['KK', '4bet'], ...BEHIND.map((hand) => [hand, 'fold'])];
const VS_WIDE = [['AA', '4bet'], ['KK', '4bet'], ['QQ', '4bet'], ['JJ', '4bet'], ['KQs', 'call'], ['KQo', 'call'], ['AJs', 'call'], ['AJo', 'call']];
const F3_LEAKS = {
  fold: { call: 'loose', '4bet': 'loose' },
  call: { fold: 'tight', '4bet': 'wild' },
  '4bet': { fold: 'tight', call: 'passive' },
};

/** You opened and were 3-bet, by a player whose 3-betting you have a read on. */
function facingThreeBet(round) {
  const strong = Math.random() < 0.5;
  const seat = pick(['MP', 'CO', 'CO', 'BTN', 'BTN']);
  const players = pick(tablesWith(seat));
  const order = SEATS_BY_COUNT[players];
  const villain = pick(order.slice(order.indexOf(seat) + 1));
  const key = (hand) => `f3:${strong ? 'strong' : 'wide'}:${hand}`;
  const pool = (strong ? VS_STRONG : VS_WIDE).filter(([hand]) => inRange(seat, hand));
  const fresh = pool.filter(([hand]) => !round.recent.includes(key(hand)));
  const [hand, play] = weightedPick(fresh.length ? fresh : pool, ([x]) => boxWeight(stat('threebet', 'spots', key(x))));
  const kq = hand[0] === 'K' ? 'KQ' : 'AJ';
  const why = strong
    ? (play === '4bet'
      ? `${hand} is ahead of QQ+ and AKs. Against strong hands only, a hand that is ahead 4-bets for value.`
      : `${hand} is behind QQ+ and AKs. Against strong hands only, a hand that is behind folds.`)
    : (play === 'call'
      ? `Their 3-bets include bluffs, so ${kq} wins often enough against the hands they 3-bet and becomes a call.`
      : hand === 'AA' || hand === 'KK'
        ? 'KK+ always 4-bets for value.'
        : `Against a player who 3-bets a lot, bluffs included, ${hand} is ahead of their range and becomes a value 4-bet.`);
  const spot = {
    topic: 'threebet',
    bucket: 'spots',
    key: key(hand),
    title: strong ? 'A 3-bet from a nit' : 'A 3-bet from a player who 3-bets a lot',
    players,
    hero: { seat, hand },
    reads: { [villain]: strong ? 'nit' : 'aggro3b' },
    notes: { [villain]: strong ? '3-bets only QQ+ and AKs' : '3-bets a lot, bluffs included' },
    // They size it by the rule the chapter teaches: 3.5 times with position on you, 3 times without.
    action: [[seat, 'raise', 3], [villain, 'raise', hasPosition(villain, seat) ? 10.5 : 9]],
    options: ['fold', 'call', '4bet'],
    correct: [play],
    leaks: F3_LEAKS[play],
    why,
    quick: true,
  };
  if (play === '4bet') spot.size = fourBetSize(spot);
  return spot;
}

/** You 3-bet with a big pair and they 4-bet. What their 4-bets look like decides it. */
function facingFourBet(round) {
  const tight = Math.random() < 0.5;
  const players = pick([6, 5, 4]);
  const seat = pick(['BTN', 'BTN', 'SB', 'BB']);
  const key = (hand) => `f4:${tight ? 'tight' : 'light'}:${hand}`;
  const pool = ['AA', 'KK', 'QQ', 'JJ'];
  const fresh = pool.filter((hand) => !round.recent.includes(key(hand)));
  const hand = weightedPick(fresh.length ? fresh : pool, (x) => boxWeight(stat('threebet', 'spots', key(x))));
  const premium = hand === 'AA' || hand === 'KK';
  const fold = tight && !premium;
  const inPosition = seat === 'BTN';
  // The book allows a call or an all-in. Which one is the app's own rule of thumb, and is said to be.
  const here = `Here you are ${inPosition ? 'in' : 'out of'} position.`;
  return {
    topic: 'threebet',
    bucket: 'spots',
    key: key(hand),
    title: tight ? 'A 4-bet from a nit' : 'A 4-bet from a player who bluffs',
    players,
    hero: { seat, hand },
    reads: { CO: tight ? 'nit' : 'lag' },
    notes: { CO: tight ? '4-bets only KK+' : '4-bets with bluffs too' },
    // Everyone sizes by the rule the chapter teaches: you 3-bet 3.5 times in position and 3 times out,
    // and their 4-bet is 2.5 times yours out of position and 2.2 times in position.
    action: [['CO', 'raise', 3], [seat, 'raise', inPosition ? 10.5 : 9], ['CO', 'raise', inPosition ? 26 : 20]],
    options: ['fold', 'call', 'jam'],
    correct: fold ? ['fold'] : ['call', 'jam'],
    leaks: fold ? { call: 'loose', jam: 'loose' } : { fold: 'tight' },
    why: fold
      ? `Against aces and kings, ${hand} is far behind. This is very common at the lowest stakes: fold JJ and QQ unless stacks are deep.`
      : premium
        ? `${hand} is far too strong to fold to a 4-bet. Rule of thumb for this app: call in position, go all-in out of position. ${here}`
        : `Their 4-bets include bluffs, so ${hand} is too strong to fold. ${FACING_4BET_DEFAULT} ${here}`,
    quick: true,
  };
}

// The book's own practice hands, and the hands written from its rules, each
// recorded under the tutorial it comes from.
const plain = (s) => s.hero && s.hero.hand && s.options.every((o) => typeof o === 'string');
export const BOOK_HANDS = [
  ...CALL_SPOTS.map((s) => ({ ...s, topic: 'coldcall', bucket: 'spots', criteria: CRITERIA })),
  ...SET_SPOTS.map((s) => ({ ...s, topic: 'coldcall', bucket: 'sets', criteria: SET_CRITERIA })),
  ...LIMP_SPOTS.filter(plain).map((s) => ({ ...s, topic: 'limp', bucket: 'spots' })),
  ...TB_SPOTS.filter(plain).map((s) => ({ ...s, topic: 'threebet', bucket: 'spots' })),
  ...SQUEEZE_SPOTS.filter(plain).map((s) => ({ ...s, topic: 'squeeze', bucket: 'spots' })),
  ...BLIND_SPOTS.filter(plain).map((s) => ({ ...dressBlind(s), topic: 'blinds', bucket: 'spots' })),
];
const SIZERS = { '3bet': threeBetSize, '4bet': fourBetSize, iso: isoSize };
// The book's hands from the chapters started so far (see simMix).
let bookPool = BOOK_HANDS;

function bookHand(round) {
  const spot = deckOf(bookPool, 'coldcall', 'spots')(round);
  // A hand whose one right answer is a raise also asks for its size.
  const sizer = !spot.size && spot.correct.length === 1 ? SIZERS[spot.correct[0]] : null;
  return sizer ? { ...spot, size: sizer(spot) } : spot;
}

// `chapter` is the chapter that teaches the situation. The book's hands draw on all of them.
export const SITUATIONS = [
  { value: 'open', label: 'Open', name: 'Folded to you', make: openSpot, weight: 2.5, chapter: 'open' },
  { value: 'steal', label: 'Steal', name: 'Stealing the blinds', make: nextStealSpot, weight: 2, chapter: 'blinds' },
  { value: 'limped', label: 'Limp', name: 'Limpers in front', make: nextLimpSpot, weight: 2.5, chapter: 'limp' },
  { value: 'raised', label: 'Raise', name: 'A raise in front', make: facingRaise, weight: 2.5, chapter: 'coldcall' },
  { value: 'squeeze', label: 'Squeeze', name: 'A raise and a caller', make: nextSqueezeSpot, weight: 2, chapter: 'squeeze' },
  { value: 'blinds', label: 'Blinds', name: 'Defending your blind', make: nextDefendSpot, weight: 2, chapter: 'blinds' },
  { value: 'threebet', label: '3-bet', name: 'They 3-bet you', make: facingThreeBet, weight: 1.5, chapter: 'threebet' },
  { value: 'fourbet', label: '4-bet', name: 'They 4-bet you', make: facingFourBet, weight: 0.8, chapter: 'threebet' },
  { value: 'book', label: 'Book', name: 'Hands from the book', make: bookHand, weight: 2.2, chapter: null },
];
let simFilter = 'ALL';

/**
 * What the simulator may deal: only situations from chapters the learner has
 * started (a lesson read to the end, or a drill played). The book's hands are
 * cut to those chapters too. `started` is passed in by the tests.
 * Returns { list, chapters: the started chapters that have hands to deal, all }.
 */
export function simMix(started = chapterStarted) {
  const taught = CHAPTERS.filter((c) => c.id !== 'table');
  const have = taught.filter(started);
  const ids = have.map((c) => c.id);
  const book = BOOK_HANDS.filter((s) => ids.includes(s.topic));
  const list = SITUATIONS.filter((s) => (s.chapter ? ids.includes(s.chapter) : book.length > 0));
  return { list, chapters: have, book, all: have.length === taught.length };
}

/**
 * The pre-flop simulator: the situations of every chapter started so far,
 * dealt at a table of four to six, and marked against the book.
 */
export function simulator(root) {
  const mix = simMix();
  if (!mix.list.length) {
    // Nothing to deal yet: say so, and point at where to start.
    const first = CHAPTERS[0];
    const begun = chapterStarted(first);
    const to = begun ? CHAPTERS[1] : first;
    const main = shell(root, { title: 'Pre-flop simulator', back: 'chapters', bar: true });
    fill(main,
      h('p', { class: 'lede' }, 'The simulator deals whole hands from the chapters you have started.'),
      h('section', { class: 'note' },
        h('p', null, begun
          ? `Chapter 1 has no hands to play yet. Start chapter 2, ${to.title}, and its hands are dealt here.`
          : 'You have not started a chapter yet. Start with chapter 1.')),
      h('div', { class: 'actions' }, h('a', { class: 'btn btn--primary btn--wide', href: `#${to.route}` }, `Open chapter ${to.number}: ${to.title}`)));
    return null;
  }
  bookPool = mix.book;
  if (!mix.list.some((s) => s.value === simFilter)) simFilter = 'ALL';
  return spotDrill(root, {
    title: 'Pre-flop simulator',
    log: (spot) => ['sim/all', `sim/${spot.situation}`],
    steps: () => [],
    back: 'chapters',
    topic: 'open',
    bucket: 'hands',
    total: 12,
    depth: true,
    // The mix holds only what has been started, and says so.
    banner: mix.all ? null : `Dealing from the ${mix.chapters.length === 1 ? 'chapter' : 'chapters'} you have started: ${mix.chapters.map((c) => c.title).join(', ')}.`,
    filter: mix.list.length > 1 ? {
      label: 'Situation',
      options: [{ value: 'ALL', label: 'All' }, ...mix.list.map(({ value, label }) => ({ value, label }))],
      get: () => simFilter,
      set: (v) => { simFilter = v; },
    } : null,
    next: (round) => {
      const situation = mix.list.find((s) => s.value === simFilter) || weightedPick(mix.list, (s) => s.weight);
      return { ...situation.make(round), situation: situation.value };
    },
    onAnswer: (spot, result) => {
      const quiet = { countsToday: false };
      record('sim', 'situations', spot.situation, result.ok, quiet);
      record('sim', 'seats', spot.hero.seat, result.ok, quiet);
    },
  });
}

// ---- Find your seat

const SEAT_CLUE = {
  BTN: 'You have the dealer button.',
  SB: 'You are the first seat after the button: the small blind.',
  BB: 'You are two seats after the button: the big blind.',
  CO: 'You are one seat before the button: the cutoff.',
  MP: 'You are two seats before the button: middle position.',
  UTG: 'You are three seats before the button and first to act: under the gun.',
};
let seatPlayers = 0; // 0 means any table size

function seatSpot() {
  const n = seatPlayers || pick([6, 5, 4]);
  return seatSpotAt(n, pick(SEATS_BY_COUNT[n]));
}

/** "Which seat are you in?" for one seat at a table of `n`. */
export function seatSpotAt(n, seat) {
  const seats = SEATS_BY_COUNT[n];
  return {
    key: `${n}:${seat}`,
    title: `${n} players`,
    players: n,
    hero: { seat },
    dealt: true,
    hideSeats: true,
    question: 'Which seat are you in?',
    options: seats.map((s) => ({ id: s, label: s })),
    correct: [seat],
    leaks: Object.fromEntries(seats.filter((s) => s !== seat).map((s) => [s, 'seat'])),
    why: `${SEAT_CLUE[seat]} At a ${n}-handed table the seats are ${seats.join(', ')}.`,
    quick: true,
  };
}

export function seatDrill(root) {
  return spotDrill(root, {
    title: 'Find your seat',
    log: 'table/seats',
    back: 'ch-table',
    topic: 'table',
    bucket: 'seats',
    total: 12,
    filter: {
      label: 'Players at the table',
      options: [{ value: 0, label: 'Any' }, { value: 6, label: '6' }, { value: 5, label: '5' }, { value: 4, label: '4' }],
      get: () => seatPlayers,
      set: (v) => { seatPlayers = v; },
    },
    next: seatSpot,
  });
}

// ---- Size the raise

function asSizeSpot(spot, size, title, question) {
  return {
    ...spot,
    key: size.key,
    title,
    question,
    options: size.options,
    correct: [size.correct],
    leaks: Object.fromEntries(size.options.filter((o) => o.id !== size.correct).map((o) => [o.id, 'size'])),
    why: size.why,
    rule: size.rule,
    explain: size.explain,
    quick: true,
  };
}

const SIZE_KINDS = ['3bet', '3bet', '3bet', '4bet', '4bet', 'iso', 'iso', 'iso'];

function sizeSpot(kinds) {
  const kind = pick(kinds);
  if (kind === 'iso') {
    // Over limpers: in position from the button, out of position from the blinds.
    const players = pick([6, 6, 5]);
    const early = SEATS_BY_COUNT[players].filter((s) => !['BTN', 'SB', 'BB'].includes(s));
    const limpers = early.slice(0, pick([1, 2, 3]));
    const spot = { players, hero: { seat: pick(['BTN', 'SB', 'BB']), hand: pick(['AA', 'KK', 'AKs']) }, action: limpers.map((s) => [s, 'limp']) };
    return asSizeSpot(spot, isoSize(spot), `A raise over ${limpers.length === 1 ? 'a limper' : `${limpers.length} limpers`}`, 'You are raising the limpers. How big?');
  }
  const inPosition = Math.random() < 0.5;
  if (kind === '3bet') {
    // In position from the button, out of position from the blinds.
    const opener = inPosition ? pick(['MP', 'CO']) : pick(['CO', 'BTN']);
    const open = pick([2, 2.5, 3, 3, 4]);
    const spot = { players: opener === 'MP' ? pick([6, 5]) : pick([6, 5, 4]), hero: { seat: inPosition ? 'BTN' : pick(['SB', 'BB']), hand: pick(['AA', 'KK', 'AKs']) }, action: [[opener, 'raise', open]] };
    const size = threeBetSize(spot);
    return asSizeSpot(spot, { ...size, key: `${size.key}:${open}` }, `3-bet over a ${bb(open)} raise`, 'You are 3-betting. How big?');
  }
  // In position when the blinds 3-bet your button open, out of position when the button 3-bets you.
  // Their 3-bets follow the same rule as yours: bigger from the button, smaller from the blinds.
  const hero = inPosition ? 'BTN' : pick(['MP', 'CO']);
  const threeBet = inPosition ? pick([9, 10]) : pick([10.5, 11]);
  const spot = { players: hero === 'MP' ? pick([6, 5]) : pick([6, 5, 4]), hero: { seat: hero, hand: pick(['AA', 'KK']) }, action: [[hero, 'raise', 3], [inPosition ? pick(['SB', 'BB']) : 'BTN', 'raise', threeBet]] };
  return asSizeSpot(spot, fourBetSize(spot), `4-bet over a ${bb(threeBet)} 3-bet`, 'You are 4-betting. How big?');
}

/** `kinds` narrows the drill to one chapter's raises; `log` keeps that chapter's score. */
export const sizeDrill = ({ kinds = SIZE_KINDS, back = 'chapters', log = null } = {}) => (root) => spotDrill(root, {
  title: 'Size the raise',
  log: () => (log ? [log, 'table/sizes'] : ['table/sizes']),
  steps: log ? null : () => [],
  back,
  topic: 'table',
  bucket: 'sizes',
  total: 12,
  next: () => sizeSpot(kinds),
});

// ---- Quick facts

const FACT_SETS = [
  { value: 'ALL', label: 'All' },
  { value: 'open', label: 'Opening', facts: OPEN_FACTS },
  { value: 'limp', label: 'Limpers', facts: LIMP_FACTS },
  { value: 'coldcall', label: 'Calling', facts: CALL_FACTS },
  { value: 'threebet', label: '3-bets', facts: THREEBET_FACTS },
  { value: 'squeeze', label: 'Squeeze', facts: SQUEEZE_FACTS },
  { value: 'blinds', label: 'Blinds', facts: BLIND_FACTS },
];
export const ALL_FACTS = FACT_SETS.filter((s) => s.facts)
  .flatMap((s) => s.facts.map((f) => ({ ...f, topic: s.value, bucket: 'facts', key: f.id, title: f.q })));
let factSet = 'ALL';

/** `set` fixes the drill to one chapter's facts and sends "back" to that chapter. */
export const factsDrill = ({ set = null, back = 'chapters' } = {}) => (root) => {
  const chosen = () => set || factSet;
  const pool = () => (chosen() === 'ALL' ? ALL_FACTS : ALL_FACTS.filter((f) => f.topic === chosen()));
  return spotDrill(root, {
    title: 'Quick facts',
    log: (spot) => [`${spot.topic}/facts`, 'table/facts'],
    steps: set ? null : () => [],
    back,
    topic: 'open',
    bucket: 'facts',
    total: () => Math.min(12, pool().length),
    filter: set ? null : {
      label: 'Subject',
      options: FACT_SETS.map(({ value, label }) => ({ value, label })),
      get: () => factSet,
      set: (v) => { factSet = v; },
    },
    next: (round) => factSpot(deckOf(pool(), 'open', 'facts')(round)),
  });
};

/** One fact as a question card. The answers come out in a new order each time, so the position is no clue. */
export function factSpot(f) {
  const options = shuffle([{ id: 'a', label: f.a }, ...f.wrong.map((label, i) => ({ id: `w${i}`, label }))]);
  return { ...f, question: f.q, options, correct: ['a'], shuffle: false, quick: true };
}
