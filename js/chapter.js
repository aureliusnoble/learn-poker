// A chapter's own page, and the list of chapters. The chapter page draws the
// one path through the chapter (lesson, its drill, lesson, its drill, then the
// mixed drill) with the true state of each step, and marks one step as next.
import { h, fill } from './dom.js';
import { shell, ICON } from './components.js';
import { logOf } from './store.js';
import { tick, asPct, TICK_ANSWERS, TICK_RIGHT, TICK_RULE } from './trend.js';
import { CHAPTERS, chapterState, sideDrills, lessonDone, currentChapter } from './chapters.js';
import { dueCount } from './today.js';
import { KINDS } from './sources.js';
import { PLAY_TITLE, PLAY_TEXT } from './play.js';

export { lessonDone, chapterState };

/**
 * A chapter's standing for a list row: { text, done }.
 * The drill score when there is one, the lesson count before that, and what is
 * due for review. A finished chapter with reviews due is not shown as done.
 */
export function standing(chapter, state = chapterState(chapter), due = dueCount(chapter.id)) {
  if (!state.started) return { text: 'Not started', done: false, quiet: true };
  const parts = [];
  if (state.score != null) parts.push(asPct(state.score));
  else parts.push(`Lesson ${Math.min(state.lessonsDone + 1, state.lessons)} of ${state.lessons}`);
  if (due) parts.push(`${due} to review`);
  return { text: parts.join(' · '), done: state.complete && !due, quiet: false };
}

const done = () => h('span', { class: 'menu__done' }, h('span', { html: ICON.check }), h('span', { class: 'sr' }, 'Done'));

/** A drill's state in a few words, with the pass mark while it is still owed. */
export function drillLine(t) {
  if (!t.n) return 'Not played yet';
  if (t.ticked) return `${t.right} of last ${TICK_ANSWERS} right`;
  if (t.n < TICK_ANSWERS) return `${t.right} of ${t.n} right. ${t.left} more ${t.left === 1 ? 'answer' : 'answers'} to count.`;
  return `${t.right} of last ${TICK_ANSWERS} right. ${TICK_RIGHT} to pass.`;
}

/** One row of the chapter list: number, name, true standing. `blurb` adds the chapter's one-line summary. */
export function chapterRow(chapter, { current = false, blurb = false } = {}) {
  const st = standing(chapter);
  return h('a', { class: `menu__item crow${current ? ' menu__item--main' : ''}`, href: `#${chapter.route}` },
    h('span', { class: 'menu__num' }, String(chapter.number)),
    h('span', { class: 'menu__text' },
      h('span', { class: 'menu__title' }, chapter.title),
      blurb ? h('span', { class: 'menu__sub' }, chapter.blurb) : null,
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

function row({ route, title, text, lead = null, right = null, ticked = false, next = false }) {
  return h('a', { class: next ? 'menu__item menu__item--main' : 'menu__item', href: `#${route}` },
    lead,
    h('span', { class: 'menu__text' },
      h('span', { class: 'menu__title' }, title, next ? h('span', { class: 'pill pill--next' }, 'Next') : null),
      text ? h('span', { class: 'menu__sub' }, text) : null),
    right ? h('span', { class: 'menu__stat' }, right) : null,
    ticked ? done() : null,
    h('span', { class: 'menu__go', html: ICON.go }));
}

export const chapterPage = (chapter) => (root) => {
  const main = shell(root, { title: chapter.title, back: 'chapters' });
  const state = chapterState(chapter);
  const due = dueCount(chapter.id);
  const after = CHAPTERS[chapter.number];

  const step = ({ step: s, state: st }, i) => row({
    route: s.href,
    title: s.title,
    text: s.kind === 'lesson'
      ? (st.done ? 'Lesson · read' : `Lesson · ${s.lesson.steps.length} steps`)
      : `Drill · ${drillLine(st)}`,
    lead: h('span', { class: 'menu__num' }, String(i + 1)),
    ticked: st.done,
    next: state.next === s,
  });

  const side = (d) => {
    const t = tick(logOf(d.log));
    return row({ route: d.route, title: d.title, text: d.text, right: t.n ? `${t.right} of ${t.n}` : null });
  };

  const extras = sideDrills(chapter);
  fill(main,
    h('p', { class: 'lede' }, chapter.blurb),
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
    group('The path', `Work down the list. ${TICK_RULE}`, [
      ...state.steps.map(step),
      // Where the path leads: the chapter's hands mixed with the others. It is not a step and ticks nothing.
      KINDS.some((k) => k.chapter === chapter.id) ? row({ route: 'play', title: PLAY_TITLE, text: `After the path: ${PLAY_TEXT[0].toLowerCase()}${PLAY_TEXT.slice(1)}` }) : null,
    ]),
    extras.length ? group('More practice', 'On the side. These do not count towards the chapter.', extras.map(side)) : null,
    chapter.sheet || chapter.tools
      ? group('Look it up', null, [
        chapter.sheet ? row({ route: chapter.sheet.route, title: 'Cheat sheet', text: chapter.sheet.text }) : null,
        ...(chapter.tools || []).map(row),
      ])
      : null,
    after && !(state.complete && !due) ? h('a', { class: 'linkbtn', href: `#${after.route}` }, `Next chapter: ${after.title}`) : null);
};

/** The Chapters place: every chapter with its standing, then practice that mixes them. */
export function chaptersPage(root) {
  const main = shell(root, { title: 'Chapters' });
  const current = currentChapter();
  fill(main,
    h('p', { class: 'lede' }, 'Each chapter is a short path: a lesson at the table, then its drill. They build on each other, so work from the top.'),
    h('nav', { class: 'menu', 'aria-label': 'Chapters' }, CHAPTERS.map((c) => chapterRow(c, { current: c === current, blurb: true }))),
    group('Mixed practice', null, [
      row({ route: 'play', title: PLAY_TITLE, text: PLAY_TEXT }),
    ]));
}
