// The chapters, in the order they are best learned. The home page and each
// chapter page are drawn from this list. `log` is the exercise id a drill's
// answers are kept under (see store.js), so its recent score can be shown.
// Drills are listed in the order to work through them. One marked `extra` is
// memory work on the side: it does not count towards finishing the chapter.
import { lessonsFor } from './data/lessons.js';
import { stat, logOf, filterLog, logContext } from './store.js';
import { tick, recent } from './trend.js';
import { MAP, BASE_CHAPTERS } from './data/map.js';
import { players, chapterOn } from './players.js';

const facts = (id, text) => ({ route: `facts-${id}`, log: `${id}/facts`, title: 'Quick facts', text, extra: true });
const sizes = (id, text) => ({ route: `sizes-${id}`, log: `${id}/sizes`, title: 'Size the raise', text, extra: true });

// `path` is the one route through a chapter, in order: a lesson, then the drill
// that practises it (opened on that lesson's filter), and last the mixed drill.
//   { lesson: '<id>' } | { drill: '<route>', filter?: '<value>', title?: '<text>' }
// A drill that is not on the path is marked `extra`: it is listed under "More
// practice" and gates nothing. Drill names follow one pattern: the decision
// drill is named by its choices, the written-spots drill is "Read the table".
const DEFS = [
  {
    id: 'table',
    title: 'The table',
    blurb: 'Seats, blinds and position: the words every other chapter uses.',
    path: [
      { lesson: 'table-seats' },
      { drill: 'seats' },
    ],
    drills: [
      { route: 'seats', log: 'table/seats', title: 'Find your seat', text: 'Read your position from the dealer button' },
    ],
  },
  {
    id: 'open',
    title: 'Opening ranges',
    blurb: 'Everyone folds to you. Which hands do you raise?',
    sheet: { route: 'open-learn', text: 'The rule, one code per seat, every range as a chart' },
    path: [
      { lesson: 'open-first' },
      { drill: 'open-drill', filter: 'UTG', title: 'Raise or fold: under the gun', from: 6 },
      { lesson: 'open-chart' },
      { drill: 'open-edges', filter: 'UTG', title: 'Lowest hand: under the gun', from: 6 },
      { lesson: 'open-mp' },
      { drill: 'open-drill', filter: 'MP', title: 'Raise or fold: middle position', from: 5 },
      { drill: 'open-edges', filter: 'MP', title: 'Lowest hand: middle position', from: 5 },
      { lesson: 'open-co' },
      { drill: 'open-drill', filter: 'CO', title: 'Raise or fold: cutoff', from: 4 },
      { drill: 'open-edges', filter: 'CO', title: 'Lowest hand: cutoff', from: 4 },
      { lesson: 'open-btn' },
      { drill: 'open-drill', filter: 'BTN', title: 'Raise or fold: button' },
      { drill: 'open-edges', filter: 'BTN', title: 'Lowest hand: button' },
      { lesson: 'open-sb', from: 3 },
      { drill: 'open-drill', filter: 'SB', title: 'Raise or fold: small blind' },
      { drill: 'open-drill', filter: 'ALL', title: 'Raise or fold: all seats' },
      { drill: 'open-edges', filter: 'ALL', title: 'Lowest hand: all seats' },
    ],
    drills: [
      { route: 'open-drill', log: 'open/drill', title: 'Raise or fold', text: 'A hand and a seat: raise or fold' },
      { route: 'open-edges', log: 'open/edges', title: 'Lowest hand', text: 'Name the lowest hand a seat opens in a row' },
      { route: 'open-layers', log: 'open/layers', title: 'One seat later', text: 'Paint the hands the next seat adds', extra: true },
      { route: 'open-paint', log: 'open/paint', title: 'Paint the range', text: "Fill in a seat's whole chart from memory", extra: true },
      facts('open', 'The rules and numbers of this chapter, by heart'),
    ],
    progress: 'open-progress',
  },
  {
    id: 'threebet',
    title: '3-betting',
    blurb: 'Re-raising a raise, and what to do when someone re-raises you.',
    sheet: { route: 'tb-learn', text: 'Sizes, the hands to 3-bet against each raiser, bluffs and 4-bets' },
    path: [
      { lesson: 'tb-threebet' },
      { drill: 'tb-charts', filter: 'seat', title: '3-bet or not: by raiser' },
      { lesson: 'tb-reads' },
      { drill: 'tb-charts', filter: 'reads', title: '3-bet or not: with a read' },
      { drill: 'tb-spots', filter: 'bet', title: 'Read the table: 3-betting', side: 4 },
      { lesson: 'tb-facing' },
      { drill: 'tb-spots', filter: 'face', title: 'Read the table: facing a 3-bet' },
      { lesson: 'tb-fourbet' },
      { drill: 'tb-spots', filter: 'four', title: 'Read the table: 4-bets', side: 4 },
      { drill: 'tb-spots', filter: 'ALL', title: 'Read the table: everything' },
    ],
    drills: [
      { route: 'tb-charts', log: 'threebet/charts', title: '3-bet or not', text: 'A hand, a raiser and a read: 3-bet for value, as a bluff, or not at all' },
      { route: 'tb-spots', log: 'threebet/spots', title: 'Read the table', text: 'Whole hands against each kind of opponent, then the size' },
      sizes('threebet', '3-bets and 4-bets, in and out of position'),
      facts('threebet', 'Sizes, value ranges and bluffs, by heart'),
    ],
    progress: 'tb-progress',
  },
  {
    id: 'coldcall',
    title: 'Calling a raise',
    blurb: 'When to call instead of folding or 3-betting, and when a small pair is worth it.',
    sheet: { route: 'call-learn', text: 'The three charts, the five checks and the set-mining rule' },
    tools: [{ route: 'call-tool', title: 'Set-mining calculator', text: 'Change the call and the stacks, see what the rule says' }],
    path: [
      { lesson: 'call-gap' },
      { drill: 'call-drill', filter: 'UTG', title: 'Call, 3-bet or fold: against UTG', from: 6 },
      { lesson: 'call-later' },
      { drill: 'call-drill', filter: 'ALL', title: 'Call, 3-bet or fold: every raiser' },
      { lesson: 'call-reads' },
      { drill: 'call-spots', side: 5 },
      { lesson: 'call-setmine' },
      { drill: 'call-sets' },
    ],
    drills: [
      { route: 'call-drill', log: 'coldcall/drill', title: 'Call, 3-bet or fold', text: 'A hand and a raiser: which of the three zones?' },
      { route: 'call-spots', log: 'coldcall/spots', title: 'Read the table', text: 'Whole hands where the other players change the answer' },
      { route: 'call-sets', log: 'coldcall/sets', title: 'Set mine or fold', text: 'A small pair and two stacks: is there 15 times the call to win?' },
      facts('coldcall', 'The charts and the set-mining numbers, by heart'),
    ],
    progress: 'call-progress',
  },
  {
    id: 'limp',
    title: 'Limpers',
    blurb: 'Someone just calls the big blind. Raise them, limp behind, or fold.',
    sheet: { route: 'limp-learn', text: 'The size formula, the play for every hand, what the table changes' },
    path: [
      { lesson: 'limp-raise' },
      { drill: 'limp-drill', filter: 'raise', title: 'Raise, limp or fold: the raise' },
      { lesson: 'limp-behind' },
      { drill: 'limp-drill', filter: 'limp', title: 'Raise, limp or fold: limping behind' },
      { lesson: 'limp-reads' },
      { drill: 'limp-drill', filter: 'reads', title: 'Raise, limp or fold: who limped', from: 4 },
      { drill: 'limp-spots', side: 5 },
      { drill: 'limp-drill', filter: 'ALL', title: 'Raise, limp or fold: everything' },
    ],
    drills: [
      { route: 'limp-drill', log: 'limp/drill', title: 'Raise, limp or fold', text: 'A player limps in front of you: pick the play, then size the raise' },
      { route: 'limp-spots', log: 'limp/spots', title: 'Read the table', text: 'Whole hands: reads, crowds, short stacks and raisers behind' },
      sizes('limp', 'Raises over one, two and three limpers'),
      facts('limp', 'The raising and limping rules, by heart'),
    ],
    progress: 'limp-progress',
  },
  {
    id: 'squeeze',
    title: 'A raise and a caller',
    blurb: 'One player raises, another calls, and it is your turn. Re-raise them both (a squeeze), call as well (an over-call), or fold.',
    sheet: { route: 'sq-learn', text: 'Squeeze sizes, which hands squeeze against each raiser, which hands over-call' },
    tools: [{ route: 'sq-tool', title: 'Squeeze sizes', text: 'Set the raise, the callers and your position, see the sum' }],
    path: [
      { lesson: 'sq-squeeze' },
      { drill: 'sq-drill', filter: 'hands', title: 'Squeeze, over-call or fold: which hands' },
      { lesson: 'sq-size' },
      { drill: 'sq-drill', filter: 'squeeze', title: 'Squeeze, over-call or fold: hand and size' },
      { lesson: 'sq-overcall' },
      { drill: 'sq-drill', filter: 'overcall', title: 'Squeeze, over-call or fold: over-calling' },
      { drill: 'sq-spots', side: 5 },
      { drill: 'sq-drill', filter: 'ALL', title: 'Squeeze, over-call or fold: everything' },
    ],
    drills: [
      { route: 'sq-drill', log: 'squeeze/drill', title: 'Squeeze, over-call or fold', text: 'Pick the play. If it is a squeeze, pick the size.' },
      { route: 'sq-spots', log: 'squeeze/spots', title: 'Read the table', text: 'Whole hands, four of them from the book, where the other players change the answer' },
      facts('squeeze', 'Squeeze sizes and ranges, by heart'),
    ],
    progress: 'sq-progress',
  },
  {
    id: 'blinds',
    title: 'The blinds',
    blurb: 'Stealing them from late position, and defending your own.',
    sheet: { route: 'bl-learn', text: 'What to do against each kind of blind, every chart, the sums' },
    path: [
      { lesson: 'bl-who' },
      { drill: 'bl-steal', filter: 'who', title: 'Steal or fold: on the button' },
      { lesson: 'bl-size' },
      { drill: 'bl-steal', filter: 'ALL', title: 'Steal or fold: every seat' },
      { lesson: 'bl-defend' },
      { drill: 'bl-defend' },
      { drill: 'bl-spots' },
      { lesson: 'bl-steal' },
    ],
    drills: [
      { route: 'bl-steal', log: 'blinds/steal', title: 'Steal or fold', text: 'Raise or fold, then how big: the blinds decide' },
      { route: 'bl-defend', log: 'blinds/defend', title: 'Call, 3-bet or fold', text: 'A late seat raises and you are in a blind' },
      { route: 'bl-spots', log: 'blinds/spots', title: 'Read the table', text: 'Whole hands at the table, and why each rule holds' },
      { route: 'bl-sums', log: 'blinds/sums', title: 'The sums', text: 'How often a steal must work, and the price of a call', extra: true },
      facts('blinds', 'The steal and defence numbers, by heart'),
    ],
    progress: 'bl-progress',
  },
  {
    id: 'maths',
    title: 'Poker maths',
    blurb: 'The sums for one decision after the flop: call or fold when you still need a card.',
    sheet: { route: 'm-learn', text: 'The price in his bets, four draws, the rule of 2 and 4, the book\'s chart' },
    inOrder: true,
    // The first four lessons and their drills are enough to make the decision; the rest sharpens it.
    parts: [
      { title: 'The base', hint: 'Work down the list. After these eight steps you can make the decision.', steps: 8 },
      { title: 'Sharpen it', hint: 'Two things that can change the answer: dirty outs, and what he pays you later.', steps: 5 },
    ],
    path: [
      { lesson: 'm-price' },
      { drill: 'm-price' },
      { lesson: 'm-outs' },
      { drill: 'm-outs', filter: 'clean', title: 'Count the outs: clean draws' },
      { lesson: 'm-rule' },
      { drill: 'm-chance' },
      { lesson: 'm-call' },
      { drill: 'm-call', filter: 'price', title: 'Call or fold: on the price alone' },
      { lesson: 'm-dirty' },
      { drill: 'm-outs', filter: 'dirty', title: 'Count the outs: dirty outs' },
      { lesson: 'm-implied' },
      { drill: 'm-call', filter: 'implied', title: 'Call or fold: implied odds' },
      { drill: 'm-call', filter: 'ALL', title: 'Call or fold: everything' },
    ],
    drills: [
      { route: 'm-price', log: 'maths/price', title: 'Name the price', text: 'The pot and his bet: what does your call cost?' },
      { route: 'm-outs', log: 'maths/outs', title: 'Count the outs', text: 'Your two cards and the flop: how many cards make your hand?' },
      { route: 'm-chance', log: 'maths/chance', title: 'Your chance', text: 'A draw, the street, all-in or not: outs times 2 or 4' },
      { route: 'm-call', log: 'maths/call', title: 'Call or fold', text: 'The price against your chance: the whole decision' },
    ],
    progress: 'm-progress',
  },
  {
    id: 'flop',
    title: 'Post-flop basics',
    blurb: 'After the flop: what you have, what it usually does, and how much to bet.',
    sheet: { route: 'f-learn', text: 'Every rule of the chapter on one page' },
    inOrder: true,
    // The first part is one question: what have I got, and what does it usually do? The second adjusts it.
    parts: [
      { title: 'On every flop', hint: 'Work down the list. After these you can sort your hand on any flop and bet the good ones.', steps: 9 },
      { title: 'The player and the stacks', hint: 'Three more things to weigh: what he can have, whether he folds, how much is behind.', steps: 4 },
    ],
    path: [
      { lesson: 'f-role' },
      { lesson: 'f-texture' },
      { drill: 'f-texture' },
      { lesson: 'f-hands' },
      { drill: 'f-hand' },
      { lesson: 'f-size' },
      { drill: 'f-three' },
      { lesson: 'f-showdown' },
      { drill: 'f-river' },
      { lesson: 'f-range' },
      { lesson: 'f-bluff' },
      { lesson: 'f-stacks' },
      { drill: 'f-commit' },
    ],
    drills: [
      { route: 'f-texture', log: 'flop/texture', title: 'Wet or dry?', text: 'Three cards: can he be drawing?' },
      // Its history keeps the id the first version gave its flop hands, so a tick earned there stands (see logFor in js/flop.js).
      { route: 'f-hand', log: 'flop/hand@flop', title: 'How strong is your hand?', text: 'Your two cards and the flop: strong, medium, draw or weak' },
      { route: 'f-three', log: 'flop/three', title: 'Three questions on one flop', text: 'The board, your hand, and how much to bet' },
      { route: 'f-river', log: 'flop/river', title: 'Bet or check it down?', text: 'The river, and he checks: bet for value, or check it down' },
      { route: 'f-commit', log: 'flop/commit', title: 'Commit or not?', text: 'Count the pots behind: is the hand worth your whole stack?' },
      { route: 'f-bluff', log: 'flop/bluff', title: 'Will he fold?', text: 'You missed: how often does this player fold to a bluff?', extra: true },
      facts('flop', 'The words of the chapter, and a few of its rules'),
    ],
    progress: 'f-progress',
  },
  {
    id: 'cbet',
    title: 'Continuation betting',
    blurb: 'Each of the four kinds of hand has a plan for the player who raised: bet again, or check.',
    inOrder: true,
    // The first part is the flop alone. The second follows the hand to the river.
    parts: [
      { title: 'On the flop', hint: 'Work down the list. After these you know when the raiser bets the flop.', steps: 4 },
      { title: 'The turn and the river', hint: 'Look again on each new card, and sometimes bet a street late.', steps: 3 },
    ],
    path: [
      { lesson: 'c-plan' },
      { lesson: 'c-draws' },
      { lesson: 'c-crowd', from: 3 },
      { drill: 'c-bet' },
      { lesson: 'c-streets' },
      { lesson: 'c-later' },
      { drill: 'c-hand' },
    ],
    drills: [
      { route: 'c-bet', log: 'cbet/bet', title: 'Bet or check?', text: 'You raised. The flop, your hand and who is left: bet or check' },
      { route: 'c-hand', log: 'cbet/hand', title: 'Play the hand', text: 'One hand from the flop to the river: bet or check on each street' },
      facts('cbet', 'The new words. To remember: strong bets, medium checks, weak gives up, a draw counts its outs'),
    ],
    progress: 'c-progress',
  },
];


export const CHAPTERS = DEFS.map((c, i) => ({
  ...c,
  number: i + 1,
  route: `ch-${c.id}`,
  lessons: lessonsFor(c.id).map((l) => ({ ...l, route: `learn-${l.id}` })),
}));

export const chapterOf = (id) => CHAPTERS.find((c) => c.id === id);

// ---- The path
//
// Each chapter has one path: lesson 1, its drill, lesson 2, its drill, and so
// on to the mixed drill. The chapter page draws it and every "next" follows it.
// A chapter block may give it as
//   path: [{ lesson: '<id>' } | { drill: '<route>', filter?: '<value>', title?: '<text>' }]
// A step may say where it stops fitting the players at your table (js/players.js):
//   from: n   below n players its situation cannot happen: it goes to "Not at a table of N"
//   side: n   below n players too few of its written hands fit: it goes to "More practice"
// A chapter is off where chapterOn (js/players.js) says so: all its steps go to that group.
// Without one it is worked out: the lessons in order, each followed by the
// drill its `practice.route` names (on that lesson's filter), then any drill
// that was only met on a filter once more on everything, then the other drills.
// Drills marked `extra` are side work and stay off a worked-out path.

/** A drill's address with the filter it opens on: 'open-drill/UTG'. */
export const drillHref = (route, filter = null) => (filter && filter !== 'ALL' ? `${route}/${encodeURIComponent(filter)}` : route);

const sameStep = (a, b) => a.kind === b.kind && a.route === b.route && (a.filter || null) === (b.filter || null);

function lessonStep(chapter, id) {
  const lesson = chapter.lessons.find((l) => l.id === id);
  return lesson ? { kind: 'lesson', id: lesson.id, route: lesson.route, href: lesson.route, title: lesson.title, text: lesson.blurb, lesson } : null;
}

function drillStep(chapter, route, filter = null, title = null) {
  const drill = chapter.drills.find((d) => d.route === route);
  if (!drill) return null;
  const on = filter && filter !== 'ALL' ? String(filter) : null;
  return {
    kind: 'drill', route, filter: on, href: drillHref(route, on), title: title || drill.title, text: drill.text,
    log: filterLog(drill.log, on), baseLog: drill.log, drill,
  };
}

function workedOut(chapter) {
  const steps = [];
  const add = (step) => { if (step && !steps.some((s) => sameStep(s, step))) steps.push(step); };
  for (const lesson of chapter.lessons) {
    add(lessonStep(chapter, lesson.id));
    const p = lesson.practice;
    if (p) add(drillStep(chapter, p.route, p.params && p.params.filter, p.params && p.params.filter ? `${p.label || ''}`.trim() || null : null));
  }
  for (const s of [...steps]) if (s.kind === 'drill' && s.filter) add(drillStep(chapter, s.route));
  for (const d of chapter.drills) if (!d.extra) add(drillStep(chapter, d.route));
  return steps;
}

const fullPaths = new Map();
const paths = new Map();

// Where a path entry says it stops fitting (see `from` and `side` above).
const tagged = (step, s) => (step && (s.from || s.side) ? { ...step, ...(s.from ? { from: s.from } : {}), ...(s.side ? { side: s.side } : {}) } : step);

/** The chapter's path at six players, every step: { kind: 'lesson' | 'drill', route, href, title, text, ... }. */
export function fullPathOf(chapter) {
  if (!fullPaths.has(chapter.id)) {
    const given = Array.isArray(chapter.path)
      ? chapter.path.map((s) => tagged(s.lesson ? lessonStep(chapter, s.lesson) : drillStep(chapter, s.drill, s.filter, s.title), s)).filter(Boolean)
      : null;
    fullPaths.set(chapter.id, given && given.length ? given : workedOut(chapter));
  }
  return fullPaths.get(chapter.id);
}

/** Where a step of the full path stands at a table of n: 'on' the path, 'side' (More practice) or 'off' (not at your table). */
export function stepAt(chapter, step, n = players()) {
  if (!chapterOn(chapter.id, n)) return 'off';
  if (step.from && n < step.from) return 'off';
  if (step.side && n < step.side) return 'side';
  return 'on';
}

/** The chapter's path at a table of n players (yours, left out): the steps that can happen there. */
export function pathOf(chapter, n = players()) {
  const key = `${chapter.id}:${n}`;
  if (!paths.has(key)) paths.set(key, fullPathOf(chapter).filter((step) => stepAt(chapter, step, n) === 'on'));
  return paths.get(key);
}

/** The steps whose situation cannot happen at a table of n: they count for nothing and are never next. */
export const awayOf = (chapter, n = players()) => fullPathOf(chapter).filter((step) => stepAt(chapter, step, n) === 'off');

/** The chapter's parts (`parts`), each counting the steps left on the path at a table of n. */
export function partsOf(chapter, n = players()) {
  if (!chapter.parts) return null;
  const full = fullPathOf(chapter);
  const on = new Set(pathOf(chapter, n));
  let from = 0;
  return chapter.parts.map((part) => {
    const steps = full.slice(from, from + part.steps).filter((step) => on.has(step)).length;
    from += part.steps;
    return { ...part, steps };
  });
}

/** The chapter's drills that are not on its path: practice on the side, which gates nothing. */
export const sideDrills = (chapter, n = players()) => chapter.drills.filter((d) => !pathOf(chapter, n).some((s) => s.kind === 'drill' && s.route === d.route)
  && !awayOf(chapter, n).some((s) => s.kind === 'drill' && s.route === d.route));

export const lessonDone = (lesson) => !!stat('guide', 'done', lesson.id);

/**
 * Where one step stands. A lesson is done or not. A drill is ticked when 16 of
 * its last 20 answers are right (see `tick` in trend.js): { n, right, ticked, short }.
 */
export function stepState(step) {
  if (step.kind === 'lesson') return { done: lessonDone(step.lesson) };
  const t = tick(logOf(step.log));
  return { ...t, done: t.ticked };
}

/**
 * Where a chapter stands: its steps with their states, the first step not yet
 * done (`next`, null when all are), whether anything in it has been touched,
 * and its recent score over all its drills (null before any answer).
 */
export function chapterState(chapter, count = players()) {
  // In a chapter marked `inOrder`, a drill is not done, and not counted as played, while a lesson
  // before it on the path is unread: a round on one filter also fills the mixed drill's history,
  // and that must not tick (or open for practice) a step whose lesson has not been taught.
  // `early` marks such a step. (The pre-flop chapters are not marked: there the rule would take
  // away ticks from a learner who played their drills before reading every lesson.)
  let unread = false;
  const steps = pathOf(chapter, count).map((step) => {
    const state = stepState(step);
    if (step.kind === 'lesson') {
      if (!state.done) unread = true;
      return { step, state };
    }
    return { step, state: unread && chapter.inOrder ? { ...state, done: false, ticked: false, early: true } : state };
  });
  const open = steps.find((s) => !s.state.done);
  const lessons = chapter.lessons.filter(lessonDone).length;
  const played = chapter.drills.map((d) => recent(logOf(d.log))).filter((r) => r.n > 0);
  const n = played.reduce((sum, r) => sum + r.n, 0);
  // A chapter with no path at your table is neither next nor done.
  const off = !chapterOn(chapter.id, count);
  return {
    steps,
    next: open ? open.step : null,
    complete: !open && !off,
    ...(off ? { off: true } : {}),
    lessonsDone: lessons,
    lessons: chapter.lessons.length,
    started: lessons > 0 || n > 0,
    score: n ? played.reduce((sum, r) => sum + r.right, 0) / n : null,
    answers: n,
  };
}

// ---- The two bases (round 4)
//
// Nobody is in: open. Someone raised: 3-bet, call or fold. The map
// (js/data/map.js) marks the rows that are a base; their chapters are the base
// chapters. Nothing here is a state of its own: both tests are read from the
// ticks the paths already have.

const drillsTicked = (ids, n = players()) => CHAPTERS.filter((c) => ids.includes(c.id))
  .every((c) => pathOf(c, n).every((step) => step.kind !== 'drill' || stepState(step).done));
const BASES = [...new Set(MAP.filter((row) => row.relation === 'base').map((row) => row.chapter))];

/** Whether a chapter holds one of the two bases (opening; a raise in front). */
export const isBase = (chapterId) => BASES.includes(chapterId);

/** True once every path drill of the base chapters is ticked: until then practice favours them. */
export const baseTicked = (n = players()) => drillsTicked(BASES, n);

/** True once the path drills of the bases and of the chapter under them are ticked: the map then says so. */
export const basesDone = (n = players()) => drillsTicked(BASE_CHAPTERS, n);

/** Started means a lesson read to the end or a drill played. */
export const chapterStarted = (chapter) => chapterState(chapter).started;

/** When a chapter was last worked on (a lesson finished, a drill round started), in ms. 0 if never. */
function lastActive(chapter) {
  let at = 0;
  for (const l of chapter.lessons) at = Math.max(at, (stat('guide', 'done', l.id) || {}).t || 0);
  for (const d of chapter.drills) {
    const rounds = (logOf(d.log) || {}).s || [];
    if (rounds.length) at = Math.max(at, rounds[rounds.length - 1][0] * 1000);
  }
  return at;
}

/**
 * The chapter the learner is on: of the chapters with a step still to do, the
 * one worked on most recently, or the first when none has been touched. When
 * the latest work was in a finished chapter, it is the next unfinished one
 * after it. Null when every path is done.
 */
export function currentChapter(n = players()) {
  const open = CHAPTERS.filter((c) => { const st = chapterState(c, n); return !st.complete && !st.off; });
  if (!open.length) return null;
  const latest = [...CHAPTERS].sort((a, b) => lastActive(b) - lastActive(a) || a.number - b.number)[0];
  if (!lastActive(latest)) return open[0];
  return open.includes(latest) ? latest : open.find((c) => c.number > latest.number) || open[0];
}

/** A step as a row that leads to it: { route, title, text }. `route` carries the filter. */
export const stepLink = (step, lead = 'Next') => ({
  route: step.href,
  title: `${lead}: ${step.title}`,
  text: step.kind === 'lesson' ? `Lesson. ${step.text || ''}`.trim() : step.text,
});

/**
 * What follows a step on its chapter's path: the first step after it that is
 * not done yet, then any earlier one still open, then the next chapter.
 */
export function stepAfter(chapter, step, n = players()) {
  // A step not at your table still has its place in the full path; what follows it is on yours.
  const full = fullPathOf(chapter);
  const at = step ? full.findIndex((s) => sameStep(s, step)) : -1;
  const state = new Map(chapterState(chapter, n).steps.map((s) => [s.step, s.state]));
  const open = (s) => state.has(s) && !state.get(s).done;
  const later = full.slice(at + 1).find(open) || full.slice(0, Math.max(at, 0)).find(open);
  if (later) return stepLink(later);
  const after = chapterAfter(chapter, n);
  if (after) return { route: after.route, title: `Next chapter: ${after.title}`, text: after.blurb };
  return { route: 'today', title: "Next: today's practice", text: 'Every chapter is done. Reviews keep them sharp.' };
}

/**
 * Where to go after a round of the drill kept under `log`: the step that
 * follows it on the chapter's path, then where to look things up when
 * something was missed. `filter` is the filter the round was played on; left
 * out, it is the one the drill was opened on.
 */
export function nextSteps(log, { missed = false, filter = undefined } = {}) {
  const chapter = CHAPTERS.find((c) => c.drills.some((d) => d.log === log));
  if (!chapter) return [];
  const ctx = logContext();
  const on = filter !== undefined ? filter : ctx && ctx.log === log ? ctx.filter : null;
  const path = fullPathOf(chapter);
  const here = path.find((s) => s.kind === 'drill' && s.baseLog === log && (s.filter || null) === (on && on !== 'ALL' ? String(on) : null))
    // A drill played on a filter the path does not name stands at its place on the path.
    || [...path].reverse().find((s) => s.kind === 'drill' && s.baseLog === log && !s.filter)
    || null;
  const steps = [stepAfter(chapter, here)];
  if (missed && chapter.sheet) steps.push({ route: chapter.sheet.route, title: 'Cheat sheet', text: 'Look up what you missed' });
  return steps;
}

/** What follows a lesson on its chapter's path, for the lesson's last screen: { route, title, text, kind }. */
export function afterLesson(chapter, lesson, n = players()) {
  // In a chapter with a path at your table, the next step on it; in one without, the next step of the chapter.
  const full = fullPathOf(chapter);
  const at = full.findIndex((s) => s.kind === 'lesson' && s.id === lesson.id);
  const on = chapterOn(chapter.id, n) ? new Set(pathOf(chapter, n)) : null;
  const next = at >= 0 ? full.slice(at + 1).find((s) => !on || on.has(s)) || null : null;
  if (next) return { route: next.href, title: next.title, text: next.text, kind: next.kind };
  const after = chapterAfter(chapter, n);
  return after ? { route: after.route, title: `Next chapter: ${after.title}`, text: after.blurb, kind: 'chapter' } : null;
}

/**
 * Where a lesson's last button goes: the drill that follows it on your path
 * ({ route, label }); false when the lesson's own drill is not at your table,
 * so the button is Done; null for the lesson's own drill (`lesson.practice`).
 */
export function lessonEnd(chapter, lesson, n = players()) {
  const full = fullPathOf(chapter);
  const after = afterLesson(chapter, lesson, n);
  const next = after && after.kind === 'drill' ? full.find((s) => s.href === after.route) : null;
  if (next && stepAt(chapter, next, n) === 'on') return { route: after.route, label: after.title };
  if (!lesson.practice) return null;
  const filter = (lesson.practice.params && lesson.practice.params.filter) || null;
  const own = full.find((s) => s.kind === 'drill' && s.route === lesson.practice.route && (s.filter || null) === filter);
  return stepAt(chapter, own || {}, n) === 'off' ? false : null;
}

/** The next chapter that has a path at a table of n. Numbers start at 1, so CHAPTERS[number] is the one after. */
export function chapterAfter(chapter, n = players()) {
  return CHAPTERS.slice(chapter.number).find((c) => chapterOn(c.id, n)) || null;
}
