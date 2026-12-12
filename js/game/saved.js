// Where games are kept in this browser: the one in progress, the options, and
// the games finished. This is separate from the app's progress (store.js): it
// has its own keys, is not synced, and nothing here loads the game itself, so
// the home page can ask whether a game is waiting without paying for it.
//
//   learn-poker:games:v1        { options, setup, games: [line, ...] }   newest game first
//   learn-poker:game:current    the game in progress: { id, started, setup, names, hand, chips, save, adv }
//                               (here `adv` is the mistake card on screen: { hand, k })
//   learn-poker:game:<id>       a finished game in full: the line, the reveal and every hand
//
// A line is what the list of past games shows:
//   { id, date, players, preset, stack, hands, place, abandoned, chips, full, adv }
// `chips` is the result (what the hero ended with, less the starting stack),
// `full` whether the game can still be opened, `adv` the advisor's count of
// the hero's moves before the flop: [by the book, mistakes, either, no rule, guides].
// A line kept before the advisor has no `adv`; one that is not five whole
// numbers is dropped from the line, and the line stays. The last KEEP_FULL games are
// kept in full; older ones keep only their line. When the browser has no room
// left, the oldest full game is dropped and the write is tried again. The
// full games together are also held under KEEP_BYTES, so that the history of
// games can never take the room the lessons' progress needs.
//
// Everything read back is checked for its shape: what is stored may be from an
// older version of the app, or damaged, and must never stop a page drawing.

const LIST_KEY = 'learn-poker:games:v1';
const CURRENT_KEY = 'learn-poker:game:current';
const fullKey = (id) => `learn-poker:game:${id}`;

/** Games kept in full. */
export const KEEP_FULL = 20;
/** Lines kept of older games. */
export const KEEP_LINES = 200;
/** Room the games kept in full may take together, in characters as stored (about 1.5 MB). */
export const KEEP_BYTES = 1500000;

const DEFAULT_OPTIONS = { chance: false, cards: false, pace: 'auto', advisor: false };

// A browser that blocks storage still plays: everything is then kept for the visit only.
function memoryStore() {
  const kept = new Map();
  return { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: (k) => { kept.delete(k); } };
}
let store = null;
let blocked = false;
/** True when the browser keeps nothing: games then last for the visit only. */
export const storageBlocked = () => { storage(); return blocked; };
function storage() {
  if (store) return store;
  try {
    const real = globalThis.localStorage;
    real.setItem('learn-poker:probe', '1');
    real.removeItem('learn-poker:probe');
    store = real;
  } catch {
    store = memoryStore();
    blocked = true;
  }
  return store;
}
/** For the tests: keep games in `fake` ({ getItem, setItem, removeItem }) instead of the browser. */
export function useStorage(fake) { store = fake; blocked = false; }

function read(key) {
  try {
    return JSON.parse(storage().getItem(key));
  } catch {
    return null;
  }
}

const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isCount = (x) => Number.isFinite(x) && x >= 0;
const goodSetup = (s) => isObject(s) && [4, 5, 6].includes(s.players) && typeof s.preset === 'string'
  && isCount(s.stack) && s.stack > 0 && isCount(s.sb) && s.sb > 0 && isCount(s.bb) && s.bb > 0 && isCount(s.rise);
const goodAdv = (a) => Array.isArray(a) && a.length === 5 && a.every((x) => Number.isInteger(x) && x >= 0 && x <= 100000);
// A line as it is read back: the advisor's count is kept only when it is sound.
function cleanLine(g) {
  if (!('adv' in g) || goodAdv(g.adv)) return g;
  const { adv, ...rest } = g;
  return rest;
}
const goodLine = (g) => isObject(g) && typeof g.id === 'string' && isCount(g.date) && isCount(g.players) && typeof g.preset === 'string'
  && isCount(g.stack) && isCount(g.hands) && (g.place === null || isCount(g.place)) && Number.isFinite(g.chips);

function list() {
  const kept = read(LIST_KEY);
  const ok = isObject(kept);
  const options = { ...DEFAULT_OPTIONS };
  if (ok && isObject(kept.options)) {
    if (typeof kept.options.chance === 'boolean') options.chance = kept.options.chance;
    if (typeof kept.options.cards === 'boolean') options.cards = kept.options.cards;
    if (kept.options.pace === 'auto' || kept.options.pace === 'step') options.pace = kept.options.pace;
    if (typeof kept.options.advisor === 'boolean') options.advisor = kept.options.advisor;
  }
  return {
    options,
    setup: ok && goodSetup(kept.setup) ? kept.setup : null,
    games: ok && Array.isArray(kept.games) ? kept.games.filter(goodLine).map(cleanLine) : [],
  };
}

// A word for the page the app opens next: why a game was put away. Kept for the visit only.
let notice = '';
export function setNotice(text) { notice = text; }
export function takeNotice() { const text = notice; notice = ''; return text; }

// The oldest game still kept in full loses its hands (never `keep`). False when there is none to drop.
function dropOldest(all, keep) {
  for (let k = all.games.length - 1; k >= 0; k--) {
    const line = all.games[k];
    if (line.full && line.id !== keep) {
      line.full = false;
      storage().removeItem(fullKey(line.id));
      return true;
    }
  }
  return false;
}

// Writes, making room when the browser is full. False when it cannot be written at all.
function write(key, value, all, keep = null) {
  const text = JSON.stringify(value);
  for (;;) {
    try {
      storage().setItem(key, text);
      return true;
    } catch {
      if (!dropOldest(all, keep)) return false;
      // the list changed: it is written by the caller, or here when it is not the thing being written
      if (key !== LIST_KEY) { try { storage().setItem(LIST_KEY, JSON.stringify(all)); } catch { /* next round frees more */ } }
    }
  }
}

// ---- Options and the last set-up

/** { chance, cards, pace, advisor }: show my chance to win, show their cards, 'auto' or 'step', the advisor on or off. */
export const options = () => list().options;
export function setOption(name, value) {
  const all = list();
  all.options[name] = value;
  write(LIST_KEY, all, all);
}

/** The settings of the last game dealt, or null. */
export const lastSetup = () => list().setup;
export function saveSetup(setup) {
  const all = list();
  all.setup = setup;
  write(LIST_KEY, all, all);
}

// ---- The game in progress

/** The game in progress, or null. */
export function current() {
  const game = read(CURRENT_KEY);
  const ok = isObject(game) && typeof game.id === 'string' && goodSetup(game.setup) && isObject(game.names)
    && isObject(game.save) && isCount(game.hand) && isCount(game.chips);
  return ok ? game : null;
}
/** Keeps the game in progress. False when the browser would not take it. */
export function saveCurrent(game) {
  return write(CURRENT_KEY, game, list());
}
export function clearCurrent() {
  storage().removeItem(CURRENT_KEY);
}

// ---- Games finished

/** Every past game's line, newest first. */
export const games = () => list().games;

/** A finished game in full, { ...line, names, setup, opponents, records }, or null when only its line is left. */
export function fullGame(id) {
  const game = read(fullKey(id));
  const ok = goodLine(game) && isObject(game.names) && Array.isArray(game.opponents) && game.opponents.every((o) => isObject(o) && typeof o.description === 'string')
    && Array.isArray(game.records) && game.records.every((r) => isObject(r) && isCount(r.hand) && Array.isArray(r.players) && Array.isArray(r.holes) && Array.isArray(r.net));
  return ok ? cleanLine(game) : null;
}

/**
 * Files a finished (or abandoned) game: `line` for the list, `rest` the
 * reveal and the hands. Older games beyond KEEP_FULL lose their hands.
 */
export function fileGame(line, rest) {
  const all = list();
  all.games = [{ ...line, full: true }, ...all.games.filter((g) => g.id !== line.id)];
  all.games.forEach((g, k) => {
    if (k >= KEEP_FULL && g.full) { g.full = false; storage().removeItem(fullKey(g.id)); }
  });
  all.games.length = Math.min(all.games.length, KEEP_LINES);
  if (!write(fullKey(line.id), { ...line, full: true, ...rest }, all, line.id)) all.games[0].full = false;
  // by size as well: the oldest full games go until the rest fit
  const size = () => all.games.reduce((sum, g) => sum + (g.full ? (storage().getItem(fullKey(g.id)) || '').length : 0), 0);
  while (size() > KEEP_BYTES && dropOldest(all, line.id)) { /* the next oldest */ }
  if (size() > KEEP_BYTES && all.games[0].full) { all.games[0].full = false; storage().removeItem(fullKey(line.id)); }
  write(LIST_KEY, all, all);
}

/** Deletes every past game, lines and hands. The game in progress, the options and the last set-up stay. */
export function deleteGames() {
  const all = list();
  for (const g of all.games) storage().removeItem(fullKey(g.id));
  all.games = [];
  write(LIST_KEY, all, all);
}
