// A chapter's own page: learn it, practise it, look it up. The page always
// marks one thing as next, so there is never a question of where to go.
import { h, fill } from './dom.js';
import { shell, ICON } from './components.js';
import { stat, logOf } from './store.js';
import { momentum, asPct } from './trend.js';
import { PASS } from './drill.js';
import { CHAPTERS } from './chapters.js';

export const lessonDone = (lesson) => !!stat('guide', 'done', lesson.id);

const passed = (m) => m.now != null && m.now >= PASS;

/**
 * Where a chapter stands. Its lessons come first, then its drills in order: a
 * drill is passed at 80% over the last 25 answers. `next` is the first thing
 * not yet done, or null when the chapter is complete.
 */
export function chapterState(chapter) {
  const core = chapter.drills.filter((d) => !d.extra);
  const scores = core.map((d) => momentum(logOf(d.log)));
  const done = chapter.lessons.filter(lessonDone).length;
  const known = scores.map((m) => m.now).filter((x) => x != null);
  const lesson = chapter.lessons.find((l) => !lessonDone(l));
  const drill = core.find((d, i) => !passed(scores[i]));
  return {
    done,
    lessons: chapter.lessons.length,
    average: known.length ? known.reduce((a, b) => a + b, 0) / known.length : null,
    started: done > 0 || scores.some((m) => m.nNow > 0),
    next: lesson ? { kind: 'lesson', ...lesson } : drill ? { kind: 'drill', ...drill } : null,
  };
}

/** The state in a few words, for the list of chapters. */
export function standing(chapter) {
  const st = chapterState(chapter);
  if (!st.started) return '';
  if (st.next && st.next.kind === 'lesson') return `Lesson ${st.done + 1} of ${st.lessons}`;
  if (st.next) return st.average == null ? 'Practise next' : `Practising · ${asPct(st.average)}`;
  return `Done · ${asPct(st.average)}`;
}

const tick = () => h('span', { class: 'menu__done' }, h('span', { html: ICON.check }), h('span', { class: 'sr' }, 'Done'));

function row({ route, title, text, lead = null, right = null, done = false, next = false }) {
  return h('a', { class: next ? 'menu__item menu__item--main' : 'menu__item', href: `#${route}` },
    lead,
    h('span', { class: 'menu__text' },
      h('span', { class: 'menu__title' }, title, next ? h('span', { class: 'pill pill--next' }, 'Next') : null),
      h('span', { class: 'menu__sub' }, text)),
    right ? h('span', { class: 'menu__stat' }, right) : null,
    done ? tick() : null,
    h('span', { class: 'menu__go', html: ICON.go }));
}

function group(title, hint, rows) {
  return h('section', { class: 'block' },
    h('h2', { class: 'h2' }, title),
    hint ? h('p', { class: 'hint' }, hint) : null,
    h('nav', { class: 'menu', 'aria-label': title }, rows));
}

export const chapterPage = (chapter) => (root) => {
  const main = shell(root, { title: chapter.title, back: 'home' });
  const state = chapterState(chapter);
  const isNext = (x) => !!state.next && state.next.route === x.route;
  const after = CHAPTERS[chapter.number];

  const lesson = (l, i) => row({
    route: l.route,
    title: l.title,
    text: l.blurb,
    lead: h('span', { class: 'menu__num' }, String(i + 1)),
    right: lessonDone(l) ? null : `${l.steps.length} steps`,
    done: lessonDone(l),
    next: isNext(l),
  });
  const drill = (d) => {
    const m = momentum(logOf(d.log));
    return row({
      ...d,
      right: m.now != null ? asPct(m.now) : m.nNow ? `${m.nNow} answered` : 'New',
      done: passed(m),
      next: isNext(d),
    });
  };

  fill(main,
    h('p', { class: 'lede' }, chapter.blurb),
    state.next ? null
      : h('section', { class: 'note note--done' },
        h('p', null, h('strong', null, 'Chapter complete. '), 'Every drill is at 80% or better.'),
        after ? h('a', { class: 'btn btn--primary btn--wide', href: `#${after.route}` }, `Next chapter: ${after.title}`)
          : h('a', { class: 'btn btn--primary btn--wide', href: '#play' }, 'Play the simulator')),
    group('Learn', 'See it happen at the table, one step at a time.', chapter.lessons.map(lesson)),
    group('Practise', 'Work down the list. A drill is ticked once your last 25 answers are 80% right.',
      chapter.drills.map(drill)),
    chapter.sheet || chapter.tools || chapter.progress
      ? group('Look it up', null, [
        chapter.sheet ? row({ route: chapter.sheet.route, title: 'Cheat sheet', text: chapter.sheet.text }) : null,
        ...(chapter.tools || []).map(row),
        chapter.progress ? row({ route: chapter.progress, title: 'Your misses', text: 'The hands and spots you get wrong, and a way to practise them' }) : null,
      ])
      : null,
    state.next && after ? h('a', { class: 'linkbtn', href: `#${after.route}` }, `Next chapter: ${after.title}`) : null);
};
