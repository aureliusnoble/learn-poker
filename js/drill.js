// What every question-and-answer drill shares: how items are weighted, how a
// round is scored, and the pieces of interface that report on it.
import { h, fill } from './dom.js';
import { ICON } from './components.js';
import { go } from './nav.js';

/** Correct answers in a row before an item counts as known. */
export const SOLID = 2;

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

/** `total` is a number, or a function when it depends on what is being asked. */
export function newRound(total) {
  return {
    i: 0, total: typeof total === 'function' ? total() : total, right: 0, streak: 0, best: 0, ms: 0, timed: 0,
    misses: [], recent: [], retry: [], retrying: false, t: Date.now(),
  };
}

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

export const roundOver = (round) => round.i >= round.total && !round.retry.length;

export function progressRow(round) {
  const shown = Math.min(round.i, round.total);
  return h('div', { class: 'progress' },
    h('div', { class: 'progress__track' },
      h('div', { class: 'progress__fill', style: `width:${(shown / round.total) * 100}%` })),
    h('span', { class: 'progress__count' }, `${shown} / ${round.total}`),
    round.retrying ? h('span', { class: 'progress__streak' }, 'Second try')
      : round.streak >= 3 ? h('span', { class: 'progress__streak' }, `${round.streak} in a row`) : null,
  );
}

/** Right or wrong, said with a mark and words, never colour alone. */
export function verdict(ok, text) {
  return h('p', { class: `verdict verdict--${ok ? 'good' : 'bad'}` },
    h('span', { class: 'verdict__icon', html: ok ? ICON.check : ICON.cross }),
    h('span', null, text));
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

/**
 * The end-of-round screen. `missRow(item, miss)` returns [heading nodes, explanation].
 * `next` is where to go from here: [{ route, title, text }], best first.
 */
export function roundSummary(main, round, { missRow, again, back, extra = null, note = null, next = [] }) {
  const good = round.right / round.total >= PASS;
  const pace = round.timed ? `${(round.ms / round.timed / 1000).toFixed(1)}s per decision` : '';
  const second = (m) => (m.fixed ? h('span', { class: 'pill pill--known' }, 'Right on the second try')
    : m.n > 1 ? h('span', { class: 'pill pill--missed' }, 'Missed twice') : null);
  fill(main,
    h('section', { class: 'result' },
      h('p', { class: 'eyebrow' }, 'Round complete'),
      h('p', { class: 'result__score' }, String(round.right), h('span', null, ` / ${round.total}`)),
      pace ? h('p', { class: 'result__line' }, pace) : null,
      // How this round compares with the answers before it, once there are enough to compare.
      note ? h('p', { class: 'result__note' }, note) : null),
    round.misses.length
      ? h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'Worth another look'),
        h('ul', { class: 'misses' }, round.misses.map((m) => {
          const [head, text] = missRow(m.item, m);
          return h('li', null, h('div', { class: 'misses__head' }, head, second(m)), h('p', { class: 'misses__rule' }, text));
        })))
      : h('p', { class: 'note' }, 'Nothing missed this round.'),
    extra,
    next.length
      ? h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'What next'),
        h('nav', { class: 'menu', 'aria-label': 'What next' }, next.map((n, i) => nextRow(n, good && i === 0))))
      : null,
    h('div', { class: 'actions' },
      h('a', { class: 'btn btn--quiet', href: `#${back}` }, 'Done'),
      h('button', { type: 'button', class: `btn ${good && next.length ? 'btn--quiet' : 'btn--primary'}`, onclick: again }, 'Another round')),
    h('a', { class: 'result__link', href: '#trends' }, 'Progress over time'),
  );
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
