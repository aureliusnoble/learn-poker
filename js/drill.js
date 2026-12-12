// What every drill and lesson shares: the frame they are drawn in, how a round
// is scored, kept and summed up, and the words of a verdict.
//
// ---- For a drill that does not use spotDrill (js/spotdrill.js) ----------------
//
// THE FRAME. One layout for every question: close and progress at the top, a
// stage of fixed size (table, chart or prompt card), one line of facts, the
// question, and the answers pinned at the bottom. Feedback takes the place of
// the answers and never moves the stage.
//
//   const frame = drillFrame(root, { back: 'ch-open' });
//   frame.ask({ round, chip, banner, stage, facts, ask, notes, answers, onPick });
//   frame.feedback({ round, chip, stage, facts, answers, picked, correct, ok,
//                    verdict, why, chose, note, source, more, onNext, nextLabel });
//   frame.draw({ round, chip, stage, tall, facts, body, foot });   // anything else (painting)
//
//   round     the round (for the progress row), or `progress: node`
//   chip      { label, value, options: [{ value, label, chip?, disabled?, note? }], onChange, hint? } | null:
//             the filter, chosen from a sheet, shown small in the top row. `hint` is a line in
//             the sheet; an option's `chip` is its shorter wording on the chip itself; a
//             `disabled` option is listed but cannot be chosen (`note` says why)
//   stage     a node: the table (tableView(...).el), a chart, or promptCard(...)
//   facts     a node or a string: the one line under the stage
//   notes     what is known about the players (readsList(spot)): part of the scene, so it is
//             drawn above the question
//   answers   [{ id, label }] in a fixed order (see orderAnswers); onPick(id)
//   picked    the id chosen; correct: the right id or ids; ok: was it right
//   verdict   verdictText({ ok, leak, play, size, answer })
//   facts     for a table: actionLine(spot, info) from table.js (the story in order)
//   why       one sentence of reason, or a list of them (the play's reason, then the size rule);
//             chose: 'You chose fold.' (shown in grey on a miss)
//   source    { label: '3-betting: When they 3-bet you', route, params? } | null: the last line of
//             the feedback, a link to the lesson that teaches this. The round is kept (see below).
//   more      { label: 'Show chart', node } | null: one disclosure. It is always closed until it
//             is tapped and always opens in the same place, over the stage (round 3, decision 13)
//   onNext    what Next does;  nextLabel: 'Next' | 'See the round'
//
// THE ROUND.
//   round = newRound(12, { carry: missesOf(lastRound) })   // carry: asked first
//   const { item, second } = nextItem(round, (round) => pickSomething());
//   score(round, key, ok, ms, item)        // then saveRound(key, round, extra)
//   if (roundOver(round)) roundSummary(frame.main, round, { missRow, again, back, next, leak })
//
// ROUND 3.
//   TAPS. A tap on the answers or on Next within 400ms of the screen changing is ignored
//   (a double tap used to skip the feedback). It is built into the frame: nothing to call.
//   Scripts that tap faster than a person can set `window.__tapGuardMs = 0` before the app
//   loads (e2e.cjs, shots.cjs and lesson.cjs do).
//   DEALING. When the stage is a table that is still dealing the action out, frame.ask
//   shows the line, the question and the answers only once it has finished (or is tapped).
//   LEAVING. The close button and the phone's back button do the same thing: they leave,
//   and a round that is saved (saveRound) is picked up again later. Nothing is asked and
//   nothing is cleared: `guard` and `onLeave` are no longer used. A drill whose round is
//   NOT saved passes `unsaved: () => leaveText(round)` to be asked first.
//   SUMMARY. roundSummary(main, round, { kinds: [{ name, right, total, to?: { route, params?,
//   label } }], ... }) shows the score with no pass mark, then one row a kind of hand
//   ("Opening: 4 of 5"), names the weakest and gives one button to what teaches it.
//
// ROUND 4, WATCHING A HAND PLAY OUT (Play hands).
//   frame.watch({ round, chip, stage: view.el, view, line: (at) => node, onDone })
//   plays the hand on the table from the deal to the learner's decision, then calls onDone
//   (which draws the question with frame.ask). `view` is tableView(..., { playout: true }).
//   Two ways to watch, chosen by the small control at the bottom and remembered (watchMode):
//   'auto' plays by itself (a tap on the table skips to the decision), 'step' waits for a tap
//   on the table or on Next for each action. Skip always goes straight to the decision.
//   Scripts that only want the decision set `window.__playout = false` before the app loads.
//
// KEEPING A ROUND. saveRound(roundKey(filter), round, { extra }) after every
// answer; loadRound(key) when the page opens (null when there is none, or it
// is finished or stale); clearRound(key) when the round ends or is left.
// Keep a round plain data: Sets and charts (makeChart) survive, but a round
// or item that holds a function (other than an item's `explain`) is not kept.
//
// ------------------------------------------------------------------------------
import { h, fill, units } from './dom.js';
import { ICON } from './components.js';
import { chartByKey } from './charts.js';
import { go } from './nav.js';

/** Correct answers in a row before an item counts as known. */
export const SOLID = 2;

/** Every round asks this many questions, unless a drill has fewer to ask. */
export const ROUND = 12;

// A just-missed item comes up most; a known one fades into the background.
const BOX_W = [2.2, 1, 0.45, 0.2];
export const boxWeight = (item) => (item ? BOX_W[Math.min(item.b, 3)] : 1);

// The hands worth asking sit on the edge of a range. The obvious ones almost never come up.
const EDGE_W = [0, 1, 0.5, 0.12];
export const edgeWeight = (dist) => EDGE_W[dist] ?? 0.008;

/** 0..1: how settled an item is. */
export const settled = (item) => (item ? Math.min(item.b, SOLID) / SOLID : 0);

/** The kinds of mistake a table decision can be, with what to do about each. */
export const LEAKS = {
  loose: { name: 'Too loose', tip: 'You played hands that fold. The ranges are tighter than they feel: when you are not sure before the flop, fold.' },
  tight: { name: 'Too tight', tip: 'You folded hands that play. Look up the weakest hand that still plays in that spot on the cheat sheet.' },
  passive: { name: 'Too passive', tip: 'You called or limped where a raise was right. A strong hand wants a bigger pot, and a raise can win the pot on the spot.' },
  wild: { name: 'Overplayed', tip: 'You raised where a call or a fold was right. Before you raise for value, ask whether worse hands would call.' },
  limpraise: { name: 'Limped into a raiser', tip: 'With an aggressive raiser still to act, do not limp. Raise the better hands yourself and fold the rest.' },
  size: { name: 'Wrong size', tip: 'The play was right and the size was not.' },
  seat: { name: 'Wrong seat', tip: 'Find the dealer button and count: button, then small blind, big blind. Going the other way from the button: cutoff, middle position, under the gun.' },
};

// ---- Words

/**
 * The verdict, in one fixed grammar:
 *   "Correct."   "Too loose. The play: fold."   "Too tight. The play: raise to 3bb."
 *   "Wrong size. It is 10.5bb."   "Not quite. It is the cutoff."
 * leak: an id from LEAKS (or a name of your own); play: the right play as a
 * phrase; size: the right size; answer: the right answer when it is not a play.
 */
export function verdictText({ ok, leak = null, play = null, size = null, answer = null, also = null }) {
  if (ok) return also ? `Correct. ${also}` : 'Correct.';
  const name = leak ? (LEAKS[leak] ? LEAKS[leak].name : leak) : 'Not quite';
  if (size != null) return `${LEAKS.size.name}. It is ${size}.`;
  // "not 3-bet" reads as an instruction once it stands alone: "do not 3-bet".
  if (play != null) return `${name}. The play: ${String(play).replace(/(^| or )not /g, '$1do not ')}.`;
  // A long answer is already marked on its button: the verdict need not repeat it.
  if (answer != null && String(answer).length <= 28) return `${name}. It is ${String(answer).replace(/\.$/, '')}.`;
  return `${name}.`;
}

const PASSIVE_FIRST = [/^(fold|no\b|don'?t|do not|not\b)/i, /^(check|call|limp|over-?call|just call|flat)/i, /^(raise|open|3-?bet|4-?bet|squeeze|re-?raise|all-?in|jam|steal|bet|yes\b)/i];
const SEAT_ORDER = ['UTG', 'UNDER THE GUN', 'MP', 'MIDDLE POSITION', 'CO', 'CUTOFF', 'THE CUTOFF', 'BTN', 'BUTTON', 'THE BUTTON', 'SB', 'SMALL BLIND', 'THE SMALL BLIND', 'BB', 'BIG BLIND', 'THE BIG BLIND'];
/** True when an answer's wording is a play ("Bluff 3-bet", "Call 3bb"), not a fact. */
export const playLike = (label) => PASSIVE_FIRST.some((re) => re.test(String(label).trim()))
  || /\b(fold|call|raise|limp|3-bet|4-bet|squeeze|check)\b/i.test(String(label)) && String(label).length <= 24;
/** An answer as it reads mid-sentence: 'Raise to 3bb' becomes 'raise to 3bb', 'A c-bet' 'a c-bet'; 'UTG' and 'A K' stay. */
export const midSentence = (label) => (/^[A-Z][a-z']|^A [a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : String(label));
const numberIn = (label) => {
  const m = String(label).replace(',', '').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};

/**
 * Answers in their one fixed order: fold, call, raise; seats in table order;
 * sizes and other numbers ascending. Returns null when the answers are none of
 * those (written answers), so the caller keeps or shuffles its own order.
 */
export function orderAnswers(options) {
  const labels = options.map((o) => String(o.label).trim());
  const stable = (rank) => options.map((o, i) => [rank[i], i, o]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  const seats = labels.map((l) => SEAT_ORDER.indexOf(l.toUpperCase()));
  if (seats.every((s) => s >= 0)) return stable(seats);
  const acts = labels.map((l) => PASSIVE_FIRST.findIndex((re) => re.test(l)));
  if (acts.every((a) => a >= 0)) {
    // Within one kind of action, the smaller size comes first.
    return stable(acts.map((a, i) => a * 1000 + Math.min(999, numberIn(labels[i]) || 0)));
  }
  if (labels.every((l) => /^[\d≈~£$]/.test(l) && numberIn(l) != null)) return stable(labels.map(numberIn));
  return null;
}

// ---- The round

/**
 * `total` is a number, or a function when it depends on what is being asked.
 * `carry`: items to ask first, before anything new (the last round's misses).
 */
export function newRound(total = ROUND, { carry = [] } = {}) {
  return {
    i: 0, total: typeof total === 'function' ? total() : total, right: 0, streak: 0, best: 0, ms: 0, timed: 0,
    misses: [], recent: [], retry: [], retrying: false, carry: [...carry], carried: carry.length, t: Date.now(),
  };
}

/** What the last round missed, to open the next round with. */
export const missesOf = (round) => (round ? round.misses.map((m) => m.item).filter(Boolean) : []);

/**
 * Scores one answer. A miss is kept for the summary and asked once more a few
 * questions later. That second try settles the miss but is not counted again,
 * so a round always asks its full number of new questions.
 * `slip` marks a miss that was only the bet size: the play itself was right.
 */
export function score(round, key, ok, ms, item, { slip = false } = {}) {
  const second = round.retrying;
  round.retrying = false;
  round.recent.push(key);
  if (round.recent.length > 6) round.recent.shift();
  if (second) {
    const miss = round.misses.find((m) => m.key === key);
    if (miss) {
      miss.fixed = ok;
      if (!ok) miss.n += 1;
    }
    return;
  }
  round.i += 1;
  if (ms != null) {
    round.ms += Math.min(ms, 30000);
    round.timed += 1;
  }
  if (ok) {
    round.right += 1;
    round.streak += 1;
    round.best = Math.max(round.best, round.streak);
  } else {
    round.streak = 0;
    const miss = round.misses.find((m) => m.key === key);
    if (miss) miss.n += 1;
    else round.misses.push({ key, item, n: 1, slip, fixed: false });
    if (!round.retry.some((r) => r.key === key)) round.retry.push({ key, item, due: round.i + 2 + Math.floor(Math.random() * 3) });
  }
}

/**
 * A missed item that is due its second try, or null. Once the round's own
 * questions are done, whatever is still waiting comes straight away.
 */
export function dueRetry(round) {
  const last = round.recent[round.recent.length - 1];
  const late = round.i >= round.total;
  let at = round.retry.findIndex((r) => (late || r.due <= round.i) && r.key !== last);
  if (at < 0 && late && round.retry.length) at = 0;
  if (at < 0) return null;
  round.retrying = true;
  return round.retry.splice(at, 1)[0].item;
}

/**
 * The next thing to ask: a second try that is due, then what was carried over
 * from the last round, then whatever `pick(round)` deals.
 * Returns { item, second, carried }.
 */
export function nextItem(round, pick) {
  const again = dueRetry(round);
  if (again) return { item: again, second: true, carried: false };
  if (round.carry && round.carry.length) return { item: round.carry.shift(), second: false, carried: true };
  return { item: pick(round), second: false, carried: false };
}

export const roundOver = (round) => round.i >= round.total && !round.retry.length;

/** The bar at the top: how far through, and honestly how many second tries are still to come. */
export function progressRow(round) {
  const shown = Math.min(round.i, round.total);
  const waiting = round.retry.length;
  return h('div', { class: 'progress' },
    h('div', { class: 'progress__track' },
      h('div', { class: 'progress__fill', style: `width:${(shown / round.total) * 100}%` })),
    h('span', { class: 'progress__count' }, `${shown} / ${round.total}`),
    round.retrying ? h('span', { class: 'progress__streak' }, 'Second try')
      : waiting ? h('span', { class: 'progress__streak' }, `+${waiting} to retry`) : null,
  );
}

/** The same bar for a lesson: which step of how many. */
export function stepRow(at, total) {
  return h('div', { class: 'progress' },
    h('div', { class: 'progress__track' }, h('div', { class: 'progress__fill', style: `width:${(at / total) * 100}%` })),
    h('span', { class: 'progress__count' }, `Step ${at} of ${total}`));
}

/** Right or wrong, said with a mark and words, never colour alone. */
export function verdict(ok, text) {
  return h('p', { class: `verdict verdict--${ok ? 'good' : 'bad'}` },
    h('span', { class: 'verdict__icon', html: ok ? ICON.check : ICON.cross }),
    h('span', null, text));
}

/** The lesson that teaches this, as a link. Leaving by it keeps the round. */
export function sourceLink({ label, route, params = null }) {
  return h('a', {
    class: 'feedback__source',
    href: `#${route}`,
    onclick: params ? (e) => { e.preventDefault(); go(route, params); } : null,
  }, h('span', { class: 'feedback__sourcelabel' }, label), h('span', { class: 'feedback__sourcego', html: ICON.go }));
}

/**
 * The words of an answer's feedback: the verdict, the reason (one line, or the
 * mistake and then the rule), a side note, what was chosen, and on the last
 * line where it is taught and the button for the chart (`toggle`, a node).
 * Every drill's feedback is this (drillFrame's feedback below), and so is the
 * advisor's in a full game (js/game/advisorview.js).
 */
export function feedbackBody({ ok, verdict: head, why = null, note = null, chose = null, source = null, toggle = null }) {
  return h('div', { class: 'feedback feedback--open', 'aria-live': 'polite' },
    verdict(ok, head),
    [].concat(why || []).filter(Boolean).map((line, i) => h('p', { class: i ? 'feedback__rule feedback__rule--also' : 'feedback__rule' }, line)),
    note ? h('p', { class: 'feedback__note' }, note) : null,
    !ok && chose ? h('p', { class: 'feedback__you' }, chose) : null,
    // Where this is taught, and the chart: the last line, always in the same place.
    source || toggle ? h('div', { class: 'feedback__last' }, source ? sourceLink(source) : null, toggle) : null);
}

/** A row that leads somewhere: { route, params?, title, text }. */
export function nextRow({ route, params = null, title, text }, main = false) {
  return h('a', {
    class: main ? 'menu__item menu__item--main' : 'menu__item',
    href: `#${route}`,
    onclick: params ? (e) => { e.preventDefault(); go(route, params); } : null,
  },
  h('span', { class: 'menu__text' },
    h('span', { class: 'menu__title' }, title),
    text ? h('span', { class: 'menu__sub' }, text) : null),
  h('span', { class: 'menu__go', html: ICON.go }));
}

/** A round at or above this share right is good enough to move on from. */
export const PASS = 0.8;
/** How many right answers pass a round of `total`. */
export const passMark = (total) => Math.ceil(total * PASS - 1e-9);

// ---- Keeping a round through a reload or the back button

const STORE = 'lp.round.';
const STALE = 6 * 60 * 60 * 1000; // a round left for longer than this starts again
const box = () => {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage; } catch { return null; }
};
const isChart = (v) => v && typeof v.classOf === 'function' && typeof v.key === 'string';

// Functions a saved round can do without: the feedback just says a little less.
const SPARE = new Set(['explain']);

/**
 * Turns a round into plain data: Sets and charts are named, functions and page
 * elements are dropped. `lost`, when given, collects the names of dropped
 * functions the round cannot do without.
 */
export function pack(value, lost = null) {
  return JSON.stringify(value, (k, v) => {
    if (typeof v === 'function') {
      if (lost && !SPARE.has(k)) lost.push(k);
      return undefined;
    }
    if (v instanceof Set) return { $set: [...v] };
    if (isChart(v)) return { $chart: v.key };
    if (typeof Node !== 'undefined' && v instanceof Node) return undefined;
    return v;
  });
}

export function unpack(text) {
  return JSON.parse(text, (k, v) => {
    if (v && typeof v === 'object') {
      if (Array.isArray(v.$set)) return new Set(v.$set);
      if (typeof v.$chart === 'string') return chartByKey(v.$chart) || undefined;
    }
    return v;
  });
}

/** The name a round is kept under: the drill's address and its filter. */
export const roundKey = (filter = '', route = (typeof location === 'undefined' ? '' : location.hash.replace(/^#/, ''))) => `${route}:${filter ?? ''}`;

export function saveRound(key, round, extra = {}) {
  const s = box();
  if (!s) return;
  try {
    const lost = [];
    const text = pack({ at: Date.now(), round, extra }, lost);
    // A round that carries working parts (functions) cannot be put back together: it is not kept.
    if (lost.length) s.removeItem(STORE + key); else s.setItem(STORE + key, text);
  } catch { /* full, or private mode: the round just is not kept */ }
}

/** { round, extra } for a round still in progress under this key, or null. */
export function loadRound(key) {
  const s = box();
  if (!s) return null;
  try {
    const saved = unpack(s.getItem(STORE + key) || 'null');
    if (!saved || !saved.round || Date.now() - saved.at > STALE || roundOver(saved.round)) return null;
    return { round: saved.round, extra: saved.extra || {} };
  } catch {
    return null;
  }
}

export function clearRound(key) {
  const s = box();
  if (s) try { s.removeItem(STORE + key); } catch { /* nothing to clear */ }
}

/** What the close button asks when a round is part-way through, or null when there is nothing to lose. */
export const leaveText = (round) => (round && round.i > 0 && !roundOver(round)
  ? { title: 'Leave this round?', text: `${Math.min(round.i, round.total)} of ${round.total} answered. Your answers so far are saved; the rest of the round is not.` }
  : null);

// ---- Taps

/** A tap this soon after the screen changed is not an answer: it is the second half of a double tap. */
export const TAP_GUARD_MS = 400;

/**
 * Remembers when the screen last changed. `changed(sign)` is told what is now
 * on screen (the same sign twice is the same screen); `blocked()` says whether
 * a tap right now should be ignored.
 */
export function tapGuard(now = () => Date.now()) {
  let sign = null;
  let at = -Infinity;
  const wait = () => {
    const set = typeof window !== 'undefined' ? window.__tapGuardMs : undefined;
    return typeof set === 'number' ? set : TAP_GUARD_MS;
  };
  return {
    changed(next) {
      if (next === sign) return;
      sign = next;
      at = now();
    },
    restart() { at = now(); },
    blocked: () => now() - at < wait(),
  };
}
// One guard for the whole app: a lesson draws each step in a new frame, and a
// double tap on Next must not carry over into it.
const taps = tapGuard(() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
let frames = 0;

// ---- Watching a hand play out

const WATCH_KEY = 'lp.watch';
/** How a hand is watched: 'step' (a tap for each action, the default) or 'auto' (it plays by itself). */
export function watchMode() {
  try { return localStorage.getItem(WATCH_KEY) === 'auto' ? 'auto' : 'step'; } catch { return 'step'; }
}
export function setWatchMode(mode) {
  try { localStorage.setItem(WATCH_KEY, mode === 'auto' ? 'auto' : 'step'); } catch { /* not kept */ }
}
/** False when a script has asked for hands to open at the decision. */
export const playoutOn = () => !(typeof window !== 'undefined' && window.__playout === false);
/**
 * The pause after each thing shown, when the hand plays by itself: the deal,
 * a fold, a bet (a limp, a call, a raise). Slow enough to read each one. `turn` is the
 * beat between the last action and the question when stepping by hand.
 */
export const WATCH_MS = { deal: 1000, fold: 1000, bet: 1700, turn: 600 };

// ---- The frame

// Answers too long to sit side by side. Many short ones (ten hands, six seats) are not wordy: they go in a grid.
const wordy = (opts) => opts.some((o) => String(o.label).length > 14)
  || (opts.length >= 3 && opts.reduce((n, o) => n + String(o.label).length, 0) > 30 && !(opts.length > 4 && opts.every((o) => String(o.label).length <= 6)));

/** A stage with words in it, for a question that has no table: a card of the stage's own size. */
export function promptCard(...kids) {
  return h('div', { class: 'pcardbox' }, kids);
}

/**
 * Lays out the one frame every drill and lesson uses and returns
 * { main, draw, ask, feedback, watch, sheet, close }. See the top of this file.
 *   back      the route the close button goes to
 *   guard()   returns { title, text } when leaving would lose something, else null
 *   onLeave() called when the learner confirms leaving
 */
export function drillFrame(root, { back = 'home', unsaved = () => null, quit = () => null, kind = 'drill' } = {}) {
  const frameId = ++frames;
  // Remembered for this drill (its address without the filter) for the session.
  const compactKey = `lp.compact.${typeof location === 'undefined' ? '' : location.hash.replace(/^#/, '').split('/')[0]}`;
  let isCompact = null;
  const compact = () => {
    if (isCompact == null) {
      try { isCompact = sessionStorage.getItem(compactKey) === '1'; } catch { isCompact = false; }
    }
    return isCompact;
  };
  const setCompact = () => {
    isCompact = true;
    try { sessionStorage.setItem(compactKey, '1'); } catch { /* not kept: it is found out again */ }
  };
  const top = h('header', { class: 'round__top' });
  const stage = h('section', { class: 'round__stage' });
  const facts = h('div', { class: 'round__facts' });
  const mid = h('div', { class: 'round__mid' });
  const foot = h('div', { class: 'round__foot' });
  const main = h('main', { class: `page page--${kind} round__main` }, stage, facts, mid, foot);
  const host = h('div', { class: 'round__sheet', hidden: true });
  root.replaceChildren(h('div', { class: `frame round round--${kind}` }, top, main, host));
  // The answers and Next sit where the last tap landed: for a moment after the
  // screen changes they do not answer, so a double tap cannot skip what came up.
  foot.addEventListener('click', (e) => {
    if (!taps.blocked()) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  /** A small sheet over the frame: a question with buttons, or a list of choices. */
  function sheet({ title, text = null, options = null, value = null, actions = [] }) {
    const shut = () => { host.hidden = true; host.replaceChildren(); };
    fill(host,
      h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('p', { class: 'sheet__title' }, title),
        text ? h('p', { class: 'sheet__text' }, text) : null,
        options
          // Short choices sit in a grid; names (chapters, kinds of hand) are a list, one to a row.
          ? h('div', { class: options.some((o) => String(o.label).length > 12) ? 'sheet__options sheet__options--list' : 'sheet__options' }, options.map((o) => h('button', {
            type: 'button',
            class: o.value === value ? 'sheet__opt is-on' : 'sheet__opt',
            'aria-pressed': String(o.value === value),
            disabled: o.disabled ? '' : null,
            onclick: () => { shut(); o.pick(); },
          }, h('span', null, o.label), o.note || o.disabled ? h('span', { class: 'sheet__optnote' }, o.note || 'Not learned yet') : null)))
          : null,
        h('div', { class: 'actions' }, actions.map((a) => h('button', {
          type: 'button',
          class: `btn ${a.primary ? 'btn--primary' : 'btn--quiet'}`,
          onclick: () => { shut(); if (a.run) a.run(); },
        }, a.label)))));
    host.hidden = false;
    host.onclick = (e) => { if (e.target === host) shut(); };
    const first = host.querySelector('.btn--primary, .sheet__opt.is-on, .sheet__opt');
    if (first) first.focus({ preventScroll: true });
  }

  // Leaving keeps the round: it is saved after every answer and picked up again
  // on the way back in, whether you leave by the close button or the phone's back
  // button. Only a drill whose round is not saved asks first.
  const leave = () => go(back);
  function close(e) {
    const ask = unsaved();
    if (ask) {
      e.preventDefault();
      sheet({ ...ask, actions: [{ label: 'Leave', run: leave }, { label: 'Keep going', primary: true }] });
      return;
    }
    // A saved round part-way through: end it for good, keep it for later, or stay.
    const q = quit();
    if (!q) return; // nothing to lose: the link itself goes back
    e.preventDefault();
    sheet({ title: q.title, text: q.text, actions: [
      { label: 'End round', run: () => { q.end(); leave(); } },
      { label: 'Save for later', run: leave },
      { label: 'Keep playing', primary: true },
    ] });
  }
  const closeBtn = h('a', { class: 'round__close', href: `#${back}`, 'aria-label': 'Close', html: ICON.close, onclick: close });

  function chipNode(chip) {
    if (!chip) return null;
    const now = (chip.options || []).find((o) => o.value === chip.value);
    const label = now ? now.chip || now.label : chip.text || '';
    if (!chip.onChange || !chip.options || chip.options.length < 2) return h('span', { class: 'round__chip' }, label);
    return h('button', {
      type: 'button',
      class: 'round__chip round__chip--pick',
      'aria-label': `${chip.label || 'Practise'}: ${label}. Change`,
      onclick: () => sheet({
        title: chip.label || 'Practise',
        text: [chip.hint, chip.started ? 'Choosing another starts a new round.' : null].filter(Boolean).join(' ') || null,
        value: chip.value,
        options: chip.options.map((o) => ({ ...o, pick: () => { if (o.value !== chip.value) chip.onChange(o.value); } })),
        actions: [{ label: 'Cancel' }],
      }),
    }, label, h('span', { class: 'round__caret', 'aria-hidden': 'true' }, '▾'));
  }

  /** The low-level draw: every zone given as it should appear. */
  function draw({ round = null, progress = null, chip = null, stage: st = null, tall = false, facts: fx = null, body = null, foot: ft = null, summary = false }) {
    fill(top, closeBtn, progress || (round ? progressRow(round) : h('div', { class: 'progress' })), chipNode(chip));
    main.classList.toggle('round__main--bare', !st);
    main.classList.toggle('round__main--tall', !!tall);
    main.classList.toggle('round__main--summary', !!summary);
    stage.classList.remove('is-covered');
    // The same table element goes back where it was: nothing is redrawn that has not changed.
    if (stage.firstChild !== st || stage.childNodes.length !== (st ? 1 : 0)) fill(stage, st);
    stage.hidden = !st;
    fill(facts, typeof fx === 'string' ? h('p', { class: 'factline' }, fx) : fx);
    facts.hidden = !fx;
    fill(mid, body);
    mid.scrollTop = 0;
    fill(foot, ft);
    main.classList.remove('is-dealing');
    // A table takes the free height. If the words under it then do not fit, this
    // drill goes back to the smaller table, once, and stays there: better a table
    // that moves once than words that scroll on every wordy hand.
    const isTable = !!st && !!st.classList && st.classList.contains('ptable');
    main.classList.toggle('round__main--table', isTable);
    main.classList.toggle('round__main--compact', compact());
    if (isTable && kind === 'drill' && !compact() && mid.scrollHeight > mid.clientHeight + 1) {
      setCompact();
      main.classList.add('round__main--compact');
    }
    // What is on screen now, as far as a tap is concerned: the buttons at the bottom.
    taps.changed(`${frameId}|${summary ? 'summary|' : ''}${foot.textContent}`);
  }

  const choiceRow = (answers, onPick, layout) => {
    // A handful of short answers (seats, sizes) sit in one row; many go in a grid; long ones stack.
    // `layout` picks one outright: 'pairs' is two columns (four answers as two rows of two).
    const short = answers.length <= 6 && answers.every((o) => String(o.label).length <= 4);
    const kind2 = layout || (wordy(answers) ? 'stack' : answers.length > 4 && !short ? 'grid' : 'row');
    // An answer may carry a second, smaller line (`sub`): the name above, what it means below.
    return h('div', { class: `actions actions--${kind2}${kind2 === 'grid' ? ` actions--per${answers.length > 12 ? 5 : answers.length === 5 || answers.length === 6 ? 3 : 4}` : ''}` },
      answers.map((o) => h('button', { type: 'button', class: 'btn choice', disabled: !!o.disabled, onclick: () => onPick(o.id) },
        units(o.label), o.sub ? h('span', { class: 'choice__sub' }, o.sub) : null)));
  };

  /** A question: the ask and any notes in the middle, the answers pinned at the bottom. */
  function ask({ banner = null, ask: q, notes = null, answers, onPick, layout = null, ...zones }) {
    draw({
      ...zones,
      // The scene first (what is known about the players), then the question.
      body: [
        banner ? h('p', { class: 'banner' }, banner) : null,
        notes,
        h('p', { class: 'ask' }, q),
      ],
      foot: choiceRow(answers, onPick, layout),
    });
    // A table that is still dealing: the words and the answers wait for it to finish.
    const st = zones.stage;
    if (st && st.moving && st.settled) {
      main.classList.add('is-dealing');
      st.settled.then(() => {
        if (stage.firstChild !== st || !main.classList.contains('is-dealing')) return;
        main.classList.remove('is-dealing');
        taps.restart();
      });
    }
  }

  /**
   * The answer, in the place the answers were: the buttons marked, the verdict,
   * one sentence of reason, and Next. The stage does not move.
   */
  function feedback({ answers = [], picked = null, correct = [], ok, verdict: head, why = null, chose = null, note = null, source = null, more = null, onNext, nextLabel = 'Next', ...zones }) {
    const right = [].concat(correct);
    // Marked in place when they fit on one row; otherwise just the two that matter.
    const inRow = !wordy(answers) && (answers.length <= 4 || (answers.length <= 6 && answers.every((o) => String(o.label).length <= 4)));
    const shown = inRow ? answers : answers.filter((o) => right.includes(o.id) || o.id === picked);
    const marks = shown.length
      ? h('div', { class: `marks ${inRow ? 'marks--row' : 'marks--list'}` }, shown.map((o) => {
        const good = right.includes(o.id);
        const mine = o.id === picked;
        return h('span', { class: `mark ${good ? 'is-right' : mine ? 'is-wrong' : 'is-dim'}` },
          good || mine ? h('span', { class: 'mark__icon', html: good ? ICON.check : ICON.cross }) : null,
          h('span', { class: 'mark__label' }, units(o.label)),
          h('span', { class: 'sr' }, good ? (mine ? ' (your answer, correct)' : ' (correct)') : mine ? ' (your answer)' : ''));
      }))
      : null;
    const panel = more ? h('div', { class: 'round__more' }, more.node) : null;
    const toggle = more ? h('button', { type: 'button', class: 'disclose', 'aria-expanded': 'false' }, more.label || 'Show chart') : null;
    const body = feedbackBody({ ok, verdict: head, why, note, chose, source, toggle });
    draw({
      ...zones,
      body,
      foot: [
        marks,
        h('div', { class: 'actions actions--next' },
          h('button', { type: 'button', class: 'btn btn--primary btn--wide', onclick: onNext }, nextLabel)),
      ],
    });
    if (!more) return;
    // Closed until it is asked for, and always in the same place: over the stage,
    // at one size. The action line, the verdict and the reason stay in view.
    const hideWord = (more.label || 'Show chart').replace(/^Show/, 'Hide');
    let open = false;
    const set = (to) => {
      open = to;
      panel.remove();
      stage.classList.toggle('is-covered', to && !stage.hidden);
      if (to) (stage.hidden ? body : stage).append(panel);
      toggle.textContent = to ? hideWord : more.label || 'Show chart';
      toggle.setAttribute('aria-expanded', String(to));
      if (to && stage.hidden) panel.scrollIntoView({ block: 'nearest' });
    };
    toggle.onclick = () => set(!open);
  }

  /**
   * A hand played out on the table before its question: see the top of this
   * file. Returns { tap() }: what a key press does (the next action when
   * stepping, straight to the decision when it plays by itself).
   */
  function watch({ view, line, onDone, ...zones }) {
    let mode = watchMode();
    let timer = null;
    let over = false;
    let started = false; // nothing moves until the first tap, stepping or not
    const lineBox = h('div', { class: 'playout__line' });
    const paint = () => fill(lineBox, line(view.at));
    const end = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      view.el.removeEventListener('click', onTable);
      view.finish();
      onDone();
    };
    const wait = (ms) => {
      clearTimeout(timer);
      // A hand left behind (the page changed, another round began) just stops.
      timer = setTimeout(() => (view.el.isConnected ? advance() : (over = true)), ms);
    };
    function advance() {
      if (over) return null;
      clearTimeout(timer);
      started = true;
      if (mode === 'auto') next.hidden = true;
      const did = view.step();
      if (!did) return end();
      paint();
      next.textContent = 'Next';
      const pause = did.kind === 'fold' ? WATCH_MS.fold : WATCH_MS.bet;
      // The last action is on the table: a beat to read it, then the question.
      if (view.at >= view.last) return wait(mode === 'auto' ? pause : WATCH_MS.turn);
      if (mode === 'auto') wait(pause);
      return null;
    }
    const tap = () => (mode === 'step' || !started ? advance() : end());
    function onTable() { tap(); }

    const next = h('button', { type: 'button', class: 'btn btn--primary playout__next', onclick: advance }, 'Start');
    const modes = ['step', 'auto'].map((id) => h('button', { type: 'button', class: 'seg__btn', onclick: () => setMode(id) }, id === 'step' ? 'Step' : 'Auto'));
    const setMode = (to, keep = true) => {
      mode = to;
      if (keep) setWatchMode(to);
      modes.forEach((b, i) => {
        const on = (i === 0) === (to === 'step');
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      next.hidden = to === 'auto' && started;
      if (over || !keep) return;
      if (to === 'auto') { if (started) wait(300); }
      else if (view.at < view.last) clearTimeout(timer);
    };
    setMode(mode, false);
    const bar = h('div', { class: 'playout' },
      h('div', { class: 'seg playout__mode', role: 'group', 'aria-label': 'How the hand plays' }, modes),
      h('button', { type: 'button', class: 'btn btn--quiet playout__skip', 'aria-label': 'Skip to your turn', onclick: end }, 'Skip'),
      next);
    // Nothing to watch (you are first to act): the cards are dealt, then the question.
    const empty = view.at >= view.last;
    if (empty) bar.classList.add('playout--empty');
    paint();
    draw({ ...zones, facts: lineBox, foot: bar });
    view.el.addEventListener('click', onTable);
    if (empty) wait(view.el.classList.contains('ptable--dealt') ? WATCH_MS.turn : 0);
    return { tap };
  }

  const api = { main, top, stage, mid, foot, draw, ask, feedback, watch, sheet, close: leave };
  main.frame = api;
  return api;
}

// ---- The end of a round

const leakLine = (round) => {
  const rows = Object.entries(round.leaks || {}).filter(([id, n]) => n > 0 && LEAKS[id]).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return null;
  const [id, n] = rows[0];
  const all = rows.reduce((sum, r) => sum + r[1], 0);
  // A leak is worth naming only when it is at least half of what went wrong.
  if (n * 2 < all) return null;
  const name = LEAKS[id].name.toLowerCase();
  return all === 1 ? `One miss: ${name}.` : n === all ? `Every miss: ${name}.` : `Mostly ${name}: ${n} of ${all} misses.`;
};

const lowerFirst = (name) => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name);

/**
 * The kind of hand that went worst: the most misses, then the lowest share
 * right. Null when nothing was missed.
 */
export function weakestKind(kinds) {
  const missed = kinds.filter((k) => k.total > k.right);
  if (!missed.length) return null;
  return missed.slice().sort((a, b) => (b.total - b.right) - (a.total - a.right) || a.right / a.total - b.right / b.total)[0];
}

/** The round by kind of hand, in the learner's words: "Opening  4 of 5". */
function kindRows(kinds, weak) {
  return h('ul', { class: 'kinds', 'aria-label': 'By kind of hand' }, kinds.filter((k) => k.total > 0).map((k) => h('li', { class: k === weak ? 'kinds__row is-weak' : 'kinds__row' },
    h('span', { class: 'kinds__name' }, k.name),
    h('span', { class: 'kinds__bar', 'aria-hidden': 'true' }, h('i', { style: `width:${(k.right / k.total) * 100}%` })),
    h('span', { class: 'kinds__score' }, `${k.right} of ${k.total}`))));
}

/**
 * The end-of-round screen, on one screen: the score with the pass mark, one
 * line naming the main leak, the misses folded away, and the buttons pinned.
 *   missRow(item, miss)  returns [heading nodes, the reason]: the heading is
 *                        the hand and the right play; the reason opens on a tap
 *   again                starts the next round ("Again" is always the main button);
 *                        pass { carry: missesOf(round) } to newRound so it opens with the misses
 *   back                 where Done goes
 *   next                 [{ route, params?, title, text }]: the first is offered once the round is passed
 *   leak                 the one line naming the main leak (worked out from round.leaks when left out)
 *   note                 one more line, when there is something worth saying
 *   carried              false when "Again" does not start with the misses
 *   unit                 what the round counts when not questions: "3 of 6 hands"
 *   kinds                [{ name, right, total, to?: { route, params?, label } }]: a mixed round's
 *                        results by kind of hand. Given, the pass mark goes; the kind with the most
 *                        misses is marked and its `to` (the drill or lesson that teaches it) is the
 *                        one "what next" row.
 */
export function roundSummary(main, round, { missRow, again, back, note = null, next = [], leak = undefined, carried = true, kinds = null, unit = null }) {
  const mark = passMark(round.total);
  // A mixed round (one with `kinds`) has no pass mark: it is not a test of one thing.
  const passed = !kinds && round.right >= mark;
  const weak = kinds ? weakestKind(kinds) : null;
  const missed = round.misses.length;
  const second = (m) => (m.fixed ? h('span', { class: 'pill pill--known' }, 'Right on the second try')
    : m.n > 1 ? h('span', { class: 'pill pill--missed' }, 'Missed twice') : null);
  const line = leak === undefined ? leakLine(round) : leak;
  const onward = passed && next.length ? next[0] : null;

  const body = [
    h('section', { class: 'result' },
      h('p', { class: 'eyebrow' }, 'Round complete'),
      h('p', { class: 'result__score' }, String(round.right), h('span', null, ` of ${round.total}${unit ? ` ${unit}` : ''}`)),
      kinds ? null : h('p', { class: `result__line${passed ? ' result__line--pass' : ''}` },
        passed ? h('span', { class: 'result__tick', html: ICON.check }) : null,
        passed ? `Passed. Pass mark: ${mark}.` : `Pass mark: ${mark}.`),
      line ? h('p', { class: 'result__leak' }, line) : null,
      note ? h('p', { class: 'result__note' }, note) : null),
    kinds && kinds.length ? kindRows(kinds, weak) : null,
    weak && weak.to
      ? h('nav', { class: 'menu menu--next', 'aria-label': 'What next' },
        nextRow({ route: weak.to.route, params: weak.to.params || null, title: weak.to.label, text: `Your weakest this round: ${lowerFirst(weak.name)}.` }))
      : null,
    missed
      ? h('details', { class: 'missed' },
        h('summary', null, missed === 1 ? '1 miss' : `${missed} misses`, h('span', { class: 'missed__hint' }, 'Show')),
        h('ul', { class: 'misses' }, round.misses.map((m) => {
          const [head, text] = missRow(m.item, m);
          return h('li', null,
            h('details', null,
              h('summary', { class: 'misses__head' }, head, second(m)),
              h('p', { class: 'misses__rule' }, text)));
        })))
      : h('p', { class: 'result__clean' }, 'Nothing missed this round.'),
    onward
      ? h('nav', { class: 'menu menu--next', 'aria-label': 'What next' },
        nextRow({ ...onward, title: /^Next/.test(onward.title) ? onward.title : `Next: ${onward.title}` }))
      : null,
    missed && carried ? h('p', { class: 'hint result__carry' }, missed === 1 ? 'Again starts with the one you missed.' : `Again starts with your ${missed} misses.`) : null,
  ];
  const foot = h('div', { class: 'actions actions--next' },
    h('a', { class: 'btn btn--quiet result__done', href: `#${back}` }, 'Done'),
    h('button', { type: 'button', class: 'btn btn--primary', onclick: again }, 'Again'));

  if (main.frame) {
    const full = h('div', { class: 'progress' },
      h('div', { class: 'progress__track' }, h('div', { class: 'progress__fill', style: 'width:100%' })),
      h('span', { class: 'progress__count' }, `${round.total} / ${round.total}`));
    main.frame.draw({ progress: full, body, foot, summary: true });
  } else {
    // A page that has not moved into the frame yet: the same content, the buttons still pinned.
    fill(main, body, foot);
  }
}

/** Answers from the keyboard, for practising at a desk. Returns the remover. */
export function onKeys(map) {
  const handler = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const fn = map[e.key.toLowerCase()];
    // A handler returns false when the key has nothing to do right now.
    if (fn && fn() !== false) e.preventDefault();
  };
  document.addEventListener('keydown', handler);
  return () => document.removeEventListener('keydown', handler);
}
