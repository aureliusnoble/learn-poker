// Cheat sheet: the rule, then one seat at a time as a chart, as what it adds,
// and as the lowest hand in each row.
import { h, fill } from '../dom.js';
import { shell, segmented, rangeGrid, legend, handTag, seatRuler } from '../components.js';
import { POS, POSITIONS, LADDER, NOTE_ROWS, OPEN_SIZE_BB, additions, rowLabel, sortHands, atSeat } from '../ranges.js';
import { HOOKS, SHARE_WORDS, SEAT_CODES } from '../data/preflop-ranges.js';
import { SIZES_CARD } from '../data/cards.js';
import { tableLine } from '../data/map.js';
import { players, dealAt, seatAt } from '../players.js';
import { cheatSheet } from '../feedback.js';
import { go } from '../nav.js';
import { verdictLine } from './model.js';
import { withRanks, layoutKey } from './parts.js';

let seat = 'UTG';

export function learnOpen(root, params = {}) {
  if (POS[params.seat]) seat = params.seat;
  const main = shell(root, { title: 'Cheat sheet', back: 'ch-open', chip: true });
  let focus = null;
  // At your table only its seats; the cutoff's chart stays while the small blind, who uses it, is there.
  const count = players();
  const n = dealAt('open').n;
  const shown = (id) => n >= 6 || seatAt(id, n) || (id === 'CO' && seatAt('SB', n));
  const tabs = POSITIONS.filter((p) => n >= 6 || seatAt(p.id, n));
  if (!tabs.some((p) => p.id === seat)) seat = tabs[0].id;

  function draw() {
    const pos = POS[seat];
    const src = pos.sameAs || seat;
    const rung = LADDER.indexOf(src);
    const before = rung > 0 ? POS[LADDER[rung - 1]] : null;
    // The small blind shares the cutoff's chart, so the two are named together.
    const here = seat === 'SB' ? 'in the small blind and the cutoff' : src === 'CO' ? 'in the cutoff and the small blind' : atSeat(src, false);

    // One colour for what this seat adds, one quiet one for what earlier seats open too.
    const grid = rangeGrid({ variant: 'grid--study grid--tap' });
    grid.paint((hand) =>
      `${!pos.hands.has(hand) ? '' : before && before.hands.has(hand) ? 'is-base' : 'is-in'} ${hand === focus ? 'is-focus' : ''}`);
    grid.el.setAttribute('role', 'img');
    grid.el.setAttribute('aria-label', `The hands you open ${atSeat(seat, false)}`);
    grid.el.addEventListener('click', (e) => {
      const cell = e.target.closest('.cell');
      if (!cell) return;
      focus = cell.dataset.hand === focus ? null : cell.dataset.hand;
      draw();
    });

    const added = before ? additions(LADDER[rung - 1], src) : sortHands(pos.hands);

    fill(main,
      h('section', { class: 'cheat__block' },
        h('h2', { class: 'h2' }, 'When nobody has raised before you'),
        h('dl', { class: 'cheat__rows' },
          [
            ['Your play', `Raise to ${OPEN_SIZE_BB}bb, or fold`],
            ['Never', 'Just call the big blind'],
            ['The size', `${OPEN_SIZE_BB}bb every time, whatever you hold`],
            ['Small blind', "The cutoff's hands"],
          ].map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))))),

      // Which seat is yours, at a table of any size.
      h('section', { class: 'cheat__block' },
        h('h2', { class: 'h2' }, 'Your seat, counted from the button'),
        seatRuler(count),
        h('p', { class: 'okey' }, tableLine(count))),

      // The four lowest hands of each seat as one code, as the lessons teach them.
      cheatSheet([{
        title: 'One code for each seat',
        rows: [
          ['What it lists', 'Lowest pair, suited ace, offsuit ace, suited king'],
          ...LADDER.filter(shown).map((id) => [id === 'CO' ? 'Cutoff and small blind' : POS[id].name, SEAT_CODES[id]]),
        ],
      }]),

      h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'The hands, seat by seat'),
        segmented(tabs.map((p) => ({ value: p.id, label: p.id })), seat, (v) => { seat = v; focus = null; draw(); }, 'Seat'),
        h('div', { class: 'headline' },
          h('div', null,
            h('p', { class: 'eyebrow' }, pos.name),
            h('p', { class: 'headline__figure' }, `${pos.pct.toFixed(1)}%`, h('span', null, ' of hands'))),
          h('p', { class: 'sizing' }, h('strong', null, SHARE_WORDS[seat]))),
        pos.sameAs ? h('p', { class: 'note' }, "The small blind uses the cutoff's hands.") : null,
        withRanks(grid.el),
        layoutKey(),
        legend(before
          ? [{ cls: 'is-in', label: `Added ${here}` }, { cls: 'is-base', label: 'Opened from earlier seats too' }]
          : [{ cls: 'is-in', label: 'Opened under the gun, and from every later seat' }]),
        focus
          ? h('p', { class: 'detail' }, handTag(focus), ` ${verdictLine(seat, focus)}`)
          : h('p', { class: 'okey' }, 'Tap a hand for its rule.'),
        h('button', { type: 'button', class: 'btn btn--quiet btn--wide', onclick: () => go('open-drill', { filter: seat }) },
          'Practise this seat')),

      h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'Ways to remember it'),
        h('ul', { class: 'hooks' }, HOOKS.map((k) => h('li', null, k.text)))),

      h('section', { class: 'block' },
        h('h2', { class: 'h2' }, before ? `Added ${here}` : 'The core: you open these from every seat'),
        h('p', { class: 'chips' }, added.map((hand) => handTag(hand))),
        h('p', { class: 'okey' }, before
          ? `${added.length} hands on top of what you open ${atSeat(LADDER[rung - 1], false)}.`
          : `${added.length} hands.`)),

      h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'Lowest hand by row'),
        h('p', { class: 'okey' }, 'The lowest hand you open in each row, seat by seat. ',
          h('strong', null, 's'), ' is suited, ', h('strong', null, 'o'), ' is offsuit. A ', h('strong', null, '+'),
          ' means that hand and every stronger one in its row.'),
        lowestTable(src, LADDER.filter(shown))),

      cheatSheet([SIZES_CARD]),
    );
  }

  draw();
}

function lowestTable(current, ladder = LADDER) {
  return h('div', { class: 'tablewrap' },
    h('table', { class: 'cutoffs' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Row'),
        ladder.map((id) => h('th', { scope: 'col', class: id === current ? 'is-current' : '' }, id === 'CO' ? 'CO · SB' : id)))),
      h('tbody', null, NOTE_ROWS.map((key) => h('tr', null,
        h('th', { scope: 'row' }, rowLabel(key)),
        ladder.map((id) => {
          const label = POS[id].rows[key].label;
          return h('td', { class: `${id === current ? 'is-current' : ''} ${label ? '' : 'is-none'}`.trim() }, label || 'none');
        }))))));
}
