// The blinds: the cheat sheet, the four drills and "Your misses".
import { h, fill } from '../dom.js';
import { shell } from '../components.js';
import { chapterOf } from '../chapters.js';
import { SPOTS, CHEAT, PRICE_TABLE, TRICKS } from '../data/blinds.js';
import { cheatSheet, chartStudy } from '../feedback.js';
import { spotDrill, deckOf, pickSpots } from '../spotdrill.js';
import { topicProgress } from '../topicprogress.js';
import { stat } from '../store.js';
import { bb } from '../table.js';
import { SIZES_CARD } from '../data/cards.js';
import { dealAt, deckAt, labelAt } from '../players.js';
import { SB_RAISE_GAP } from '../data/map.js';
import {
  TOPIC, STEAL_CHARTS, DEFEND_CHARTS, SUM_KINDS, nextStealSpot, nextDefendSpot, dressed, stealStat,
} from './model.js';

const BACK = 'ch-blinds';
// A drill's page carries the title it has on the chapter page: both read it from the chapter list.
const titleOf = (route) => chapterOf('blinds').drills.find((d) => d.route === route).title;

// Every chart of the chapter, in the order the chapter teaches them.
const SEAT = { CO: 'cutoff', BTN: 'button', SB: 'small blind', BB: 'big blind' };
const CHARTS = [
  ...STEAL_CHARTS.map((c) => ({ ...c, id: `s-${c.id}`, seat: c.id, kind: 'steal', name: `${c.id} steal` })),
  ...DEFEND_CHARTS.map((c) => ({ ...c, id: `d-${c.id}`, seat: c.id, kind: 'defend', name: `${c.id} defend` })),
];
const study = { id: 's-BTN' };

/** The price each blind is offered: a row per seat, a column per raise size. */
function priceTable() {
  return h('section', { class: 'cheat__block' },
    h('h2', { class: 'h2' }, PRICE_TABLE.title),
    h('table', { class: 'pricetab' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Their raise'),
        PRICE_TABLE.sizes.map((size) => h('th', { scope: 'col' }, bb(size))))),
      h('tbody', null, PRICE_TABLE.rows.map(([seat, prices]) => h('tr', null,
        h('th', { scope: 'row' }, seat),
        prices.map((price) => h('td', null, price)))))));
}

export function learnBlinds(root) {
  const main = shell(root, { title: 'Cheat sheet', back: BACK, chip: true });
  // The rule used most comes first, and the charts straight after it.
  // At your table, only the charts of the seats there (js/players.js).
  const draw = () => {
    const n = dealAt('blinds').n;
    const charts = n >= 6 ? CHARTS : CHARTS.filter((c) => labelAt(c.name, n) !== null);
    fill(main,
      cheatSheet([CHEAT.stealing]),
      h('p', { class: 'hint' }, CHEAT.stealing.note),
      chartStudy(charts, study, draw),
      // The one spot the book gives no chart for at three players.
      n === 3 ? h('p', { class: 'note' }, SB_RAISE_GAP) : null,
      cheatSheet([CHEAT.defending, CHEAT.sums]),
      priceTable(),
      cheatSheet([SIZES_CARD], TRICKS));
  };
  draw();
}

/** What the steal drill can be narrowed to: the first lesson's hands, or everything. */
const STEAL_FILTERS = [
  { value: 'ALL', label: 'Every seat' },
  { value: 'who', label: 'On the button', banner: 'From lesson 1: you are on the button. Do the blinds fold a lot, or call a lot, or is there no read?' },
];
let stealFilter = 'ALL';

/** Random steals. `params.filter` opens it on what the first lesson taught. */
export function stealDrill(root, params = {}) {
  stealFilter = STEAL_FILTERS.some((f) => f.value === params.filter) ? params.filter : 'ALL';
  return spotDrill(root, {
    title: titleOf('bl-steal'),
    log: 'blinds/steal',
    back: BACK,
    topic: TOPIC,
    bucket: 'steal',
    total: 12,
    get banner() { return STEAL_FILTERS.find((f) => f.value === stealFilter).banner || null; },
    filter: {
      label: 'What to practise',
      options: STEAL_FILTERS.map(({ value, label }) => ({ value, label })),
      get: () => stealFilter,
      set: (v) => { stealFilter = v; },
    },
    next: (round) => nextStealSpot(round, dealAt('blinds').n, stealFilter),
  });
}

export function defendDrill(root) {
  return spotDrill(root, {
    title: titleOf('bl-defend'),
    log: 'blinds/defend',
    back: BACK,
    topic: TOPIC,
    bucket: 'defend',
    total: 12,
    next: (round) => nextDefendSpot(round, dealAt('blinds').n),
  });
}

const SUM_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'steal', label: 'Steal sums' },
  { value: 'call', label: 'Price of a call' },
];
let sumFilter = 'ALL';

/** The arithmetic alone. A lesson opens it on its own half: `params.filter` is 'steal' or 'call'. */
export function blindSums(root, params = {}) {
  sumFilter = SUM_FILTERS.some((f) => f.value === params.filter) ? params.filter : 'ALL';
  // Every kind of sum comes up once before any comes up again.
  const decks = Object.fromEntries(SUM_FILTERS.map(({ value }) =>
    [value, deckOf(SUM_KINDS.filter((k) => value === 'ALL' || k.group === value), TOPIC, 'sums')]));
  return spotDrill(root, {
    title: titleOf('bl-sums'),
    log: 'blinds/sums',
    back: BACK,
    topic: TOPIC,
    bucket: 'sums',
    total: 12,
    filter: { label: 'Which sums', options: SUM_FILTERS, get: () => sumFilter, set: (v) => { sumFilter = v; } },
    next: (round) => decks[sumFilter](round).make(),
  });
}

/**
 * The written hands and questions. Opened from "Your misses" with
 * `params.only`, it deals just those, sums included.
 */
export function blindSpots(root, params = {}) {
  const all = [...SPOTS, ...SUM_KINDS];
  const some = pickSpots(all, params.only);
  const missed = some.length < all.length;
  const list = missed ? some : deckAt('blinds', SPOTS);
  const deck = deckOf(list, TOPIC, 'spots');
  return spotDrill(root, {
    title: titleOf('bl-spots'),
    log: (spot) => [spot.bucket === 'sums' ? 'blinds/sums' : 'blinds/spots'],
    back: BACK,
    topic: TOPIC,
    bucket: 'spots',
    total: Math.min(12, list.length),
    banner: !missed ? null : list.length === 1 ? 'The one you missed.' : `The ${list.length} you missed.`,
    next: (round) => {
      const spot = deck(round);
      return spot.make ? spot.make() : dressed(spot);
    },
  });
}

const STEAL_PLAY = {
  value: 'Raise against anyone: it wants a call.',
  merged: 'Raise by default: it hopes the blinds fold.',
  bluff: 'An optional steal: raise only when you know the blinds fold a lot.',
};
const DEFEND_PLAY = { value3bet: '3-bet', gap: 'Call' };

export function progressBlinds(root) {
  topicProgress(root, {
    back: BACK,
    topic: TOPIC,
    name: 'the blinds',
    buckets: ['steal', 'defend', 'sums', 'spots'],
    // One map over both range drills: three stealing seats, two defending ones.
    charts: {
      list: CHARTS,
      bucket: 'steal',
      statOf: (chart, hand) => (chart.kind === 'steal' ? stealStat(chart.seat, hand) : stat(TOPIC, 'defend', `${chart.seat}:${hand}`)),
      describe: (chart, hand) => {
        const cat = chart.categoryOf(hand);
        if (chart.kind === 'steal') return `From the ${SEAT[chart.seat]}. ${STEAL_PLAY[cat] || 'Fold.'}`;
        return `${DEFEND_PLAY[cat] || 'Fold'} from the ${SEAT[chart.seat]} against a late raise.`;
      },
    },
    decks: [
      { label: titleOf('bl-sums'), bucket: 'sums', spots: SUM_KINDS },
      { label: titleOf('bl-spots'), bucket: 'spots', spots: SPOTS },
    ],
    practice: { route: 'bl-spots' },
  });
}
