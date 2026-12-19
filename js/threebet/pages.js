// 3-betting and 4-betting: the cheat sheet, the two drills and "Your misses".
import { h, fill } from '../dom.js';
import { shell } from '../components.js';
import { LESSONS, SPOTS, CHEAT_FIRST, CHEAT, TRICKS } from '../data/threebet.js';
import { cheatSheet, moreDetail, chartStudy } from '../feedback.js';
import { spotDrill, deckOf, pickSpots } from '../spotdrill.js';
import { topicProgress } from '../topicprogress.js';
import { threeBetSize, fourBetSize } from '../sizing.js';

import { TOPIC, STUDY_CHARTS, SEAT_CHARTS, GROUPS, WHICH_FILTERS, nextWhichSpot, statBySeat, describeAgainst } from './model.js';
import { LADDER_CARD } from '../data/cards.js';
import { dealAt, deckAt, rowsAt, labelAt } from '../players.js';

const study = { id: STUDY_CHARTS[0].id };
let whichFilter = 'ALL';
let group = 'ALL';

function ladder() {
  const rungs = [['1', 'Blinds'], ['2', 'Raise'], ['3', '3-bet'], ['4', '4-bet'], ['5', 'All-in']];
  return h('ol', { class: 'ladder', 'aria-label': 'The bets in order: blinds, raise, 3-bet, 4-bet, all-in' },
    rungs.map(([n, name], i) => h('li', null, h('i', { style: `height:${14 + i * 12}px` }), h('b', null, n), name)));
}

// What a read says, in the fixed words every chapter uses, with the book's
// name for the type of player in brackets.
const PLAYERS = {
  title: 'What a read says',
  rows: [
    ['Opens few hands', 'Only strong ones (Nit, TAG)'],
    ['Opens many hands', 'Weak ones too (LAG)'],
    ['Folds a lot', 'Gives up to a raise'],
    ['Calls a lot', 'Hates to fold (Rec)'],
    ['Raises a lot', 'Bluffs included (3-bettor)'],
    ['No read', 'You have seen nothing yet: play the default'],
  ],
};

/** The cheat sheet: sizes and value ranges first, the charts next, the rest below. */
export function learnThreeBet(root) {
  const main = shell(root, { title: 'Cheat sheet', back: 'ch-threebet', chip: true });
  // At your table, only the raisers who sit there (js/players.js). The K-Q-J ladder stays whole: it is remembered by its three rungs.
  const draw = () => {
    const n = dealAt('threebet').n;
    const first = n >= 6 ? CHEAT_FIRST : CHEAT_FIRST.map((b) => (b.rows && b !== LADDER_CARD ? { ...b, rows: rowsAt(b.rows, n) } : b));
    const charts = n >= 6 ? STUDY_CHARTS : STUDY_CHARTS.map((c) => ({ ...c, name: labelAt(c.name, n) })).filter((c) => c.name !== null);
    fill(main,
      cheatSheet(first),
      h('h2', { class: 'h2' }, 'The charts'),
      chartStudy(charts, study, draw),
      cheatSheet([...CHEAT, PLAYERS], TRICKS),
      h('section', { class: 'cheat__block' }, h('h2', { class: 'h2' }, 'Counting the bets'), ladder()),
      moreDetail(LESSONS));
  };
  draw();
}

/** "3-bet or not": the hand, the raiser's seat and a read. `params.filter` opens it on one kind of question. */
export function chartDrill(root, params = {}) {
  if (WHICH_FILTERS.some((f) => f.value === params.filter)) whichFilter = params.filter;
  return spotDrill(root, {
    title: '3-bet or not',
    log: 'threebet/charts',
    back: 'ch-threebet',
    topic: TOPIC,
    bucket: 'hands',
    total: 12,
    next: nextWhichSpot(() => whichFilter, dealAt('threebet').n),
    filter: {
      label: 'Kind of question',
      options: WHICH_FILTERS,
      get: () => whichFilter,
      set: (v) => { whichFilter = v; },
    },
  });
}

// A spot whose one right answer is a raise also asks for its size.
function dressed(spot) {
  if (spot.size || !spot.hero || spot.correct.length !== 1) return spot;
  if (spot.correct[0] === '3bet') return { ...spot, size: threeBetSize(spot) };
  if (spot.correct[0] === '4bet') return { ...spot, size: fourBetSize(spot) };
  return spot;
}

/**
 * "Read the table". `params.filter` opens it on one lesson's spots ('bet',
 * 'face' or 'four'); `params.only` deals just the spots named, for "Your misses".
 */
export function spotsDrill(root, params = {}) {
  if (GROUPS.some((g) => g.value === params.filter)) group = params.filter;
  const picked = params.only && params.only.length ? pickSpots(SPOTS, params.only) : SPOTS;
  const only = picked.length < SPOTS.length ? picked : null;
  const pool = () => {
    if (only) return only;
    const lessons = GROUPS.find((g) => g.value === group).lessons;
    return deckAt('threebet', lessons ? SPOTS.filter((s) => lessons.includes(s.lesson)) : SPOTS);
  };
  return spotDrill(root, {
    title: 'Read the table',
    log: 'threebet/spots',
    back: 'ch-threebet',
    topic: TOPIC,
    bucket: 'spots',
    total: () => Math.min(12, pool().length),
    banner: only ? `Only the ${only.length === 1 ? 'spot' : `${only.length} spots`} you missed.` : null,
    next: (round) => dressed(deckOf(pool(), TOPIC, 'spots')(round)),
    filter: only ? null : {
      label: 'Lesson',
      options: GROUPS.map(({ value, label }) => ({ value, label })),
      get: () => group,
      set: (v) => { group = v; },
    },
  });
}

export function progressThreeBet(root) {
  topicProgress(root, {
    back: 'ch-threebet',
    topic: TOPIC,
    name: '3-betting',
    buckets: ['hands', 'spots'],
    practice: { route: 'tb-spots' },
    // "3-bet or not" by the raiser's seat: every read counted together.
    charts: {
      list: SEAT_CHARTS,
      bucket: 'hands',
      statOf: (chart, hand) => statBySeat(chart.id, hand),
      describe: (chart, hand) => describeAgainst(chart.id, hand),
    },
    decks: GROUPS.filter((g) => g.lessons).map((g) => ({
      label: g.label,
      bucket: 'spots',
      spots: SPOTS.filter((s) => g.lessons.includes(s.lesson)),
    })),
  });
}
