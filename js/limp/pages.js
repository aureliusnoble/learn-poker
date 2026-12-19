// Raising limpers and limping behind: the cheat sheet, the drills and the misses.
import { h, fill } from '../dom.js';
import { shell } from '../components.js';
import { LESSONS, SPOTS, CHEAT, TRICKS } from '../data/limpers.js';
import { cheatSheet, moreDetail, chartStudy } from '../feedback.js';
import { spotDrill, deckOf, pickSpots } from '../spotdrill.js';
import { topicProgress } from '../topicprogress.js';
import { TOPIC, TITLES, THEMES, STUDY_CHARTS, LIMP_CHART, tierRule, nextLimpSpot, dressed } from './model.js';
import { dealAt, deckAt } from '../players.js';

const study = { id: STUDY_CHARTS[0].id };

/** The cheat sheet: sizes and hands first, then the chart, then what the table changes. */
export function learnLimp(root) {
  const main = shell(root, { title: 'Cheat sheet', back: 'ch-limp', chip: true });
  const draw = () => fill(main,
    cheatSheet(CHEAT.slice(0, 2)),
    h('h2', { class: 'h2' }, 'The charts'),
    chartStudy(STUDY_CHARTS, study, draw),
    cheatSheet(CHEAT.slice(2), TRICKS),
    moreDetail(LESSONS));
  draw();
}

/** A round is 12: each hand needs the table read, and each raise is sized. */
const ROUND = 12;
let theme = 'ALL';

/** Random tables. `params.filter` opens it on what one lesson taught. */
export function limpDrill(root, params = {}) {
  theme = THEMES.some((t) => t.value === params.filter) ? params.filter : 'ALL';
  return spotDrill(root, {
    title: TITLES.drill,
    log: 'limp/drill',
    back: 'ch-limp',
    topic: TOPIC,
    bucket: 'hands',
    total: ROUND,
    // Says what the chosen set holds, above its first question.
    get banner() { return THEMES.find((t) => t.value === theme).banner || null; },
    filter: {
      label: 'What to practise',
      options: THEMES.map(({ value, label }) => ({ value, label })),
      get: () => theme,
      set: (v) => { theme = v; },
    },
    next: (round) => nextLimpSpot(round, theme, dealAt('limp').n),
  });
}

/** The written spots, each once before any repeats. `params.only` deals just the keys named. */
export function limpSpots(root, params = {}) {
  const spots = params.only && params.only.length ? pickSpots(SPOTS, params.only) : deckAt('limp', SPOTS);
  const deck = deckOf(spots, TOPIC, 'spots');
  return spotDrill(root, {
    title: TITLES.spots,
    log: 'limp/spots',
    back: 'ch-limp',
    topic: TOPIC,
    bucket: 'spots',
    total: Math.min(ROUND, spots.length),
    next: (round) => dressed(deck(round)),
  });
}

export function progressLimp(root) {
  topicProgress(root, {
    back: 'ch-limp',
    topic: TOPIC,
    name: 'limpers',
    buckets: ['hands', 'spots'],
    charts: {
      list: [LIMP_CHART],
      bucket: 'hands',
      describe: (chart, hand) => tierRule(hand),
    },
    decks: [{ label: TITLES.spots, bucket: 'spots', spots: SPOTS }],
    practice: { route: 'limp-spots' },
  });
}
