// Poker maths: the cheat sheet, the four drills and the chapter's progress page.
import { h, fill, shuffle } from '../dom.js';
import { shell } from '../components.js';
import { chapterOf } from '../chapters.js';
import { CHEAT, TRICKS, CHART, BACKGROUND } from '../data/maths.js';
import { cheatSheet } from '../feedback.js';
import { spotDrill } from '../spotdrill.js';
import { topicProgress } from '../topicprogress.js';
import { players } from '../players.js';
import {
  TOPIC, OUTS_FILTERS, CALL_FILTERS, nextPriceSpot, nextOutsSpot, nextChanceSpot, nextCallSpot, itemsOf, spotAt,
} from '../maths.js';

const BACK = 'ch-maths';
// A drill's page carries the title it has on the chapter page: both read it from the chapter list.
const titleOf = (route) => chapterOf('maths').drills.find((d) => d.route === route).title;

// The book's own column headers, in its order.
const CHART_HEADS = ['# of outs', '% flop not all\u2011in', '% flop all\u2011in', 'Flop all\u2011in odds', '% turn', 'Turn odds'];
const LAST = CHART[CHART.length - 1];

/** The book's chart of exact chances, all six columns as it prints them. */
function chart() {
  const cell = (n, i) => (i === 2 || i === 4 ? String(n) : `${n}%`);
  return h('section', { class: 'cheat__block' },
    h('h2', { class: 'h2' }, 'The exact chances (the book\'s chart)'),
    h('table', { class: 'pricetab pricetab--chart' },
      h('thead', null, h('tr', null, CHART_HEADS.map((name) => h('th', { scope: 'col' }, name)))),
      h('tbody', null, CHART.map(([outs, ...rest]) => h('tr', null,
        h('th', { scope: 'row' }, String(outs)),
        rest.map((n, i) => h('td', null, cell(n, i))))))),
    h('p', { class: 'hint' }, 'Odds: 7:1 means seven misses for each hit, which is 1 in 8.'),
    h('p', { class: 'hint' }, `The last row is as the book prints it: with ${LAST[0]} outs it gives ${LAST[1]}% on the flop and ${LAST[4]}% on the turn, where every other row has the two the same.`));
}

export function learnMaths(root) {
  const main = shell(root, { title: 'Cheat sheet', back: BACK, chip: true });
  // The decision first, then each of its numbers; the chart and the background last: they are for looking up.
  fill(main, cheatSheet(CHEAT, TRICKS), chart(), cheatSheet([BACKGROUND]));
}

/** One of the chapter's drills: a round of 12 on the board picture. */
function drill(root, { route, bucket, next, filters = null, params = {} }) {
  let filter = filters && filters.some((f) => f.value === params.filter) ? params.filter : 'ALL';
  return spotDrill(root, {
    title: titleOf(route),
    log: `${TOPIC}/${bucket}`,
    back: BACK,
    topic: TOPIC,
    bucket,
    total: 12,
    banner: () => (filters ? filters.find((f) => f.value === filter).banner || null : null),
    filter: filters ? {
      label: 'What to practise',
      options: filters.map(({ value, label }) => ({ value, label })),
      get: () => filter,
      set: (v) => { filter = v; },
    } : null,
    next: (round) => next(round, filter),
  });
}

export const priceDrill = (root) => drill(root, { route: 'm-price', bucket: 'price', next: (round) => nextPriceSpot(round, players()) });
export const outsDrill = (root, params = {}) => drill(root, { route: 'm-outs', bucket: 'outs', next: nextOutsSpot, filters: OUTS_FILTERS, params });
export const chanceDrill = (root) => drill(root, { route: 'm-chance', bucket: 'chance', next: (round) => nextChanceSpot(round) });
export const callOrFoldDrill = (root, params = {}) => drill(root, { route: 'm-call', bucket: 'call', next: (round, filter) => nextCallSpot(round, filter, players()), filters: CALL_FILTERS, params });

/** The spots named in `params.only`, from any of the four drills, on fresh cards each time. */
export function missedDrill(root, params = {}) {
  const keys = (params.only || []).filter((key) => spotAt(key));
  if (!keys.length) return callOrFoldDrill(root);
  let queue = [];
  return spotDrill(root, {
    title: 'Spots you missed',
    back: 'm-progress',
    topic: TOPIC,
    bucket: 'call',
    total: 12,
    // Each answer is recorded where the spot's own drill records it.
    log: (spot) => [`${TOPIC}/${spot.bucket}`],
    next: () => {
      if (!queue.length) queue = shuffle(keys);
      return spotAt(queue.shift());
    },
  });
}

export function progressMaths(root) {
  topicProgress(root, {
    back: BACK,
    topic: TOPIC,
    name: 'poker maths',
    practice: { route: 'm-missed' },
    buckets: ['price', 'outs', 'chance', 'call'],
    decks: [
      { label: titleOf('m-price'), bucket: 'price', spots: itemsOf('price') },
      { label: titleOf('m-outs'), bucket: 'outs', spots: itemsOf('outs') },
      { label: titleOf('m-chance'), bucket: 'chance', spots: itemsOf('chance') },
      { label: titleOf('m-call'), bucket: 'call', spots: itemsOf('call') },
    ],
  });
}
