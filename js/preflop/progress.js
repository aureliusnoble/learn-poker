// "Your misses" for opening ranges, in the shape of js/topicprogress.js: what to
// practise first, then where the misses are on each seat's chart.
import { h, pct, fill } from '../dom.js';
import { shell, segmented, rangeGrid, handTag } from '../components.js';
import { POS, POSITIONS } from '../ranges.js';
import { resetProgress } from '../store.js';
import { go } from '../nav.js';
import { heatClass, heatScale } from '../topicprogress.js';
import { TOPIC, handStat, totals, weakest, verdictLine } from './model.js';

// The seat the chart opens on, kept while the app is open.
let seat = null;

export function progressOpen(root) {
  const main = shell(root, { title: 'Opening ranges', back: 'progress' });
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

  function draw() {
    const t = totals();
    const weak = weakest(8);
    // Open on the seat with the most to practise.
    if (!seat) seat = weak.length ? weak[0].seat : 'UTG';

    fill(main,
      t.n
        ? h('p', { class: 'lede' }, `${t.n} ${t.n === 1 ? 'answer' : 'answers'} in this chapter, ${pct(t.c / t.n)} right.`)
        : h('p', { class: 'note' }, 'Nothing recorded yet. Play a round of ', h('a', { href: '#open-drill' }, 'Raise or fold'), ' and this page fills in.'),
      toPractise(weak),
      heatMap(),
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
