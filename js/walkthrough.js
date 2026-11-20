// The walkthrough: one concept shown at the table, a step at a time.
//
// A lesson is { id, title, practice: { route, label, params? }, steps: [...] }.
// `label` is the drill's name; `params` opens it on the matching filter.
// Each step has its own address (#learn-<id>-<n>), so the phone's back button
// goes back one step and a reload keeps your place.
//
// A step may carry:
//   spot     the table to show (see table.js). Left out, the last table stays.
//   table    false to show no table: for a step that is about words, not action
//   chart    { lit, also, focus } to show the 13x13 chart in place of the table
//   focus    seats to ring
//   head     a short heading
//   text     one or more short paragraphs. **Double stars** mark a new term.
//   rows     [[label, value]] for things worth lining up
//   callout  { kind: 'term' | 'rule' | 'why' | 'watch' | 'tip', title?, text }
//   play     the right play here, in words
//   whatIf   [{ label, head?, spot?, text, play? }]: the same spot with one thing
//            changed. Switched on, it takes over the heading and the words.
//   ask      { q, options: [{ id, label, why? }], correct, why }: a question. The
//            rest of the step, and the way on, wait for the answer. An option's
//            own `why` says what is wrong with that choice in particular.
//   after    the table once the question is answered: the play being made
//   expect   { by, play }: the engine that must agree with `play` (checked by the tests)
import { h, fill, units } from './dom.js';
import { shell, dealSuits, rangeGrid } from './components.js';
import { readSpot, tableView, spotFacts, readsList, SEAT_NAMES } from './table.js';
import { describeHand, expand } from './ranges.js';
import { verdict } from './drill.js';
import { record } from './store.js';
import { go } from './nav.js';

const CALLOUT = { term: 'New word', rule: 'Rule', why: 'Why', watch: 'Watch out', tip: 'Remember' };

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

// An answer as it reads mid-sentence: 'Raise to 3bb' becomes 'raise to 3bb', 'UTG' stays.
const said = (label) => (/^[A-Z][a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label);

/** `after` is the lesson that follows this one in its chapter, if any. */
export function walkthrough(root, lesson, { back, route, step = 1, after = null }) {
  const steps = lesson.steps;
  const at = Math.max(0, Math.min(steps.length - 1, Math.round(step) - 1));
  const def = steps[at];
  const last = at === steps.length - 1;
  const main = shell(root, { title: lesson.title, back });
  main.classList.add('page--guide');
  const address = (n) => (n <= 1 ? route : `${route}-${n}`);
  const suitsFor = (hand) => {
    if (!hand) return null;
    const key = `${lesson.id}:${hand}`;
    return dealt[key] || (dealt[key] = dealSuits(hand));
  };
  // A step without a table of its own keeps the one before it.
  let base = null;
  for (let i = 0; i <= at; i++) base = steps[i].spot || base;

  // Reaching the end is finishing the lesson.
  if (last) record('guide', 'done', lesson.id, true, { countsToday: false });

  let shown = trail && trail.id === lesson.id && trail.step === at - 1 ? trail.shown : null;
  let variant = null; // which "what if" is switched on
  let tried = []; // wrong answers given to this step's question
  let solved = !def.ask; // answered, or shown the answer

  function table(spot, moving) {
    const info = readSpot(spot);
    // Within one hand, the action picks up where it stopped.
    const carry = moving && shown && sameStart(shown.spot, spot) ? Math.min(shown.frames - 1, info.frames.length - 1) : 0;
    const hide = !!def.hideSeats && !solved;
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
    return h('section', { class: 'spot' },
      view.el,
      h('div', { class: 'spot__meta' },
        h('p', { class: 'spot__hand' },
          spot.hero.hand ? h('strong', null, describeHand(spot.hero.hand)) : null,
          hide ? null : [spot.hero.hand ? ' · ' : 'You are in the ', spot.hero.hand ? SEAT_NAMES[spot.hero.seat] : SEAT_NAMES[spot.hero.seat].toLowerCase()]),
        hide ? null : spotFacts(info, { depth: !!spot.stacks })),
      readsList(spot));
  }

  function chart({ lit = [], also = [], focus = null }) {
    const on = new Set(lit.flatMap(expand));
    const dim = new Set(also.flatMap(expand));
    const grid = rangeGrid({ variant: 'grid--study' });
    grid.paint((hand) => `${on.has(hand) ? 'is-in' : dim.has(hand) ? 'is-base' : ''} ${hand === focus ? 'is-focus' : ''}`);
    grid.el.setAttribute('role', 'img');
    grid.el.setAttribute('aria-label', 'The chart of all 169 starting hands');
    return grid.el;
  }

  function pick(id) {
    const right = [].concat(def.ask.correct);
    if (right.includes(id)) {
      solved = true;
    } else {
      tried.push(id);
      // A second miss, or nothing left to choose between, and the answer is shown.
      if (tried.length >= 2 || def.ask.options.length - tried.length <= right.length) solved = true;
    }
    draw(solved && !!def.after, '.guide__ask');
  }

  function question() {
    const ask = def.ask;
    const right = [].concat(ask.correct);
    const answer = ask.options.filter((o) => right.includes(o.id)).map((o) => said(o.label)).join(' or ');
    if (!solved) {
      const miss = tried.length ? ask.options.find((o) => o.id === tried[tried.length - 1]) : null;
      return h('div', { class: 'guide__ask' },
        h('p', { class: 'ask' }, ask.q),
        miss ? verdict(false, `${miss.why || 'Not that one.'} Try again.`) : null,
        h('div', { class: `actions ${ask.options.some((o) => o.label.length > 14) ? 'actions--stack' : ''}` },
          ask.options.map((o) => h('button', {
            type: 'button', class: 'btn btn--quiet choice', disabled: tried.includes(o.id), onclick: () => pick(o.id),
          }, units(o.label)))));
    }
    const ok = tried.length === 0;
    // What was wrong with the last choice made, when the answer had to be shown.
    const miss = ok ? null : ask.options.find((o) => o.id === tried[tried.length - 1]);
    return h('div', { class: 'guide__ask' },
      h('p', { class: 'ask' }, ask.q),
      verdict(ok, ok ? `Correct: ${answer}.` : `The answer: ${answer}.`),
      miss && miss.why ? h('p', { class: 'feedback__you' }, `You chose "${miss.label}". ${miss.why}`) : null,
      h('p', { class: 'feedback__rule' }, rich(ask.why)));
  }

  const practise = () => go(lesson.practice.route, lesson.practice.params || null);

  function draw(moving, bring) {
    const v = variant == null ? null : def.whatIf[variant];
    const spot = (v && v.spot) || (solved && def.after) || base;
    const play = v ? v.play : def.play;

    fill(main,
      h('div', { class: 'progress' },
        h('div', { class: 'progress__track' }, h('div', { class: 'progress__fill', style: `width:${((at + 1) / steps.length) * 100}%` })),
        h('span', { class: 'progress__count' }, `Step ${at + 1} of ${steps.length}`)),
      def.chart ? chart(def.chart) : def.table === false || !spot ? null : table(spot, moving),
      h('div', { class: 'guide__body' },
        // A "what if" takes over the heading and the words, so the screen never argues with itself.
        h('h2', { class: 'guide__head' }, v ? v.head || v.label : def.head),
        v ? h('p', { class: 'guide__text' }, rich(v.text))
          : [].concat(def.text || []).map((t) => h('p', { class: 'guide__text' }, rich(t))),
        !v && def.ask ? question() : null,
        !v && solved && def.rows
          ? h('dl', { class: 'cheat__rows' }, def.rows.map(([k, val]) => h('div', null, h('dt', null, k), h('dd', null, val))))
          : null,
        !v && solved && def.callout
          ? h('aside', { class: `callout callout--${def.callout.kind}` },
            h('p', { class: 'callout__label' }, CALLOUT[def.callout.kind], def.callout.title ? `: ${def.callout.title}` : ''),
            h('p', null, rich(def.callout.text)))
          : null,
        solved && play
          ? h('p', { class: `guide__play${v ? ' guide__play--alt' : ''}` }, h('span', null, v ? 'Now the play is' : 'The play'), h('strong', null, play))
          : null,
        solved && def.whatIf
          ? h('div', { class: 'whatif' },
            h('p', { class: 'whatif__label' }, 'Change one thing'),
            h('div', { class: 'whatif__chips' },
              [{ label: def.base || 'As dealt' }, ...def.whatIf].map((w, i) => h('button', {
                type: 'button',
                class: i - 1 === (variant == null ? -1 : variant) ? 'chip is-on' : 'chip',
                'aria-pressed': String(i - 1 === (variant == null ? -1 : variant)),
                onclick: () => { variant = i === 0 ? null : i - 1; draw(false, '.guide__head'); },
              }, w.label))))
          : null,
        last && solved
          ? h('div', { class: 'guide__next' },
            h('p', null, 'That is the lesson. Now practise it: ', h('strong', null, lesson.practice.label), '.'),
            after ? h('a', { class: 'linkbtn', href: `#${after.route}` }, `Or go on to the next lesson: ${after.title}`) : null)
          : null),
      h('div', { class: 'actions actions--next guide__nav' },
        at > 0 ? h('a', { class: 'btn btn--quiet guide__back', href: `#${address(at)}` }, 'Back') : null,
        !solved ? h('button', { type: 'button', class: 'btn btn--primary', disabled: true }, 'Answer to go on')
          : last ? h('button', { type: 'button', class: 'btn btn--primary', onclick: practise }, 'Practise')
          : h('a', { class: 'btn btn--primary', href: `#${address(at + 2)}` }, 'Next')),
    );
    // New words must not arrive under the pinned buttons.
    const target = bring ? main.querySelector(bring) : null;
    if (target) target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  draw(true, null);
}
