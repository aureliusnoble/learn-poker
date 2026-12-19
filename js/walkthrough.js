// The walkthrough: one concept shown at the table, a step at a time.
//
// A lesson is { id, title, practice: { route, label, params? }, steps: [...] }.
// `label` is the drill's name; `params` opens it on the matching filter.
// Each step has its own address (#learn-<id>-<n>), so the phone's back button
// goes back one step and a reload keeps your place.
//
// A lesson is drawn in the same frame as a drill (drillFrame in drill.js): the
// table at the same size and place, the words under it, and Back and Next
// pinned at the bottom. On a question step the answers take the buttons' place.
// Words that do not fit scroll inside their own zone; nothing hides under a bar.
// A step should hold one heading, about 30 words and at most one callout.
//
// A step may carry:
//   spot     the table to show (see table.js). Left out, the last table stays.
//   table    false to show no table: for a step that is about words, not action
//   chart    { lit, also, focus, litAs?, alsoAs? } to show the 13x13 chart in place of the
//            table. litAs / alsoAs: 'raise' (blue), 'call' (green), 'bluff' (orange), 'base' (grey)
//            It may also carry `board` (shared cards, set above the chart), `strip` with `at`
//            (a line of labels under it, one of them the step's own) and `after` (the chart
//            once the question is answered: any of the fields above, in place of the first)
//   focus    seats to ring
//   head     a short heading
//   text     one or more short paragraphs. **Double stars** mark a new term.
//   rows     [[label, value]] for things worth lining up
//   hug      true when every value is short: the value column hugs it (post-flop basics)
//   callout  { kind: 'term' | 'rule' | 'why' | 'watch' | 'tip', title?, text }
//   play     the right play here, in words
//   whatIf   [{ label, head?, spot?, text, play? }]: the same spot with one thing
//            changed. Switched on, it takes over the heading and the words.
//   ask      { q, options: [{ id, label, why? }], correct, why }: a question. The
//            way on waits for the answer. An option's own `why` says what is
//            wrong with that choice in particular. After the answer the step
//            shows the verdict, one sentence (`why`) and the play. `fact: true`
//            words a missed answer as "The answer", even when it reads like a play.
//   bars     { rows, max, marks? }: a few numbers as bars under the words (see bars in components.js)
//   ruler    true: the picture is the seats counted back from the button, not the table (see seatRuler in components.js)
//   after    the table once the question is answered: the play being made
//   expect   { by, play }: the engine that must agree with `play` (checked by the tests)
import { h, units } from './dom.js';
import { dealSuits, rangeGrid, withAxes, cardRow, bars, seatRuler } from './components.js';
import { readSpot, tableView, spotLine, readsList } from './table.js';
import { expand } from './ranges.js';
import { verdict, drillFrame, stepRow, orderAnswers, playLike, midSentence as said } from './drill.js';
import { record } from './store.js';
import { go } from './nav.js';
import { players } from './players.js';

const CALLOUT = { term: 'New word', rule: 'Rule', why: 'Why', watch: 'Watch out', tip: 'Remember' };
// One colour language on every chart.
const CHART_CLASS = { raise: 'is-in', value: 'is-in', call: 'is-c-call', bluff: 'is-c-bluff', base: 'is-base' };

/** Turns **marked** words into emphasis. Everything else stays plain text. */
function rich(text) {
  return String(text).split('**').map((part, i) => (i % 2 ? h('strong', null, part) : part));
}

const sameStart = (a, b) => a && b && (a.players || 6) === (b.players || 6)
  && a.hero.seat === b.hero.seat && a.hero.hand === b.hero.hand;

// What was on the table at the step just left, so a hand carries on from where
// it stopped, and the suits each hand was dealt, so they do not change mid-lesson.
let trail = null;
const dealt = {};

/**
 * `next`, when given, is where the last step's button goes: { route, params?, label }.
 * Left out, it is the lesson's own drill (`lesson.practice`); false, the button is Done.
 */
export function walkthrough(root, lesson, { back, route, step = 1, next = null }) {
  const steps = lesson.steps;
  const at = Math.max(0, Math.min(steps.length - 1, Math.round(step) - 1));
  const def = steps[at];
  const last = at === steps.length - 1;
  const frame = drillFrame(root, { back, kind: 'guide' });
  const address = (n) => (n <= 1 ? route : `${route}-${n}`);
  const suitsFor = (hand) => {
    if (!hand) return null;
    const key = `${lesson.id}:${hand}`;
    return dealt[key] || (dealt[key] = dealSuits(hand));
  };
  // A step without a table of its own keeps the one before it.
  let base = null;
  for (let i = 0; i <= at; i++) base = steps[i].spot || base;

  let shown = trail && trail.id === lesson.id && trail.step === at - 1 ? trail.shown : null;
  let variant = null; // which "what if" is switched on
  let tried = []; // wrong answers given to this step's question
  let solved = !def.ask; // answered, or shown the answer
  let won = false; // the right answer was picked (on the first or the second try)
  let seen = null; // the table on screen, kept while nothing about it changes

  // The lesson is done when its last question is answered (or, with no question, when its last step is reached).
  const finished = () => { if (last && solved) record('guide', 'done', lesson.id, true, { countsToday: false }); };
  finished();

  function table(spot, moving) {
    const hide = !!def.hideSeats && !solved;
    // The same table stays on screen while only the words change.
    if (seen && seen.spot === spot && seen.hide === hide && seen.variant === variant) return seen;
    const info = readSpot(spot);
    // Within one hand, the action picks up where it stopped.
    const carry = moving && shown && sameStart(shown.spot, spot) ? Math.min(shown.frames - 1, info.frames.length - 1) : 0;
    const view = tableView(spot, info, {
      suits: suitsFor(spot.hero.hand),
      animate: moving,
      startAt: carry,
      hideSeats: hide,
      plain: !spot.stacks && !spot.hero.stack,
      focus: variant == null ? def.focus || [] : [],
    });
    shown = { spot, frames: info.frames.length };
    trail = { id: lesson.id, step: at, shown };
    seen = { spot, hide, variant, el: view.el, view, facts: spotLine(spot, info, { hideSeat: hide, depth: !!spot.stacks }), reads: readsList(spot) };
    return seen;
  }

  function chart({ lit = [], also = [], focus = null, litAs = null, alsoAs = null }) {
    const on = new Set(lit.flatMap(expand));
    const dim = new Set(also.flatMap(expand));
    // The calling chapter's charts are about calls: green, with the 3-bets above them in blue.
    const calls = lesson.chapter === 'coldcall';
    const onCls = CHART_CLASS[litAs] || (calls ? CHART_CLASS.call : CHART_CLASS.raise);
    const dimCls = CHART_CLASS[alsoAs] || (calls ? CHART_CLASS.raise : CHART_CLASS.base);
    const grid = rangeGrid({ variant: 'grid--study' });
    grid.paint((hand) => `${on.has(hand) ? onCls : dim.has(hand) ? dimCls : ''} ${hand === focus ? 'is-focus' : ''}`);
    grid.el.setAttribute('role', 'img');
    grid.el.setAttribute('aria-label', 'The chart of all 169 starting hands');
    return withAxes(grid.el);
  }

  // The chart as the step stands: once its question is answered, `after` takes over.
  const chartNow = () => (solved && def.chart.after ? { ...def.chart, also: [], focus: null, ...def.chart.after } : def.chart);
  /** The chart, with the shared cards above it when the step gives a board. */
  function chartStage(c) {
    if (!c.board) return chart(c);
    return h('div', { class: 'rangebox' },
      c.board.length ? cardRow(c.board, { cls: 'rangebox__board', label: `The board: ${c.board.join(', ')}` }) : h('div', { class: 'rangebox__board' }),
      chart(c));
  }
  /** The line under the chart: every label, the step's own in bold. */
  const strip = (c) => (c.strip ? h('p', { class: 'factline strip' },
    c.strip.flatMap((x, i) => [i ? h('span', { class: 'factline__dot' }, ' · ') : null, i === c.at ? h('strong', null, x) : x])) : null);

  function pick(id) {
    const right = [].concat(def.ask.correct);
    if (right.includes(id)) {
      solved = true;
      won = true;
    } else {
      tried.push(id);
      // A second miss, or nothing left to choose between, and the answer is shown.
      if (tried.length >= 2 || def.ask.options.length - tried.length <= right.length) solved = true;
    }
    finished();
    draw(solved && !!def.after);
  }

  /** The question as it stands in the words: asked, tried once, or answered. */
  function question() {
    const ask = def.ask;
    const right = [].concat(ask.correct);
    const answers = ask.options.filter((o) => right.includes(o.id));
    const answer = answers.map((o) => said(o.label)).join(' or ');
    const miss = tried.length ? ask.options.find((o) => o.id === tried[tried.length - 1]) : null;
    if (!solved) {
      return h('div', { class: 'guide__q' },
        h('p', { class: 'ask' }, ask.q),
        miss ? verdict(false, `${miss.why || 'Not that one.'} Try again.`) : null);
    }
    const head = won ? (tried.length ? 'Right on the second try.' : 'Correct.')
      : `Not quite. ${!ask.fact && answers.every((o) => playLike(o.label)) ? 'The play' : 'The answer'}: ${answer}.`;
    return h('div', { class: 'guide__q guide__q--done' },
      h('p', { class: 'ask ask--asked' }, ask.q),
      verdict(won, head),
      !won && miss && miss.why ? h('p', { class: 'feedback__you' }, `You chose "${miss.label}". ${miss.why}`) : null,
      h('p', { class: 'feedback__rule' }, rich(ask.why)));
  }

  const onward = next || (next !== false && lesson.practice ? { route: lesson.practice.route, params: lesson.practice.params || null, label: lesson.practice.label } : null);
  const practise = () => (onward ? go(onward.route, onward.params || null) : go(back));

  // At a smaller table (js/players.js): a step's own line on that step. A lesson's line sits on its row of the chapter page.
  const tableNote = (def.notes && def.notes[players()]) || null;

  function draw(moving) {
    const v = variant == null ? null : def.whatIf[variant];
    const spot = (v && v.spot) || (solved && def.after) || base;
    const play = v ? v.play : def.play;
    const t = !def.chart && !def.ruler && def.table !== false && spot ? table(spot, moving) : null;
    // The cards a step is about are ringed at once when it only tells, and with the answer when it asks.
    if (t && solved && spot.mark) t.view.reveal();
    const c = def.chart ? chartNow() : null;
    const asking = !v && def.ask && !solved;
    const answered = !v && def.ask && solved;

    const body = h('div', { class: 'guide__body' },
      // A "what if" takes over the heading and the words, so the screen never argues with itself.
      h('h2', { class: 'guide__head' }, v ? v.head || v.label : def.head),
      !v && tableNote ? h('p', { class: 'tablenote' }, tableNote) : null,
      v ? h('p', { class: 'guide__text' }, rich(v.text))
        // Once the question is answered the words make way for the answer.
        : answered ? null : [].concat(def.text || []).map((x) => h('p', { class: 'guide__text' }, rich(x))),
      !v && def.bars ? bars(def.bars.rows, def.bars) : null,
      t && !answered ? t.reads : null,
      !v && def.ask ? question() : null,
      !v && solved && def.rows
        ? h('dl', { class: `cheat__rows${def.hug ? ' cheat__rows--hug' : ''}` }, def.rows.map(([k, val]) => h('div', null, h('dt', null, k), h('dd', null, val))))
        : null,
      solved && play
        ? h('p', { class: `guide__play${v ? ' guide__play--alt' : ''}` }, h('span', null, v ? 'Now the play is' : 'The play'), h('strong', null, play))
        : null,
      !v && solved && def.callout
        ? h('aside', { class: `callout callout--${def.callout.kind}` },
          h('p', { class: 'callout__label' }, CALLOUT[def.callout.kind], def.callout.title ? `: ${def.callout.title}` : ''),
          h('p', null, rich(def.callout.text)))
        : null,
      solved && def.whatIf
        ? h('div', { class: 'whatif' },
          h('p', { class: 'whatif__label' }, 'Change one thing'),
          h('div', { class: 'whatif__chips' },
            [{ label: def.base || 'As dealt' }, ...def.whatIf].map((w, i) => h('button', {
              type: 'button',
              class: i - 1 === (variant == null ? -1 : variant) ? 'chip is-on' : 'chip',
              'aria-pressed': String(i - 1 === (variant == null ? -1 : variant)),
              onclick: () => { variant = i === 0 ? null : i - 1; draw(false); },
            }, w.label))))
        : null,
      last && solved && !v && onward
        ? h('p', { class: 'guide__next' }, 'That is the lesson. Now practise it: ', h('strong', null, onward.label))
        : null);

    // The answers take the place of Back and Next; there is no button that waits to be enabled.
    const options = asking ? (orderAnswers(def.ask.options) || def.ask.options) : null;
    const foot = asking
      ? h('div', { class: `actions guide__ask ${options.some((o) => o.label.length > 14) || (options.length >= 3 && options.reduce((n, o) => n + o.label.length, 0) > 30) ? 'actions--stack' : 'actions--row'}` },
        options.map((o) => h('button', {
          type: 'button', class: 'btn choice', disabled: tried.includes(o.id), onclick: () => pick(o.id),
        }, units(o.label))))
      : h('div', { class: 'actions actions--next guide__nav' },
        at > 0 ? h('a', { class: 'btn btn--quiet guide__back', href: `#${address(at)}` }, 'Back') : null,
        last ? h('button', { type: 'button', class: 'btn btn--primary', onclick: practise }, onward ? 'Practise' : 'Done')
          : h('a', { class: 'btn btn--primary', href: `#${address(at + 2)}` }, 'Next'));

    frame.draw({
      progress: stepRow(at + 1, steps.length),
      stage: c ? chartStage(c) : def.ruler ? seatRuler(6) : t ? t.el : null,
      tall: !!c,
      facts: c ? strip(c) : t ? t.facts : null,
      body,
      foot,
    });
  }

  draw(true);
}
