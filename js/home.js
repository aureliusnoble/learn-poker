// Home: one screen with one main button, today's practice. Below it, the mixed
// table (Play hands), the next step of the chapter being learned, and the chapters with their true standing.
import { h, fill } from './dom.js';
import { shell, ICON } from './components.js';
import { today, dayStreak, storageMode, resetProgress } from './store.js';
import { CHAPTERS, chapterState, currentChapter, pathOf } from './chapters.js';
import { chapterRow } from './chapter.js';
import { plan, planWords, nextDue } from './today.js';
import { installCard } from './install.js';
import { chaptersReady, lessonDone } from './deal.js';
import { PLAY_TITLE, PLAY_TEXT } from './play.js';
import { current as gameInProgress } from './game/saved.js';

const STORAGE_NOTE = {
  account: 'Progress is saved to your account and follows you between devices.',
  browser: 'Progress is saved in this browser on this device.',
  none: 'This browser is blocking storage, so progress lasts only until you close the page.',
};

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** When the next review falls due, in words: 'tomorrow, 14 items'. */
function nextDueWords(next) {
  if (!next) return '';
  const when = next.inDays === 1 ? 'tomorrow' : `in ${next.inDays} days`;
  return `Next review: ${when}, ${plural(next.n, 'item')}.`;
}

// Lesson 1 starts the course. Below six, a learner past it can still have
// nothing that fits to practise: then there is no card, and Continue learning leads.
const firstLesson = () => pathOf(CHAPTERS[0])[0];
export const starting = (p) => p.kind === 'start' && !lessonDone(firstLesson().id);

/** The one card that says what to do now. */
function todayCard(p) {
  if (p.kind === 'start') {
    if (!starting(p)) return null;
    const first = firstLesson();
    return h('section', { class: 'hero' },
      h('p', { class: 'eyebrow' }, 'Start here'),
      h('h2', { class: 'hero__title' }, `Lesson 1: ${first.title}`),
      h('p', { class: 'hero__text' }, 'A few minutes at the table. Its questions then come back here each day, until you know them.'),
      h('a', { class: 'btn btn--primary btn--wide', href: `#${first.href}` }, 'Start the lesson'));
  }
  if (p.kind === 'done') {
    return h('section', { class: 'hero hero--rest' },
      h('p', { class: 'eyebrow' }, 'Today’s practice'),
      h('h2', { class: 'hero__title' }, 'Done for today'),
      h('p', { class: 'hero__text' }, `Nothing is due. ${nextDueWords(nextDue())}`.trim()),
      h('a', { class: 'btn btn--quiet btn--wide', href: '#today' }, `Practise anyway: ${plural(p.total, 'question')}`));
  }
  // New items are named by their chapter when they all come from one.
  const from = p.fresh && p.from ? ` from ${p.from.title}` : '';
  return h('section', { class: 'hero' },
    h('p', { class: 'eyebrow' }, 'Today’s practice'),
    h('h2', { class: 'hero__title' }, plural(p.total, 'question')),
    h('p', { class: 'hero__text' }, `${planWords(p)}${p.more ? '' : from}.`),
    h('a', { class: 'btn btn--primary btn--wide', href: '#today' }, 'Practise'));
}

/** The next step on the path of the chapter being learned. */
function continueRow(chapter) {
  const state = chapterState(chapter);
  const step = state.next;
  if (!step) return null;
  const at = state.steps.findIndex((s) => s.step === step) + 1;
  return h('a', { class: 'nextcard', href: `#${step.href}` },
    h('span', { class: 'menu__text' },
      h('span', { class: 'eyebrow' }, 'Continue learning'),
      h('span', { class: 'menu__title' }, `${step.kind === 'lesson' ? 'Lesson' : 'Drill'}: ${step.title}`),
      h('span', { class: 'menu__sub' }, `${chapter.title} · step ${at} of ${state.steps.length}`)),
    h('span', { class: 'menu__go', html: ICON.go }));
}

/** The second action: the mixed table, once a lesson with hands is done. */
function playRow() {
  if (!chaptersReady().length) return null;
  return h('a', { class: 'nextcard nextcard--play', href: '#play' },
    h('span', { class: 'menu__text' },
      h('span', { class: 'menu__title' }, PLAY_TITLE),
      h('span', { class: 'menu__sub' }, PLAY_TEXT)),
    h('span', { class: 'menu__go', html: ICON.go }));
}

/** A whole game against the computer's players, or the one already begun. */
function gameRow() {
  const kept = gameInProgress();
  return h('a', { class: 'nextcard nextcard--play', href: kept ? '#game-table' : '#game' },
    h('span', { class: 'menu__text' },
      h('span', { class: 'menu__title' }, 'Play a full game'),
      h('span', { class: 'menu__sub' }, kept
        ? (!kept.hand ? 'Game in progress' : kept.chips > 0 ? `Game in progress: hand ${kept.hand}, ${kept.chips.toLocaleString('en-US')} chips` : `Your game ended at hand ${kept.hand}: see how you finished`)
        : 'Every hand from the deal to the river, against computer players, until one has all the chips.')),
    h('span', { class: 'menu__go', html: ICON.go }));
}

export function home(root) {
  const main = shell(root, { title: 'Learn Poker', chip: true });
  main.classList.add('page--home');
  const day = today();
  const streak = dayStreak();
  const p = plan();
  const current = currentChapter();
  const lede = [
    day.n ? `${plural(day.n, 'answer')} today` : null,
    streak > 1 ? `${streak} days running` : null,
  ].filter(Boolean).join(' · ') || 'Poker, learned at the table.';

  fill(main,
    h('p', { class: 'lede home__top' }, h('span', null, lede), h('a', { class: 'home__about', href: '#about' }, 'About')),
    todayCard(p),
    playRow(),
    !starting(p) && current ? continueRow(current) : null,
    gameRow(),
    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Chapters'),
      h('nav', { class: 'menu menu--compact', 'aria-label': 'Chapters' }, CHAPTERS.map((c) => chapterRow(c, { current: c === current })))),
  );
}

/** About: where progress is kept, installing the app, and starting again. */
export function aboutPage(root) {
  const main = shell(root, { title: 'About', back: 'home' });
  let confirming = false;
  function draw() {
    fill(main,
      h('p', { class: 'lede' }, 'Learn Poker teaches pre-flop play, the maths of calling a bet after the flop, and the basics of play after the flop, from one book: short lessons at the table, then drills that bring each hand back until you know it.'),
      h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'How practice is timed'),
        h('p', { class: 'hint' }, 'A hand you get right comes back after 1 day, then 3, 7, 16 and 35. A miss sends it back to the next day. A hand is known once you have it right on two separate days.')),
      h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'Your progress'),
        h('p', { class: 'hint' }, STORAGE_NOTE[storageMode()])),
      installCard(),
      h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'The computer players'),
        h('p', { class: 'hint' }, 'The players in a full game were fitted to hands from the HandHQ collection (25NL and 50NL), taken from the phh-dataset of the University of Toronto Computer Poker Student Research Group, licensed CC BY 4.0.')),
      h('section', { class: 'block block--reset' },
        confirming
          ? h('div', { class: 'confirm' },
            h('p', null, 'Erase all lesson progress, in every chapter? Your past games are kept: they are deleted from the bottom of the Play a full game page.'),
            h('div', { class: 'actions' },
              h('button', { type: 'button', class: 'btn btn--quiet', onclick: () => { confirming = false; draw(); } }, 'Keep it'),
              h('button', { type: 'button', class: 'btn btn--danger', onclick: () => { resetProgress(); confirming = false; draw(); } }, 'Erase')))
          : h('button', { type: 'button', class: 'linkbtn', onclick: () => { confirming = true; draw(); } }, 'Reset all progress')));
  }
  draw();
}
