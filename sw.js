// Offline support. The network is tried first, so a new version shows up as
// soon as it is published; the cache answers only when the network cannot.
const CACHE = 'learn-poker-v29';

// Fetched at install so the app works offline from the first visit.
// test/ranges.test.mjs fails if a file under js/, css/ or fonts/ is missing here.
// tools/ is not part of the app and is never listed.
const SHELL = [
  './',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'css/app.css',
  'fonts/barlow-400.woff2',
  'fonts/barlow-500.woff2',
  'fonts/barlow-600.woff2',
  'fonts/barlow-condensed-600.woff2',
  'fonts/barlow-condensed-700.woff2',
  'fonts/OFL-Barlow.txt',
  'fonts/OFL-Barlow-Condensed.txt',
  'js/app.js',
  'js/chapter.js',
  'js/chapters.js',
  'js/advise.js',
  'js/charts.js',
  'js/components.js',
  'js/deal.js',
  'js/dom.js',
  'js/drill.js',
  'js/feedback.js',
  'js/home.js',
  'js/install.js',
  'js/nav.js',
  'js/opponents.js',
  'js/play.js',
  'js/ranges.js',
  'js/sizing.js',
  'js/sources.js',
  'js/spotdrill.js',
  'js/store.js',
  'js/table.js',
  'js/players.js',
  'js/today.js',
  'js/topicprogress.js',
  'js/trend.js',
  'js/trends.js',
  'js/walkthrough.js',
  'js/blinds/model.js',
  'js/blinds/pages.js',
  'js/maths.js',
  'js/maths/pages.js',
  'js/flop.js',
  'js/flop/pages.js',
  'js/cbet.js',
  'js/cbet/pages.js',
  'js/coldcall/model.js',
  'js/coldcall/pages.js',
  'js/data/blinds.js',
  'js/data/maths.js',
  'js/data/flop.js',
  'js/data/cbet.js',
  'js/data/cards.js',
  'js/data/coldcall.js',
  'js/data/lessons.js',
  'js/data/lessons/blinds.js',
  'js/data/lessons/maths.js',
  'js/data/lessons/flop.js',
  'js/data/lessons/cbet.js',
  'js/data/lessons/coldcall.js',
  'js/data/lessons/limp.js',
  'js/data/lessons/open.js',
  'js/data/lessons/squeeze.js',
  'js/data/lessons/table.js',
  'js/data/lessons/threebet.js',
  'js/data/limpers.js',
  'js/data/map.js',
  'js/data/preflop-ranges.js',
  'js/data/squeeze.js',
  'js/data/threebet.js',
  'js/limp/model.js',
  'js/limp/pages.js',
  'js/preflop/edges.js',
  'js/preflop/learn.js',
  'js/preflop/model.js',
  'js/preflop/open.js',
  'js/preflop/paint.js',
  'js/preflop/parts.js',
  'js/preflop/progress.js',
  'js/squeeze/model.js',
  'js/squeeze/pages.js',
  'js/threebet/model.js',
  'js/threebet/pages.js',
  // Play a game: the pages, the game, the opponents and their tables (1.8 MB), and the two libraries.
  'js/game/advisor.js',
  'js/game/advisorview.js',
  'js/game/cards.js',
  'js/game/equity.js',
  'js/game/hand.js',
  'js/game/opp/data/alloc.js',
  'js/game/opp/data/calib.js',
  'js/game/opp/data/comp.js',
  'js/game/opp/data/preflop169.js',
  'js/game/opp/data/sizes.js',
  'js/game/opp/data/tables.js',
  'js/game/opp/data/texture.js',
  'js/game/opp/describe.js',
  'js/game/opp/policy.js',
  'js/game/opp/profile.js',
  'js/game/opp/strength.js',
  'js/game/opp/tracker.js',
  'js/game/pages.js',
  'js/game/results.js',
  'js/game/rng.js',
  'js/game/routes.js',
  'js/game/saved.js',
  'js/game/schedule.js',
  'js/game/session.js',
  'js/game/tablepage.js',
  'js/game/tableview.js',
  'js/game/winning.js',
  'js/game/vendor/holdem-core/LICENSE',
  'js/game/vendor/holdem-core/index.js',
  'js/game/vendor/README.md',
  'js/game/vendor/poker-engine/LICENSE',
  'js/game/vendor/poker-engine/cards.js',
  'js/game/vendor/poker-engine/deck.js',
  'js/game/vendor/poker-engine/engine.js',
  'js/game/vendor/poker-engine/errors.js',
  'js/game/vendor/poker-engine/evaluator.js',
  'js/game/vendor/poker-engine/index.js',
  'js/game/vendor/poker-engine/projections.js',
  'js/game/vendor/poker-engine/types.js',
  'js/game/view.js',
];

// How often one file is asked for before the install gives up.
const TRIES = 3;

// Every file must be in the new cache before it is used. A file that cannot be
// fetched is tried again; if one is still missing the install fails, the new
// cache is thrown away and the worker and cache already in place carry on, so
// a bad connection never leaves a cache with holes in it.
async function fillCache() {
  const cache = await caches.open(CACHE);
  const add = async (url) => {
    for (let n = 1; ; n++) {
      try {
        return await cache.add(new Request(url, { cache: 'reload' }));
      } catch (err) {
        if (n >= TRIES) throw err;
        await new Promise((done) => setTimeout(done, 400 * n));
      }
    }
  };
  try {
    // a few at a time, so a phone on a poor line is not asked for a hundred files at once
    for (let k = 0; k < SHELL.length; k += 8) await Promise.all(SHELL.slice(k, k + 8).map(add));
  } catch (err) {
    await caches.delete(CACHE);
    throw err;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(fillCache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
      return response;
    } catch (err) {
      const hit = (await cache.match(request)) || (request.mode === 'navigate' ? await cache.match('./') : null);
      if (hit) return hit;
      throw err;
    }
  })());
});
