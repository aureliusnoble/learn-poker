// Progress storage. Everything lives in one small JSON object, saved in this
// browser. When the page runs somewhere that offers a per-person document store
// (window.claude), the same object is also synced there so progress survives a
// cleared browser and follows you between devices.
//
// Shape: { v, updatedAt, days: { 'YYYY-MM-DD': {n, c} }, <topic>: { <bucket>: { <key>: item } } }
// A practice item is { n: answers, c: correct, t: last seen, m: the day it was last missed,
//   g: its step on the review ladder, r: the day it last moved up a step, d: the day it is
//   next due, b: the step again, capped at 3 (the older name, which drills weigh items by) }.
// Time: a right answer moves an item one step up the ladder and sets it due 1, 3, 7, 16,
// then 35 days later. Only the first right answer of a day moves it. A miss sends it back
// to the bottom, due the next day. An item is "known" once it has been right on two
// separate days since its last miss: that is step 2, and there is no other definition.
// Records saved before the ladder existed carry no g, r or d. They cannot show two
// separate days, so on loading they join the ladder as right on one day at most, due
// the day after they were last seen.
//
// A day is { n: answers, c: correct, f: items met for the first time }.
//
// `log` is the history that shows whether scores are improving. One entry per
// exercise ('sim/steal', 'open/drill' ...), plus 'all' for everything:
//   { d: { 'YYYY-MM-DD': [answers, score] }, s: [[round start, answers, score]], r: 'recent results, oldest first' }
// `s` has one row per round played (start time in seconds), so several rounds
// in one day stay separate.
// `r` holds one digit per answer, 9 for right and 0 for wrong, so a part-right
// result (a painted chart) can sit in between.

const KEY = 'learn-poker:v1';
const MAX_BOX = 3;
/** Days until an item is due again, by the step it has reached. */
export const INTERVALS = [1, 3, 7, 16, 35];
/** The step at which an item counts as known: right on two separate days. */
export const KNOWN_AT = 2;
/** Answers a day needs before it counts towards the day streak. */
export const STREAK_ANSWERS = 10;
const RECENT_MAX = 200; // answers kept in each exercise's recent run
const LOG_DAYS = 150; // days kept in each exercise's history
const LOG_ROUNDS = 120; // rounds kept in each exercise's history
const TOPICS = {
  open: ['hands', 'edges', 'paint', 'facts', 'time'],
  threebet: ['hands', 'spots', 'facts', 'time'],
  coldcall: ['hands', 'spots', 'sets', 'facts', 'time'],
  table: ['seats', 'sizes', 'time'],
  limp: ['hands', 'spots', 'facts', 'time'],
  squeeze: ['hands', 'spots', 'facts', 'time'],
  blinds: ['steal', 'defend', 'sums', 'spots', 'facts', 'time'],
  maths: ['price', 'outs', 'chance', 'call'],
  flop: ['texture', 'hand', 'three', 'river', 'commit', 'bluff', 'facts', 'time'],
  cbet: ['bet', 'hand', 'facts', 'time'],
  sim: ['situations', 'seats', 'leaks', 'time'],
  guide: ['done'],
};

// The clock can be replaced, so the tests can live through several days.
let clock = () => new Date();
/** For tests: `fn` returns the Date to treat as now. Call with nothing to use the real clock. */
export function setClock(fn = null) {
  clock = fn || (() => new Date());
}

const dayKey = (d = clock()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Today as a day key: 'YYYY-MM-DD'. Day keys sort as text. */
export const todayKey = () => dayKey();

const dayOf = (key) => {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** The day `n` days after `key`. */
export function addDays(key, n) {
  const at = dayOf(key);
  at.setDate(at.getDate() + n);
  return dayKey(at);
}

/** Whole days from day `a` to day `b`. */
export const daysBetween = (a, b) => Math.round((dayOf(b) - dayOf(a)) / 86400000);

function blank() {
  const s = { v: 1, updatedAt: 0, days: {}, log: {}, leaks: {} };
  for (const [topic, buckets] of Object.entries(TOPICS)) {
    s[topic] = Object.fromEntries(buckets.map((b) => [b, {}]));
  }
  return s;
}

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

/** Puts a record from before the review ladder onto it. */
function adopt(it) {
  if (!isObj(it) || it.g != null || !(it.n > 0)) return;
  const seen = dayKey(it.t ? new Date(it.t) : clock());
  it.g = it.b >= 1 ? 1 : 0;
  it.b = it.g;
  it.d = addDays(seen, 1);
  if (it.g) it.r = seen;
}

function normalise(raw) {
  const base = blank();
  if (!isObj(raw) || raw.v !== 1) return base;
  if (isObj(raw.days)) base.days = raw.days;
  if (isObj(raw.leaks)) base.leaks = raw.leaks;
  if (isObj(raw.log)) base.log = raw.log;
  // Progress saved before the history existed still has its daily totals: start the overall line from those.
  if (!base.log.all && Object.keys(base.days).length) {
    base.log.all = { d: Object.fromEntries(Object.entries(base.days).map(([day, v]) => [day, [v.n || 0, v.c || 0]])), r: '' };
  }
  for (const [topic, buckets] of Object.entries(TOPICS)) {
    for (const b of buckets) {
      if (!isObj(raw[topic]) || !isObj(raw[topic][b])) continue;
      base[topic][b] = raw[topic][b];
      if (b !== 'time' && b !== 'paint') for (const it of Object.values(base[topic][b])) adopt(it);
    }
  }
  base.updatedAt = Number(raw.updatedAt) || 0;
  return base;
}

let localOk = true;
function readLocal() {
  try {
    return normalise(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    localOk = false;
    return blank();
  }
}
function writeLocal() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    localOk = true;
  } catch {
    localOk = false;
  }
}

let state = readLocal();

// ---- Optional account sync

let cloudDoc = null;
let pushing = false;
let dirty = false;
let pushTimer = null;

function schedulePush(delay = 2500) {
  if (!cloudDoc) return;
  dirty = true;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, delay);
}

async function push() {
  clearTimeout(pushTimer);
  if (!cloudDoc || pushing || !dirty) return;
  pushing = true;
  dirty = false;
  try {
    await cloudDoc.set(JSON.parse(JSON.stringify(state)));
  } catch (err) {
    // A transient failure is retried after the next answer; anything else means
    // this view cannot write, so stop trying and rely on the browser copy.
    if (err && err.code === 'unavailable') dirty = true;
    else cloudDoc = null;
  }
  pushing = false;
  if (dirty && cloudDoc) schedulePush();
}

/**
 * Looks for an account-backed store and, if it holds newer progress than this
 * browser, adopts it. Resolves true when the in-memory progress was replaced.
 */
export async function connectSync() {
  try {
    const claude = typeof window !== 'undefined' ? window.claude : null;
    if (!claude || typeof claude.use !== 'function') return false;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return false;
    const uid = await user.id();
    if (!uid) return false;
    const doc = db.doc(`data/users/${uid}/progress`);
    const snap = await doc.get();
    cloudDoc = doc;
    const remote = snap.exists ? snap.data() : null;
    if (remote && remote.v === 1 && (Number(remote.updatedAt) || 0) > state.updatedAt) {
      state = normalise(JSON.parse(JSON.stringify(remote)));
      writeLocal();
      return true;
    }
    if (state.updatedAt) schedulePush(0);
    return false;
  } catch {
    cloudDoc = null;
    return false;
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') push();
  });
}

/** Where progress is kept right now: 'account' | 'browser' | 'none' */
export function storageMode() {
  return cloudDoc ? 'account' : localOk ? 'browser' : 'none';
}

let batching = 0;
function commit() {
  if (batching) return;
  state.updatedAt = Date.now();
  writeLocal();
  schedulePush();
}

/** Groups many records into one save. */
export function batch(fn) {
  batching += 1;
  try {
    fn();
  } finally {
    batching -= 1;
    commit();
  }
}

// ---- Recording

/**
 * Where an item stands in time: { step, due, known }. `due` is a day key.
 * A record from before the ladder is read as right on one day at most.
 */
export function ladder(item) {
  if (!item) return { step: 0, due: null, known: false };
  if (item.g != null && item.d) return { step: item.g, due: item.d, known: item.g >= KNOWN_AT };
  const seen = item.t ? dayKey(new Date(item.t)) : dayKey();
  return { step: item.b >= 1 ? 1 : 0, due: addDays(seen, 1), known: false };
}

/** Right on two separate days since the last miss. */
export const isKnown = (item) => ladder(item).known;

/** Asked before, and due for review today or earlier. */
export const isDue = (item, day = dayKey()) => !!item && ladder(item).due <= day;

/**
 * One answer to one practice item. `countsToday: false` is for marks that come
 * out of checking a painted chart rather than from a question. `fresh: false`
 * is for an answer given outside today's practice and the chapter drills (the
 * simulator): an item met for the first time there does not use up the day's
 * allowance of new items. `dueToday: true` is for a miss made outside
 * practice (a full game): it is due at once, not tomorrow, so today's
 * practice asks it.
 */
export function record(topic, bucket, key, ok, { countsToday = true, fresh = true, dueToday = false } = {}) {
  const map = state[topic][bucket];
  const now = dayKey();
  const met = !!map[key];
  const it = map[key] || (map[key] = { n: 0, c: 0, b: 0 });
  if (met) adopt(it);
  it.n += 1;
  if (ok) {
    it.c += 1;
    // One step up the ladder a day, and none on the day of a miss: something missed
    // today is not "known" today, however often it then comes right.
    if (it.r !== now && it.m !== now) {
      it.g = Math.min((it.g || 0) + 1, INTERVALS.length);
      it.r = now;
      it.d = addDays(now, INTERVALS[it.g - 1]);
    } else if (!it.d || it.d <= now) {
      // (due today or earlier here is a miss filed with `dueToday`, now answered right)
      it.g = it.g || 0;
      it.d = addDays(now, 1);
    }
  } else {
    it.m = now;
    it.g = 0;
    it.d = dueToday ? now : addDays(now, 1);
  }
  it.b = Math.min(it.g, MAX_BOX);
  it.t = clock().getTime();
  if (countsToday) {
    const day = state.days[now] || (state.days[now] = { n: 0, c: 0 });
    day.n += 1;
    if (ok) day.c += 1;
    if (!met && fresh) day.f = (day.f || 0) + 1;
  }
  commit();
}

/** Thinking time for one timed decision, grouped under `key` (a seat, a range). */
export function recordTime(topic, key, ms) {
  const map = state[topic].time;
  const it = map[key] || (map[key] = { ms: 0, n: 0 });
  it.ms += Math.min(ms, 30000);
  it.n += 1;
  commit();
}

/** `score` runs from 0 to 1: the share of the target found, less anything extra. */
export function recordPaint(topic, key, score) {
  const map = state[topic].paint;
  const it = map[key] || (map[key] = { n: 0, best: 0, last: 0 });
  it.n += 1;
  it.last = score;
  it.best = Math.max(it.best, score);
  it.t = Date.now();
  commit();
}

/** Puts an item off until tomorrow without moving it on the ladder: for one that could not be dealt today. */
export function putOff(topic, bucket, key) {
  const it = state[topic][bucket][key];
  if (!it) return;
  const at = ladder(it);
  it.g = at.step;
  it.d = addDays(dayKey(), 1);
  commit();
}

const LEAK_DAYS = 30; // days of each leak's history kept

/** One named mistake (see LEAKS in drill.js), from any drill. Kept by day, so old habits fade from the report. */
export function recordLeak(id) {
  if (!id) return;
  const it = isObj(state.leaks[id]) ? state.leaks[id] : (state.leaks[id] = { n: 0, d: {} });
  if (!isObj(it.d)) it.d = {};
  it.n = (it.n || 0) + 1;
  it.d[dayKey()] = (it.d[dayKey()] || 0) + 1;
  const days = Object.keys(it.d).sort();
  for (const old of days.slice(0, Math.max(0, days.length - LEAK_DAYS))) delete it.d[old];
  commit();
}

/**
 * How often each kind of mistake was made in the last `days` days: { id: count }.
 * Mistakes the simulator recorded before leaks were kept by day are counted whole.
 */
export function leakCounts(days = 14) {
  const from = addDays(dayKey(), -(days - 1));
  const out = {};
  for (const [id, it] of Object.entries(state.leaks)) {
    const n = Object.entries((isObj(it) && isObj(it.d)) ? it.d : {}).reduce((sum, [day, k]) => (day >= from ? sum + k : sum), 0);
    if (n) out[id] = n;
  }
  if (!Object.keys(state.leaks).length) {
    for (const [id, it] of Object.entries(state.sim.leaks)) if (it && it.n) out[id] = it.n;
  }
  return out;
}

export function resetProgress(topic) {
  if (topic) {
    state[topic] = blank()[topic];
    // The topic's exercises lose their history with it. The overall line is kept.
    for (const id of Object.keys(state.log)) if (id.startsWith(`${topic}/`)) delete state.log[id];
  } else {
    state = blank();
  }
  commit();
}

// ---- History

/** The history id of a drill played on one filter: 'open/drill@UTG'. No filter, or 'ALL', is the drill's own. */
export const filterLog = (log, filter) => (filter && filter !== 'ALL' ? `${log}@${filter}` : log);

// The drill on screen and the filter it was opened on, set by the router.
let context = null;
export function setLogContext(ctx = null) {
  context = ctx && ctx.log && ctx.filter && ctx.filter !== 'ALL' ? { log: ctx.log, filter: String(ctx.filter) } : null;
}
export const logContext = () => context;

function logTo(id, day, score, round) {
  const entry = isObj(state.log[id]) ? state.log[id] : (state.log[id] = { d: {}, r: '' });
  if (!isObj(entry.d)) entry.d = {};
  const cell = Array.isArray(entry.d[day]) ? entry.d[day] : (entry.d[day] = [0, 0]);
  cell[0] += 1;
  cell[1] = Math.round((cell[1] + score) * 1000) / 1000;
  entry.r = (String(entry.r || '') + Math.round(score * 9)).slice(-RECENT_MAX);
  if (!Array.isArray(entry.s)) entry.s = [];
  const last = entry.s[entry.s.length - 1];
  if (last && last[0] === round) {
    last[1] += 1;
    last[2] = Math.round((last[2] + score) * 1000) / 1000;
  } else {
    entry.s.push([round, 1, score]);
    if (entry.s.length > LOG_ROUNDS) entry.s.splice(0, entry.s.length - LOG_ROUNDS);
  }
  const days = Object.keys(entry.d);
  if (days.length > LOG_DAYS) for (const old of days.sort().slice(0, days.length - LOG_DAYS)) delete entry.d[old];
}

/**
 * Adds one result to an exercise's history, and to the overall line.
 * `score` runs from 0 (wrong) to 1 (right). `startedAt` is when the round it
 * belongs to began: answers that share it are one point on the chart.
 */
export function logAnswer(ids, score, startedAt = Date.now()) {
  const value = Math.max(0, Math.min(1, Number(score) || 0));
  const day = dayKey();
  const round = Math.round(startedAt / 1000);
  const all = [].concat(ids);
  // A drill opened on one filter keeps a second history for that filter alone.
  if (context && all.includes(context.log)) all.push(filterLog(context.log, context.filter));
  for (const id of all) logTo(id, day, value, round);
  logTo('all', day, value, round);
  commit();
}

export const logOf = (id) => state.log[id] || null;
export const logIds = () => Object.keys(state.log);

// ---- Reading

export const stat = (topic, bucket, key) => state[topic][bucket][key] || null;
export const bucketOf = (topic, bucket) => state[topic][bucket];

export function today() {
  return state.days[dayKey()] || { n: 0, c: 0 };
}

/** Items met for the first time today. */
export const newToday = () => today().f || 0;

/** Every answer ever counted, and the number of days they were given on. */
export function practiceSpan() {
  const days = Object.values(state.days).filter((d) => d && d.n > 0);
  return { answers: days.reduce((sum, d) => sum + d.n, 0), days: days.length };
}

/** [key, item] for every item in a bucket that is due today or earlier, longest overdue first. */
export function dueIn(topic, bucket, day = dayKey()) {
  return Object.entries(state[topic][bucket])
    .filter(([, it]) => it && it.n > 0 && ladder(it).due <= day)
    .sort((a, b) => (ladder(a[1]).due < ladder(b[1]).due ? -1 : 1));
}

/**
 * Consecutive days with practice, counting today or, failing that, up to
 * yesterday. A day counts once it has ten answers.
 */
export function dayStreak() {
  const counts = (d) => (state.days[dayKey(d)] || { n: 0 }).n >= STREAK_ANSWERS;
  const d = clock();
  if (!counts(d)) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (counts(d)) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}
