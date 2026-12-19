// Calling a raise and set mining: the cheat sheet, the calculator, the three
// drills and "Your misses".
import { h, fill } from '../dom.js';
import { shell, segmented, rangeGrid, legend, handTag } from '../components.js';
import { LESSONS, CRITERIA, SET_CRITERIA, EQUITY_EXAMPLE, SET_MINING, CALL_SPOTS, CHEAT, TRICKS } from '../data/coldcall.js';
import { cheatSheet, lessonCards, setMath } from '../feedback.js';
import { spotDrill, deckOf, pickSpots } from '../spotdrill.js';
import { topicProgress } from '../topicprogress.js';
import { TOPIC, CHARTS, explain, nextCallSpot, nextSetSum, SET_HANDS, SUM_KINDS, READ_DECK, PRACTICE_POOL, callAt } from './model.js';
import { dealAt, deckAt } from '../players.js';

// The drills' names, as the chapter page lists them (see js/chapters.js).
const TITLES = { drill: 'Call, 3-bet or fold', spots: 'Read the table', sets: 'Set mine or fold', tool: 'Set-mining calculator' };

const study = { id: 'UTG', hand: null };
let filter = 'ALL';

function gapBar() {
  return h('figure', { class: 'gapbar', role: 'img', 'aria-label': 'Your hands from weakest to strongest: fold, then call, then 3-bet' },
    h('div', { class: 'gapbar__ends' }, h('span', null, 'Your weakest hands'), h('span', null, 'Your strongest')),
    h('div', { class: 'gapbar__zones' }, h('span', null, 'Fold'), h('span', null, 'Call'), h('span', null, '3-bet')));
}

/**
 * The three charts: pick the raiser, see the chart, tap a hand to be told the
 * play and the reason. The reason is the same sentence the drill gives.
 */
function chartBrowser(redraw) {
  // At your table, only raisers someone there can cold-call (js/players.js).
  const n = dealAt('coldcall').n;
  const charts = n >= 6 ? CHARTS : CHARTS.filter((c) => callAt(c.id, n));
  const chart = charts.find((c) => c.id === study.id) || charts[0];
  const src = chart.source;
  const grid = rangeGrid({ variant: 'grid--study grid--tap' });
  grid.paint((hand) => `${chart.classOf(hand)} ${chart.optional.has(hand) ? 'is-optional' : ''} ${hand === study.hand ? 'is-focus' : ''}`);
  grid.el.setAttribute('role', 'img');
  grid.el.setAttribute('aria-label', chart.title);
  grid.el.addEventListener('click', (e) => {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    study.hand = cell.dataset.hand === study.hand ? null : cell.dataset.hand;
    redraw();
  });
  const told = study.hand ? explain(chart, study.hand) : null;
  return h('section', { class: 'block' },
    h('h2', { class: 'h2' }, charts.length === CHARTS.length ? 'The three charts' : charts.length === 1 ? 'The chart at your table' : 'The charts at your table'),
    // A switch with one choice is no switch: with one chart left, its title says whose it is.
    charts.length > 1
      ? h('div', { class: 'callchart__pick' },
        segmented(charts.map((c) => ({ value: c.id, label: c.name })), chart.id, (id) => { study.id = id; study.hand = null; redraw(); }, 'Who raised'))
      : null,
    h('p', { class: 'lede' }, `${chart.title}, you call about ${Math.round(src.callPct)}% of hands.`),
    grid.el,
    legend([
      ...chart.categories.map((c) => ({ cls: c.cls, label: c.label })),
      { cls: 'is-blank is-optional', label: 'Optional 3-bets: call, or 3-bet a raiser who opens many hands. Chapter 3 lists more against the cutoff' },
    ]),
    told
      ? h('p', { class: 'detail callchart__told', 'aria-live': 'polite' }, handTag(study.hand), h('span', null, h('strong', null, `${told.play}. `), told.why))
      : h('p', { class: 'hint' }, 'Tap a hand for the play and the reason.'),
    h('dl', { class: 'cheat__rows' },
      [
        ['3-bet', src.value3bet.join(', ')],
        ['Optional 3-bets, against a raiser who opens many hands', src.optional3bet.join(', ')],
        ['Call', src.callLine],
      ].map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))));
}

function equityExample() {
  return h('section', { class: 'block' },
    h('h2', { class: 'h2' }, 'Two hands against a UTG raise'),
    h('p', { class: 'hint' }, `The book's example uses a UTG range of ${EQUITY_EXAMPLE.rangePct}% of hands, a little wider than the chart's: ${EQUITY_EXAMPLE.range}.`),
    h('table', { class: 'duel' }, h('tbody', null, EQUITY_EXAMPLE.hands.map((x) => h('tr', null,
      h('th', { scope: 'row' }, handTag(x.hand)),
      h('td', null, `Wins ${Math.round(x.equity)}%`),
      h('td', null, `${x.verdict === 'call' ? 'Call' : 'Fold'}. ${x.why}`))))));
}

const SHORTHAND = 'How to read the lists: s is suited, o is offsuit. A plus means "and better": JJ+ is jacks or better. A dash is a run: QQ-44 is queens down to fours.';

export function learnCall(root) {
  const main = shell(root, { title: 'Cheat sheet', back: 'ch-coldcall', chip: true });
  const [checks, sets] = CHEAT;
  const draw = () => fill(main,
    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Against a raise'),
      gapBar(),
      h('p', { class: 'hint' }, 'You need a better hand to call a raise than to make one.')),
    chartBrowser(draw),
    h('p', { class: 'hint' }, SHORTHAND),
    cheatSheet([], TRICKS),
    cheatSheet([checks, sets]),
    h('p', { class: 'hint' }, SET_MINING.chartFirst),
    h('a', { class: 'btn btn--quiet', href: '#call-tool' }, TITLES.tool),
    h('details', { class: 'more' }, h('summary', null, 'The reasoning in full'), lessonCards(LESSONS), equityExample()));
  draw();
}

/** The set-mining sum with the numbers in your hands: the call and the two stacks. */
export function setTool(root) {
  const main = shell(root, { title: TITLES.tool, back: 'ch-coldcall' });
  const state = { call: 3, you: 100, them: 100 };
  const LIMITS = { call: [2, 12, 0.5], you: [15, 250, 5], them: [15, 250, 5] };
  const out = h('div', { class: 'block' });
  const rows = {};

  function verdict(call, effective) {
    if (effective >= call * SET_MINING.ruleMultiple) return 'Deep enough. Now check the opponent: do they often have a strong hand, and will they pay you off?';
    if (effective >= call * SET_MINING.breakEvenMultiple) return SET_MINING.between;
    return 'Not enough to win. Fold.';
  }
  function update() {
    const effective = Math.min(state.you, state.them);
    for (const [key, row] of Object.entries(rows)) {
      row.output.textContent = `${state[key]}bb`;
      row.input.value = state[key];
      // The smaller stack is the one that counts.
      const small = key !== 'call' && state[key] === effective && state.you !== state.them;
      row.el.classList.toggle('is-small', small);
      row.tag.hidden = !small;
    }
    fill(out,
      setMath({ call: state.call, effective }),
      h('p', { class: 'note' }, verdict(state.call, effective)));
  }
  function set(key, value) {
    const [min, max] = LIMITS[key];
    state[key] = Math.max(min, Math.min(max, value));
    update();
  }
  function control(key, label) {
    const [min, max, step] = LIMITS[key];
    const id = `calc-${key}`;
    const output = h('output', { for: id });
    const tag = h('span', { class: 'setcalc__tag', hidden: true }, 'The smaller stack: all you can win');
    const input = h('input', { id, type: 'range', min, max, step, value: state[key], oninput: (e) => set(key, Number(e.target.value)) });
    const nudge = (by, name) => h('button', { type: 'button', class: 'setcalc__step', 'aria-label': `${label}: ${name}`, onclick: () => set(key, state[key] + by) }, by < 0 ? '−' : '+');
    const el = h('div', { class: 'calc__row' },
      h('label', { for: id }, label, output),
      h('div', { class: 'setcalc__ctl' }, nudge(-step, 'less'), input, nudge(step, 'more')),
      tag);
    rows[key] = { el, output, input, tag };
    return el;
  }

  fill(main,
    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'How often a small pair hits'),
      h('div', { class: 'dots', role: 'img', 'aria-label': '2 flops in 17 bring a set or better' },
        Array.from({ length: 17 }, (_, i) => h('i', { class: i === 5 || i === 13 ? 'is-hit' : '' }))),
      h('p', { class: 'hint' }, `About 1 flop in ${SET_MINING.hitOneIn} brings a set: 2 in every 17.`)),
    h('section', { class: 'calc' },
      control('call', 'The call'),
      control('you', 'Your stack'),
      control('them', 'Their stack'),
      out),
    h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Three checks, in order'),
      h('ul', { class: 'lesson__points' }, SET_CRITERIA.map((c) => h('li', null, h('strong', null, c.name), `. ${c.ask}`))),
      h('p', { class: 'hint' }, SET_MINING.chartFirst)),
    h('a', { class: 'btn btn--primary', href: '#call-sets' }, `Practise: ${TITLES.sets}`),
    h('a', { class: 'linkbtn', href: '#learn-call-setmine' }, 'Back to the lesson: Set mining'));
  update();
}

/** The three charts, hand by hand. `params.filter` opens it on one raiser. */
export function callDrill(root, params = {}) {
  // Opened with no raiser named, it is every raiser, whatever it was last left on.
  filter = CHARTS.some((c) => c.id === params.filter) ? params.filter : 'ALL';
  return spotDrill(root, {
    title: TITLES.drill,
    log: 'coldcall/drill',
    back: 'ch-coldcall',
    topic: TOPIC,
    bucket: 'hands',
    total: 12,
    banner: 'You have no read on the raiser, who makes it 3bb. Everyone has 100bb.',
    next: nextCallSpot(() => filter, { count: dealAt('coldcall').n }),
    filter: {
      label: 'Who raised',
      // At your table, only raisers someone there can cold-call (js/players.js).
      options: [{ value: 'ALL', label: 'All' }, ...CHARTS.filter((c) => c.id === filter || dealAt('coldcall').n >= 6 || callAt(c.id, dealAt('coldcall').n)).map((c) => ({ value: c.id, label: `vs ${c.id}` }))],
      get: () => filter,
      set: (v) => { filter = v; },
    },
  });
}

// The spots named by "Your misses", or null when it named none of ours.
function missed(pool, only) {
  if (!only || !only.length) return null;
  const some = pickSpots(pool, only);
  return some.length < pool.length ? some : null;
}

// Deals a deck in which some entries are sums to be made fresh each time.
const dealer = (deck, bucket) => {
  const deal = deckOf(deck, TOPIC, bucket);
  return (round) => {
    const s = deal(round);
    return s.make ? s.make() : s;
  };
};

/**
 * Whole hands where the other players decide it. `params.only` deals just the
 * spots named, for "Your misses": those may be set-mining hands and sums too,
 * each recorded where it belongs.
 */
export function callSpots(root, params = {}) {
  const only = missed(PRACTICE_POOL, params.only);
  const deck = only || deckAt('coldcall', READ_DECK);
  return spotDrill(root, {
    title: TITLES.spots,
    log: (spot) => [spot.bucket === 'sets' ? 'coldcall/sets' : 'coldcall/spots'],
    back: 'ch-coldcall',
    topic: TOPIC,
    bucket: 'spots',
    total: Math.min(12, deck.length),
    banner: only ? `Only the ${only.length === 1 ? 'one' : only.length} you missed.` : null,
    next: dealer(deck, 'spots'),
    criteria: CRITERIA,
  });
}

// A round of twelve: all seven hands, and five decisions from the stacks alone
// (call or fold?), each just before a hand that needs it. The two pure sums
// (what a call needs, what breaks even) are asked in Quick facts, not here.
export const SET_ROUND = 'shsshhshhshh';
const SUM_ORDER = [['enough', 'raiser'], ['enough', 'deep'], ['enough', 'you'], ['enough', 'deep'], ['enough', 'raiser']];

/** The 15-times rule: call or fold from the stacks, and whole hands. `params.only` deals just the ones named. */
export function setDrill(root, params = {}) {
  const only = missed([...SET_HANDS, ...SUM_KINDS], params.only);
  const hands = dealer(only || deckAt('coldcall', SET_HANDS), 'sets');
  let turn = 0;
  return spotDrill(root, {
    title: TITLES.sets,
    log: 'coldcall/sets',
    back: 'ch-coldcall',
    topic: TOPIC,
    bucket: 'sets',
    total: only ? only.length : SET_ROUND.length,
    depth: true,
    criteria: SET_CRITERIA,
    banner: only ? `Only the ${only.length === 1 ? 'one' : only.length} you missed.` : null,
    next: (round) => {
      // A new round starts the pattern again.
      if (round.i === 0 && !round.retrying) turn = 0;
      const at = turn++;
      if (only || SET_ROUND[at % SET_ROUND.length] === 'h') return hands(round);
      const sumsSoFar = [...SET_ROUND.slice(0, at % SET_ROUND.length)].filter((c) => c === 's').length;
      return nextSetSum(...SUM_ORDER[sumsSoFar % SUM_ORDER.length]);
    },
  });
}

export function progressCall(root) {
  topicProgress(root, {
    back: 'ch-coldcall',
    topic: TOPIC,
    name: 'calling a raise',
    buckets: ['hands', 'spots', 'sets'],
    practice: { route: 'call-spots' },
    charts: {
      list: CHARTS,
      bucket: 'hands',
      describe: (chart, hand) => {
        const told = explain(chart, hand);
        return `${told.play}. ${told.why}`;
      },
    },
    decks: [
      { label: TITLES.spots, bucket: 'spots', spots: CALL_SPOTS },
      { label: 'Set-mining hands', bucket: 'sets', spots: SET_HANDS },
      { label: 'Set-mining sums', bucket: 'sets', spots: SUM_KINDS },
    ],
  });
}
