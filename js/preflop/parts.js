// Pieces the opening-range pages share: a labelled filter, the chart with rank
// letters round it, the chart with one hand marked, and the end-of-round notes.
import { h } from '../dom.js';
import { segmented, rangeGrid, legend } from '../components.js';
import { POS, RANKS, rowOf, rowHands, rowNoun, describeHand, atSeat } from '../ranges.js';

/** A one-of-many switch with a word in front that says what it chooses. */
export function filterRow(label, options, value, onChange) {
  return h('div', { class: 'ofilter' },
    h('span', { class: 'ofilter__label', 'aria-hidden': 'true' }, label),
    segmented(options, value, onChange, label));
}

/** Puts the rank letters along the top and down the side of a chart. */
export function withRanks(gridEl) {
  const letters = () => [...RANKS].map((r) => h('span', null, r));
  return h('div', { class: 'omap' },
    h('div', { class: 'omap__top', 'aria-hidden': 'true' }, letters()),
    h('div', { class: 'omap__side', 'aria-hidden': 'true' }, letters()),
    gridEl);
}

/** How the chart is laid out, in one line. */
export const layoutKey = () => h('p', { class: 'okey' },
  'Pairs run down the diagonal. Suited hands are above it, offsuit hands below.');

/**
 * A seat's range with one hand ringed and the rest of its row tinted, so the
 * hand can be seen against the lowest hand of the row.
 */
export function handMap(seatId, hand) {
  const pos = POS[seatId];
  const key = rowOf(hand);
  const row = new Set(rowHands(key));
  const folded = [...row].some((cell) => !pos.hands.has(cell));
  const grid = rangeGrid({ labels: false, variant: 'grid--mini' });
  grid.paint((cell) => `${pos.hands.has(cell) ? 'is-in' : row.has(cell) ? 'is-row' : ''} ${cell === hand ? 'is-focus' : ''}`);
  grid.el.setAttribute('role', 'img');
  grid.el.setAttribute('aria-label', `The hands you open ${atSeat(seatId, false)}, with ${describeHand(hand)} marked`);
  return h('div', { class: 'olens' },
    withRanks(grid.el),
    legend([
      { cls: 'is-in', label: `You open these ${atSeat(seatId, false)}` },
      folded ? { cls: 'is-row', label: `${key === 'pairs' ? 'Pairs' : `Other ${rowNoun(key, true)}`}: you fold these` } : null,
      { cls: 'is-ring', label: describeHand(hand) },
    ].filter(Boolean)));
}

/** A way to remember, set off from the rule above it. */
export const hookNote = (text) => h('p', { class: 'feedback__note' }, h('strong', null, 'Remember. '), text);

/**
 * "What to work on" at the end of a round: the kinds of mistake made, most
 * frequent first, each with what to do about it. rows: [{ name, n, tip }]
 */
export function workOn(rows, extra = null) {
  const shown = rows.filter((r) => r.n > 0).sort((a, b) => b.n - a.n);
  if (!shown.length) return null;
  return h('section', { class: 'block' },
    h('h2', { class: 'h2' }, 'What to work on'),
    h('ul', { class: 'leaks' }, shown.map((r) => h('li', null,
      h('span', { class: 'leaks__name' }, r.name, h('span', { class: 'pill pill--missed' }, `${r.n} ${r.n === 1 ? 'time' : 'times'}`)),
      h('span', { class: 'leaks__tip' }, r.tip)))),
    extra);
}
