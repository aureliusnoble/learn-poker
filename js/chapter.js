// A chapter's own page, and the list of chapters. The chapter page draws the
// one path through the chapter (lesson, its drill, lesson, its drill, then the
// mixed drill) with the true state of each step, and marks one step as next.
// The Chapters page opens with the map of the course (js/data/map.js): the two
// bases as the trunk, every other topic hung from its base with one word (same,
// plus, instead) and what changes. Each chapter page carries its line from it.
import { h, fill } from './dom.js';
import { shell, ICON } from './components.js';
import { logOf } from './store.js';
import { tick, asPct, TICK_ANSWERS, TICK_RIGHT, TICK_RULE } from './trend.js';
import { chapterOf, chapterState, stepState, pathOf, awayOf, partsOf, sideDrills, lessonDone, currentChapter, basesDone, chapterAfter } from './chapters.js';
import { PATH, CHAPTER_LINE, CHAPTER_AT, OFF_LINE, BASE_AT, tableLine } from './data/map.js';
import { players, awayTitle } from './players.js';
import { dueCount } from './today.js';
import { KINDS } from './sources.js';
import { PLAY_TITLE, PLAY_TEXT } from './play.js';

export { lessonDone, chapterState };

// The chapters about the seats before the flop: at a smaller table their pages say which seats are left.
const PREFLOP = ['table', 'open', 'threebet', 'coldcall', 'limp', 'squeeze', 'blinds'];

/**
 * A chapter's standing for a list row: { text, done }.
 * The drill score when there is one, the lesson count before that, and what is
 * due for review. A finished chapter with reviews due is not shown as done.
 */
export function standing(chapter, state = chapterState(chapter), due = dueCount(chapter.id)) {
  if (state.off) return { text: awayTitle(), short: awayTitle(), done: false, quiet: true };
  if (!state.started) return { text: 'Not started', short: 'Not started', done: false, quiet: true };
  const parts = [];
  if (state.score != null) parts.push(asPct(state.score));
  else parts.push(`Lesson ${Math.min(state.lessonsDone + 1, state.lessons)} of ${state.lessons}`);
  // `short`: the standing without the reviews, for a row with little room (the map).
  const short = parts[0];
  if (due) parts.push(`${due} to review`);
  return { text: parts.join(' · '), short, done: state.complete && !due, quiet: false };
}

const done = () => h('span', { class: 'menu__done' }, h('span', { html: ICON.check }), h('span', { class: 'sr' }, 'Done'));

/** A drill's state in a few words, with the pass mark while it is still owed. */
export function drillLine(t) {
  if (!t.n) return 'Not played yet';
  if (t.ticked) return `${t.right} of last ${TICK_ANSWERS} right`;
  if (t.n < TICK_ANSWERS) return `${t.right} of ${t.n} right. ${t.left} more ${t.left === 1 ? 'answer' : 'answers'} to count.`;
  return `${t.right} of last ${TICK_ANSWERS} right. ${TICK_RIGHT} to pass.`;
}

// ---- The map

/**
 * Where a row of the map leads and how the learner stands there, in the marks
 * the chapter list uses: { href, text, done, quiet }. A row that is a whole
 * chapter has the chapter's standing; a row that is one lesson has that
 * lesson's, with the score of the drill that follows it on the path.
 */
export function mapStanding(row) {
  const chapter = chapterOf(row.chapter);
  if (!row.lesson) {
    const st = standing(chapter);
    return { href: chapter.route, text: st.short, done: st.done, quiet: st.quiet };
  }
  const path = pathOf(chapter);
  const at = path.findIndex((s) => s.kind === 'lesson' && s.id === row.lesson);
  if (at < 0) return { href: chapter.route, text: '', done: false, quiet: true };
  const read = stepState(path[at]).done;
  const drill = path[at + 1] && path[at + 1].kind === 'drill' ? stepState(path[at + 1]) : null;
  const href = path[at].href;
  if (drill && drill.n) return { href, text: asPct(drill.right / drill.n), done: read && drill.ticked, quiet: false };
  return read ? { href, text: 'Lesson read', done: !drill, quiet: false } : { href, text: 'Not started', done: false, quiet: true };
}

/** One row of the chapter list: number, name, true standing. `blurb` adds the chapter's one-line summary. */
export function chapterRow(chapter, { current = false, blurb = false } = {}) {
  const st = standing(chapter);
  return h('a', { class: `menu__item crow${current ? ' menu__item--main' : ''}`, href: `#${chapter.route}` },
    h('span', { class: 'menu__num' }, String(chapter.number)),
    h('span', { class: 'menu__text' },
      h('span', { class: 'menu__title' }, chapter.title),
      blurb ? h('span', { class: 'menu__sub' }, typeof blurb === 'string' ? blurb : chapter.blurb) : null,
      // With the summary shown, the standing has a line of its own under it.
      blurb ? h('span', { class: `crow__stat crow__stat--line${st.quiet ? ' crow__stat--quiet' : ''}` }, st.text) : null),
    blurb ? null : h('span', { class: st.quiet ? 'crow__stat crow__stat--quiet' : 'crow__stat' }, st.text),
    st.done ? done() : null,
    h('span', { class: 'menu__go', html: ICON.go }));
}

function group(title, hint, rows) {
  return h('section', { class: 'block' },
    h('h2', { class: 'h2' }, title),
    hint ? h('p', { class: 'hint' }, hint) : null,
    h('nav', { class: 'menu', 'aria-label': title }, rows));
}

function row({ route, title, text, note = null, lead = null, right = null, ticked = false, next = false }) {
  return h('a', { class: next ? 'menu__item menu__item--main' : 'menu__item', href: `#${route}` },
    lead,
    h('span', { class: 'menu__text' },
      h('span', { class: 'menu__title' }, title, next ? h('span', { class: 'pill pill--next' }, 'Next') : null),
      text ? h('span', { class: 'menu__sub' }, text) : null,
      note ? h('span', { class: 'menu__sub menu__note' }, note) : null),
    right ? h('span', { class: 'menu__stat' }, right) : null,
    ticked ? done() : null,
    h('span', { class: 'menu__go', html: ICON.go }));
}

export const chapterPage = (chapter) => (root) => {
  const main = shell(root, { title: chapter.title, back: 'chapters', chip: true });
  const state = chapterState(chapter);
  const due = dueCount(chapter.id);
  const n = players();
  const after = chapterAfter(chapter, n);
  // A pre-flop chapter at a smaller table says which seats are left, or why it has no path there.
  const atTable = n < 6 && PREFLOP.includes(chapter.id) ? (CHAPTER_AT[chapter.id] || {})[n] || tableLine(n) : null;
  const away = awayOf(chapter, n);
  const parts = partsOf(chapter, n);

  // A lesson whose seat or pot is not at your table says so on its row (js/players.js).
  const noteOf = (s) => (s.kind === 'lesson' && s.lesson.notes && s.lesson.notes[n]) || null;
  const step = ({ step: s, state: st }, i) => row({
    route: s.href,
    title: s.title,
    text: s.kind === 'lesson'
      ? (st.done ? 'Lesson · read' : `Lesson · ${s.lesson.steps.length} steps`)
      : `Drill · ${drillLine(st)}`,
    note: noteOf(s),
    lead: h('span', { class: 'menu__num' }, String(i + 1)),
    ticked: st.done,
    next: state.next === s,
  });

  const side = (d) => {
    const t = tick(logOf(d.log));
    return row({ route: d.route, title: d.title, text: d.text, right: t.n ? `${t.right} of ${t.n}` : null });
  };

  // A step that cannot happen at your table keeps its history but counts for nothing.
  const awayRow = (s) => {
    const st = stepState(s);
    return row({
      route: s.href,
      title: s.title,
      text: s.kind === 'lesson' ? (st.done ? 'Lesson · read' : `Lesson · ${s.lesson.steps.length} steps`) : `Drill · ${drillLine(st)}`,
      note: noteOf(s),
    });
  };
  const awayHint = `${away.every((s) => s.kind === 'drill') ? 'Drills for seats that are empty at your table.'
    : n === 2 ? 'Steps not for your table.' : 'Steps for what cannot happen at your table.'} They do not count towards the chapter, and nothing in them is asked in practice.`;

  const extras = sideDrills(chapter, n);
  fill(main,
    h('p', { class: 'lede' }, chapter.blurb),
    // Where the chapter sits on the map.
    CHAPTER_LINE[chapter.id] ? h('p', { class: 'mapline' }, CHAPTER_LINE[chapter.id]) : null,
    atTable ? h('p', { class: 'mapline' }, atTable) : null,
    state.complete
      ? h('section', { class: 'note note--done' },
        h('p', null, h('strong', null, 'Every step is ticked. '), due ? 'Reviews keep it that way.' : 'Its hands come back in today’s practice when they are due.'),
        !due && after ? h('a', { class: 'btn btn--primary btn--wide', href: `#${after.route}` }, `Next chapter: ${after.title}`) : null)
      : null,
    due
      ? h('a', { class: 'duebar', href: '#today' },
        h('span', { class: 'duebar__n' }, String(due)),
        h('span', { class: 'duebar__text' }, 'to review from this chapter', h('span', null, 'They are in today’s practice')),
        h('span', { class: 'menu__go', html: ICON.go }))
      : null,
    // A chapter may split its path into headed parts (`parts`: [{ title, hint, steps }]); the numbers run on.
    state.off ? null : parts
      ? parts.map((part, k) => {
        const from = parts.slice(0, k).reduce((sum, p) => sum + p.steps, 0);
        return group(part.title, k ? part.hint : `${part.hint} ${TICK_RULE}`, state.steps.slice(from, from + part.steps).map((st, i) => step(st, from + i)));
      })
      : group('The path', `Work down the list. ${TICK_RULE}`, [
        ...state.steps.map(step),
        // Where the path leads: the chapter's hands mixed with the others. It is not a step and ticks nothing.
        KINDS.some((k) => k.chapter === chapter.id) ? row({ route: 'play', title: PLAY_TITLE, text: `After the path: ${PLAY_TEXT[0].toLowerCase()}${PLAY_TEXT.slice(1)}` }) : null,
      ]),
    away.length ? group(awayTitle(n), awayHint, away.map(awayRow)) : null,
    extras.length ? group('More practice', 'On the side. These do not count towards the chapter.', extras.map(side)) : null,
    chapter.sheet || chapter.tools
      ? group('Look it up', null, [
        chapter.sheet ? row({ route: chapter.sheet.route, title: 'Cheat sheet', text: chapter.sheet.text }) : null,
        ...(chapter.tools || []).map(row),
      ])
      : null,
    after && !(state.complete && !due) ? h('a', { class: 'linkbtn', href: `#${after.route}` }, `Next chapter: ${after.title}`) : null);
};

/** The Chapters place: one path in the book's order, the base first, then what builds on it. */
export function chaptersPage(root) {
  const main = shell(root, { title: 'Your path', chip: true });
  const current = currentChapter();
  const n = players();
  // The base stage's words follow the count: fewer of its chapters are on the path at two and three.
  const words = (stage) => (stage.done && BASE_AT[n]
    ? { ...stage, hint: BASE_AT[n].hint, done: BASE_AT[n].done ? stage.done : null, waiting: BASE_AT[n].done }
    : { ...stage, waiting: 'When these four are done, you know enough to sit at a table.' });
  fill(main,
    h('p', { class: 'mapline' }, tableLine(n)),
    PATH.map(words).map((stage) => h('section', { class: 'block' },
      h('h2', { class: 'h2' }, stage.title),
      h('p', { class: 'hint' }, stage.hint),
      h('nav', { class: 'menu', 'aria-label': stage.title },
        stage.chapters.map((id) => chapterOf(id)).map((c) => chapterRow(c, { current: c === current, blurb: (OFF_LINE[n] || {})[c.id] || CHAPTER_LINE[c.id] }))),
      stage.done ? h('p', { class: basesDone() ? 'pathmark pathmark--done' : 'pathmark' }, basesDone() ? stage.done : stage.waiting) : null)),
    group('Mixed practice', null, [
      row({ route: 'play', title: PLAY_TITLE, text: PLAY_TEXT }),
    ]));
}
