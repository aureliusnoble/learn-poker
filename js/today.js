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
//
// BASE FIRST (round 4). Until every path drill of the base chapters is ticked
// (baseTicked in chapters.js), half of a session is kept for the bases: their
// items due for review, then new items from their drills still owed, then
// more practice of those drills. The other half is built as always. When the
// bases have nothing to give, the session is as it always was; once they are
// ticked there is no special treatment.
import { h, shuffle } from './dom.js';
import { shell } from './components.js';
import { stat, dueIn, isKnown, ladder, newToday, putOff, todayKey, filterLog, daysBetween, bucketOf, logOf } from './store.js';
import { tick } from './trend.js';
import { spotDrill } from './spotdrill.js';
import { CHAPTERS, chapterOf, chapterState, currentChapter, stepLink, isBase, baseTicked } from './chapters.js';
import { SOURCES, sourceFor } from './sources.js';
import { chapterOn } from './players.js';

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
      if (source.has(key) && source.fits(key)) out.push({ source, key, item, due: ladder(item).due, mix: Math.random() });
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
      if (due && due > today && source.has(key) && source.fits(key)) later.push(due);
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
 * In a chapter taught in order (`inOrder`, see chapterState) only those reached.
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
    if ((reached || (state.n > 0 && !state.early)) && sourceFor(step.route)) out.push({ step, state });
  }
  const owed = out.filter((s) => !s.state.ticked);
  return (owed.length ? owed : out).map((s) => s.step);
}

// A source of long items (whole hands) gives a session at most `most` of them.
const unmetIn = (steps) => steps.reduce((sum, step) => sum + Math.min(sourceFor(step.route).left(step.filter), sourceFor(step.route).most || Infinity), 0);
const baseItem = (d) => isBase(d.source.topic);

/** The share of a session kept for the bases while they are not ticked. */
export const BASE_SHARE = 1 / 2;

/** The drill steps of the base chapters that still owe a tick and have been reached. */
export const baseSteps = () => CHAPTERS.filter((c) => isBase(c.id))
  .flatMap((c) => openSteps(c))
  .filter((step) => !tick(logOf(step.log)).ticked);

/**
 * The half of a session kept for the bases: { review, fresh, more, steps }.
 * All zero once the base drills are ticked. `due` is every item due today,
 * `day` the new items the day still has room for.
 */
function baseHalf(due, day) {
  if (baseTicked()) return { review: 0, fresh: 0, more: 0, steps: [] };
  const steps = baseSteps();
  const half = Math.round(SESSION * BASE_SHARE);
  const review = Math.min(due.filter(baseItem).length, half);
  const fresh = Math.min(half - review, day, unmetIn(steps));
  // More practice comes from the drills still owed, so it counts towards their ticks.
  const more = Math.min(half - review - fresh, steps.length ? half : notDue().filter(baseItem).length);
  return { review, fresh, more, steps };
}

/**
 * What today's session holds, without building it:
 * { review, fresh, more, total, due, chapter, kind, base, from }.
 * `due` is everything due; `review` the part of it in this session; `fresh`
 * the new items; `more` extra practice that fills a short session.
 * `base` is the part of each kept for the bases (see BASE FIRST above), and
 * `from` the chapter every new item comes from, or null when they are mixed.
 * kind: 'start' (nothing to practise yet), 'today', or 'done' (nothing due and no new items left for today).
 */
export function plan() {
  const all = dueItems();
  const due = all.length;
  const chapter = currentChapter();
  const steps = openSteps(chapter);
  const day = Math.max(0, NEW_PER_DAY - newToday());
  const base = baseHalf(all, day);
  const kept = base.review + base.fresh + base.more;
  // The rest of the session, as always: what is due, then new items from the chapter being learned.
  const left = SESSION - kept;
  const shared = steps.some((s) => base.steps.includes(s));
  const room = Math.max(0, Math.min(unmetIn(steps) - (shared ? base.fresh : 0), day - base.fresh));
  // Slots held back for new items while there are any: 4 of 12, and never none in a session shared with the bases.
  const hold = Math.min(room, left, Math.max(SESSION - REVIEWS - base.fresh, kept ? 2 : 0));
  const review = Math.min(due - base.review, left - hold);
  const fresh = Math.min(left - review, room);
  // A short session is filled with items that are not due yet, then with more from the open steps.
  // Open steps give as many more as are wanted, unless each gives only its few long items (`most`).
  const spare = steps.some((s) => !sourceFor(s.route).most) ? SESSION : Math.max(0, notDue().length - (base.steps.length ? 0 : base.more));
  const more = Math.min(left - review - fresh, spare);
  const p = { review: base.review + review, fresh: base.fresh + fresh, more: base.more + more };
  const kind = p.review + p.fresh > 0 ? 'today' : spare || kept ? 'done' : 'start';
  const mixed = base.fresh > 0 && base.steps.some((s) => !steps.includes(s));
  return { ...p, total: p.review + p.fresh + p.more, due, chapter, kind, base, from: mixed ? null : chapter };
}

/** Items met but not due yet, the least settled and soonest due first: [{ source, key }]. */
function notDue() {
  const today = todayKey();
  const out = [];
  for (const source of SOURCES) {
    for (const [key, item] of Object.entries(bucketOf(source.topic, source.bucket))) {
      if (item && item.n > 0 && ladder(item).due > today && source.has(key) && source.fits(key)) out.push({ source, key, due: ladder(item).due, known: isKnown(item), mix: Math.random() });
    }
  }
  // Items due the same day come in no fixed order, as in dueItems, so extra practice is not all from one drill.
  return out.sort((a, b) => (a.known - b.known) || (a.due < b.due ? -1 : a.due > b.due ? 1 : a.mix - b.mix));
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
  const full = (source) => !!source.most && spots.filter((x) => x.session.route === source.route).length >= source.most;
  const add = (spot, source, kind, filter = null) => {
    if (!spot || full(source)) return false;
    const id = `${source.topic}/${source.bucket}/${keyOf(spot)}`;
    if (taken.has(id)) return false;
    taken.add(id);
    spots.push({ ...spot, session: { kind, route: source.route, logs: logsOf(source, filter), base: isBase(source.topic) } });
    return true;
  };

  if (only === 'misses') {
    for (const m of missedMost(SESSION)) add(m.source.find(m.key), m.source, 'review');
    return spread(spots);
  }

  const p = plan();
  let reviews = 0;
  const all = dueItems();
  // The longest overdue first; while the bases are favoured, their share of the reviews leads.
  const lead = all.filter(baseItem).slice(0, p.base.review);
  const due = [...lead, ...all.filter((d) => !lead.includes(d))];
  // One pass of dealing per drill finds the due items of the drills that deal at random.
  const first = due.slice(0, p.review * 2);
  for (const source of new Set(first.map((d) => d.source))) {
    if (source.prime) source.prime(first.filter((d) => d.source === source).map((d) => d.key));
  }
  for (const d of first) {
    if (reviews >= p.review) break;
    // A drill that has given its share keeps the rest due: they are not put off.
    if (full(d.source)) continue;
    if (add(d.source.find(d.key), d.source, 'review')) reviews += 1;
    else putOff(d.source.topic, d.source.bucket, d.key);
  }

  // Items dealt from drill steps, shared between the steps, the earliest first: `want` of them.
  const avoid = new Set();
  const deal = (from, want, as = null) => {
    let got = 0;
    for (let i = 0, dry = 0; from.length && got < want && spots.length < SESSION && dry < from.length * 3; i++) {
      const step = from[i % from.length];
      const source = sourceFor(step.route);
      const spot = source.fresh(step.filter, avoid);
      if (spot) avoid.add(keyOf(spot));
      if (add(spot, source, as || (stat(source.topic, source.bucket, keyOf(spot || {})) ? 'more' : 'new'), step.filter)) {
        got += 1;
        dry = 0;
      } else {
        dry += 1;
      }
    }
    return got;
  };
  // New items: the bases' share from their drills still owed, then the chapter being learned.
  const steps = openSteps(p.chapter);
  const base = p.base;
  deal(base.steps, base.fresh + base.more);
  deal(steps, Math.min(SESSION - spots.length, (p.fresh - base.fresh) + (p.review - reviews)));

  // A short session is filled with what comes due soonest, then with more from the open steps.
  if (spots.length < SESSION && p.kind !== 'start') {
    const soon = notDue();
    // While the bases are favoured, what they still owe of their half comes first.
    const owed = Math.round(SESSION * BASE_SHARE) - spots.filter((x) => x.session.base).length;
    const order = base.review + base.fresh + base.more > 0 ? [...soon.filter(baseItem).slice(0, Math.max(0, owed)), ...soon] : soon;
    for (const s of order) {
      if (spots.length >= SESSION) break;
      add(s.source.find(s.key), s.source, 'more');
    }
    deal(steps, SESSION, 'more');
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
      if (!item || !(item.n > item.c) || isKnown(item) || !source.has(key) || !source.fits(key)) continue;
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
      // Past Lesson 1 at a smaller table, nothing met may fit yet (js/players.js).
      : stat('guide', 'done', 'table-seats') ? 'Nothing to practise at your table yet. Carry on with your path and its questions land here.'
        : 'Nothing to practise yet. Read the first lesson and its questions land here.'));
    return null;
  }

  const spare = () => {
    // The queue ran dry (the round was carried over a reload, say): deal anything open.
    const steps = openSteps();
    const step = steps[Math.floor(Math.random() * steps.length)];
    // With no step open, the opening drill; heads-up, where it deals nothing, the seats drill.
    const source = step ? sourceFor(step.route) : chapterOn(SOURCES[1].topic) ? SOURCES[1] : SOURCES[0];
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
