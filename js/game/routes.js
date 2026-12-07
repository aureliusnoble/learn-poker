// The game's pages, for the router (app.js). Nothing of the game is loaded
// until one of them is opened: each route here draws a waiting frame, loads
// the pages (and with them the game), then hands the screen over.
import { h } from '../dom.js';
import { shell } from '../components.js';

let pages = null;
// A failed load is not kept: the next try asks again.
const load = () => pages || (pages = import('./pages.js').catch((err) => { pages = null; throw err; }));

const lazy = (name, title, back) => (root, params) => {
  let left = false;
  let cleanup = null;
  const main = shell(root, { title, back });
  const open = () => {
    main.replaceChildren(h('p', { class: 'hint' }, 'One moment…'));
    load().then((m) => {
      if (!left) cleanup = m[name](root, params) || null;
    }, () => {
      if (left) return;
      main.replaceChildren(
        h('p', { class: 'note', role: 'alert' }, 'The game could not be loaded. Check your connection.'),
        h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn btn--primary', onclick: open }, 'Try again')));
    });
  };
  open();
  return () => {
    left = true;
    if (typeof cleanup === 'function') cleanup();
  };
};

/** Route name -> page, as app.js keeps them. */
export const GAME_ROUTES = {
  game: lazy('setupPage', 'Play a full game', 'home'),
  'game-table': lazy('tablePage', 'Play a full game', 'game'),
  'game-over': lazy('overPage', 'Game over', 'game'),
  'game-hand': lazy('handPage', 'Hand review', 'game'),
};

/** Which of them show the bottom bar, and under which place. */
export const GAME_PLACE = { game: 'home', 'game-over': 'home' };
