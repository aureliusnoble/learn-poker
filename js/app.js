// Entry point: maps the hash to a page and keeps progress in sync.
import { connectSync } from './store.js';
import { takeParams, watchHistory } from './nav.js';
import { home } from './home.js';
import { learnOpen } from './preflop/learn.js';
import { openDrill, weakDrill } from './preflop/open.js';
import { edgesDrill } from './preflop/edges.js';
import { paintDrill } from './preflop/paint.js';
import { progressOpen } from './preflop/progress.js';
import { learnThreeBet, chartDrill, spotsDrill, progressThreeBet } from './threebet/pages.js';
import { learnCall, callDrill, callSpots, setTool, setDrill, progressCall } from './coldcall/pages.js';
import { simulator, simReport, seatDrill, sizeDrill, factsDrill } from './play.js';
import { trendsPage } from './trends.js';
import { CHAPTERS } from './chapters.js';
import { chapterPage } from './chapter.js';
import { walkthrough } from './walkthrough.js';
import { learnLimp, limpDrill, limpSpots, progressLimp } from './limp/pages.js';
import { learnSqueeze, squeezeDrill, squeezeSpots, squeezeTool, progressSqueeze } from './squeeze/pages.js';
import { learnBlinds, stealDrill, defendDrill, blindSums, blindSpots, progressBlinds } from './blinds/pages.js';

const ROUTES = {
  home,
  play: simulator,
  report: simReport,
  trends: trendsPage,
  seats: seatDrill,
  sizes: sizeDrill(),
  facts: factsDrill(),
  'open-learn': learnOpen,
  'open-drill': openDrill,
  'open-weak': weakDrill,
  'open-edges': edgesDrill,
  'open-paint': paintDrill('blank'),
  'open-layers': paintDrill('layers'),
  'open-progress': progressOpen,
  'tb-learn': learnThreeBet,
  'tb-charts': chartDrill,
  'tb-spots': spotsDrill,
  'tb-progress': progressThreeBet,
  'call-learn': learnCall,
  'call-drill': callDrill,
  'call-spots': callSpots,
  'call-tool': setTool,
  'call-sets': setDrill,
  'call-progress': progressCall,
  'limp-learn': learnLimp,
  'limp-drill': limpDrill,
  'limp-spots': limpSpots,
  'limp-progress': progressLimp,
  'sq-learn': learnSqueeze,
  'sq-drill': squeezeDrill,
  'sq-spots': squeezeSpots,
  'sq-tool': squeezeTool,
  'sq-progress': progressSqueeze,
  'bl-learn': learnBlinds,
  'bl-steal': stealDrill,
  'bl-defend': defendDrill,
  'bl-sums': blindSums,
  'bl-spots': blindSpots,
  'bl-progress': progressBlinds,
};

// Each chapter has a page of its own, each of its lessons a walkthrough, and
// its own cut of the memory drills.
const SIZE_KINDS = { threebet: ['3bet', '3bet', '4bet'], limp: ['iso'] };
for (const chapter of CHAPTERS) {
  ROUTES[chapter.route] = chapterPage(chapter);
  chapter.lessons.forEach((lesson, i) => {
    const after = chapter.lessons[i + 1] || null;
    ROUTES[lesson.route] = (root, params) => walkthrough(root, lesson, { back: chapter.route, route: lesson.route, step: params.step || 1, after });
  });
  for (const drill of chapter.drills) {
    if (drill.route === `facts-${chapter.id}`) ROUTES[drill.route] = factsDrill({ set: chapter.id, back: chapter.route });
    if (drill.route === `sizes-${chapter.id}`) ROUTES[drill.route] = sizeDrill({ kinds: SIZE_KINDS[chapter.id], back: chapter.route, log: drill.log });
  }
}

// Pages that only report progress, so they can be redrawn when synced progress arrives.
const PASSIVE = new Set(['home', ...CHAPTERS.map((c) => c.route), 'report', 'trends', 'open-progress', 'tb-progress', 'call-progress', 'limp-progress', 'sq-progress', 'bl-progress']);

const root = document.getElementById('app');
let current = 'home';
let cleanup = null;

function render() {
  if (typeof cleanup === 'function') cleanup();
  const name = location.hash.replace(/^#/, '');
  const params = takeParams();
  // A lesson's steps are its own address with a number on the end.
  const step = name.match(/^(learn-.+)-(\d+)$/);
  if (step && ROUTES[step[1]]) {
    current = step[1];
    params.step = Number(step[2]);
  } else {
    current = ROUTES[name] ? name : 'home';
  }
  cleanup = ROUTES[current](root, params) || null;
  window.scrollTo(0, 0);
}

watchHistory();
window.addEventListener('hashchange', render);
render();

connectSync().then((replaced) => {
  if (replaced ? PASSIVE.has(current) : current === 'home') render();
});

// Offline support, where the page is served as an installable app.
if ('serviceWorker' in navigator && document.querySelector('link[rel="manifest"]')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
