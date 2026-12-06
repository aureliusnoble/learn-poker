// Today's practice: one session of twelve questions, built from what is due.
//
// Every practice item (a hand at a seat, a written spot, a fact) has a due day
// in the store. A session takes the items due for review first, from every
// chapter, then new items from the chapter the learner is on, and runs them
// through the same drill runner as every other drill (spotdrill.js). Each
// answer is recorded where its own drill records it, so a session moves the
// chapter's ticks as well.
//
// SOURCES (sources.js, the registry the simulator shares) says how to deal each
// drill's items. A source either holds a fixed list of spots or makes them at random.
// Only items a source can deal are ever counted as "to review", so the number
// on the home page is always one this session can clear.
import { h, shuffle } from './dom.js';
import { shell } from './components.js';
import { stat, dueIn, isKnown, ladder, newToday, putOff, todayKey, filterLog, daysBetween, bucketOf } from './store.js';
import { spotDrill } from './spotdrill.js';
import { chapterOf, chapterState, currentChapter, stepLink } from './chapters.js';
import { SOURCES, sourceFor } from './sources.js';

export { sourceFor };

/** Questions in a session. */
export const SESSION = 12;
/** Of those, the most that are reviews while there is still new material to meet. */
export const REVIEWS = 8;
/** New items met in one day, in any drill, before a session stops adding more. */
export const NEW_PER_DAY = 24;

const keyOf = (s) => s.key || s.id;
const safely = (fn, otherwise = null) => {
  try {
    return fn();
  } catch {
    return otherwise;
  }
};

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
