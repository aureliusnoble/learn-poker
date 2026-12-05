// "Your misses" for opening ranges, in the shape of js/topicprogress.js: what to
// practise first, then where the misses are on each seat's chart, then the rest.
import { h, pct, fill } from '../dom.js';
import { shell, segmented, rangeGrid, meter, handTag } from '../components.js';
import { POS, POSITIONS } from '../ranges.js';
import { stat, resetProgress } from '../store.js';
import { go } from '../nav.js';
import { SOLID } from '../drill.js';
import { heatClass, heatScale } from '../topicprogress.js';
import { TOPIC, handStat, seatSummary, totals, weakest, lowestKnown, verdictLine } from './model.js';
import { PAINT_STEPS, paintKey } from './paint.js';

// The seat the chart opens on, kept while the app is open.
let seat = null;

function pill(st) {
  if (!st) return h('span', { class: 'pill' }, 'New');
  if (st.b >= SOLID) return h('span', { class: 'pill pill--known' }, 'Known');
  if (st.n > st.c) return h('span', { class: 'pill pill--missed' }, `Missed ${st.n - st.c}`);
  return h('span', { class: 'pill' }, 'Right once');
}

export function progressOpen(root) {
  const main = shell(root, { title: 'Your misses', back: 'ch-open' });
  const view = { focus: null, confirming: false };

  function toPractise(weak) {
    return h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Practise these'),
      weak.length
        ? [
          h('ul', { class: 'weak' }, weak.map((w) => h('li', null,
            h('span', { class: 'weak__hand' }, handTag(w.hand), h('span', { class: 'tag' }, w.seat)),
            h('span', { class: 'weak__count' }, `missed ${w.misses} of ${w.n}`),
            h('span', { class: 'weak__rule' }, verdictLine(w.seat, w.hand))))),
          h('button', {
            type: 'button', class: 'btn btn--primary btn--wide',
            onclick: () => go('open-weak', { only: weak.map((w) => w.key) }),
          }, weak.length === 1 ? 'Practise this one' : `Practise these ${weak.length}`),
        ]
        : h('p', { class: 'hint' }, 'A hand you miss is listed here until you get it right again on a later day.'));
  }

  function heatMap() {
    const pos = POS[seat];
    const grid = rangeGrid({ variant: 'grid--study grid--tap' });
    grid.paint((hand) => `${heatClass(handStat(seat, hand))} ${pos.hands.has(hand) ? 'is-ranged' : ''} ${hand === view.focus ? 'is-focus' : ''}`);
    grid.el.addEventListener('click', (e) => {
      const cell = e.target.closest('.cell');
      if (!cell) return;
      view.focus = cell.dataset.hand === view.focus ? null : cell.dataset.hand;
      draw();
    });

    let detail = h('p', { class: 'hint' }, 'Tap a hand for its record. Bold hands are ones you open.');
    if (view.focus) {
      const st = handStat(seat, view.focus);
      detail = h('p', { class: 'detail' }, handTag(view.focus), h('span', { class: 'tag' }, seat),
        ` ${st ? `${st.n} ${st.n === 1 ? 'answer' : 'answers'}, ${st.n - st.c} missed.` : 'Not asked yet.'} ${verdictLine(seat, view.focus)}`);
    }

    return h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Hands you miss'),
      segmented(POSITIONS.map((p) => ({ value: p.id, label: p.id })), seat, (v) => { seat = v; view.focus = null; draw(); }, 'Seat'),
      grid.el,
      heatScale(),
      detail);
  }

  function bySeat() {
    return h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'By seat'),
      h('p', { class: 'hint' }, 'The bar is the share of your answers that were right. A borderline hand is the lowest hand of a row or one next to it; it is known once you get it right twice running.'),
      h('ul', { class: 'seatrows' }, POSITIONS.map((p) => {
        const s = seatSummary(p.id);
        return h('li', null,
          h('span', { class: 'seatrows__name' }, p.id),
          meter(s.n ? s.c / s.n : 0, `${p.id} answers right`),
          h('span', { class: 'seatrows__num' }, s.n ? pct(s.c / s.n) : '–'),
          h('span', { class: 'seatrows__acc' },
            `${s.n ? `${s.n} ${s.n === 1 ? 'answer' : 'answers'}` : 'No answers yet'} · ${s.known} of ${s.near} borderline hands known`));
      })));
  }

  function otherDrills() {
    const low = lowestKnown();
    return [
      h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'Lowest hands'),
        h('div', { class: 'seatrows seatrows--single' },
          meter(low.total ? low.known / low.total : 0, 'Lowest hands known'),
          h('span', { class: 'seatrows__acc' }, `${low.known} of ${low.total} known`)),
        h('p', { class: 'hint' }, 'One for each row at each seat. A row is known once you name its lowest hand twice running in ',
          h('a', { href: '#open-edges' }, 'Lowest hand'), '.')),
      h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'Charts painted'),
        h('p', { class: 'hint' }, 'New: not painted yet. Right once: one more to go. Known: every hand right twice running, and since any miss on a later day.'),
        h('ul', { class: 'status-list' }, PAINT_STEPS.map((step) => h('li', null,
          h('span', null, step.from ? `One seat later: ${step.label}` : `Paint the range: ${step.label}`),
          pill(stat(TOPIC, 'paint', paintKey(step))))))),
    ];
  }

  function draw() {
    const t = totals();
    const weak = weakest(8);
    // Open on the seat with the most to practise.
    if (!seat) seat = weak.length ? weak[0].seat : 'UTG';

    fill(main,
      t.n
        ? h('p', { class: 'lede' }, `${t.n} ${t.n === 1 ? 'answer' : 'answers'} in this chapter, ${pct(t.c / t.n)} right. `,
          h('a', { href: '#trends' }, 'See the trend'), '.')
        : h('p', { class: 'note' }, 'Nothing recorded yet. Play a round of ', h('a', { href: '#open-drill' }, 'Raise or fold'), ' and this page fills in.'),
      toPractise(weak),
      heatMap(),
      bySeat(),
      otherDrills(),
      h('section', { class: 'block block--reset' },
        view.confirming
          ? h('div', { class: 'confirm' },
            h('p', null, 'This erases your drill answers for opening ranges. The lesson ticks and the overall trend are kept.'),
            h('div', { class: 'actions' },
              h('button', { type: 'button', class: 'btn btn--quiet', onclick: () => { view.confirming = false; draw(); } }, 'Keep it'),
              h('button', { type: 'button', class: 'btn btn--danger', onclick: () => { resetProgress(TOPIC); view.confirming = false; view.focus = null; draw(); } }, 'Erase')))
          : h('button', { type: 'button', class: 'linkbtn', onclick: () => { view.confirming = true; draw(); } }, 'Reset progress for opening ranges')),
    );
  }

  draw();
}
