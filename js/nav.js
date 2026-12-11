// Routes are plain hash names (#open-drill). A drill opened on one filter
// carries it in the address (#open-drill/UTG), so a reload or the back button
// keeps it. Anything more travels in memory, for the one page load that follows.

let pending = null;

// The pages visited since the app opened, in order. A link to one of them goes
// back to it in the browser's history instead of adding a new entry on top, so
// "up" and the phone's back button agree about where you have been.
const visited = [];
const here = () => location.hash.replace(/^#/, '') || 'home';

/** How many steps back in history a route is, or 0 when it is not behind us. */
const stepsBack = (route) => {
  const at = visited.lastIndexOf(route);
  return at < 0 || at === visited.length - 1 ? 0 : visited.length - 1 - at;
};

/** A route with its filter: 'open-drill/UTG'. No filter, or 'ALL', is the route alone. */
export const address = (route, filter = null) =>
  (filter != null && filter !== '' && filter !== 'ALL' && typeof filter !== 'object' ? `${route}/${encodeURIComponent(filter)}` : route);

/** Splits what follows the # into the route and the filter it carries, if any. */
export function parseAddress(hash) {
  const [route, ...rest] = String(hash || '').replace(/^#/, '').split('/');
  let filter = null;
  if (rest.length) {
    try {
      filter = decodeURIComponent(rest.join('/'));
    } catch {
      filter = rest.join('/');
    }
  }
  return { route, filter: filter || null };
}

export function go(route, params = null) {
  // A filter goes into the address; the route may already carry one.
  const to = params && params.filter != null && !route.includes('/') ? address(route, params.filter) : route;
  pending = params;
  catchUp();
  if (here() === to) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else if (stepsBack(to)) history.go(-stepsBack(to));
  else location.hash = to;
}

let filterHeard = null;
/** Registers the one listener told when a drill's filter changes while it is open. */
export function onFilter(fn) {
  filterHeard = fn;
}

/**
 * A drill calls this when its filter is changed while it is open. The address
 * takes the new filter without loading the page again, so a reload, the round
 * kept for it and its history all follow the filter on screen.
 */
export function noteFilter(filter) {
  if (typeof location === 'undefined') return;
  const { route } = parseAddress(location.hash);
  const to = address(route, filter);
  if (to !== here()) {
    history.replaceState(history.state, '', `#${to}`);
    if (visited.length) visited[visited.length - 1] = to;
  }
  if (filterHeard) filterHeard(filter == null || filter === '' ? 'ALL' : filter);
}

export function takeParams() {
  const p = pending || {};
  pending = null;
  return p;
}

// Each history entry this page load has seen carries its place
// ({ lp: [load, place] } in its state), so an entry the browser added without
// telling the page is noticed: the same address opened a second time makes a
// second entry and no hashchange. Without the mark the count of steps back
// would be one short and land on the copy.
// The place counts on from the mark the page was loaded on, so after a reload
// the marks left by the earlier load still say which entries lie behind.
const LOAD = Math.random().toString(36).slice(2);
let base = 0; // the place of the first page in `visited`
function mark() {
  try {
    history.replaceState({ ...(history.state || {}), lp: [LOAD, base + visited.length - 1] }, '');
  } catch { /* a page that may not touch its history still works, as before */ }
}
/** Where the entry we are on sits in `visited`, or -1 when it has not been seen in this page load. */
function seenAt() {
  const lp = typeof history !== 'undefined' && history.state && history.state.lp;
  return Array.isArray(lp) && lp[0] === LOAD && visited[lp[1] - base] === here() ? lp[1] - base : -1;
}
/** Takes note of an entry added behind the page's back: it is a new page on top. */
function catchUp() {
  if (!visited.length || seenAt() >= 0) return;
  visited.push(here());
  mark();
}

function settle() {
  const known = seenAt();
  if (known >= 0) {
    visited.length = known + 1;
    return;
  }
  // An entry marked by an earlier page load (the page was reloaded since) is not
  // put on top unless its place is the next one: after the back button it lies
  // behind everything seen since, and the list starts again from it.
  const lp = history.state && history.state.lp;
  if (Array.isArray(lp) && lp[0] !== LOAD && lp[1] !== base + visited.length) {
    visited.length = 0;
    [, base] = lp;
  }
  const at = visited.lastIndexOf(here());
  if (at >= 0) visited.length = at + 1;
  else visited.push(here());
  mark();
}

export function watchHistory() {
  settle();
  window.addEventListener('hashchange', settle);
  document.addEventListener('click', (e) => {
    const link = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    catchUp();
    const back = stepsBack(link.getAttribute('href').slice(1) || 'home');
    if (!back) return;
    e.preventDefault();
    history.go(-back);
  });
}
