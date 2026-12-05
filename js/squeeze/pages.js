// A raise and a caller: the cheat sheet, the two drills, the size tool and "Your misses".
import { h, fill } from '../dom.js';
import { shell, segmented } from '../components.js';
import { SPOTS, CHEAT, TRICKS, SIZE_NOTE, SQUEEZE_PER_CALLER, SQUEEZE_MULTIPLE, MIN_RAISE } from '../data/squeeze.js';
import { cheatSheet, chartStudy } from '../feedback.js';
import { spotDrill, deckOf, pickSpots } from '../spotdrill.js';
import { topicProgress } from '../topicprogress.js';
import { threeBetSize } from '../sizing.js';
import { bb } from '../table.js';
import { stat } from '../store.js';
import { chapterOf, nextSteps } from '../chapters.js';
import { TOPIC, CHARTS, STUDY_CHARTS, FILTERS, nextSqueezeSpot, dressed, handStat, describePlay } from './model.js';

const DRILL = 'Squeeze, over-call or fold';
const SPOTS_DRILL = 'Read the table';

const study = { id: STUDY_CHARTS[0].id };

export function learnSqueeze(root) {
  const main = shell(root, { title: 'Cheat sheet', back: 'ch-squeeze' });
  const draw = () => fill(main,
    cheatSheet([CHEAT[0]]),
    h('p', { class: 'hint' }, SIZE_NOTE),
    cheatSheet([CHEAT[1]]),
    h('h2', { class: 'h2' }, 'On the chart'),
    chartStudy(STUDY_CHARTS, study, draw),
    cheatSheet(CHEAT.slice(2), TRICKS),
    h('a', { class: 'btn btn--primary', href: '#sq-drill' }, `Practise: ${DRILL.toLowerCase()}`));
  draw();
}

let filter = 'ALL';

export function squeezeDrill(root, params = {}) {
  // A lesson opens the drill on what it taught. Opened from anywhere else, it deals everything.
  filter = FILTERS.some((f) => f.value === params.filter) ? params.filter : 'ALL';
  const lessons = chapterOf('squeeze').lessons;
  return spotDrill(root, {
    title: DRILL,
    log: 'squeeze/drill',
    back: 'ch-squeeze',
    topic: TOPIC,
    bucket: 'hands',
    total: 12,
    next: (round) => {
      const spot = nextSqueezeSpot(round, filter);
      const { banner } = FILTERS.find((f) => f.value === filter);
      return banner && round.i === 0 ? { ...spot, banner } : spot;
    },
    filter: {
      label: 'Hands to deal',
      options: FILTERS.map(({ value, label }) => ({ value, label })),
      get: () => filter,
      set: (v) => { filter = v; },
    },
    // After the first lesson's hands, the second lesson comes before the next drill.
    steps: (round) => {
      const steps = nextSteps('squeeze/drill', { missed: round.misses.length > 0 });
      const lesson = filter === 'squeeze' ? lessons[1] : null;
      return lesson && !stat('guide', 'done', lesson.id)
        ? [{ route: lesson.route, title: `Next lesson: ${lesson.title}`, text: lesson.blurb }, ...steps]
        : steps;
    },
  });
}

export function squeezeSpots(root, params = {}) {
  const spots = pickSpots(SPOTS, params.only);
  const deck = deckOf(spots, TOPIC, 'spots');
  return spotDrill(root, {
    title: SPOTS_DRILL,
    log: 'squeeze/spots',
    back: 'ch-squeeze',
    topic: TOPIC,
    bucket: 'spots',
    total: spots.length,
    next: (round) => {
      let spot = deck(round);
      // A hand the book plays against its own chart never opens a round: the rule comes before the exception.
      if (spot.judgement && round.i === 0 && round.deck.length) {
        round.deck.splice(1 + Math.floor(Math.random() * round.deck.length), 0, spot);
        spot = round.deck.shift();
      }
      return dressed(spot);
    },
  });
}

export function progressSqueeze(root) {
  topicProgress(root, {
    back: 'ch-squeeze',
    topic: TOPIC,
    name: 'squeezing and over-calling',
    buckets: ['hands', 'spots'],
    charts: { list: CHARTS, bucket: 'hands', describe: describePlay, statOf: handStat },
    decks: [{ label: SPOTS_DRILL, bucket: 'spots', spots: SPOTS }],
    practice: { route: 'sq-spots' },
  });
}

// ---- The size of a squeeze, worked through

const RAISES = [2, 2.5, 3, 4];

export function squeezeTool(root) {
  const main = shell(root, { title: 'Squeeze sizes', back: 'ch-squeeze' });
  const state = { raise: 3, callers: 1, inPosition: false };

  function draw() {
    const { raise, callers, inPosition } = state;
    // The sum is the one the drill marks, so the two can never differ.
    const seats = ['MP', 'CO'].slice(0, callers);
    const spot = {
      hero: { seat: inPosition ? 'BTN' : 'BB', hand: 'AA' },
      action: [['UTG', 'raise', raise], ...seats.map((seat) => [seat, 'call'])],
    };
    const small = raise <= MIN_RAISE.size;
    if (small) spot.sizeBase = MIN_RAISE.sizeAs;
    const size = threeBetSize(spot);
    const total = size.options.find((o) => o.id === size.correct).label;
    const from = small ? MIN_RAISE.sizeAs : raise;
    const multiple = inPosition ? SQUEEZE_MULTIPLE.inPosition : SQUEEZE_MULTIPLE.outOfPosition;
    const row = (k, v) => h('div', null, h('dt', null, k), h('dd', null, v));

    fill(main,
      h('p', { class: 'lede' }, 'Set the table and read off the size. A squeeze is your 3-bet, plus 3bb for every caller.'),
      h('section', { class: 'calc' },
        h('div', { class: 'calc__row' },
          h('p', { class: 'calc__label' }, 'Their raise'),
          segmented(RAISES.map((r) => ({ value: r, label: bb(r) })), raise, (v) => { state.raise = v; draw(); }, 'Their raise')),
        h('div', { class: 'calc__row' },
          h('p', { class: 'calc__label' }, 'Callers'),
          segmented([1, 2].map((n) => ({ value: n, label: n === 1 ? 'One' : 'Two' })), callers, (v) => { state.callers = v; draw(); }, 'Callers')),
        h('div', { class: 'calc__row' },
          h('p', { class: 'calc__label' }, 'Against the raiser you are'),
          segmented([{ value: true, label: 'In position' }, { value: false, label: 'Out of position' }], inPosition, (v) => { state.inPosition = v; draw(); }, 'Position'))),
      h('section', { class: 'cheat__block', 'aria-live': 'polite' },
        h('div', { class: 'headline' },
          h('div', null,
            h('p', { class: 'eyebrow' }, 'Squeeze to'),
            h('p', { class: 'headline__figure' }, total))),
        h('dl', { class: 'cheat__rows' },
          small ? row(`A ${bb(raise)} raise is a min-raise`, `Work from ${bb(from)}`) : null,
          row(`Your 3-bet, ${inPosition ? 'in' : 'out of'} position`, `${multiple} × ${bb(from)} = ${bb(multiple * from)}`),
          row(callers === 1 ? 'One caller' : 'Two callers', `+ ${bb(callers * SQUEEZE_PER_CALLER)}`),
          row('In total', multiple * from + callers * SQUEEZE_PER_CALLER === Number(total.replace('bb', ''))
            ? total : `${bb(multiple * from + callers * SQUEEZE_PER_CALLER)}, so ${total}`))),
      h('p', { class: 'hint' }, 'In position means you act after the raiser on every later round: on the button, for one. In the blinds you are out of position. Bets are made in half big blinds, so a sum that lands between is rounded.'),
      h('a', { class: 'btn btn--primary', href: '#sq-drill' }, `Practise: ${DRILL.toLowerCase()}`));
  }
  draw();
}
