// Entry point: maps the hash to a page and keeps progress in sync.
import { connectSync, setLogContext } from './store.js';
import { takeParams, watchHistory, parseAddress, onFilter } from './nav.js';
import { setFrame } from './components.js';
import { home, aboutPage } from './home.js';
import { todayPage } from './today.js';
import { topicProgress } from './topicprogress.js';
import { learnOpen } from './preflop/learn.js';
import { openDrill, weakDrill } from './preflop/open.js';
import { edgesDrill } from './preflop/edges.js';
import { paintDrill } from './preflop/paint.js';
import { progressOpen } from './preflop/progress.js';
import { learnThreeBet, chartDrill, spotsDrill, progressThreeBet } from './threebet/pages.js';
import { learnCall, callDrill, callSpots, setTool, setDrill, progressCall } from './coldcall/pages.js';
import { simulator, seatDrill, sizeDrill, factsDrill } from './play.js';
import { progressPage, detailRoute } from './trends.js';
import { CHAPTERS, afterLesson } from './chapters.js';
import { chapterPage, chaptersPage } from './chapter.js';
import { walkthrough } from './walkthrough.js';
import { learnLimp, limpDrill, limpSpots, progressLimp } from './limp/pages.js';
import { learnSqueeze, squeezeDrill, squeezeSpots, squeezeTool, progressSqueeze } from './squeeze/pages.js';
import { learnBlinds, stealDrill, defendDrill, blindSums, blindSpots, progressBlinds } from './blinds/pages.js';
import { GAME_ROUTES, GAME_PLACE } from './game/routes.js';
import { learnMaths, priceDrill, outsDrill, chanceDrill, callOrFoldDrill, missedDrill, progressMaths } from './maths/pages.js';
import * as flop from './flop/pages.js';
import * as cbet from './cbet/pages.js';

const ROUTES = {
  home,
  today: todayPage,
  chapters: chaptersPage,
  progress: progressPage,
  about: aboutPage,
  play: simulator,
  // The simulator report and the trends list are part of Progress now: old links still land somewhere.
  report: progressPage,
  trends: progressPage,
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
  'm-learn': learnMaths,
  'm-price': priceDrill,
  'm-outs': outsDrill,
  'm-chance': chanceDrill,
  'm-call': callOrFoldDrill,
  'm-missed': missedDrill,
  'm-progress': progressMaths,
  'f-learn': flop.learnFlop,
  'f-texture': flop.textureDrill,
  'f-hand': flop.handDrill,
  'f-three': flop.threeDrill,
  'f-river': flop.riverDrill,
  'f-commit': flop.commitDrill,
  'f-bluff': flop.foldDrill,
  'f-missed': flop.missedDrill,
  'f-progress': flop.progressFlop,
  'c-bet': cbet.betDrill,
  'c-hand': cbet.handDrill,
  'c-missed': cbet.missedDrill,
  'c-progress': cbet.progressCbet,
  // A game against the computer's players: loaded when first opened (js/game/routes.js).
  ...GAME_ROUTES,
};

// Each chapter has a page of its own, each of its lessons a walkthrough, and
// its own cut of the memory drills.
const SIZE_KINDS = { threebet: ['3bet', '3bet', '4bet'], limp: ['iso'] };
// Which place of the bottom bar a page belongs to. Pages not listed (lessons,
// drills, today's practice) are rounds: the bar is hidden while they are open.
const PLACE = { home: 'home', about: 'home', chapters: 'chapters', progress: 'progress', report: 'progress', trends: 'progress', ...GAME_PLACE };
// The history id of each drill, so one opened on a filter keeps that filter's own history.
const DRILL_LOG = {};
for (const chapter of CHAPTERS) {
  ROUTES[chapter.route] = chapterPage(chapter);
  PLACE[chapter.route] = 'chapters';
  if (chapter.sheet) PLACE[chapter.sheet.route] = 'chapters';
  for (const tool of chapter.tools || []) PLACE[tool.route] = 'chapters';
  // A chapter with no detail page of its own gets the general one.
  if (!chapter.progress) ROUTES[detailRoute(chapter)] = (root) => topicProgress(root, { topic: chapter.id, name: chapter.title.toLowerCase(), buckets: ['seats'] });
  PLACE[detailRoute(chapter)] = 'progress';
  for (const lesson of chapter.lessons) {
    // The last step's button leads to what follows the lesson on the chapter's path, when that is a drill.
    ROUTES[lesson.route] = (root, params) => {
      const after = afterLesson(chapter, lesson);
      const next = after && after.kind === 'drill' ? { route: after.route, label: after.title } : null;
      return walkthrough(root, lesson, { back: chapter.route, route: lesson.route, step: params.step || 1, next });
    };
  }
  for (const drill of chapter.drills) {
    DRILL_LOG[drill.route] = drill.log;
    if (drill.route === `facts-${chapter.id}`) ROUTES[drill.route] = factsDrill({ set: chapter.id, back: chapter.route });
    if (drill.route === `sizes-${chapter.id}`) ROUTES[drill.route] = sizeDrill({ kinds: SIZE_KINDS[chapter.id], back: chapter.route, log: drill.log });
  }
}

// Pages that only report progress, so they can be redrawn when synced progress arrives.
const PASSIVE = new Set(Object.keys(PLACE).filter((route) => !GAME_PLACE[route] && (PLACE[route] !== 'chapters' || route.startsWith('ch-') || route === 'chapters')));

const root = document.getElementById('app');
let current = 'home';
let cleanup = null;

// The old address of a drill that has moved: the address is put right, and the page opens.
// Post-flop basics was rebuilt: a drill that is gone leads to the one that took its place.
// An address with a filter ('f-hand/river') is looked up whole first, then by its route.
const MOVED = { 'f-facts': 'facts-flop', 'f-table': 'f-three', 'f-size': 'f-three', 'f-spr': 'f-commit', 'f-hand/river': 'f-river' };
// Its drills no longer have filters: one left in an old address is dropped.
const NO_FILTER = new Set(['f-texture', 'f-hand', 'f-bluff']);

function render() {
  if (typeof cleanup === 'function') cleanup();
  const was = parseAddress(location.hash);
  const moved = (was.filter != null && MOVED[`${was.route}/${was.filter}`]) || MOVED[was.route]
    || (was.filter != null && NO_FILTER.has(was.route) ? was.route : null);
  if (moved) history.replaceState(history.state, '', `#${moved}`);
  const { route: name, filter } = parseAddress(location.hash);
  const params = takeParams();
  // The filter in the address is the one that survives a reload.
  if (filter != null) params.filter = filter;
  // A lesson's steps are its own address with a number on the end.
  const step = name.match(/^(learn-.+)-(\d+)$/);
  if (step && ROUTES[step[1]]) {
    current = step[1];
    params.step = Number(step[2]);
  } else {
    current = ROUTES[name] ? name : 'home';
  }
  setFrame({ bar: !!PLACE[current], tab: PLACE[current] || 'home' });
  if (DRILL_LOG[current]) {
    // A drill opened with no filter is opened on everything, whatever it was last left on.
    if (params.filter == null && !params.only) params.filter = 'ALL';
    setLogContext({ log: DRILL_LOG[current], filter: params.filter });
  } else {
    setLogContext(null);
  }
  cleanup = ROUTES[current](root, params) || null;
  window.scrollTo(0, 0);
}

watchHistory();
// A filter changed inside a drill: its answers go to that filter's history from now on.
onFilter((filter) => { if (DRILL_LOG[current]) setLogContext({ log: DRILL_LOG[current], filter }); });
window.addEventListener('hashchange', render);
render();

connectSync().then((replaced) => {
  if (replaced ? PASSIVE.has(current) : current === 'home') render();
});

// Offline support, where the page is served as an installable app.
if ('serviceWorker' in navigator && document.querySelector('link[rel="manifest"]')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
