// Post-flop basics: the cheat sheet, the six drills and the chapter's progress page.
// The drills all run on the board picture (js/table.js) through js/spotdrill.js.
import { h, fill, shuffle } from '../dom.js';
import { shell } from '../components.js';
import { chapterOf } from '../chapters.js';
import { CHEAT, TRICKS, HAND_TABLES, kindOf } from '../data/flop.js';
import { cheatSheet } from '../feedback.js';
import { spotDrill } from '../spotdrill.js';
import { topicProgress } from '../topicprogress.js';
import {
  TOPIC, TABLE_FILTERS, TEXTURE_FILTERS, HAND_FILTERS, signs, tableRound,
  nextTableSpot, nextTextureSpot, nextHandSpot, nextSizeSpot, nextBluffSpot, nextSprSpot, itemsOf, spotAt,
} from '../flop.js';

const BACK = 'ch-flop';
// A drill's page carries the title it has on the chapter page: both read it from the chapter list.
const titleOf = (route) => chapterOf('flop').drills.find((d) => d.route === route).title;

/** The book's two tables of the four kinds, as it prints them. */
function handTables() {
  return h('div', { class: 'cheat' }, HAND_TABLES.map((t) => h('section', { class: 'cheat__block' },
    h('h2', { class: 'h2' }, `The book's table: ${signs(t.flop)}`),
    h('dl', { class: 'cheat__rows' }, t.rows.map((r) => h('div', null,
      h('dt', null, kindOf(r.kind).term),
      h('dd', null, `${r.hands}. Wins ${r.share}% of the pot against the other three`)))))));
}

export function learnFlop(root) {
  const main = shell(root, { title: 'Cheat sheet', back: BACK });
  // The reads first, then each of their numbers; the book's two tables last: they are for looking up.
  fill(main, cheatSheet(CHEAT, TRICKS), handTables());
}

/**
 * One of the chapter's drills: a round of 12 (20 for a snap drill) on the board picture.
 * `total` may be a function of the filter (Read the table: 6 whole spots, or 12 single questions).
 */
function drill(root, { route, bucket, next, filters = null, params = {}, total = 12 }) {
  let filter = filters && filters.some((f) => f.value === params.filter) ? params.filter : 'ALL';
  return spotDrill(root, {
    title: titleOf(route),
    log: `${TOPIC}/${bucket}`,
    back: BACK,
    topic: TOPIC,
    bucket,
    total: typeof total === 'function' ? () => total(filter) : total,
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

export const tableDrill = (root, params = {}) => drill(root, { route: 'f-table', bucket: 'table', next: nextTableSpot, filters: TABLE_FILTERS, params, total: tableRound });
export const textureDrill = (root, params = {}) => drill(root, { route: 'f-texture', bucket: 'texture', next: nextTextureSpot, filters: TEXTURE_FILTERS, params, total: 20 });
export const handDrill = (root, params = {}) => drill(root, { route: 'f-hand', bucket: 'hand', next: nextHandSpot, filters: HAND_FILTERS, params });
export const sizeDrill = (root) => drill(root, { route: 'f-size', bucket: 'size', next: (round) => nextSizeSpot(round) });
export const bluffDrill = (root) => drill(root, { route: 'f-bluff', bucket: 'bluff', next: (round) => nextBluffSpot(round) });
export const sprDrill = (root) => drill(root, { route: 'f-spr', bucket: 'spr', next: (round) => nextSprSpot(round) });

/** The spots named in `params.only`, from any of the six drills, on fresh cards each time. */
export function missedDrill(root, params = {}) {
  const keys = (params.only || []).filter((key) => spotAt(key));
  if (!keys.length) return tableDrill(root);
  let queue = [];
  return spotDrill(root, {
    title: 'Spots you missed',
    back: 'f-progress',
    topic: TOPIC,
    bucket: 'table',
    total: 12,
    // Each answer is recorded where the spot's own drill records it.
    log: (spot) => [`${TOPIC}/${spot.bucket}`],
    next: () => {
      if (!queue.length) queue = shuffle(keys);
      return spotAt(queue.shift());
    },
  });
}

export function progressFlop(root) {
  topicProgress(root, {
    back: BACK,
    topic: TOPIC,
    name: 'post-flop basics',
    practice: { route: 'f-missed' },
    buckets: ['table', 'texture', 'hand', 'size', 'bluff', 'spr', 'facts'],
    decks: [
      { label: titleOf('f-table'), bucket: 'table', spots: itemsOf('table') },
      { label: titleOf('f-texture'), bucket: 'texture', spots: itemsOf('texture') },
      { label: titleOf('f-hand'), bucket: 'hand', spots: itemsOf('hand') },
      { label: titleOf('f-size'), bucket: 'size', spots: itemsOf('size') },
      { label: titleOf('f-bluff'), bucket: 'bluff', spots: itemsOf('bluff') },
      { label: titleOf('f-spr'), bucket: 'spr', spots: itemsOf('spr') },
    ],
  });
}
