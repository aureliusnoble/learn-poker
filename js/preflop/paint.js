// Paint the range: fill in a seat's chart from memory, then see the difference.
// "One seat later" fills the earlier seat in and asks only for what the next one adds.
// A round is every chart once, tightest first. Each chart is one answer.
import { h, fill, pct } from '../dom.js';
import { shell, rangeGrid, legend, handTag } from '../components.js';
import { POS, LADDER, ROW_KEYS, sortHands, rowOf, rowRule, atSeat } from '../ranges.js';
import { record, batch, logAnswer } from '../store.js';
import { newRound, score, dueRetry, roundOver, progressRow, verdict, roundSummary, SOLID } from '../drill.js';
import { nextSteps } from '../chapters.js';
import { TOPIC, handStat, hooksFor } from './model.js';
import { filterRow, hookNote } from './parts.js';

const MODES = {
  blank: {
    title: 'Paint the range',
    log: 'open/paint',
    steps: LADDER.map((to) => ({ key: to, from: null, to, label: to === 'CO' ? 'CO · SB' : to })),
  },
  layers: {
    title: 'One seat later',
    log: 'open/layers',
    steps: LADDER.slice(1).map((to, i) => ({ key: `${LADDER[i]}>${to}`, from: LADDER[i], to, label: `${LADDER[i]} to ${to}` })),
  },
};
const filters = { blank: 'ALL', layers: 'ALL' };

/** Where one chart's results are kept: one answer per chart checked. */
export const paintKey = (step) => `chart:${step.key}`;
export const PAINT_STEPS = [...MODES.layers.steps, ...MODES.blank.steps];

const RULES_SHOWN = 4;
const list = (hands, max = 8) => (hands.length > max ? `${hands.slice(0, max).join(', ')} and ${hands.length - max} more` : hands.join(', '));
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const paintDrill = (mode) => (root, params = {}) => {
  const layered = mode === 'layers';
  const { title, log, steps } = MODES[mode];
  if (params.filter === 'ALL' || steps.some((s) => s.key === params.filter)) filters[mode] = params.filter;
  const main = shell(root, { title, back: 'ch-open' });
  const stroke = { ended: 0 }; // when the last touch on the chart lifted
  pressAfterStroke(main, stroke);

  let round;
  let step;
  let base; // hands filled in already: the earlier seat's
  let target; // hands to paint
  let selected;
  let checked; // the result on screen, or null while painting
  let second; // true while a missed chart is having its second try
  let fixing; // true once "Fix it" has been tapped: later checks are not marked
  let undo; // what Clear wiped, until the next square is painted

  function start() {
    const queue = steps.filter((s) => filters[mode] === 'ALL' || s.key === filters[mode]);
    round = newRound(queue.length);
    round.queue = queue;
    round.share = 0;
    ask();
  }

  function ask() {
    const again = dueRetry(round);
    second = !!again;
    step = again ? again.step : round.queue.shift();
    base = step.from ? POS[step.from].hands : new Set();
    target = new Set([...POS[step.to].hands].filter((hand) => !base.has(hand)));
    selected = new Set();
    checked = null;
    fixing = false;
    undo = null;
    draw();
  }

  function check() {
    if (!selected.size) return;
    const missed = sortHands([...target].filter((hand) => !selected.has(hand)));
    const extra = sortHands([...selected].filter((hand) => !target.has(hand)));
    const hits = target.size - missed.length;
    const perfect = !missed.length && !extra.length;
    checked = { missed, extra, hits, perfect };
    // A chart put right with "Fix it" has been marked already.
    if (!fixing) {
      const share = Math.max(0, (hits - extra.length) / target.size);
      const wrong = new Set([...missed, ...extra]);
      // Hand-by-hand marks only come from a real attempt: at least half the chart found, and not painted wholesale.
      const real = hits * 2 >= target.size && extra.length <= target.size;
      batch(() => {
        // One chart is one answer, however many squares it has.
        record(TOPIC, 'paint', paintKey(step), perfect);
        // A second try is not a new answer, so it stays out of the history.
        if (!second) logAnswer(log, share, round.t);
        if (real) {
          for (const hand of wrong) record(TOPIC, 'hands', `${step.to}:${hand}`, false, { countsToday: false });
          // A hand missed before and placed right this time has earned its mark too.
          for (const hand of POS[step.to].dist.keys()) {
            const st = handStat(step.to, hand);
            if (!base.has(hand) && !wrong.has(hand) && st && st.n > st.c && st.b < SOLID) {
              record(TOPIC, 'hands', `${step.to}:${hand}`, true, { countsToday: false });
            }
          }
        }
      });
      if (!second) round.share += share;
      score(round, step.key, perfect, null, { step, missed, extra });
    }
    draw();
  }

  /** Back to the chart with the right squares kept and the wrong ones wiped. */
  function fixIt() {
    selected = new Set([...selected].filter((hand) => target.has(hand)));
    checked = null;
    fixing = true;
    undo = null;
    draw();
  }

  function summary() {
    const missed = round.misses.length > 0;
    roundSummary(main, round, {
      back: 'ch-open',
      again: start,
      note: missed ? `A chart counts when every hand on it is right. On average you had ${pct(round.share / round.total)} of each chart.` : null,
      next: nextSteps(log, { missed }),
      missRow: (it) => [
        [h('span', { class: 'hand' }, it.step.label)],
        [it.missed.length ? `You missed ${list(it.missed)}.` : '', it.extra.length ? `You painted ${list(it.extra)}, which you fold.` : ''].filter(Boolean).join(' '),
      ],
    });
  }

  const advance = () => (roundOver(round) ? summary() : ask());

  function draw() {
    const grid = rangeGrid({ variant: checked ? 'grid--study' : 'grid--paint' });
    const missed = new Set(checked ? checked.missed : []);
    const extra = new Set(checked ? checked.extra : []);
    grid.paint((hand) =>
      base.has(hand) ? 'is-base'
        : missed.has(hand) ? 'is-missed'
        : extra.has(hand) ? 'is-extra'
        : selected.has(hand) ? 'is-sel' : '');

    const counter = h('p', { class: 'paint__count' });
    const clear = h('button', { type: 'button', class: 'btn btn--quiet' });
    const checkBtn = h('button', { type: 'button', class: 'btn btn--primary', onclick: check }, 'Check');
    const refresh = () => {
      counter.textContent = `${selected.size} of ${target.size} painted`;
      // Checking an empty chart would only mark every hand as missed.
      checkBtn.disabled = !selected.size;
      clear.textContent = undo ? 'Undo' : 'Clear';
      clear.disabled = !undo && !selected.size;
    };
    clear.addEventListener('click', () => {
      if (undo) {
        selected = undo;
        undo = null;
      } else {
        undo = new Set(selected);
        selected = new Set();
      }
      draw();
    });
    refresh();
    if (!checked) wirePainting(grid, { locked: base, selected, stroke, onChange: () => { undo = null; refresh(); } });

    const where = step.to === 'CO' ? 'in the cutoff and the small blind' : atSeat(step.to, false);
    const prompt = layered
      ? `The hands you open ${atSeat(step.from, false)} are filled in. Paint the ${target.size} more you open ${atSeat(step.to, false)}.`
      : `${where[0].toUpperCase()}${where.slice(1)} you open ${target.size} of the 169 hands. Paint them.`;
    const options = [{ value: 'ALL', label: 'All' }, ...steps.map((s) => ({ value: s.key, label: s.label }))];
    const nextLabel = roundOver(round) ? 'See the round' : 'Next';

    fill(main,
      // A new selection is a new round: the charts checked so far are already saved.
      filterRow('Practise', options, filters[mode], (v) => { filters[mode] = v; start(); }),
      progressRow(round),
      second && !checked ? h('p', { class: 'banner' }, 'You missed this one earlier. Try it again.') : null,
      h('p', { class: 'prompt' }, prompt),
      layered && step.to === 'CO' && !checked
        ? h('p', { class: 'hint' }, "The small blind uses the cutoff's hands, so it has no step of its own.") : null,
      grid.el,
      checked ? resultBlock() : h('div', { class: 'paint__bar' },
        counter,
        h('span', { class: 'hint' }, 'Tap a square, or drag across several.')),
      !checked ? h('div', { class: 'actions' }, clear, checkBtn)
        : checked.perfect
          ? h('div', { class: 'actions' },
            h('button', { type: 'button', class: 'btn btn--primary btn--wide', onclick: advance }, nextLabel))
          // After a miss the first thing to do is put it right.
          : h('div', { class: 'actions' },
            h('button', { type: 'button', class: 'btn btn--quiet', onclick: advance }, nextLabel),
            h('button', { type: 'button', class: 'btn btn--primary', onclick: fixIt }, 'Fix it')),
    );
  }

  function resultBlock() {
    const { missed, extra, hits, perfect } = checked;
    // The problem first, then what went right.
    const found = hits === target.size ? `All ${target.size} right ones found.` : `${hits} of ${target.size} found.`;
    const line = perfect ? `All ${target.size} found, nothing extra.`
      : `${[missed.length ? `${missed.length} missed` : '', extra.length ? `${extra.length} too many` : ''].filter(Boolean).join(' and ')}. ${found}`;
    // The rule for each row that went wrong, in the order of the notes.
    const wrong = [...missed, ...extra];
    const rows = ROW_KEYS.filter((key) => wrong.some((hand) => rowOf(hand) === key));
    const hooks = [...new Set(rows.flatMap((key) => hooksFor(step.to, key, wrong.find((hand) => rowOf(hand) === key))))].slice(0, 2);
    return h('section', { class: 'block' },
      verdict(perfect, line),
      perfect ? null : legend([
        { cls: 'is-sel', label: 'Right' },
        { cls: 'is-missed', label: 'Missed' },
        { cls: 'is-extra', label: 'Should fold' },
      ]),
      missed.length ? h('p', { class: 'chips' }, h('span', { class: 'chips__label' }, 'You missed'), missed.map(handTag)) : null,
      extra.length ? h('p', { class: 'chips' }, h('span', { class: 'chips__label' }, 'You painted these, but they fold'), extra.map(handTag)) : null,
      rows.length
        ? h('ul', { class: 'hooks' },
          rows.slice(0, RULES_SHOWN).map((key) => h('li', null, rowRule(step.to, key))),
          rows.length > RULES_SHOWN
            ? h('li', null, `And ${count(rows.length - RULES_SHOWN, 'more row', 'more rows')}. The cheat sheet has every row.`) : null)
        : null,
      hooks.map(hookNote));
  }

  start();
};

/**
 * A browser can drop the click of a tap that lands within about a quarter of a
 * second of a drag. So a button touched straight after a stroke on the chart
 * is pressed here if its click does not arrive, and a click that then arrives
 * late is ignored.
 */
function pressAfterStroke(main, stroke) {
  const SOON = 450;
  let waiting = null;
  let pressed = null;
  main.addEventListener('pointerup', (e) => {
    const button = e.target.closest ? e.target.closest('button') : null;
    if (!button || button.disabled || e.pointerType !== 'touch' || performance.now() - stroke.ended > SOON) return;
    clearTimeout(waiting);
    waiting = setTimeout(() => {
      waiting = null;
      if (!button.isConnected || button.disabled) return;
      pressed = { button, at: performance.now() };
      button.click();
    }, 60);
  }, true);
  main.addEventListener('click', (e) => {
    if (!e.isTrusted) return;
    clearTimeout(waiting);
    waiting = null;
    if (pressed && pressed.button === e.target.closest('button') && performance.now() - pressed.at < 600) {
      e.stopPropagation();
      e.preventDefault();
    }
    pressed = null;
  }, true);
}

/** Tap toggles a square; dragging carries the first square's change across the rest. */
function wirePainting(grid, { locked, selected, stroke, onChange }) {
  let brush = null;

  const apply = (cell) => {
    if (!cell || !grid.el.contains(cell)) return;
    const hand = cell.dataset.hand;
    if (locked.has(hand) || selected.has(hand) === (brush === 'add')) return;
    if (brush === 'add') selected.add(hand); else selected.delete(hand);
    cell.classList.toggle('is-sel', brush === 'add');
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
    brush = selected.has(cell.dataset.hand) ? 'remove' : 'add';
    apply(cell);
    try { grid.el.setPointerCapture(e.pointerId); } catch { /* not supported: taps still work */ }
  });
  grid.el.addEventListener('pointermove', (e) => { if (brush) apply(cellAt(e)); });
  // The stroke ends with the finger, and lets go of the pointer at once, so the
  // next tap lands wherever it is aimed.
  const stop = (e) => {
    if (brush) stroke.ended = performance.now();
    brush = null;
    try { grid.el.releasePointerCapture(e.pointerId); } catch { /* already released */ }
  };
  grid.el.addEventListener('pointerup', stop);
  grid.el.addEventListener('pointercancel', stop);
  grid.el.addEventListener('lostpointercapture', () => { brush = null; });
}
