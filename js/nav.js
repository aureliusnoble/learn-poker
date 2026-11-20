// Routes are plain hash names (#open-drill). Anything more than the name
// travels in memory, for the one page load that follows.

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

export function go(route, params = null) {
  pending = params;
  if (here() === route) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else if (stepsBack(route)) history.go(-stepsBack(route));
  else location.hash = route;
}

export function takeParams() {
  const p = pending || {};
  pending = null;
  return p;
}

function settle() {
  const at = visited.lastIndexOf(here());
  if (at >= 0) visited.length = at + 1;
  else visited.push(here());
}

export function watchHistory() {
  settle();
  window.addEventListener('hashchange', settle);
  document.addEventListener('click', (e) => {
    const link = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    const back = stepsBack(link.getAttribute('href').slice(1) || 'home');
    if (!back) return;
    e.preventDefault();
    history.go(-back);
  });
}
