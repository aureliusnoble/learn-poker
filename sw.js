// Offline support. The network is tried first, so a new version shows up as
// soon as it is published; the cache answers only when the network cannot.
const CACHE = 'learn-poker-v18';

// Fetched at install so the app works offline from the first visit.
// test/ranges.test.mjs fails if a file under js/ or css/ is missing here.
const SHELL = [
  './',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'css/app.css',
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
  'js/today.js',
  'js/topicprogress.js',
  'js/trend.js',
  'js/trends.js',
  'js/walkthrough.js',
  'js/blinds/model.js',
  'js/blinds/pages.js',
  'js/maths.js',
  'js/maths/pages.js',
  'js/coldcall/model.js',
  'js/coldcall/pages.js',
  'js/data/blinds.js',
  'js/data/maths.js',
  'js/data/cards.js',
  'js/data/coldcall.js',
  'js/data/lessons.js',
  'js/data/lessons/blinds.js',
  'js/data/lessons/maths.js',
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
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url)))));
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
  const ours = url.origin === self.location.origin;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!ours && !font) return;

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
