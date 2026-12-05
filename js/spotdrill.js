// The spot drill: one runner for every "what do you do here?" exercise.
// It seats the spot at the table, plays the action out, takes the answer (and
// the bet size, where a raise needs one), and explains the result.
//
// A spot is a table description (see table.js) plus:
//   key        what to record progress under (defaults to id)
//   topic, bucket   where to record it, when it differs from the drill's own
//   options    answer ids ('fold', 'call', '3bet' ...) or { id, label } objects
//   correct    the acceptable answer ids
//   question   optional wording; with no hero the spot is a plain question card
//   why        the reason, in a sentence or two
//   size       { when, key, question, options, correct, why }: asked after the
//              right raise is chosen                                 (optional)
//   leaks      { answerId: leakId } naming the kind of mistake       (optional)
//   note       a line for the feedback when the spot is an exception  (optional)
//   shuffle    false to keep written answers in the order given      (optional)
//   factors    [[criterionId, 'for' | 'against' | 'neutral', text]]  (optional)
//   math       { call, effective } for the set-mining sum            (optional)
//   lens       { chart, hand } to show the chart with the hand marked (optional)
//   hideSeats  true to leave seat names off the table until answered
//   hideDepth  true to keep the effective stack off the readout until answered
//   quick      true for a snap decision: its thinking time is recorded
import { h, fill, shuffle, units } from './dom.js';
import { shell, segmented, dealSuits, handTag } from './components.js';
import { describeHand } from './ranges.js';
import { record, recordTime, stat, batch, logAnswer, logOf } from './store.js';
import { roundNote } from './trend.js';
import { newRound, score, dueRetry, roundOver, progressRow, verdict, roundSummary, boxWeight, onKeys, LEAKS } from './drill.js';
import { readSpot, tableView, spotFacts, readsList, optionLabel, optionPhrase, SEAT_NAMES } from './table.js';
import { factorList, setMath, rangeLens } from './feedback.js';
import { nextSteps } from './chapters.js';

// Answers that decline to act are drawn quietly; the active ones carry the colour.
const QUIET = new Set(['fold', 'check', 'pass', 'none', 'no']);

const DEFAULT_QUESTION = {
  1: 'Raise or fold?',
  2: 'What is your play?',
  3: 'They 3-bet. What now?',
  4: 'They 4-bet. What now?',
};

const RAISES = new Set(['raise', 'open', 'iso', '3bet', '4bet', 'jam']);
const FLATS = new Set(['call', 'limp', 'check', 'pass']);

/** The kind of mistake a wrong answer is, when the spot does not say. */
export function inferLeak(spot, id) {
  const right = spot.correct;
  if (id === 'fold') return 'tight';
  if (right.every((x) => x === 'fold')) return RAISES.has(id) || FLATS.has(id) ? 'loose' : null;
  if (FLATS.has(id) && right.every((x) => RAISES.has(x))) return 'passive';
  if (RAISES.has(id) && right.every((x) => FLATS.has(x))) return 'wild';
  return null;
}

const keyOf = (s) => s.key || s.id;

/**
 * Deals from a fixed list of spots. The whole list goes round before any spot
 * comes up again, and the least settled spots come out first.
 */
export function deckOf(spots, topic, bucket) {
  return (round) => {
    const sig = spots.map(keyOf).join('|');
    if (round.deckSig !== sig || !round.deck.length) {
      // A weighted shuffle: the heavier a spot, the nearer the front it tends to land.
      const order = spots
        .map((s) => ({ s, at: Math.random() ** (1 / boxWeight(stat(s.topic || topic, s.bucket || bucket, keyOf(s)))) }))
        .sort((x, y) => y.at - x.at)
        .map((x) => x.s);
      // A reshuffle must not open with the spot just played.
      const last = round.recent[round.recent.length - 1];
      if (order.length > 1 && keyOf(order[0]) === last) order.push(order.shift());
      round.deck = order;
      round.deckSig = sig;
    }
    return round.deck.shift();
  };
}

/** The spots named in `only` (a list of keys), or all of them. */
export const pickSpots = (spots, only) => {
  const some = only && only.length ? spots.filter((s) => only.includes(keyOf(s))) : [];
  return some.length ? some : spots;
};

/**
 * cfg: { title, back, topic, bucket, total (a number, or a function of nothing),
 *        next(round), criteria?,
 *        log?: the exercise id for the history, or (spot) => ids,
 *        filter?: { options, get(), set(v), label }, depth?, onAnswer?(spot, result),
 *        banner?: a line above the first question, steps?: where to go after the round }
 */
export function spotDrill(root, cfg) {
  const main = shell(root, { title: cfg.title, back: cfg.back });
  main.classList.add('page--drill');

  let round;
  let spot;
  let info;
  let view;
  let choices;
  let phase; // 'ask' | 'size' | 'done' | 'summary'
  let result;
  let suits;
  let second; // true while a missed spot is having its second try
  let t0;

  const isCustom = (id) => spot.options.some((o) => typeof o !== 'string' && o.id === id);
  const phraseIn = (s, at, id) => {
    const custom = s.options.find((o) => typeof o !== 'string' && o.id === id);
    return custom ? custom.label : optionPhrase(id, at);
  };
  const phrase = (id) => phraseIn(spot, info, id);
  // "to fold", "not to 3-bet": the choice as it reads after "the play is".
  const inf = (p) => (p.startsWith('not ') ? `not to ${p.slice(4)}` : `to ${p}`);

  function start() {
    round = newRound(cfg.total);
    round.leaks = {};
    round.rules = new Set();
    ask();
  }

  function ask() {
    const again = dueRetry(round);
    second = !!again;
    spot = again || cfg.next(round);
    info = spot.hero ? readSpot(spot) : null;
    suits = spot.hero && spot.hero.hand ? dealSuits(spot.hero.hand) : null;
    choices = spot.options.map((o) => (typeof o === 'string' ? { id: o, label: optionLabel(o, info) } : o));
    // Written answers come out in a new order each time, so the position is no clue.
    // Sizes and seats keep their natural order.
    const written = spot.options.every((o) => typeof o !== 'string') && !choices.every((o) => /^[\d≈]/.test(o.label));
    if (spot.shuffle ?? written) choices = shuffle(choices);
    result = null;
    phase = 'ask';
    // Stacks are drawn only when the spot gives one: at 100bb all round they are noise.
    view = spot.hero ? tableView(spot, info, { suits, hideSeats: !!spot.hideSeats, plain: !spot.stacks && !spot.hero.stack }) : null;
    t0 = performance.now();
    draw();
  }

  function answer(id) {
    if (phase !== 'ask') return;
    const ok = spot.correct.includes(id);
    // The right raise still needs the right size.
    if (ok && spot.size && spot.size.when === id) {
      result = { id };
      phase = 'size';
      if (view) view.finish();
      return draw();
    }
    // `leaks: { call: false }` says a wrong answer is no habit to name: the usual play, wrong only here.
    const named = (spot.leaks || {})[id];
    finish({ id, ok, playOk: ok, leak: ok || named === false ? null : named || inferLeak(spot, id) });
  }

  function answerSize(sizeId) {
    if (phase !== 'size') return;
    const sizeOk = sizeId === spot.size.correct;
    record('table', 'sizes', spot.size.key, sizeOk, { countsToday: false });
    finish({ id: result.id, ok: sizeOk, playOk: true, sizeId, sizeOk, leak: sizeOk ? null : 'size' });
  }

  function finish(res) {
    const ms = performance.now() - t0;
    result = res;
    phase = 'done';
    if (view) {
      view.finish();
      view.reveal();
    }
    const topic = spot.topic || cfg.topic;
    const bucket = spot.bucket || cfg.bucket;
    batch(() => {
      // The hand is marked on the play. A wrong size is kept against the size, not the hand.
      record(topic, bucket, keyOf(spot), res.playOk);
      if (spot.quick && !second) recordTime(topic, bucket, ms);
      if (cfg.log && !second) logAnswer(logIds(), res.ok ? 1 : 0, round.t);
    });
    if (res.leak && !second) {
      round.leaks[res.leak] = (round.leaks[res.leak] || 0) + 1;
      const rule = res.leak === 'size' ? (spot.size || spot).rule : null;
      if (rule) round.rules.add(rule);
    }
    if (cfg.onAnswer) cfg.onAnswer(spot, res);
    score(round, keyOf(spot), res.ok, spot.quick ? ms : null, spot, { slip: res.playOk && !res.ok });
    // Nothing moves on by itself: the feedback stays until Next is tapped.
    draw();
  }

  const logIds = () => (typeof cfg.log === 'function' ? cfg.log(spot) : [cfg.log]);

  function leakReport() {
    const rows = Object.entries(round.leaks).sort((a, b) => b[1] - a[1]);
    if (!rows.length) return null;
    const tip = (id) => (id === 'size' && round.rules.size ? [...round.rules].join(' ') : LEAKS[id].tip);
    return h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'What to work on'),
      h('ul', { class: 'leaks' }, rows.map(([id, n]) => h('li', null,
        h('span', { class: 'leaks__name' }, LEAKS[id].name, h('span', { class: 'pill pill--missed' }, `${n} ${n === 1 ? 'time' : 'times'}`)),
        h('span', { class: 'leaks__tip' }, tip(id))))));
  }

  function advance() {
    if (!roundOver(round)) return ask();
    result = null;
    phase = 'summary';
    const log = cfg.log ? logIds()[0] : null;
    roundSummary(main, round, {
      back: cfg.back,
      again: start,
      note: log ? roundNote(logOf(log), round.i, round.right) : null,
      extra: leakReport(),
      next: cfg.steps ? cfg.steps(round) : nextSteps(log, { missed: round.misses.length > 0 }),
      missRow: (s, miss) => {
        const at = s.hero ? readSpot(s) : { toCall: 0, level: 2, callers: [], limpers: [] };
        const play = s.correct.map((id) => phraseIn(s, at, id)).join(' or ');
        const said = play.startsWith('not ') ? `Do ${play}` : play.replace(/^./, (c) => c.toUpperCase());
        return [
          [
            s.hero && s.hero.hand ? handTag(s.hero.hand) : null,
            s.hero && !s.hideSeats ? h('span', { class: 'tag' }, s.hero.seat) : null,
            h('span', { class: 'misses__title' }, s.title || ''),
          ],
          miss && miss.slip && s.size ? `Right play, wrong size. ${s.size.why}` : `${said}. ${s.why}`,
        ];
      },
    });
  }

  function feedback() {
    const right = spot.correct.map(phrase);
    const sized = spot.size && spot.correct.includes(spot.size.when);
    const lines = [];
    let head;
    if (result.sizeId && !result.sizeOk) {
      const label = (id) => spot.size.options.find((o) => o.id === id).label;
      head = 'Right play, wrong size.';
      lines.push(`You chose ${label(result.sizeId)}. It is ${label(spot.size.correct)}.${spot.size.explain ? ` ${spot.size.explain(result.sizeId) || ''}` : ''}`);
    } else if (result.ok) {
      const others = spot.correct.filter((id) => id !== result.id);
      head = others.length && !result.sizeId && !isCustom(others[0]) ? `Correct. You could also ${phrase(others[0])}.` : 'Correct.';
    } else if (isCustom(spot.correct[0])) {
      head = `Not this time. The answer: ${right.join(' or ')}.`;
      // A spot that is itself a size question can say what the wrong size would have suited.
      lines.push(`You said: ${phrase(result.id)}.${spot.explain ? ` ${spot.explain(result.id) || ''}` : ''}`);
    } else {
      const name = result.leak ? LEAKS[result.leak].name : 'Not this time';
      head = `${name}. You chose ${inf(phrase(result.id))}; the play is ${right.map(inf).join(' or ')}.`;
    }
    return h('div', { class: 'feedback__body' },
      verdict(result.ok, head),
      lines.map((text) => h('p', { class: 'feedback__you' }, text)),
      h('p', { class: 'feedback__rule' }, spot.why),
      sized && (result.sizeId || !result.ok) ? h('p', { class: 'feedback__rule' }, spot.size.why) : null,
      spot.note ? h('p', { class: 'feedback__note' }, spot.note) : null,
      spot.factors && (spot.criteria || cfg.criteria) ? factorList(spot.factors, spot.criteria || cfg.criteria) : null,
      spot.math ? setMath(spot.math) : null,
      spot.lens ? rangeLens(spot.lens.chart, spot.lens.hand) : null);
  }

  function filterRow(filter) {
    const row = segmented(filter.options, filter.get(), (v) => {
      // A new selection is a new round: the answers so far are already saved.
      filter.set(v);
      start();
    }, filter.label);
    // Long lists of choices wrap onto a second line.
    if (filter.options.length > 5) {
      row.classList.add('seg--wrap');
      row.style.setProperty('--per', filter.options.length > 8 ? 5 : 4);
    }
    return row;
  }

  function draw() {
    const sizing = phase === 'size';
    const opts = sizing ? spot.size.options : choices;
    const pick = sizing ? answerSize : answer;
    // Stacked when one label is long, or when three or more are too long together for one row on a phone.
    const wordy = opts.some((o) => o.label.length > 14) || (opts.length >= 3 && opts.reduce((n, o) => n + o.label.length, 0) > 30);
    const filter = cfg.filter;
    const done = phase === 'done';

    const choice = (o) => h('button', {
      type: 'button',
      class: `btn choice ${sizing || !QUIET.has(o.id) ? 'btn--primary' : 'btn--quiet'}`,
      onclick: () => pick(o.id),
    }, units(o.label));

    const limpers = info && info.level === 1 ? info.limpers.length : 0;
    const callers = info && info.level === 2 ? info.callers.length : 0;
    const question = sizing ? spot.size.question
      : spot.question
      || (limpers ? `${limpers === 1 ? 'A limper' : `${limpers} limpers`} in front. What is your play?`
        : callers ? `A raise and ${callers === 1 ? 'a caller' : `${callers} callers`}. What is your play?`
        : DEFAULT_QUESTION[info ? info.level : 2]);
    const banner = second ? 'You missed this one earlier. Try it again.' : spot.banner || (round.i === 0 ? cfg.banner : null);

    fill(main,
      filter ? filterRow(filter) : null,
      progressRow(round),
      banner ? h('p', { class: 'banner' }, banner) : null,
      spot.hero
        ? h('section', { class: 'spot' },
          view.el,
          h('div', { class: 'spot__meta' },
            h('p', { class: 'spot__hand' },
              spot.hero.hand ? h('strong', null, describeHand(spot.hero.hand)) : null,
              spot.hideSeats && !done ? null : [spot.hero.hand ? ' · ' : '', SEAT_NAMES[spot.hero.seat]]),
            spot.hideSeats ? null : spotFacts(info, { depth: !(spot.hideDepth && !done) && !!(cfg.depth || spot.math || spot.stacks || spot.hero.stack) })),
          readsList(spot))
        : null,
      h('p', { class: 'ask' }, question),
      done ? h('div', { class: 'feedback feedback--open', 'aria-live': 'polite' }, feedback()) : null,
      done
        ? h('div', { class: 'actions actions--next' },
          h('button', { type: 'button', class: 'btn btn--primary btn--wide', onclick: advance },
            roundOver(round) ? 'See the round' : 'Next'))
        : h('div', { class: `actions ${wordy ? 'actions--stack' : ''} ${opts.length > 4 ? 'actions--many' : ''}` }, opts.map(choice)),
    );
    if (done) main.querySelector('.feedback').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // At a desk, Enter or Space moves on.
  const next = () => (phase === 'done' ? advance() : false);
  const offKeys = onKeys({ enter: next, ' ': next });
  start();
  return offKeys;
}
