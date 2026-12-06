// Poker maths: the cheat sheet, the four drills and the chapter's progress page.
import { h, fill } from '../dom.js';
import { shell } from '../components.js';
import { chapterOf } from '../chapters.js';
import { CHEAT, TRICKS, CHART } from '../data/maths.js';
import { cheatSheet } from '../feedback.js';
import { spotDrill } from '../spotdrill.js';
import { topicProgress } from '../topicprogress.js';
import {
  TOPIC, OUTS_FILTERS, CALL_FILTERS, nextPriceSpot, nextOutsSpot, nextChanceSpot, nextCallSpot, itemsOf,
} from '../maths.js';

const BACK = 'ch-maths';
// A drill's page carries the title it has on the chapter page: both read it from the chapter list.
const titleOf = (route) => chapterOf('maths').drills.find((d) => d.route === route).title;

/** The book's chart of exact chances, as it prints it. */
function chart() {
  const cell = (n) => `${n}%`;
  return h('section', { class: 'cheat__block' },
    h('h2', { class: 'h2' }, 'The exact chances (the book\'s chart)'),
    h('table', { class: 'pricetab pricetab--chart' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Outs'),
        ['Flop', 'Flop all-in', 'Turn'].map((name) => h('th', { scope: 'col' }, name)))),
      h('tbody', null, CHART.map(([outs, flop, flopAllIn, , turn]) => h('tr', null,
        h('th', { scope: 'row' }, String(outs)),
        [flop, flopAllIn, turn].map((n) => h('td', null, cell(n))))))),
    h('p', { class: 'hint' }, 'Flop: with more betting to come. The last row is as the book prints it.'));
}

export function learnMaths(root) {
  const main = shell(root, { title: 'Cheat sheet', back: BACK });
  const [steps, price, ...rest] = CHEAT;
  // The decision first, then each of its numbers, and the chart last: it is for looking up.
  fill(main,
    cheatSheet([steps, price]),
    h('p', { class: 'hint' }, price.note),
    cheatSheet(rest, TRICKS),
    chart());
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

export const priceDrill = (root) => drill(root, { route: 'm-price', bucket: 'price', next: (round) => nextPriceSpot(round) });
export const outsDrill = (root, params = {}) => drill(root, { route: 'm-outs', bucket: 'outs', next: nextOutsSpot, filters: OUTS_FILTERS, params });
export const chanceDrill = (root) => drill(root, { route: 'm-chance', bucket: 'chance', next: (round) => nextChanceSpot(round) });
export const callOrFoldDrill = (root, params = {}) => drill(root, { route: 'm-call', bucket: 'call', next: nextCallSpot, filters: CALL_FILTERS, params });

export function progressMaths(root) {
  topicProgress(root, {
    back: BACK,
    topic: TOPIC,
    name: 'poker maths',
    buckets: ['price', 'outs', 'chance', 'call'],
    decks: [
      { label: titleOf('m-price'), bucket: 'price', spots: itemsOf('price') },
      { label: titleOf('m-outs'), bucket: 'outs', spots: itemsOf('outs') },
      { label: titleOf('m-chance'), bucket: 'chance', spots: itemsOf('chance') },
      { label: titleOf('m-call'), bucket: 'call', spots: itemsOf('call') },
    ],
  });
}
