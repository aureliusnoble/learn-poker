// Progress: one page. How each chapter is going, the kinds of mistake made
// lately in any drill, the hands missed most with one button to practise them,
// and the latest hands at the mixed table (Play hands).
import { h, fill } from './dom.js';
import { shell, handTag, ICON } from './components.js';
import { logOf, leakCounts, practiceSpan, dayStreak } from './store.js';
import { LEAKS } from './drill.js';
import { CHAPTERS, chapterState } from './chapters.js';
import { momentum, trendWord, asPct, recent, TICK_SHARE } from './trend.js';
import { dueCount, missedMost } from './today.js';
import { KINDS } from './sources.js';
import { PLAY_TITLE, PLAY_TEXT } from './play.js';
import { awayTitle } from './players.js';

/** Answers, and days they were given on, before a trend is put into words. */
export const TREND_ANSWERS = 50;
export const TREND_DAYS = 2;
/** Days of mistakes the leak list looks back over. */
const LEAK_DAYS = 14;

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Up, down or level on the answers before: only once there is enough behind it to mean something. */
export function trendLine(span = practiceSpan(), m = momentum(logOf('all'))) {
  if (span.answers < TREND_ANSWERS || span.days < TREND_DAYS || m.now == null) return null;
  const word = trendWord(m.delta);
  const tail = !word ? '' : word.dir === 'level' ? ` Level with the ${m.nBefore} before.` : ` ${word.text} on the ${m.nBefore} before.`;
  return `Last ${m.nNow} answers: ${asPct(m.now)} right.${tail}`;
}

/** Where each chapter's detail lives. */
export const detailRoute = (chapter) => chapter.progress || `${chapter.id}-progress`;

/** A chapter's line on the Progress page. A chapter with no path at your table says so (js/players.js). */
export const chapterSub = (st, due) => (st.off ? awayTitle()
  : !st.started ? 'Not started'
    : st.score == null ? `${plural(st.lessonsDone, 'lesson')} read, no drill played yet`
      : `${due ? `${due} to review` : st.complete ? 'Every step ticked' : `${st.steps.filter((s) => s.state.done).length} of ${st.steps.length} steps ticked`}`);

function chapterBar(chapter) {
  const st = chapterState(chapter);
  const due = dueCount(chapter.id);
  const v = st.score == null ? 0 : st.score;
  const sub = chapterSub(st, due);
  return h('li', null,
    h('a', { class: 'cbar', href: `#${detailRoute(chapter)}` },
      h('span', { class: 'cbar__name' }, h('span', { class: 'cbar__num' }, String(chapter.number)), chapter.title),
      h('span', { class: 'cbar__pct' }, st.score == null ? '–' : asPct(st.score)),
      h('span', { class: 'cbar__track', role: 'img', 'aria-label': st.score == null ? 'No answers yet' : `${asPct(v)} right lately. The pass mark is ${asPct(TICK_SHARE)}.` },
        h('span', { class: `cbar__fill${v >= TICK_SHARE ? ' is-pass' : ''}`, style: `width:${(v * 100).toFixed(1)}%` }),
        h('span', { class: 'cbar__mark', style: `left:${TICK_SHARE * 100}%` })),
      h('span', { class: 'cbar__sub' }, sub),
      h('span', { class: 'menu__go', html: ICON.go })));
}

/** Play hands on the Progress page: the latest hands by kind, and the way in. */
function playBlock() {
  const rows = KINDS.map((k) => ({ k, r: recent(logOf(`sim/${k.id}`)) })).filter((x) => x.r.n > 0);
  return h('section', { class: 'block' },
    h('h2', { class: 'h2' }, PLAY_TITLE),
    h('p', { class: 'hint' }, rows.length ? 'Your latest hands at the mixed table, by kind of hand.' : `${PLAY_TEXT}.`),
    rows.length
      ? h('ul', { class: 'kinds', 'aria-label': 'By kind of hand' }, rows.map(({ k, r }) => h('li', { class: 'kinds__row' },
        h('span', { class: 'kinds__name' }, k.name),
        h('span', { class: 'kinds__bar', 'aria-hidden': 'true' }, h('i', { style: `width:${(r.right / r.n) * 100}%` })),
        h('span', { class: 'kinds__score' }, `${Math.round(r.right)} of ${r.n}`))))
      : null,
    h('a', { class: 'btn btn--quiet btn--wide', href: '#play' }, PLAY_TITLE));
}

export function progressPage(root) {
  const main = shell(root, { title: 'Progress' });
  const span = practiceSpan();
  const streak = dayStreak();
  const leaks = Object.entries(leakCounts(LEAK_DAYS)).filter(([id]) => LEAKS[id]).sort((a, b) => b[1] - a[1]);
  const missed = missedMost(6);
  const trend = trendLine(span);

  fill(main,
    h('p', { class: 'lede' }, span.answers
      ? `${plural(span.answers, 'answer')} over ${plural(span.days, 'day')}${streak > 1 ? ` · ${streak} days running` : ''}`
      : 'Nothing recorded yet. Answer a few questions and this page fills in.'),
    trend ? h('p', { class: 'note' }, trend) : null,

    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'By chapter'),
      h('p', { class: 'hint' }, `Share right in each chapter's latest answers. The line marks ${asPct(TICK_SHARE)}, the pass mark. Tap a chapter for its detail.`),
      h('ul', { class: 'cbars' }, CHAPTERS.map(chapterBar))),

    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Your leaks'),
      leaks.length
        ? [
          h('p', { class: 'hint' }, `The kinds of mistake you made in the last ${LEAK_DAYS} days, in any drill.`),
          h('ul', { class: 'leaks' }, leaks.slice(0, 4).map(([id, n]) => h('li', null,
            h('span', { class: 'leaks__name' }, LEAKS[id].name, h('span', { class: 'pill pill--missed' }, plural(n, 'time'))),
            h('span', { class: 'leaks__tip' }, LEAKS[id].tip)))),
        ]
        : h('p', { class: 'hint' }, 'Each mistake at the table is named here: too loose, too tight, too passive, overplayed, wrong size.')),

    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Hands you miss most'),
      missed.length
        ? [
          h('ul', { class: 'weak' }, missed.map((m) => h('li', null,
            h('span', { class: 'weak__hand' }, m.hand ? handTag(m.hand) : null, m.text ? h('span', { class: m.hand ? 'tag' : 'weak__q' }, m.text) : null),
            h('span', { class: 'weak__count' }, `missed ${m.missed} of ${m.item.n}`),
            h('span', { class: 'weak__rule' }, [m.chapter ? m.chapter.title : '', m.drill ? m.drill.title : ''].filter(Boolean).join(' · '))))),
          h('a', { class: 'btn btn--primary btn--wide', href: '#today/misses' }, missed.length === 1 ? 'Practise this one' : 'Practise these'),
        ]
        : h('p', { class: 'hint' }, 'A hand you miss is listed here until you have it right on two separate days.')),

    playBlock(),

    h('a', { class: 'linkbtn', href: '#about' }, 'About, install and reset'),
  );
}
