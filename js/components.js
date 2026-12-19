// Shared interface pieces: the page frame, the 13x13 chart, playing cards, the seat strip.
import { h, pct } from './dom.js';
import { handAt, POS, RANKS, rowOf, rowHands } from './ranges.js';
import { CHAPTERS } from './chapters.js';
import { players, setPlayers, COUNTS, SEATS_AT, SHEET_LINES } from './players.js';
import { tableLine } from './data/map.js';

export const ICON = {
  back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  go: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  cross: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/></svg>',
};

const SUIT_NAME = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
const SUIT_SHAPE = {
  s: '<path d="M12 2.5C12 2.5 21.5 9 21.5 14.6C21.5 17.2 19.5 19 17.1 19C15.6 19 14.2 18.3 13.3 17.2C13.5 19.2 14.2 20.6 15.5 21.5L8.5 21.5C9.8 20.6 10.5 19.2 10.7 17.2C9.8 18.3 8.4 19 6.9 19C4.5 19 2.5 17.2 2.5 14.6C2.5 9 12 2.5 12 2.5Z"/>',
  h: '<path d="M12 21.3C12 21.3 2.5 14.5 2.5 8.3C2.5 5.3 4.9 3 7.7 3C9.5 3 11.1 3.9 12 5.4C12.9 3.9 14.5 3 16.3 3C19.1 3 21.5 5.3 21.5 8.3C21.5 14.500 12 21.3 12 21.3Z"/>',
  d: '<path d="M12 2L20 12L12 22L4 12Z"/>',
  c: '<circle cx="12" cy="7.300" r="4.4"/><circle cx="6.800" cy="14" r="4.4"/><circle cx="17.2" cy="14" r="4.4"/><circle cx="12" cy="12.4" r="2.800"/><path d="M10.700 13C10.700 17.5 10 20.2 8.400 21.5L15.600 21.5C14 20.2 13.300 17.500 13.300 13Z"/>',
};
const suitSvg = (suit) =>
  `<svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="${SUIT_NAME[suit]}">${SUIT_SHAPE[suit]}</svg>`;

// ---- The page frame and the bottom bar

// The three places of the app. The bar that leads to them shows on every
// screen except inside a lesson or a drill round.
const TABS = [
  { id: 'home', route: 'home', label: 'Practise', icon: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.500" y="6" width="11" height="15" rx="2" transform="rotate(-8 9 13.500)"/><rect x="10" y="4" width="11" height="15" rx="2" transform="rotate(8 15.500 11.500)"/></svg>' },
  { id: 'chapters', route: 'chapters', label: 'Path', icon: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h1M9 6h11M4 12h1M9 12h11M4 18h1M9 18h11"/></svg>' },
  { id: 'progress', route: 'progress', label: 'Progress', icon: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20v-6M12 20V5M19 20v-10"/></svg>' },
];

// Set by the router for each page: whether the bar shows, and which place the page belongs to.
let frameContext = { bar: true, tab: 'home' };
export function setFrame(ctx) {
  frameContext = { bar: true, tab: 'home', ...ctx };
}

function tabBar(active) {
  return h('nav', { class: 'tabbar', 'aria-label': 'Main' },
    h('div', { class: 'tabbar__in' },
      TABS.map((t) => h('a', {
        class: t.id === active ? 'tabbar__tab is-on' : 'tabbar__tab',
        href: `#${t.route}`,
        'aria-current': t.id === active ? 'page' : null,
      }, h('span', { class: 'tabbar__icon', html: t.icon }), h('span', null, t.label)))));
}

/**
 * Lays out the page frame and returns the <main> to fill. `back` is a route name.
 * A page that goes back to a chapter carries that chapter's name above its
 * title, so it is always clear where you are. `bar` says whether the bottom
 * bar shows: left out, the router's choice for the page stands.
 */
export function shell(root, { title, back = null, bar = frameContext.bar, chip = false }) {
  const main = h('main', { class: 'page' });
  const chapter = back ? CHAPTERS.find((c) => c.route === back) : null;
  root.replaceChildren(
    h('div', { class: bar ? 'frame frame--tabs' : 'frame' },
      h('header', { class: 'bar' },
        back != null ? h('a', { class: 'bar__back', href: `#${back}`, 'aria-label': chapter ? `Back to ${chapter.title}` : 'Back', html: ICON.back }) : null,
        h('div', { class: 'bar__titles' },
          chapter && chapter.title !== title ? h('p', { class: 'bar__kicker' }, chapter.title) : null,
          h('h1', { class: back != null ? 'bar__title' : 'bar__title bar__title--home' }, title)),
        chip ? playersChip() : null,
      ),
      main,
      bar ? tabBar(frameContext.tab) : null,
    ),
  );
  return main;
}

// ---- Players at your table (js/players.js)

const TABLE_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><ellipse cx="12" cy="12" rx="9" ry="6" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

/**
 * The chip at the right of the header: how many players sit at your table.
 * It opens a sheet with the five counts and what changes at the one chosen.
 * The page is drawn again when the sheet closes on a new count.
 */
function playersChip() {
  const n = players();
  return h('button', {
    type: 'button',
    class: 'bar__players',
    'aria-label': `${n} players at your table. Change`,
    'aria-haspopup': 'dialog',
    onclick: (e) => playersSheet(e.currentTarget),
  }, h('span', { class: 'bar__playersicon', html: TABLE_ICON }), h('b', null, String(n)), '\u00a0players');
}

function playersSheet(chip) {
  const was = players();
  const host = h('div', { class: 'players__sheet' });
  const shut = () => {
    host.remove();
    if (players() === was) { chip.focus({ preventScroll: true }); return; }
    // The page is drawn again with a new chip: focus goes to that one.
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    const back = () => { const now = document.querySelector('.bar__players'); if (now) now.focus({ preventScroll: true }); };
    back();
    requestAnimationFrame(back);
  };
  const draw = () => {
    const n = players();
    host.replaceChildren(
      h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Players at your table' },
        h('p', { class: 'sheet__title' }, 'Players at your table'),
        // The sentence sits above the buttons, so they stay put as it changes.
        h('p', { class: 'sheet__text', 'aria-live': 'polite' }, SHEET_LINES[n]),
        h('div', { class: 'sheet__options sheet__options--count' }, COUNTS.map((c) => h('button', {
          type: 'button',
          class: c === n ? 'sheet__opt is-on' : 'sheet__opt',
          'aria-pressed': String(c === n),
          onclick: () => { setPlayers(c); draw(); host.querySelector('.sheet__opt.is-on').focus({ preventScroll: true }); },
        }, h('span', null, String(c))))),
        h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn btn--primary', onclick: shut }, 'Done'))));
  };
  host.onclick = (e) => { if (e.target === host) shut(); };
  host.onkeydown = (e) => { if (e.key === 'Escape') shut(); };
  draw();
  (chip.closest('.frame') || document.body).append(host);
  host.querySelector('.sheet__opt.is-on').focus({ preventScroll: true });
}

/** A one-of-many switch. The caller redraws on change. */
export function segmented(options, value, onChange, label) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label },
    options.map((o) => h('button', {
      type: 'button',
      class: o.value === value ? 'seg__btn is-on' : 'seg__btn',
      'aria-pressed': String(o.value === value),
      onclick: () => onChange(o.value),
    }, o.label)),
  );
}

export function meter(value, label) {
  const v = Math.max(0, Math.min(1, value || 0));
  return h('div', { class: 'meter', role: 'img', 'aria-label': `${label}: ${pct(v)}` },
    h('div', { class: 'meter__fill', style: `width:${(v * 100).toFixed(1)}%` }));
}

/** A hand code set in the display face: K9s */
export const handTag = (hand) => h('span', { class: 'hand' }, hand);

// Classes that mark a cell without filling it. A cell with no other class is a fold.
const NO_FILL = /^is-(focus|optional|ranged|off)$/;

/**
 * The 13x13 chart. `paint(fn)` restyles every cell from fn(hand) -> class names.
 * Cells carry data-hand so callers can attach their own pointer handling.
 * A cell that gets no fill is marked `is-off`: on a reference chart
 * (`grid--study`) those are the folds, drawn blank and near the background.
 */
export function rangeGrid({ labels = true, variant = '' } = {}) {
  const el = h('div', { class: `grid ${variant}`.trim() });
  const cells = new Map();
  for (let r = 0; r < 13; r++) {
    for (let c = 0; c < 13; c++) {
      const hand = handAt(r, c);
      const cell = h('div', { class: 'cell', dataset: { hand } }, labels ? hand : null);
      cells.set(hand, cell);
      el.append(cell);
    }
  }
  const paint = (fn) => {
    for (const [hand, cell] of cells) {
      const cls = String(fn(hand) || '').trim();
      const filled = cls.split(/\s+/).some((c) => c.startsWith('is-') && !NO_FILL.test(c));
      cell.className = `cell ${cls}${filled ? '' : ' is-off'}`.replace(/\s+/g, ' ').trim();
    }
  };
  return { el, cells, paint };
}

/** Puts the rank letters along the top and down the side of a chart. */
export function withAxes(gridEl) {
  const letters = () => [...RANKS].map((r) => h('span', null, r));
  return h('div', { class: 'axes' },
    h('div', { class: 'axes__top', 'aria-hidden': 'true' }, letters()),
    h('div', { class: 'axes__side', 'aria-hidden': 'true' }, letters()),
    gridEl);
}

/**
 * The one small chart for all feedback: rank letters on both axes, one hand
 * ringed, and a legend of at most two entries.
 * classOf(hand) -> class names; legend: [{ cls, label }]; label: for screen readers.
 */
export function miniChart({ classOf, focus = null, legend: items = [], label = 'Chart', title = null, note = null }) {
  const grid = rangeGrid({ labels: false, variant: 'grid--mini' });
  grid.paint((hand) => `${classOf(hand) || ''} ${hand === focus ? 'is-focus' : ''}`);
  grid.el.setAttribute('role', 'img');
  grid.el.setAttribute('aria-label', focus ? `${label}, with ${focus} marked` : label);
  // The legend is complete: every kind of square on the chart is named.
  const key = items.filter(Boolean);
  return h('div', { class: 'mini' },
    withAxes(grid.el),
    h('div', { class: 'mini__key' },
      title ? h('p', { class: 'mini__title' }, title) : null,
      focus ? h('p', { class: 'mini__hand' }, h('span', { class: 'legend__swatch is-ring' }), focus) : null,
      key.length ? legend(key) : null,
      note ? h('p', { class: 'mini__note' }, note) : null));
}

/** A small chart of one seat's opening range with one hand ringed. */
export function miniMap(seatId, focusHand) {
  return miniChart({
    classOf: (hand) => (POS[seatId].hands.has(hand) ? 'is-in' : ''),
    focus: focusHand,
    legend: [{ cls: 'is-in', label: 'Raise' }, { cls: 'is-off', label: 'Fold' }],
    label: `${seatId} range`,
  });
}

/** Painting by row: the hands a tap on `hand` fills, from the top of its row down to it. */
export function rowFill(hand) {
  const all = rowHands(rowOf(hand));
  return all.slice(0, all.indexOf(hand) + 1);
}

/**
 * Makes a chart paintable with a finger.
 *   selected   the Set of hands painted so far (changed in place)
 *   locked     hands that cannot be changed
 *   byRow()    true to paint by row: tap the lowest hand of a row and the row
 *              fills down to it (and empties below it). Tapping the lowest
 *              painted hand again empties the row.
 *              false: a tap toggles one square, a drag carries the change on.
 *   onChange() called after every change
 *   onStroke() called when a stroke ends
 * Cells get `is-sel` while painted. Returns { refresh() } to redraw from `selected`.
 */
export function paintable(grid, { selected, locked = new Set(), byRow = () => false, onChange = () => {}, onStroke = () => {} }) {
  let brush = null;
  const mark = (hand) => {
    const cell = grid.cells.get(hand);
    if (cell) cell.classList.toggle('is-sel', selected.has(hand));
  };
  const apply = (cell) => {
    if (!cell || !grid.el.contains(cell)) return;
    const hand = cell.dataset.hand;
    if (locked.has(hand) || selected.has(hand) === (brush === 'add')) return;
    if (brush === 'add') selected.add(hand); else selected.delete(hand);
    mark(hand);
    onChange();
  };
  const fillRow = (hand) => {
    const all = rowHands(rowOf(hand));
    const painted = all.filter((x) => selected.has(x) && !locked.has(x));
    // Tapping the row's lowest painted hand a second time takes the row away.
    const keep = painted.length && painted[painted.length - 1] === hand && painted.length === rowFill(hand).filter((x) => !locked.has(x)).length
      ? new Set() : new Set(rowFill(hand));
    for (const x of all) {
      if (locked.has(x)) continue;
      if (keep.has(x)) selected.add(x); else selected.delete(x);
      mark(x);
    }
    onChange();
  };
  const cellAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    return el && el.closest ? el.closest('.cell') : null;
  };
  grid.el.addEventListener('pointerdown', (e) => {
    const cell = e.target.closest('.cell');
    if (!cell || locked.has(cell.dataset.hand)) return;
    e.preventDefault();
    if (byRow()) {
      fillRow(cell.dataset.hand);
      onStroke();
      return;
    }
    brush = selected.has(cell.dataset.hand) ? 'remove' : 'add';
    apply(cell);
    try { grid.el.setPointerCapture(e.pointerId); } catch { /* not supported: taps still work */ }
  });
  grid.el.addEventListener('pointermove', (e) => { if (brush) apply(cellAt(e)); });
  // The stroke ends with the finger, and lets go of the pointer at once, so the
  // next tap lands wherever it is aimed.
  const stop = (e) => {
    if (brush) onStroke();
    brush = null;
    try { grid.el.releasePointerCapture(e.pointerId); } catch { /* already released */ }
  };
  grid.el.addEventListener('pointerup', stop);
  grid.el.addEventListener('pointercancel', stop);
  grid.el.addEventListener('lostpointercapture', () => { brush = null; });
  return { refresh: () => { for (const hand of grid.cells.keys()) mark(hand); } };
}

export function legend(items) {
  return h('ul', { class: 'legend' },
    items.map((it) => h('li', null, h('span', { class: `legend__swatch ${it.cls}` }), it.label)));
}

// ---- Cards

const SUITS = ['s', 'h', 'd', 'c'];

/** Picks suits that show the hand honestly: one suit if suited, two if not. */
export function dealSuits(hand) {
  const a = SUITS[Math.floor(Math.random() * 4)];
  if (hand[2] === 's') return [a, a];
  const rest = SUITS.filter((s) => s !== a);
  return [a, rest[Math.floor(Math.random() * 3)]];
}

function card(rank, suit) {
  return h('div', { class: `pcard pcard--${suit}` },
    // A ten is T on the card, as it is in every label and chart ("KT suited", T9s).
    h('span', { class: 'pcard__rank' }, rank),
    h('span', { class: 'pcard__suit', html: suitSvg(suit) }));
}

export function handCards(hand, suits) {
  return h('div', { class: 'cards', role: 'img', 'aria-label': `${hand[0]} of ${SUIT_NAME[suits[0]]}, ${hand[1]} of ${SUIT_NAME[suits[1]]}` },
    card(hand[0], suits[0]), card(hand[1], suits[1]));
}

/**
 * Named cards in a row: ['5c', 'Kc', '8h'] (rank, then suit). `cls` is the
 * row's class ('cards' for a hand held, 'tboard' for the shared cards);
 * `label` is what a screen reader says.
 */
export function cardRow(list, { cls = 'cards', label = '', mark = null } = {}) {
  return h('div', { class: cls, role: 'img', 'aria-label': label }, list.map((c) => {
    const el = card(c[0], c[1]);
    // `mark` lists the cards a picture is about: they are ringed once it says so (see boardView in table.js).
    if (mark && mark.includes(c)) el.classList.add('is-mark');
    return el;
  }));
}

/**
 * A few numbers as bars, in the grain of the meters. Each row is one of:
 *   { label, value, text? }          one bar, the label before it and `text` after
 *   { label, parts: [{ value, cls }], note? }   one bar in coloured parts, its label above
 *                                    and a line of words (`note`) under it
 *   { head }                         a line of words above the rows that follow
 * `max` is the value of a full bar. `marks` are lines across every single bar:
 * [{ at, label? }], the label written once under the bars. `unit` rules each
 * bar into blocks of that value (pots behind: one block is one pot).
 */
export function bars(rows, { max = 100, marks = [], unit = null, label = '' } = {}) {
  const pct = (v) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const lines = () => marks.map((m) => h('i', { class: 'bars__mark', style: `left:${pct(m.at)}` }));
  const track = (kids) => h('span', { class: `bars__track${unit ? ' bars__track--blocks' : ''}`, style: unit ? `--block:${pct(unit)}` : null }, kids);
  const said = label || rows.filter((r) => !r.head).map((r) => (r.parts ? `${r.label}. ${r.note || ''}` : `${r.label}: ${r.text || r.value}`)).join('. ');
  return h('div', { class: 'bars', role: 'img', 'aria-label': said },
    rows.map((r) => {
      if (r.head) return h('p', { class: 'bars__head' }, r.head);
      if (r.parts) {
        return h('div', { class: 'bars__stack' },
          h('span', { class: 'bars__label' }, r.label),
          track(r.parts.map((x) => h('i', { class: `bars__fill bars__fill--${x.cls}`, style: `width:${pct(x.value)}` }))),
          r.note ? h('span', { class: 'bars__note' }, r.note) : null);
      }
      return h('div', { class: 'bars__row' },
        h('span', { class: 'bars__label' }, r.label),
        track([h('i', { class: 'bars__fill', style: `width:${pct(r.value)}` }), ...lines()]),
        r.text ? h('span', { class: 'bars__value' }, r.text) : null);
    }),
    marks.some((m) => m.label)
      ? h('div', { class: 'bars__row bars__row--key' }, h('span', { class: 'bars__label' }), h('span', { class: 'bars__track bars__track--key' },
        marks.filter((m) => m.label).map((m) => h('span', { class: 'bars__at', style: `left:${pct(m.at)}` }, m.label))), rows.some((r) => r.text) ? h('span', { class: 'bars__value' }) : null)
      : null);
}

/** The cut-off question as cards: the known top card, then a mystery kicker. */
export function rowCards(rowKey, suits) {
  if (rowKey === 'pairs') {
    return h('div', { class: 'cards', role: 'img', 'aria-label': 'A pocket pair' },
      card('?', suits[0]), card('?', suits[1]));
  }
  return h('div', { class: 'cards', role: 'img', 'aria-label': `${rowKey[0]} with an unknown kicker` },
    card(rowKey[0], suits[0]), card('?', suits[1]));
}

// ---- Seats

// Each seat and its count back from the dealer button. The blinds are the two seats after it.
export const RULER = [['UTG', '3'], ['MP', '2'], ['CO', '1'], ['BTN', 'D'], ['SB', ''], ['BB', '']];

/**
 * The ruler: a seat is how far it sits before the button, at any table. With
 * fewer players the seats at the far (left) end are the empty ones.
 */
export function seatRuler(count = players()) {
  const here = SEATS_AT[count] || SEATS_AT[6];
  // The faded seats are named for a screen reader; the page's table line says the rest.
  const gone = RULER.map(([id]) => id).filter((id) => !here.includes(id)).map((id) => SEAT_NAME[id]);
  const empty = gone.length ? ` Empty at ${count} players: ${gone.join(', ')}. ${tableLine(count)}` : '';
  return h('div', {
    class: 'ruler',
    role: 'img',
    'aria-label': `Seats counted back from the button: the cutoff is one before it, middle position two before, under the gun three before. The small blind and the big blind are the two seats after the button.${empty}`,
  },
  h('ol', { class: 'ruler__seats' }, RULER.map(([id, n]) => h('li', { class: `ruler__seat${n ? '' : ' ruler__seat--blind'}${here.includes(id) ? '' : ' ruler__seat--empty'}` },
    h('span', { class: n === 'D' ? 'ruler__n ruler__n--dealer' : 'ruler__n' }, n),
    h('span', { class: 'ruler__name' }, id)))),
  h('p', { class: 'ruler__ends' }, h('span', null, 'seats before the button'), h('span', null, 'the blinds')));
}
const SEAT_NAME = { UTG: 'under the gun', MP: 'middle position', CO: 'the cutoff', BTN: 'the button', SB: 'the small blind', BB: 'the big blind' };
