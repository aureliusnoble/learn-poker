// Raise or fold: one seat, one hand, one decision.
// The same page runs the round of missed hands that "Your misses" starts.
import { h, fill, pick, units } from '../dom.js';
import { shell, dealSuits, handTag } from '../components.js';
import { readSpot, tableView, spotFacts, tablesWith, optionLabel, optionPhrase, SEATS_BY_COUNT } from '../table.js';
import { POS, OPEN_SIZE_BB, explain, describeHand, rowOf } from '../ranges.js';
import { record, recordTime, batch, logAnswer, logOf } from '../store.js';
import { roundNote } from '../trend.js';
import { newRound, score, dueRetry, roundOver, progressRow, verdict, roundSummary, onKeys, PASS } from '../drill.js';
import { nextSteps } from '../chapters.js';
import {
  TOPIC, pickHand, weakDeck, weakest, fromKeys, hooksFor, verdictLine, SEAT_OPTIONS, seatsFor, isSeatFilter,
} from './model.js';
import { filterRow, handMap, hookNote, workOn } from './parts.js';

const LOG = 'open/drill';
// Twenty snap decisions across all seats. One seat has fewer borderline hands, so its round is shorter.
const ROUND = { all: 20, seat: 12 };
let seatFilter = 'ALL';
let mixed = false; // deal tables of four and five as well as six

/** The round of missed hands. Opened by itself, it takes them from the record. */
export const weakDrill = (root, params = {}) => openDrill(root, { ...params, weak: true });

export function openDrill(root, params = {}) {
  if (isSeatFilter(params.filter)) seatFilter = params.filter;
  const chosen = fromKeys(params.only);
  const weak = chosen.length ? chosen : params.weak ? weakest(8) : null;
  const back = weak ? 'open-progress' : 'ch-open';
  const main = shell(root, { title: 'Raise or fold', back });
  main.classList.add('page--drill');

  if (weak && !weak.length) {
    fill(main,
      h('p', { class: 'note' }, 'Nothing to practise here yet. A hand you miss in a drill is kept on "Your misses" until you get it right again on a later day.'),
      h('div', { class: 'actions' }, h('a', { class: 'btn btn--primary btn--wide', href: '#open-drill' }, 'Raise or fold')));
    return null;
  }

  let round;
  let q;
  let result;
  let second; // true while a missed hand is having its second try

  function start() {
    // The misses round is those hands once each, with the hand next to each that goes the other way.
    const deck = weak ? weakDeck(weak) : null;
    round = newRound(deck ? deck.length : () => (seatFilter === 'ALL' ? ROUND.all : ROUND.seat));
    round.queue = deck;
    round.asked = [];
    round.easy = 0;
    round.slips = { many: 0, few: 0 };
    round.bySeat = {};
    ask();
  }

  function next() {
    if (weak) return round.queue.shift();
    // A couple of obvious hands in a full round, one in a short one: the rest sit next to a lowest hand.
    const easy = round.easy < Math.round(round.total / 10) && Math.random() < 0.12;
    if (easy) round.easy += 1;
    return pickHand(seatsFor(seatFilter), round.asked, { easy });
  }

  function ask() {
    const again = dueRetry(round);
    second = !!again;
    const { seat, hand } = again || next();
    const key = `${seat}:${hand}`;
    if (!second) round.asked.push(key);
    const players = mixed ? pick(tablesWith(seat)) : 6;
    const spot = { players, hero: { seat, hand } };
    const info = readSpot(spot);
    const suits = dealSuits(hand);
    q = {
      seat, hand, key, spot, info, suits,
      // With no seat in front of you, nobody has folded: you are first to act.
      first: SEATS_BY_COUNT[players][0] === seat,
      view: tableView(spot, info, { suits, plain: true }),
      t0: performance.now(),
    };
    result = null;
    draw();
  }

  function answer(raise) {
    if (result) return;
    const ms = performance.now() - q.t0;
    const info = explain(q.seat, q.hand);
    const ok = raise === info.inRange;
    result = { ok, raise, info };
    batch(() => {
      record(TOPIC, 'hands', q.key, ok);
      if (!second) recordTime(TOPIC, q.seat, ms);
      // A second try is not a new answer, and the misses round is only hands
      // already missed: neither goes into the history.
      if (!second && !weak) logAnswer(LOG, ok ? 1 : 0, round.t);
    });
    if (!ok && !second) {
      round.slips[raise ? 'many' : 'few'] += 1;
      round.bySeat[q.seat] = (round.bySeat[q.seat] || 0) + 1;
    }
    score(round, q.key, ok, null, { seat: q.seat, hand: q.hand });
    if (raise) {
      // The table shows what you did: the chips go in.
      const spot = { ...q.spot, action: [[q.seat, 'raise', OPEN_SIZE_BB]] };
      q.info = readSpot(spot);
      q.view = tableView(spot, q.info, { suits: q.suits, plain: true, startAt: q.info.frames.length - 2 });
    } else {
      q.view.finish();
    }
    draw();
  }

  function summary() {
    result = null;
    const missed = round.misses.length;
    const seats = Object.entries(round.bySeat).sort((a, b) => b[1] - a[1]);
    // The cheat sheet opens on the seat with the most misses.
    const onward = weak
      ? [
        { route: 'open-progress', title: 'Your misses', text: 'See what is left to practise' },
        { route: 'open-drill', title: 'Raise or fold', text: 'A full round of new hands' },
      ]
      : nextSteps(LOG, { missed: missed > 0 })
        .map((s) => (s.route === 'open-learn' && seats.length ? { ...s, params: { seat: seats[0][0] } } : s));
    const again = missed && !weak
      ? [{
        route: 'open-weak',
        params: { only: round.misses.map((m) => m.key) },
        title: missed === 1 ? 'Practise the hand you missed' : `Practise the ${missed} hands you missed`,
        text: 'Each one once, with the hand next to it that goes the other way',
      }]
      : [];
    // After a good round the next drill leads. After a poor one, the misses do.
    const good = round.right / round.total >= PASS;
    roundSummary(main, round, {
      back,
      again: start,
      note: weak ? null : roundNote(logOf(LOG), round.i, round.right),
      extra: workOn([
        { name: 'Raised hands that fold', n: round.slips.many, tip: 'The ranges are tighter than they feel. When you are not sure, fold.' },
        { name: 'Folded hands that raise', n: round.slips.few, tip: 'Each of these was the lowest hand of its row, or just above it. Look the row up on the cheat sheet.' },
      ], seats.length > 1
        ? h('p', { class: 'hint' }, `Misses by seat: ${seats.map(([seat, n]) => `${seat} ${n}`).join(', ')}.`)
        : null),
      next: good ? [...onward.slice(0, 1), ...again, ...onward.slice(1)] : [...again, ...onward],
      missRow: (it) => [[handTag(it.hand), h('span', { class: 'tag' }, it.seat)], verdictLine(it.seat, it.hand)],
    });
  }

  const advance = () => (roundOver(round) ? summary() : ask());

  function feedback() {
    const { ok, raise, info } = result;
    const said = (id) => optionPhrase(id, q.info);
    const head = ok ? 'Correct.'
      : `Not this time. You chose to ${said(raise ? 'raise' : 'fold')}; the play is to ${said(info.inRange ? 'raise' : 'fold')}.`;
    // On a miss, the way to remember this row, when there is one.
    const hook = ok ? null : hooksFor(q.seat, rowOf(q.hand), q.hand)[0];
    return h('div', { class: 'feedback__body' },
      verdict(ok, head),
      h('p', { class: 'feedback__rule' }, info.rule),
      hook ? hookNote(hook) : null,
      handMap(q.seat, q.hand));
  }

  function actions() {
    // Nothing moves on by itself: the feedback stays until Next is tapped.
    if (result) {
      return h('div', { class: 'actions actions--next' },
        h('button', { type: 'button', class: 'btn btn--primary btn--wide', onclick: advance },
          roundOver(round) ? 'See the round' : 'Next'));
    }
    return h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'btn btn--quiet choice', onclick: () => answer(false) }, optionLabel('fold', q.info)),
      h('button', { type: 'button', class: 'btn btn--primary choice', onclick: () => answer(true) }, units(optionLabel('raise', q.info))));
  }

  function draw() {
    const banner = second ? 'You missed this one earlier. Try it again.'
      : weak && round.i === 0
        ? `Only ${weak.length === 1 ? 'the hand you missed' : `the ${weak.length} hands you missed`}, each with the hand next to it that goes the other way.`
        : null;
    fill(main,
      // A new selection is a new round: the answers so far are already saved.
      weak ? null : filterRow('Practise', SEAT_OPTIONS, seatFilter, (v) => { seatFilter = v; start(); }),
      weak ? null : h('label', { class: 'oswitch' },
        h('input', { type: 'checkbox', checked: mixed, onchange: (e) => { mixed = e.target.checked; start(); } }),
        'Mix in tables of four and five players'),
      progressRow(round),
      banner ? h('p', { class: 'banner' }, banner) : null,
      h('section', { class: 'spot' },
        q.view.el,
        h('div', { class: 'spot__meta' },
          h('p', { class: 'spot__hand' }, h('strong', null, describeHand(q.hand)), ' · ', POS[q.seat].name),
          spotFacts(q.info))),
      h('p', { class: 'ask' }, `${q.first ? 'You are first to act.' : 'Everyone before you has folded.'} Raise or fold?`),
      result ? h('div', { class: 'feedback feedback--open', 'aria-live': 'polite' }, feedback()) : null,
      actions(),
    );
    if (result) main.querySelector('.feedback').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  const offKeys = onKeys({
    f: () => answer(false),
    r: () => answer(true),
    enter: () => (result ? advance() : false),
    ' ': () => (result ? advance() : false),
  });

  start();
  return offKeys;
}
