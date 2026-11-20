// Home: what to do next, the chapters in order, then practice across them.
import { h, fill } from './dom.js';
import { shell, ICON } from './components.js';
import { today, dayStreak, storageMode, logOf } from './store.js';
import { momentum, trendWord, asPct } from './trend.js';
import { CHAPTERS } from './chapters.js';
import { chapterState, standing } from './chapter.js';
import { installCard } from './install.js';

const STORAGE_NOTE = {
  account: 'Progress is saved to your account and follows you between devices.',
  browser: 'Progress is saved in this browser on this device.',
  none: 'This browser is blocking storage, so progress lasts only until you close the page.',
};

function link({ route, title, text, stat }) {
  return h('a', { class: 'menu__item', href: `#${route}` },
    h('span', { class: 'menu__text' },
      h('span', { class: 'menu__title' }, title),
      h('span', { class: 'menu__sub' }, text)),
    stat ? h('span', { class: 'menu__stat' }, stat) : null,
    h('span', { class: 'menu__go', html: ICON.go }));
}

export function home(root) {
  const main = shell(root, { title: 'Learn Poker' });
  const day = today();
  const streak = dayStreak();
  const lede = day.n
    ? `${day.n} ${day.n === 1 ? 'answer' : 'answers'} today${streak > 1 ? ` · ${streak} days running` : ''}`
    : streak > 0 ? `${streak} ${streak === 1 ? 'day' : 'days'} running. Keep it going today.`
    : 'Pre-flop poker, learned at the table.';

  const sim = momentum(logOf('sim/all'));
  const overall = trendWord(momentum(logOf('all')).delta);
  // The chapter to carry on with: the first one with something still to do.
  const states = CHAPTERS.map(chapterState);
  const at = states.findIndex((s) => s.next);
  const current = at < 0 ? null : CHAPTERS[at];
  const next = at < 0 ? null : states[at].next;
  const begun = states.some((s) => s.started);

  fill(main,
    h('p', { class: 'lede' }, lede),

    // One card says what to do now.
    current
      ? h('section', { class: 'hero' },
        h('p', { class: 'eyebrow' }, begun ? 'Carry on' : 'Start here'),
        h('h2', { class: 'hero__title' }, `${current.number}. ${current.title}`),
        h('p', { class: 'hero__text' }, next.kind === 'lesson' ? `Lesson: ${next.title}. ${next.blurb}` : `Drill: ${next.title}. ${next.text}.`),
        h('a', { class: 'btn btn--primary btn--wide', href: `#${next.route}` }, next.kind === 'lesson' ? 'Open the lesson' : 'Practise'))
      : h('section', { class: 'hero' },
        h('p', { class: 'eyebrow' }, 'All seven chapters done'),
        h('h2', { class: 'hero__title' }, 'Pre-flop simulator'),
        h('p', { class: 'hero__text' }, 'Keep them sharp: hands from every chapter at one table.'),
        h('a', { class: 'btn btn--primary btn--wide', href: '#play' }, 'Play')),

    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Chapters'),
      h('p', { class: 'hint' }, 'Each one has lessons at the table, then drills. They build on each other, so work from the top.'),
      h('nav', { class: 'menu', 'aria-label': 'Chapters' }, CHAPTERS.map((c, i) =>
        h('a', { class: c === current ? 'menu__item menu__item--main' : 'menu__item', href: `#${c.route}` },
          h('span', { class: 'menu__num' }, String(c.number)),
          h('span', { class: 'menu__text' },
            h('span', { class: 'menu__title' }, c.title),
            h('span', { class: 'menu__sub' }, c.blurb)),
          h('span', { class: 'menu__stat' }, standing(c)),
          states[i].started && !states[i].next
            ? h('span', { class: 'menu__done' }, h('span', { html: ICON.check }), h('span', { class: 'sr' }, 'Done'))
            : null,
          h('span', { class: 'menu__go', html: ICON.go }))))),

    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Mixed practice'),
      h('p', { class: 'hint' }, 'For once you have a few chapters behind you.'),
      h('nav', { class: 'menu', 'aria-label': 'Mixed practice' },
        link({ route: 'play', title: 'Pre-flop simulator', text: 'Whole hands from the chapters you have learned, marked against the book', stat: sim.now == null ? '' : asPct(sim.now) }),
        link({ route: 'sizes', title: 'Size the raise', text: 'Raises over limpers, 3-bets and 4-bets' }),
        link({ route: 'facts', title: 'Quick facts', text: 'The numbers and rules to know by heart' }))),

    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'How you are doing'),
      h('nav', { class: 'menu', 'aria-label': 'How you are doing' },
        link({ route: 'trends', title: 'Progress over time', text: 'Your score on each exercise, round by round', stat: overall ? overall.text : '' }),
        link({ route: 'report', title: 'Simulator report', text: 'Where you leave the book: by situation, seat and kind of mistake' }))),

    installCard(),
    h('p', { class: 'footnote' }, STORAGE_NOTE[storageMode()]),
  );
}
