// The one registry of hand sources. Today's practice and the simulator ("Play
// hands") both deal from this list, so a hand is one practice item wherever it
// is met, and there is no second list to drift from it.
//
// A source says how one drill's items are dealt, rebuilt from a key, and
// labelled. It either holds a fixed list of spots (`list`) or makes spots at
// random (`gen`). A source the simulator can deal from also has
//   sim: { weight, ready(done), deal(round, done) }
// where `done(lessonId)` says whether a lesson has been finished. `deal`
// returns a table for the answer function (advise.js), which decides the play,
// names the kind of hand and lists the lessons that must be done before it is
// dealt. KINDS names the kinds of hand in the learner's words.
import { shuffle, pick, weightedPick } from './dom.js';
import { stat, isKnown, bucketOf } from './store.js';
import { boxWeight } from './drill.js';
import { threeBetSize, fourBetSize } from './sizing.js';
import { SEATS_BY_COUNT, tablesWith } from './table.js';
import { openSpotAt, OPEN_LESSON, WRITTEN } from './advise.js';
import { players, seatAt, chapterOn, spotFits, spotAtTable, dealAt, SEATS_AT } from './players.js';
import { FACTS as OPEN_FACTS } from './data/preflop-ranges.js';
import { FACTS as THREEBET_FACTS } from './data/threebet.js';
import { FACTS as CALL_FACTS } from './data/coldcall.js';
import { FACTS as LIMP_FACTS } from './data/limpers.js';
import { FACTS as SQUEEZE_FACTS } from './data/squeeze.js';
import { FACTS as BLIND_FACTS } from './data/blinds.js';
import { FACTS as FLOP_FACTS } from './data/flop.js';
import { FACTS as CBET_FACTS } from './data/cbet.js';
import * as open from './preflop/model.js';
import * as threebet from './threebet/model.js';
import * as threebetData from './data/threebet.js';
import * as coldcall from './coldcall/model.js';
import * as coldcallData from './data/coldcall.js';
import * as limp from './limp/model.js';
import * as limpData from './data/limpers.js';
import * as squeeze from './squeeze/model.js';
import * as squeezeData from './data/squeeze.js';
import * as blinds from './blinds/model.js';
import * as blindsData from './data/blinds.js';
import * as maths from './maths.js';
import * as flop from './flop.js';
import * as cbet from './cbet.js';

/** Questions in a session of today's practice: a scratch round is this long. */
const SESSION = 12;

// ---- Small question builders shared by the drills and today's practice

const SEAT_CLUE = {
  BTN: 'You have the dealer button.',
  SB: 'You are the first seat after the button: the small blind.',
  BB: 'You are two seats after the button: the big blind.',
  CO: 'You are one seat before the button: the cutoff.',
  MP: 'You are two seats before the button: middle position.',
  UTG: 'You are three seats before the button: under the gun.',
};

// Heads-up the button posts the small blind and the big blind is the seat after it.
const HEADS_UP_CLUE = {
  BTN: 'You have the dealer button. Heads-up it posts the small blind.',
  BB: 'You are the seat after the button: the big blind.',
};

/** "Which seat are you in?" for one seat at a table of `n`. */
export function seatSpotAt(n, seat) {
  const seats = SEATS_BY_COUNT[n];
  const clue = n === 2 ? HEADS_UP_CLUE[seat] : SEAT_CLUE[seat];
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
    why: `${clue} At a ${n}-handed table the seats are ${seats.join(', ')}.`,
    quick: true,
  };
}

export const FACT_SETS = [
  { value: 'ALL', label: 'All' },
  { value: 'open', label: 'Opening', facts: OPEN_FACTS },
  { value: 'limp', label: 'Limpers', facts: LIMP_FACTS },
  { value: 'coldcall', label: 'Calling', facts: CALL_FACTS },
  { value: 'threebet', label: '3-bets', facts: THREEBET_FACTS },
  { value: 'squeeze', label: 'Squeeze', facts: SQUEEZE_FACTS },
  { value: 'blinds', label: 'Blinds', facts: BLIND_FACTS },
  { value: 'flop', label: 'Post-flop', facts: FLOP_FACTS },
  { value: 'cbet', label: 'C-bets', facts: CBET_FACTS },
];
export const ALL_FACTS = FACT_SETS.filter((s) => s.facts)
  .flatMap((s) => s.facts.map((f) => ({ ...f, topic: s.value, bucket: 'facts', key: f.id, title: f.q })));

/**
 * Whether a fact is asked at a table of n: its chapter has a path there, and a
 * fact about seats (`seats`) names one that sits there.
 */
export const factFits = (f, n = players()) => chapterOn(f.topic, n) && (!f.seats || f.seats.some((seat) => seatAt(seat, n)));

const NUMBER = /^\d+(\.\d+)?(%|bb)$/;

/**
 * One fact as a question card. Written answers come out in a new order each
 * time, so the position is no clue; numbers ("30%", "3bb") go smallest first, as
 * in every drill. A fact may draw its answer and its wrong ones from longer
 * lists (`from: { a, wrong }`), so the same four do not always come.
 */
export function factSpot(f) {
  const a = f.from ? pick(f.from.a) : f.a;
  const wrong = f.from ? shuffle(f.from.wrong).slice(0, f.wrong.length) : f.wrong;
  const all = [{ id: 'a', label: a }, ...wrong.map((label, i) => ({ id: `w${i}`, label }))];
  const options = all.every((o) => NUMBER.test(o.label)) ? all.sort((x, y) => parseFloat(x.label) - parseFloat(y.label)) : shuffle(all);
  return { ...f, a, question: f.q, options, correct: ['a'], shuffle: false, quick: true };
}

// ---- How each drill's items are dealt

const keyOf = (s) => s.key || s.id;
const scratch = () => ({ i: 0, total: SESSION, recent: [], deck: [], retry: [], misses: [] });
const safely = (fn, otherwise = null) => {
  try {
    return fn();
  } catch {
    return otherwise;
  }
};

/** A drill with a fixed list of spots. `within(spot, filter)` says which belong to a path step's filter. */
function listSource({ route, topic, bucket, log, list, dress = (s) => s, within = () => true, sim = null, fit = (s, n) => !s.hero || spotFits(s, n) }) {
  const all = () => safely(list, []) || [];
  // A written hand is dealt at your table (js/players.js); at six, and for a sum made fresh, as it is.
  const make = (s) => {
    const n = dealAt(topic).n;
    const spot = s.make ? s.make() : dress(n < 6 && s.hero && spotFits(s, n) ? spotAtTable(s, n) : s);
    return { ...spot, key: keyOf(s), topic, bucket };
  };
  // Whether an item can be asked at a table of n: its chapter has a path there, and its seats sit there.
  const fits = (s, n) => n >= 6 ? true : chapterOn(topic, n) && safely(() => fit(s, n), false);
  const here = (s) => fits(s, players());
  return {
    route, topic, bucket, log, sim,
    has: (key) => all().some((s) => keyOf(s) === key),
    fits: (key, n = players()) => { const s = all().find((x) => keyOf(x) === key); return !!s && fits(s, n); },
    find: (key) => {
      const s = all().find((x) => keyOf(x) === key);
      return s ? safely(() => make(s)) : null;
    },
    // The first spot not met yet, in the order the chapter wrote them.
    fresh: (filter, avoid) => {
      const s = all().find((x) => !stat(topic, bucket, keyOf(x)) && !avoid.has(keyOf(x)) && here(x) && (!filter || safely(() => within(x, filter), true)));
      return s ? safely(() => make(s)) : null;
    },
    // How many of its spots have not been met yet.
    left: (filter) => all().filter((x) => !stat(topic, bucket, keyOf(x)) && here(x) && (!filter || safely(() => within(x, filter), true))).length,
    label: (key) => {
      const s = all().find((x) => keyOf(x) === key);
      return s ? { hand: s.hero && s.hero.hand ? s.hero.hand : null, text: s.title || s.q || '' } : null;
    },
  };
}

const HAND = /^(?:[AKQJT2-9]{2}[so]?)$/;
const SEATS = ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'];

/**
 * A drill that makes its spots at random. `gen(filter)` returns the drill's
 * own (round) => spot. `at(key)` rebuilds one item where the drill allows it;
 * without it, the item is found by dealing until it comes up.
 */
function genSource({ route, topic, bucket, log, gen, at = null, tries = 2500, size = Infinity, sim = null, label = null, keysFor = null, has = null, fit = () => true }) {
  // Whether an item can be asked at a table of n: its chapter has a path there, and `fit` says its seats sit there.
  const fits = (key, n) => (n >= 6 ? fit(key, n) : chapterOn(topic, n) && !!safely(() => fit(key, n), false));
  // Spots found by `prime`, by key, and the table size they were dealt for.
  let found = new Map();
  let foundAt = 0;
  const deal = (filter, round) => {
    const spot = safely(() => gen(filter || 'ALL')(round));
    return spot && keyOf(spot) ? { ...spot, topic: spot.topic || topic, bucket: spot.bucket || bucket } : null;
  };
  const mine = (spot) => spot && spot.topic === topic && spot.bucket === bucket;
  /**
   * Deals until the items named have all come up, or the tries run out. One
   * pass serves a whole session. An item that never comes up is one the drill
   * hardly ever deals: the session puts it off.
   */
  function prime(keys) {
    found = new Map();
    foundAt = players();
    if (at) return;
    const want = new Set(keys);
    const round = scratch();
    for (let i = 0; i < tries && found.size < want.size; i++) {
      const spot = deal('ALL', round);
      if (mine(spot) && want.has(keyOf(spot)) && !found.has(keyOf(spot))) found.set(keyOf(spot), spot);
      round.recent = [];
    }
  }
  return {
    route, topic, bucket, log, sim,
    // A drill that names its items (`has`) leaves out a key kept from an older version of itself.
    has: has || (() => true),
    fits: (key, n = players()) => fits(key, n),
    find: (key) => {
      if (at) {
        const spot = safely(() => at(key));
        return spot ? { ...spot, key, topic, bucket } : null;
      }
      // Spots dealt for another table size are dealt again.
      if (foundAt !== players()) found = new Map();
      if (!found.has(key)) prime([key]);
      return found.get(key) || null;
    },
    prime: (keys) => prime(keys),
    // A spot not met before, else one that is not known yet, else any.
    fresh: (filter, avoid) => {
      const round = scratch();
      round.recent = [...avoid].slice(-6);
      let learning = null;
      let any = null;
      for (let i = 0; i < 40; i++) {
        const spot = deal(filter, round);
        if (!mine(spot) || avoid.has(keyOf(spot)) || !fits(keyOf(spot), players())) continue;
        const st = stat(topic, bucket, keyOf(spot));
        if (!st) return spot;
        if (!learning && !isKnown(st)) learning = spot;
        any = any || spot;
      }
      return learning || any;
    },
    // New items still to meet. Most drills deal from hundreds; one with few says so with `size`.
    // A source whose filters deal different items says which with `keysFor(filter)`.
    left: (filter) => {
      const met = bucketOf(topic, bucket);
      const keys = keysFor ? keysFor(filter, players()) : null;
      return keys ? keys.filter((k) => !met[k]).length : Math.max(0, size - Object.keys(met).length);
    },
    // What an item is called in a list: its hand and seat, or the words the source gives.
    label: label || ((key) => {
      const parts = String(key).split(':');
      const hand = parts.find((x) => HAND.test(x)) || null;
      const seat = parts.find((x) => SEATS.includes(x)) || null;
      return { hand, text: seat || '' };
    }),
  };
}

/** One drill of the maths chapter: every item is rebuilt from its key, on fresh cards. */
const mathsDrill = (route, bucket, size, next, at) => genSource({
  route, topic: maths.TOPIC, bucket, log: `maths/${bucket}`, size,
  gen: (filter) => (round) => next(round, filter, players()),
  at,
  keysFor: (filter, n) => maths.keysFor(bucket, filter, n),
  fit: (key, n) => maths.mathsFits(bucket, key, n),
  label: (key) => ({ hand: null, text: maths.labelOf(bucket, key) }),
});

// A written spot whose one right answer is a raise also asks for its size, as its own drill does.
const sized = (spot) => {
  if (spot.size || !spot.hero || !spot.correct || spot.correct.length !== 1) return spot;
  if (spot.correct[0] === '3bet') return { ...spot, size: threeBetSize(spot) };
  if (spot.correct[0] === '4bet') return { ...spot, size: fourBetSize(spot) };
  return spot;
};

/**
 * One drill of post-flop basics: like the maths drills, every item is rebuilt from its key.
 * Only the keys the drill deals today are its items: one kept from the first version of the
 * chapter (a river hand under `hand`, a bet size under `bluff`) is never practised.
 */
const flopDrill = (route, bucket, next, at) => genSource({
  route, topic: flop.TOPIC, bucket, log: flop.logFor(bucket),
  gen: () => (round) => next(round),
  at,
  keysFor: () => flop.keysFor(bucket),
  has: (key) => flop.keysFor(bucket).includes(key),
  label: (key) => ({ hand: null, text: flop.labelOf(bucket, key) }),
});

/** One drill of continuation betting: every item is rebuilt from its key, on fresh cards or with the suits turned. */
const cbetDrill = (route, bucket, next, most = null) => ({
  // `most`: a hand is several decisions long, so one session holds only this many.
  ...(most ? { most } : {}),
  ...genSource({
  route, topic: cbet.TOPIC, bucket, log: cbet.logFor(bucket),
  gen: () => (round) => next(round, players()),
  at: (key) => cbet.spotAt(key, players()),
  keysFor: (filter, n) => cbet.keysFor(bucket, n),
  has: (key) => cbet.keysFor(bucket).includes(key),
  fit: (key, n) => cbet.cbetFits(bucket, key, n),
  label: (key) => ({ hand: null, text: cbet.labelOf(bucket, key) }),
  }),
});

const facts = (id) => listSource({
  route: `facts-${id}`, topic: id, bucket: 'facts', log: `${id}/facts`,
  list: () => ALL_FACTS.filter((f) => f.topic === id),
  dress: factSpot,
  fit: (f, n) => factFits(f, n),
});

const tbGroup = (filter) => (threebet.GROUPS || []).find((g) => g.value === filter);

export const SOURCES = [
  {
    ...genSource({
      route: 'seats', topic: 'table', bucket: 'seats', log: 'table/seats', size: 15,
      gen: () => () => {
        // At a smaller table, tables of that size only (js/players.js); at six, tables of six, five and four.
        const n = players() < 6 ? players() : [6, 5, 4][Math.floor(Math.random() * 3)];
        const seats = SEATS_BY_COUNT[n];
        return seatSpotAt(n, seats[Math.floor(Math.random() * seats.length)]);
      },
      at: (key) => {
        const [n, seat] = key.split(':');
        return SEATS_BY_COUNT[n] && SEATS_BY_COUNT[n].includes(seat) ? seatSpotAt(Number(n), seat) : null;
      },
      fit: (key, n) => (n >= 6 ? ['6', '5', '4'] : [String(n)]).includes(key.split(':')[0]),
      keysFor: (filter, n) => (n >= 6 ? null : SEATS_AT[n].map((seat) => `${n}:${seat}`)),
    }),
    // Below six the drill has one item a seat, so a session holds only those.
    get most() { return players() < 6 ? players() : undefined; },
  },
  genSource({
    route: 'open-drill', topic: 'open', bucket: 'hands', log: 'open/drill',
    gen: (filter) => (round) => {
      const { n, seats } = dealAt('open', open.seatsFor(open.isSeatFilter(filter) ? filter : 'ALL'));
      const { seat, hand } = open.pickHand(seats, round.recent);
      return openSpotAt(seat, hand, n);
    },
    at: (key) => {
      const [seat, hand] = key.split(':');
      return open.fromKeys([key]).length ? openSpotAt(seat, hand, seatAt(seat, dealAt('open').n) ? dealAt('open').n : 6) : null;
    },
    fit: (key, n) => seatAt(key.split(':')[0], n),
  }),
  genSource({
    route: 'open-edges', topic: 'open', bucket: 'edges', log: 'open/edges', size: 60,
    gen: (filter) => (round) => {
      const it = open.pickRow(dealAt('open', open.seatsFor(open.isSeatFilter(filter) ? filter : 'ALL')).seats, round.recent);
      return open.edgeSpot(it.seat, it.row);
    },
    at: (key) => {
      const [seat, row] = key.split(':');
      return open.edgeSpot(seat, row);
    },
    fit: (key, n) => seatAt(key.split(':')[0], n),
    // At a smaller table, the rows of the seats that sit there; at six, all 60 by `size`.
    keysFor: (filter, n) => (n >= 6 ? null : open.seatsFor('ALL').filter((seat) => seatAt(seat, n)).flatMap((seat) => open.quizRows(seat).map((row) => `${seat}:${row}`))),
  }),
  facts('open'),
  genSource({
    route: 'tb-charts', topic: 'threebet', bucket: 'hands', log: 'threebet/charts',
    gen: (filter) => threebet.nextWhichSpot(() => ((threebet.WHICH_FILTERS || []).some((f) => f.value === filter) ? filter : 'ALL'), dealAt('threebet').n),
    at: (key) => {
      const [seat, read, hand] = key.split(':');
      return threebet.whichSpot(seat, read, hand, seatAt(seat, dealAt('threebet').n) ? dealAt('threebet').n : 6);
    },
    fit: (key, n) => seatAt(key.split(':')[0], n),
  }),
  listSource({
    route: 'tb-spots', topic: 'threebet', bucket: 'spots', log: 'threebet/spots',
    list: () => threebetData.SPOTS,
    dress: sized,
    within: (s, filter) => !tbGroup(filter) || !tbGroup(filter).lessons || tbGroup(filter).lessons.includes(s.lesson),
  }),
  facts('threebet'),
  genSource({
    route: 'call-drill', topic: 'coldcall', bucket: 'hands', log: 'coldcall/drill',
    gen: (filter) => coldcall.nextCallSpot(() => filter, { count: dealAt('coldcall').n }),
    fit: (key, n) => coldcall.callAt(key.split(':')[0], n),
  }),
  listSource({
    route: 'call-spots', topic: 'coldcall', bucket: 'spots', log: 'coldcall/spots',
    list: () => coldcall.READ_DECK,
    dress: (s) => ({ ...s, criteria: coldcallData.CRITERIA }),
  }),
  listSource({
    route: 'call-sets', topic: 'coldcall', bucket: 'sets', log: 'coldcall/sets',
    list: () => [...coldcall.SET_HANDS, ...(coldcall.SUM_KINDS || [])],
  }),
  facts('coldcall'),
  genSource({
    route: 'limp-drill', topic: 'limp', bucket: 'hands', log: 'limp/drill',
    gen: (filter) => (round) => limp.nextLimpSpot(round, (limp.THEMES || []).some((t) => t.value === filter) ? filter : 'ALL', dealAt('limp').n),
    fit: (key, n) => limp.limpFits(key.split(':')[1], n),
  }),
  listSource({
    route: 'limp-spots', topic: 'limp', bucket: 'spots', log: 'limp/spots',
    list: () => limpData.SPOTS,
    dress: (s) => limp.dressed(s),
  }),
  facts('limp'),
  genSource({
    route: 'sq-drill', topic: 'squeeze', bucket: 'hands', log: 'squeeze/drill',
    gen: (filter) => (round) => squeeze.nextSqueezeSpot(round, (squeeze.FILTERS || []).some((f) => f.value === filter) ? filter : 'ALL', dealAt('squeeze').n),
    fit: (key, n) => squeeze.openersAt(n).includes(key.split(':')[0]),
  }),
  listSource({
    route: 'sq-spots', topic: 'squeeze', bucket: 'spots', log: 'squeeze/spots',
    list: () => squeezeData.SPOTS,
    dress: (s) => squeeze.dressed(s),
  }),
  facts('squeeze'),
  genSource({
    route: 'bl-steal', topic: 'blinds', bucket: 'steal', log: 'blinds/steal',
    gen: () => (round) => blinds.nextStealSpot(round, dealAt('blinds').n),
    fit: (key, n) => seatAt(key.split(':')[0], n),
  }),
  genSource({
    route: 'bl-defend', topic: 'blinds', bucket: 'defend', log: 'blinds/defend',
    gen: () => (round) => blinds.nextDefendSpot(round, dealAt('blinds').n),
    fit: (key, n) => seatAt(key.split(':')[0], n),
  }),
  listSource({
    route: 'bl-spots', topic: 'blinds', bucket: 'spots', log: 'blinds/spots',
    list: () => blindsData.SPOTS,
    dress: (s) => blinds.dressed(s),
  }),
  listSource({
    route: 'bl-sums', topic: 'blinds', bucket: 'sums', log: 'blinds/sums',
    list: () => blinds.SUM_KINDS,
  }),
  facts('blinds'),
  mathsDrill('m-price', 'price', maths.PRICE_DECK.length, (round, filter, n) => maths.nextPriceSpot(round, n), maths.priceSpot),
  mathsDrill('m-outs', 'outs', maths.OUTS_DECK.length, (round, filter) => maths.nextOutsSpot(round, maths.OUTS_FILTERS.some((f) => f.value === filter) ? filter : 'ALL'), (key) => maths.outsSpot(key)),
  mathsDrill('m-chance', 'chance', maths.CHANCE_DECK.length, (round) => maths.nextChanceSpot(round), maths.chanceSpot),
  mathsDrill('m-call', 'call', maths.CALL_DECK.length, (round, filter, n) => maths.nextCallSpot(round, maths.CALL_FILTERS.some((f) => f.value === filter) ? filter : 'ALL', n), maths.callSpot),
  flopDrill('f-texture', 'texture', flop.nextTextureSpot, flop.textureSpot),
  flopDrill('f-hand', 'hand', flop.nextHandSpot, flop.handSpot),
  flopDrill('f-three', 'three', flop.nextThreeSpot, flop.threeSpot),
  flopDrill('f-river', 'river', flop.nextRiverSpot, flop.riverSpot),
  flopDrill('f-commit', 'commit', flop.nextCommitSpot, flop.commitSpot),
  flopDrill('f-bluff', 'bluff', flop.nextFoldSpot, flop.foldSpot),
  facts('flop'),
  cbetDrill('c-bet', 'bet', cbet.nextBetSpot),
  cbetDrill('c-hand', 'hand', cbet.nextHandSpot, 4),
  facts('cbet'),
];

export const sourceFor = (route) => SOURCES.find((s) => s.route === route) || null;


// ---- What the simulator deals from each source
//
// `done(lessonId)` says whether a lesson is finished. `ready` is the least a
// source needs before it deals anything; `deal` narrows itself to the lessons
// done (seats, themes, filters), and the answer function's `needs` is checked
// again on every hand dealt, so nothing untaught slips through.

const all = (...ids) => (done) => ids.every((id) => done(id));
// Short tables are met in chapter 1. Before that, every table has six seats.
// At a smaller table (js/players.js), only tables of that size.
const sizeFor = (seat, done) => (players() < 6 ? players() : done('table-seats') ? pick(tablesWith(seat).flatMap((n) => (n === 6 ? [6, 6, 6] : n === 5 ? [5, 5] : [4]))) : 6);
const tableOf = ({ players, hero, action, reads, notes, stacks, stats, sizeBase, id }) => {
  const t = { players: players || 6, hero, action: action || [] };
  if (reads && Object.keys(reads).length) t.reads = reads;
  if (notes && Object.keys(notes).length) t.notes = notes;
  if (stacks) t.stacks = stacks;
  if (stats) t.stats = stats;
  if (sizeBase) t.sizeBase = sizeBase;
  if (id) t.id = id;
  return t;
};

/** A written hand from one deck, of those whose lessons are done: the least settled come up most. */
const writtenFrom = (topic, bucket) => ({
  weight: 0.35,
  ready: (done) => [...WRITTEN.values()].some((w) => w.deck.topic === topic && w.deck.bucket === bucket && w.deck.needs(w.spot).every(done) && spotFits(w.spot, players())),
  deal: (round, done) => {
    const pool = [...WRITTEN.values()].filter((w) => w.deck.topic === topic && w.deck.bucket === bucket && w.deck.needs(w.spot).every(done) && spotFits(w.spot, players()));
    if (!pool.length) return null;
    const fresh = pool.filter((w) => !(round.recent || []).includes(w.spot.id));
    const w = weightedPick(fresh.length ? fresh : pool, (x) => boxWeight(stat(topic, bucket, x.spot.id)));
    return tableOf({ ...w.spot, id: w.spot.id });
  },
});

const SIM = {
  'open-drill': {
    weight: 1,
    ready: (done) => Object.keys(OPEN_LESSON).some((seat) => seatAt(seat) && done(OPEN_LESSON[seat])),
    deal: (round, done, { easy = false } = {}) => {
      const seats = Object.keys(OPEN_LESSON).filter((seat) => seatAt(seat) && done(OPEN_LESSON[seat]));
      if (!seats.length) return null;
      const { seat, hand } = open.pickHand(seats, round.recent || [], { easy });
      return { players: sizeFor(seat, done), hero: { seat, hand }, action: [] };
    },
  },
  'bl-steal': {
    weight: 1,
    ready: all('bl-who'),
    deal: (round, done) => tableOf(blinds.nextStealSpot(round, players() < 6 ? players() : done('table-seats') ? null : 6, done('bl-size') ? 'ALL' : 'who')),
  },
  'bl-defend': {
    weight: 1,
    ready: all('bl-defend', 'tb-threebet'),
    deal: (round, done) => tableOf(blinds.nextDefendSpot(round, players() < 6 ? players() : done('table-seats') ? null : 6)),
  },
  'limp-drill': {
    weight: 1,
    ready: all('limp-raise'),
    deal: (round, done) => tableOf(limp.nextLimpSpot(round, done('limp-reads') ? 'ALL' : done('limp-behind') ? 'limp' : 'raise', dealAt('limp').n)),
  },
  'call-drill': {
    weight: 1,
    ready: all('call-gap', 'tb-threebet'),
    deal: (round, done) => tableOf(coldcall.nextCallSpot(() => (done('call-later') ? 'ALL' : 'UTG'), { sim: true, count: dealAt('coldcall').n })(round)),
  },
  'call-sets': {
    // A small pair and two stacks. Half the time the stacks change nothing.
    weight: 0.4,
    ready: all('call-gap', 'call-later', 'call-setmine', 'tb-threebet'),
    deal: () => tableOf(coldcall.nextSetSum('enough')),
  },
  'sq-drill': {
    weight: 1,
    ready: all('sq-squeeze', 'sq-size'),
    deal: (round, done) => tableOf(squeeze.nextSqueezeSpot(round, done('sq-overcall') ? 'ALL' : 'squeeze', dealAt('squeeze').n)),
  },
  'tb-spots': writtenFrom('threebet', 'spots'),
  'call-spots': writtenFrom('coldcall', 'spots'),
  'limp-spots': writtenFrom('limp', 'spots'),
  'sq-spots': writtenFrom('squeeze', 'spots'),
  'bl-spots': writtenFrom('blinds', 'spots'),
};
// The set-mining written hands are kept with the sums, under 'call-sets'.
const setHands = writtenFrom('coldcall', 'sets');
const sums = SIM['call-sets'];
SIM['call-sets'] = {
  weight: 0.5,
  ready: (done) => sums.ready(done),
  deal: (round, done) => (setHands.ready(done) && Math.random() < 0.3 ? setHands.deal(round, done) : sums.deal(round, done)),
};
// The worked hands of chapter 3 are the only source of "they 3-bet you", so they weigh as a drill does.
SIM['tb-spots'].weight = 1;
for (const source of SOURCES) source.sim = SIM[source.route] || null;

/**
 * The kinds of hand the simulator deals, in the learner's words. `weight` is
 * a kind's fair share of a round before anything is known about the learner;
 * `drill` is where the kind is practised on its own, `filter` the filter to
 * open it on. advise() says which kind a table is.
 */
export const KINDS = [
  { id: 'open', name: 'Opening', chapter: 'open', weight: 2.5, drill: 'open-drill' },
  { id: 'steal', name: 'Stealing the blinds', chapter: 'blinds', weight: 2, drill: 'bl-steal' },
  { id: 'limp', name: 'Limpers in front', chapter: 'limp', weight: 2.5, drill: 'limp-drill' },
  { id: 'raised', name: 'A raise in front', chapter: 'coldcall', weight: 2.5, drill: 'call-drill' },
  { id: 'squeeze', name: 'A raise and a caller', chapter: 'squeeze', weight: 2, drill: 'sq-drill' },
  { id: 'defend', name: 'Defending your blind', chapter: 'blinds', weight: 2, drill: 'bl-defend' },
  { id: 'threebet', name: 'They 3-bet you', chapter: 'threebet', weight: 1.2, drill: 'tb-spots', filter: 'face' },
  { id: 'fourbet', name: 'They 4-bet you', chapter: 'threebet', weight: 0.6, drill: 'tb-spots', filter: 'four' },
];
export const kindOf = (id) => KINDS.find((k) => k.id === id) || null;

/** The sources the simulator can deal from. */
export const simSources = () => SOURCES.filter((s) => s.sim);
