// Today's practice: one session of twelve questions, built from what is due.
//
// Every practice item (a hand at a seat, a written spot, a fact) has a due day
// in the store. A session takes the items due for review first, from every
// chapter, then new items from the chapter the learner is on, and runs them
// through the same drill runner as every other drill (spotdrill.js). Each
// answer is recorded where its own drill records it, so a session moves the
// chapter's ticks as well.
//
// SOURCES below says how to deal each drill's items here. A source either
// holds a fixed list of spots (`list`) or makes spots at random (`gen`).
// Only items a source can deal are ever counted as "to review", so the number
// on the home page is always one this session can clear.
import { h, shuffle } from './dom.js';
import { shell } from './components.js';
import { stat, dueIn, isKnown, ladder, newToday, putOff, todayKey, filterLog, daysBetween, bucketOf } from './store.js';
import { spotDrill } from './spotdrill.js';
import { chapterOf, chapterState, currentChapter, stepLink } from './chapters.js';
import { threeBetSize, fourBetSize } from './sizing.js';
import { openSpotAt, seatSpotAt, factSpot, ALL_FACTS } from './play.js';
import { SEATS_BY_COUNT } from './table.js';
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

/** Questions in a session. */
export const SESSION = 12;
/** Of those, the most that are reviews while there is still new material to meet. */
export const REVIEWS = 8;
/** New items met in one day, in any drill, before a session stops adding more. */
export const NEW_PER_DAY = 24;

const keyOf = (s) => s.key || s.id;
const scratch = () => ({ i: 0, total: SESSION, recent: [], deck: [], retry: [], misses: [] });
const safely = (fn, otherwise = null) => {
  try {
    return fn();
  } catch {
    return otherwise;
  }
};

// ---- How each drill's items are dealt here

/** A drill with a fixed list of spots. `within(spot, filter)` says which belong to a path step's filter. */
function listSource({ route, topic, bucket, log, list, dress = (s) => s, within = () => true }) {
  const all = () => safely(list, []) || [];
  const make = (s) => {
    const spot = s.make ? s.make() : dress(s);
    return { ...spot, key: keyOf(s), topic, bucket };
  };
  return {
    route, topic, bucket, log,
    has: (key) => all().some((s) => keyOf(s) === key),
    find: (key) => {
      const s = all().find((x) => keyOf(x) === key);
      return s ? safely(() => make(s)) : null;
    },
    // The first spot not met yet, in the order the chapter wrote them.
    fresh: (filter, avoid) => {
      const s = all().find((x) => !stat(topic, bucket, keyOf(x)) && !avoid.has(keyOf(x)) && (!filter || safely(() => within(x, filter), true)));
      return s ? safely(() => make(s)) : null;
    },
    // How many of its spots have not been met yet.
    left: (filter) => all().filter((x) => !stat(topic, bucket, keyOf(x)) && (!filter || safely(() => within(x, filter), true))).length,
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
function genSource({ route, topic, bucket, log, gen, at = null, tries = 2500, size = Infinity }) {
  // Spots found by `prime`, by key.
  let found = new Map();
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
    route, topic, bucket, log,
    has: () => true,
    find: (key) => {
      if (at) {
        const spot = safely(() => at(key));
        return spot ? { ...spot, key, topic, bucket } : null;
      }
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
        if (!mine(spot) || avoid.has(keyOf(spot))) continue;
        const st = stat(topic, bucket, keyOf(spot));
        if (!st) return spot;
        if (!learning && !isKnown(st)) learning = spot;
        any = any || spot;
      }
      return learning || any;
    },
    // New items still to meet. Most drills deal from hundreds; one with few says so with `size`.
    left: () => Math.max(0, size - Object.keys(bucketOf(topic, bucket)).length),
    label: (key) => {
      const parts = String(key).split(':');
      const hand = parts.find((x) => HAND.test(x)) || null;
      const seat = parts.find((x) => SEATS.includes(x)) || null;
      return { hand, text: seat || '' };
    },
  };
}

// A written spot whose one right answer is a raise also asks for its size, as its own drill does.
const sized = (spot) => {
  if (spot.size || !spot.hero || !spot.correct || spot.correct.length !== 1) return spot;
  if (spot.correct[0] === '3bet') return { ...spot, size: threeBetSize(spot) };
  if (spot.correct[0] === '4bet') return { ...spot, size: fourBetSize(spot) };
  return spot;
};

const facts = (id) => listSource({
  route: `facts-${id}`, topic: id, bucket: 'facts', log: `${id}/facts`,
  list: () => ALL_FACTS.filter((f) => f.topic === id),
  dress: factSpot,
});

const tbGroup = (filter) => (threebet.GROUPS || []).find((g) => g.value === filter);

const SOURCES = [
  genSource({
    route: 'seats', topic: 'table', bucket: 'seats', log: 'table/seats', size: 15,
    gen: () => () => {
      const n = [6, 5, 4][Math.floor(Math.random() * 3)];
      const seats = SEATS_BY_COUNT[n];
      return seatSpotAt(n, seats[Math.floor(Math.random() * seats.length)]);
    },
    at: (key) => {
      const [n, seat] = key.split(':');
      return SEATS_BY_COUNT[n] && SEATS_BY_COUNT[n].includes(seat) ? seatSpotAt(Number(n), seat) : null;
    },
  }),
  genSource({
    route: 'open-drill', topic: 'open', bucket: 'hands', log: 'open/drill',
    gen: (filter) => (round) => {
      const { seat, hand } = open.pickHand(open.seatsFor(open.isSeatFilter(filter) ? filter : 'ALL'), round.recent);
      return openSpotAt(seat, hand);
    },
    at: (key) => {
      const [seat, hand] = key.split(':');
      return open.fromKeys([key]).length ? openSpotAt(seat, hand) : null;
    },
  }),
  genSource({
    route: 'open-edges', topic: 'open', bucket: 'edges', log: 'open/edges', size: 60,
    gen: (filter) => (round) => {
      const it = open.pickRow(open.seatsFor(open.isSeatFilter(filter) ? filter : 'ALL'), round.recent);
      return open.edgeSpot(it.seat, it.row);
    },
    at: (key) => {
      const [seat, row] = key.split(':');
      return open.edgeSpot(seat, row);
    },
  }),
  facts('open'),
  genSource({
    route: 'tb-charts', topic: 'threebet', bucket: 'hands', log: 'threebet/charts',
    gen: (filter) => threebet.nextWhichSpot(() => ((threebet.WHICH_FILTERS || []).some((f) => f.value === filter) ? filter : 'ALL')),
    at: (key) => {
      const [seat, read, hand] = key.split(':');
      return threebet.whichSpot(seat, read, hand);
    },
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
    gen: (filter) => coldcall.nextCallSpot(() => filter),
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
    gen: (filter) => (round) => limp.nextLimpSpot(round, (limp.THEMES || []).some((t) => t.value === filter) ? filter : 'ALL'),
  }),
  listSource({
    route: 'limp-spots', topic: 'limp', bucket: 'spots', log: 'limp/spots',
    list: () => limpData.SPOTS,
    dress: (s) => limp.dressed(s),
  }),
  facts('limp'),
  genSource({
    route: 'sq-drill', topic: 'squeeze', bucket: 'hands', log: 'squeeze/drill',
    gen: (filter) => (round) => squeeze.nextSqueezeSpot(round, (squeeze.FILTERS || []).some((f) => f.value === filter) ? filter : 'ALL'),
  }),
  listSource({
    route: 'sq-spots', topic: 'squeeze', bucket: 'spots', log: 'squeeze/spots',
    list: () => squeezeData.SPOTS,
    dress: (s) => squeeze.dressed(s),
  }),
  facts('squeeze'),
  genSource({
    route: 'bl-steal', topic: 'blinds', bucket: 'steal', log: 'blinds/steal',
    gen: () => (round) => blinds.nextStealSpot(round, 6),
  }),
  genSource({
    route: 'bl-defend', topic: 'blinds', bucket: 'defend', log: 'blinds/defend',
    gen: () => (round) => blinds.nextDefendSpot(round, 6),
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
];

export const sourceFor = (route) => SOURCES.find((s) => s.route === route) || null;

// ---- What is due

/** Every item due today that a session can deal: [{ source, key, item, due }], longest overdue first. */
export function dueItems(chapterId = null) {
  const out = [];
  for (const source of SOURCES) {
    if (chapterId && source.topic !== chapterId) continue;
    for (const [key, item] of dueIn(source.topic, source.bucket)) {
      if (source.has(key)) out.push({ source, key, item, due: ladder(item).due, mix: Math.random() });
    }
  }
  // Items due the same day come in no fixed order, so a backlog is reviewed across chapters.
  return out.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.mix - b.mix));
}

/** How many items are due for review, in one chapter or in all. */
export const dueCount = (chapterId = null) => dueItems(chapterId).length;

/** The next day anything falls due after today, and how many items by then: { day, inDays, n } or null. */
export function nextDue() {
  const today = todayKey();
  const later = [];
  for (const source of SOURCES) {
    for (const [key, item] of Object.entries(bucketOf(source.topic, source.bucket))) {
      const due = item && item.n > 0 ? ladder(item).due : null;
      if (due && due > today && source.has(key)) later.push(due);
    }
  }
  if (!later.length) return null;
  const day = later.sort()[0];
  return { day, inDays: daysBetween(today, day), n: later.filter((d) => d === day).length };
}

// ---- Where new items come from

/**
 * The drill steps of the current chapter that new items may come from: those
 * the learner has reached (every lesson before them read) or already played.
 * Unticked steps come first, so new questions go where a tick is still owed.
 */
export function openSteps(chapter = currentChapter()) {
  if (!chapter) return [];
  const steps = chapterState(chapter).steps;
  const out = [];
  let reached = true;
  for (const { step, state } of steps) {
    if (step.kind === 'lesson') {
      if (!state.done) reached = false;
      continue;
    }
    if ((reached || state.n > 0) && sourceFor(step.route)) out.push({ step, state });
  }
  const owed = out.filter((s) => !s.state.ticked);
  return (owed.length ? owed : out).map((s) => s.step);
}

/**
 * What today's session holds, without building it:
 * { review, fresh, more, total, due, chapter, kind }.
 * `due` is everything due; `review` the part of it in this session; `fresh`
 * the new items; `more` extra practice that fills a short session.
 * kind: 'start' (nothing to practise yet), 'today', or 'done' (nothing due and no new items left for today).
 */
export function plan() {
  const due = dueCount();
  const chapter = currentChapter();
  const steps = openSteps(chapter);
  const unmet = steps.reduce((sum, step) => sum + sourceFor(step.route).left(step.filter), 0);
  const room = Math.min(unmet, Math.max(0, NEW_PER_DAY - newToday()));
  const review = Math.min(due, room ? Math.max(REVIEWS, SESSION - room) : SESSION);
  const fresh = Math.min(SESSION - review, room);
  // A short session is filled with items that are not due yet, then with more from the open steps.
  const spare = steps.length ? SESSION : notDue().length;
  const kind = review + fresh > 0 ? 'today' : spare ? 'done' : 'start';
  const more = Math.min(SESSION - review - fresh, spare);
  return { review, fresh, more, total: review + fresh + more, due, chapter, kind };
}

/** Items met but not due yet, the least settled and soonest due first: [{ source, key }]. */
function notDue() {
  const today = todayKey();
  const out = [];
  for (const source of SOURCES) {
    for (const [key, item] of Object.entries(bucketOf(source.topic, source.bucket))) {
      if (item && item.n > 0 && ladder(item).due > today && source.has(key)) out.push({ source, key, due: ladder(item).due, known: isKnown(item) });
    }
  }
  return out.sort((a, b) => (a.known - b.known) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
}

/** "8 to review, 4 new": what a plan holds, in words. */
export function planWords(p) {
  const parts = [];
  if (p.review) parts.push(p.due > p.review ? `${p.review} of the ${p.due} due for review` : `${p.review} to review`);
  if (p.fresh) parts.push(`${p.fresh} new`);
  if (p.more) parts.push(parts.length ? `${p.more} more for practice` : `${p.more} for extra practice`);
  return parts.join(', ');
}

// ---- Building a session

const logsOf = (source, filter = null) => (filter ? [source.log, filterLog(source.log, filter)] : [source.log]);

/** No two questions in a row from the same item, and chapters spread out where they can be. */
function spread(spots) {
  const out = [];
  const rest = shuffle(spots);
  while (rest.length) {
    const last = out[out.length - 1];
    let at = rest.findIndex((s) => !last || s.session.route !== last.session.route);
    if (at < 0) at = 0;
    out.push(rest.splice(at, 1)[0]);
  }
  return out;
}

/**
 * The spots of one session. `only: 'misses'` builds it from the items missed
 * most instead. Items due but impossible to deal today are put off a day, so
 * the count on the home page never sticks.
 */
export function buildSession({ only = null } = {}) {
  const taken = new Set();
  const spots = [];
  const add = (spot, source, kind, filter = null) => {
    if (!spot) return false;
    const id = `${source.topic}/${source.bucket}/${keyOf(spot)}`;
    if (taken.has(id)) return false;
    taken.add(id);
    spots.push({ ...spot, session: { kind, route: source.route, logs: logsOf(source, filter) } });
    return true;
  };

  if (only === 'misses') {
    for (const m of missedMost(SESSION)) add(m.source.find(m.key), m.source, 'review');
    return spread(spots);
  }

  const p = plan();
  let reviews = 0;
  const due = dueItems();
  // One pass of dealing per drill finds the due items of the drills that deal at random.
  const first = due.slice(0, p.review * 2);
  for (const source of new Set(first.map((d) => d.source))) {
    if (source.prime) source.prime(first.filter((d) => d.source === source).map((d) => d.key));
  }
  for (const d of first) {
    if (reviews >= p.review) break;
    if (add(d.source.find(d.key), d.source, 'review')) reviews += 1;
    else putOff(d.source.topic, d.source.bucket, d.key);
  }

  // New items, shared between the steps that are open, the earliest first.
  const steps = openSteps(p.chapter);
  const want = Math.min(SESSION - spots.length, p.fresh + (p.review - reviews));
  const avoid = new Set();
  for (let i = 0, got = 0, dry = 0; steps.length && got < want && dry < steps.length * 3; i++) {
    const step = steps[i % steps.length];
    const source = sourceFor(step.route);
    const spot = source.fresh(step.filter, avoid);
    if (spot) avoid.add(keyOf(spot));
    if (add(spot, source, stat(source.topic, source.bucket, keyOf(spot || {})) ? 'more' : 'new', step.filter)) {
      got += 1;
      dry = 0;
    } else {
      dry += 1;
    }
  }

  // A short session is filled with what comes due soonest, then with more from the open steps.
  if (spots.length < SESSION && p.kind !== 'start') {
    for (const s of notDue()) {
      if (spots.length >= SESSION) break;
      add(s.source.find(s.key), s.source, 'more');
    }
    for (let i = 0, dry = 0; steps.length && spots.length < SESSION && dry < steps.length * 3; i++) {
      const step = steps[i % steps.length];
      const source = sourceFor(step.route);
      const spot = source.fresh(step.filter, avoid);
      if (spot) avoid.add(keyOf(spot));
      dry = add(spot, source, 'more', step.filter) ? 0 : dry + 1;
    }
  }
  return spread(spots);
}

// ---- The items missed most

/** Items missed and not known yet, most missed first: [{ source, key, item, missed, chapter, hand, text }]. */
export function missedMost(limit = 8, chapterId = null) {
  const rows = [];
  for (const source of SOURCES) {
    if (chapterId && source.topic !== chapterId) continue;
    for (const [key, item] of Object.entries(bucketOf(source.topic, source.bucket))) {
      if (!item || !(item.n > item.c) || isKnown(item) || !source.has(key)) continue;
      rows.push({ source, key, item, missed: item.n - item.c });
    }
  }
  rows.sort((a, b) => b.missed - a.missed || (b.item.t || 0) - (a.item.t || 0));
  return rows.slice(0, limit).map((r) => {
    const label = safely(() => r.source.label(r.key)) || { hand: null, text: '' };
    const chapter = chapterOf(r.source.topic);
    const drill = chapter ? chapter.drills.find((d) => d.route === r.source.route) : null;
    return { ...r, chapter, drill, hand: label.hand, text: label.text };
  });
}

// ---- The page

/** Today's practice as a drill round. `params.filter: 'misses'` deals the items missed most. */
export function todayPage(root, params = {}) {
  const only = params.filter === 'misses' ? 'misses' : null;
  let queue = null;
  let size = 0;
  const fill = () => {
    queue = buildSession({ only });
    size = queue.length;
  };
  fill();
  if (!size) {
    // Nothing to deal: say so instead of an empty round.
    const main = shell(root, { title: only ? 'Hands you miss most' : "Today's practice", back: only ? 'progress' : 'home', bar: true });
    main.append(h('p', { class: 'note' }, only
      ? 'Nothing to practise here: no hand is waiting to be put right.'
      : 'Nothing to practise yet. Read the first lesson and its questions land here.'));
    return null;
  }

  const spare = () => {
    // The queue ran dry (the round was carried over a reload, say): deal anything open.
    const steps = openSteps();
    const step = steps[Math.floor(Math.random() * steps.length)];
    const source = step ? sourceFor(step.route) : SOURCES[1];
    const spot = source.fresh(step ? step.filter : null, new Set());
    return { ...spot, session: { kind: 'more', route: source.route, logs: logsOf(source, step ? step.filter : null) } };
  };

  return spotDrill(root, {
    title: only ? 'Hands you miss most' : "Today's practice",
    back: only ? 'progress' : 'home',
    topic: 'open',
    bucket: 'hands',
    total: size,
    depth: false,
    log: (spot) => (spot.session ? spot.session.logs : []),
    next: () => {
      if (!queue.length) fill();
      return queue.shift() || spare();
    },
    // After the round: the next step on the path, so practice leads back to learning.
    steps: () => {
      const chapter = currentChapter();
      const next = chapter ? chapterState(chapter).next : null;
      return next ? [stepLink(next, next.kind === 'lesson' ? 'Next lesson' : 'Next drill')] : [];
    },
  });
}
