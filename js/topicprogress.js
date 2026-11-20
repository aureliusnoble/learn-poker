// "Your misses": a page any chapter can use. What you get wrong comes first,
// with a way to practise exactly that; then a heat map over the chapter's
// charts, and the state of every written spot.
import { h, pct, fill } from './dom.js';
import { shell, segmented, rangeGrid, legend, handTag } from './components.js';
import { stat, bucketOf, resetProgress } from './store.js';
import { go } from './nav.js';
import { SOLID } from './drill.js';

/** Miss rate as one of four heat steps, or a quiet tint when nothing was missed. */
export function heatClass(st) {
  if (!st) return '';
  const rate = (st.n - st.c) / st.n;
  if (rate === 0) return 'is-seen';
  return rate <= 0.25 ? 'is-heat1' : rate <= 0.5 ? 'is-heat2' : rate <= 0.75 ? 'is-heat3' : 'is-heat4';
}

export function heatScale() {
  return h('div', { class: 'scale' },
    legend([{ cls: 'is-blank', label: 'Not asked' }, { cls: 'is-seen', label: 'No misses' }]),
    h('div', { class: 'scale__ramp', role: 'img', 'aria-label': 'A stronger colour means missed more often' },
      h('span', null, 'Missed'),
      ['is-heat1', 'is-heat2', 'is-heat3', 'is-heat4'].map((cls) => h('i', { class: `legend__swatch ${cls}` })),
      h('span', null, 'every time')));
}

function pill(st) {
  if (!st) return h('span', { class: 'pill' }, 'New');
  if (st.b >= SOLID) return h('span', { class: 'pill pill--known' }, 'Known');
  if (st.n > st.c) return h('span', { class: 'pill pill--missed' }, `Missed ${st.n - st.c}`);
  return h('span', { class: 'pill' }, 'Right once');
}

const KEY = 'New: not asked yet. Right once: one more to go. Known: right twice running, and since any miss on a later day.';

/**
 * cfg: { back, topic, name, buckets: [...],
 *        charts?: { list, bucket, describe(chart, hand), statOf?(chart, hand) },
 *        decks?: [{ label, bucket, spots }],
 *        practice?: { route }: a drill that takes { only: [keys] } and deals just those }
 */
export function topicProgress(root, cfg) {
  const main = shell(root, { title: 'Your misses', back: cfg.back });
  const view = { chart: cfg.charts ? cfg.charts.list[0].id : null, focus: null, confirming: false };
  const keyOf = (s) => s.key || s.id;

  function totals() {
    let n = 0;
    let c = 0;
    for (const bucket of cfg.buckets) {
      for (const st of Object.values(bucketOf(cfg.topic, bucket))) {
        n += st.n;
        c += st.c;
      }
    }
    return { n, c };
  }

  /** Written spots missed and not yet known, most missed first. */
  function missed() {
    const rows = [];
    for (const { bucket, spots } of cfg.decks || []) {
      for (const s of spots) {
        const st = stat(cfg.topic, bucket, keyOf(s));
        if (st && st.n > st.c && st.b < SOLID && !rows.some((r) => keyOf(r.s) === keyOf(s))) rows.push({ s, st });
      }
    }
    return rows.sort((a, b) => (b.st.n - b.st.c) - (a.st.n - a.st.c)).slice(0, 8);
  }

  function toPractise() {
    const rows = missed();
    return h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Practise these'),
      rows.length
        ? [
          h('ul', { class: 'weak' }, rows.map(({ s, st }) => h('li', null,
            h('span', { class: 'weak__hand' }, s.hero && s.hero.hand ? handTag(s.hero.hand) : null, h('span', null, s.title)),
            h('span', { class: 'weak__count' }, `missed ${st.n - st.c} of ${st.n}`),
            h('span', { class: 'weak__rule' }, s.why)))),
          cfg.practice
            ? h('button', {
              type: 'button', class: 'btn btn--primary btn--wide',
              onclick: () => go(cfg.practice.route, { only: rows.map((r) => keyOf(r.s)) }),
            }, rows.length === 1 ? 'Practise this one' : `Practise these ${rows.length}`)
            : null,
        ]
        : h('p', { class: 'hint' }, 'A spot you miss is listed here until you get it right again on a later day.'));
  }

  function heatMap() {
    const { list, bucket, describe } = cfg.charts;
    const statOf = cfg.charts.statOf || ((chart, hand) => stat(cfg.topic, bucket, `${chart.id}:${hand}`));
    const chart = list.find((c) => c.id === view.chart);
    const grid = rangeGrid({ variant: 'grid--study grid--tap' });
    grid.paint((hand) =>
      `${heatClass(statOf(chart, hand))} ${chart.hands.has(hand) ? 'is-ranged' : ''} ${hand === view.focus ? 'is-focus' : ''}`);
    grid.el.addEventListener('click', (e) => {
      const cell = e.target.closest('.cell');
      if (!cell) return;
      view.focus = cell.dataset.hand === view.focus ? null : cell.dataset.hand;
      draw();
    });
    let detail = h('p', { class: 'hint' }, 'Tap a hand for its record. Bold hands are on the chart.');
    if (view.focus) {
      const st = statOf(chart, view.focus);
      detail = h('p', { class: 'detail' }, handTag(view.focus),
        ` ${st ? `${st.n} ${st.n === 1 ? 'answer' : 'answers'}, ${st.n - st.c} missed.` : 'Not asked yet.'} ${describe(chart, view.focus)}`);
    }
    return h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Hands you miss'),
      list.length > 1
        ? segmented(list.map((c) => ({ value: c.id, label: c.name })), chart.id, (id) => { view.chart = id; view.focus = null; draw(); }, 'Chart')
        : null,
      grid.el,
      heatScale(),
      detail);
  }

  function deck({ label, bucket, spots }, i) {
    return h('section', { class: 'block' },
      h('h2', { class: 'h2' }, label),
      i === 0 ? h('p', { class: 'hint' }, KEY) : null,
      h('ul', { class: 'status-list' }, spots.map((s) => {
        const st = stat(cfg.topic, bucket, keyOf(s));
        return h('li', null,
          h('span', null, s.hero && s.hero.hand ? [handTag(s.hero.hand), ' '] : null, s.title),
          pill(st));
      })));
  }

  function draw() {
    const t = totals();
    fill(main,
      t.n ? h('p', { class: 'lede' }, `${t.n} ${t.n === 1 ? 'answer' : 'answers'} in this chapter, ${pct(t.c / t.n)} right. `,
        h('a', { href: '#trends' }, 'See the trend'), '.')
        : h('p', { class: 'note' }, 'Nothing recorded yet. Play a drill and this page fills in.'),
      toPractise(),
      cfg.charts ? heatMap() : null,
      (cfg.decks || []).map(deck),
      h('section', { class: 'block block--reset' },
        view.confirming
          ? h('div', { class: 'confirm' },
            h('p', null, `Erase every answer recorded for ${cfg.name}?`),
            h('div', { class: 'actions' },
              h('button', { type: 'button', class: 'btn btn--quiet', onclick: () => { view.confirming = false; draw(); } }, 'Keep it'),
              h('button', { type: 'button', class: 'btn btn--danger', onclick: () => { resetProgress(cfg.topic); view.confirming = false; view.focus = null; draw(); } }, 'Erase')))
          : h('button', { type: 'button', class: 'linkbtn', onclick: () => { view.confirming = true; draw(); } }, `Reset progress for ${cfg.name}`)),
    );
  }

  draw();
}
