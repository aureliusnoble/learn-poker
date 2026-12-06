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
import { CHAPTERS, chapterOf, chapterState, stepState, pathOf, sideDrills, lessonDone, currentChapter, basesDone } from './chapters.js';
import { MAP, MAP_ANSWERS, MAP_QUESTION, MAP_READY, CHAPTER_LINE } from './data/map.js';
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

const RELATION = { base: 'Base', same: 'Same', plus: 'Plus', instead: 'Instead' };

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

function mapRow(row) {
  const st = mapStanding(row);
  return h('a', { class: `cmap__row cmap__row--${row.relation}`, href: `#${st.href}` },
    h('span', { class: 'cmap__text' },
      h('span', { class: 'cmap__title' }, h('b', { class: 'cmap__rel' }, RELATION[row.relation]), ' ', row.title),
      h('span', { class: 'cmap__change' }, row.change)),
    // Little room: a row that is done shows the tick alone, and one not started yet shows nothing.
    st.done ? done() : st.quiet ? h('span', { class: 'sr' }, st.text) : h('span', { class: 'crow__stat' }, st.text),
    h('span', { class: 'menu__go', html: ICON.go }));
}

/**
 * The map: one question, its answers, and under each the base or the topic it
 * leads to. A base is a tile; what builds on it hangs from the tile on one
 * line (the trunk), so the two bases are seen to carry the rest.
 */
export function courseMap() {
  const kids = [];
  let answer = null;
  let base = null; // { id, tile, hung }: the base the next rows may hang from
  const heading = (row) => {
    if (row.answer === answer) return null;
    answer = row.answer;
    const a = MAP_ANSWERS.find((x) => x.id === row.answer);
    return a ? h('p', { class: 'eyebrow cmap__answer' }, a.title) : null;
  };
  for (const row of MAP) {
    const head = heading(row);
    if (row.relation === 'base' && !row.under) {
      base = { id: row.id, tile: h('div', { class: 'cmap__base' }, mapRow(row)), hung: h('div', { class: 'cmap__hung' }) };
      kids.push(head, base.tile, base.hung);
    } else if (base && row.under === base.id) {
      // The other chapter of the same base joins its tile; anything else hangs from it.
      (row.relation === 'base' ? base.tile : base.hung).append(...[head, mapRow(row)].filter(Boolean));
    } else {
      base = null;
      kids.push(head, h('div', { class: 'cmap__alone' }, mapRow(row)));
    }
  }
  return h('section', { class: 'cmap', 'aria-label': 'How the chapters fit together' },
    h('h2', { class: 'h2 cmap__q' }, MAP_QUESTION),
    kids,
    basesDone() ? h('p', { class: 'cmap__ready' }, MAP_READY) : null);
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
    // Where the chapter sits on the map.
    CHAPTER_LINE[chapter.id] ? h('p', { class: 'mapline' }, CHAPTER_LINE[chapter.id]) : null,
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

/** The Chapters place: the map, every chapter with its standing, then practice that mixes them. */
export function chaptersPage(root) {
  const main = shell(root, { title: 'Chapters' });
  const current = currentChapter();
  fill(main,
    courseMap(),
    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'In the book’s order'),
      h('p', { class: 'hint' }, 'Each chapter is a short path: a lesson at the table, then its drill.'),
      h('nav', { class: 'menu', 'aria-label': 'Chapters' }, CHAPTERS.map((c) => chapterRow(c, { current: c === current, blurb: true })))),
    group('Mixed practice', null, [
      row({ route: 'play', title: PLAY_TITLE, text: PLAY_TEXT }),
    ]));
}
