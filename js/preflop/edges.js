// Lowest hand: name the lowest hand a seat opens in one row of the chart.
// With every seat in play, one question in four runs the other way:
// which seat is the first to open this hand?
import { h, fill } from '../dom.js';
import { shell, seatStrip, rowCards, handCards, dealSuits, handTag } from '../components.js';
import { POS, rowHands, rowLabel, rowNoun, rowRule, rowOf, atSeat, handWords } from '../ranges.js';
import { record, batch, logAnswer, logOf } from '../store.js';
import { roundNote } from '../trend.js';
import { newRound, score, dueRetry, roundOver, progressRow, verdict, roundSummary, onKeys } from '../drill.js';
import { nextSteps } from '../chapters.js';
import { TOPIC, LADDER, pickRow, pickSeatQuestion, hooksFor, SEAT_OPTIONS, seatsFor, isSeatFilter } from './model.js';
import { filterRow, hookNote, workOn } from './parts.js';

const ROUND = 12;
const LOG = 'open/edges';
const REVERSED = 0.25; // share of questions that ask for the seat
let seatFilter = 'ALL';

const keyOf = (it) => (it.kind === 'seat' ? `first:${it.hand}` : `${it.seat}:${it.row}`);

/** The rule behind an item, as a sentence. */
function ruleOf(it) {
  if (it.kind === 'seat') return rowRule(it.first >= 0 ? LADDER[it.first] : LADDER[LADDER.length - 1], rowOf(it.hand));
  return rowRule(it.seat, it.row) + (POS[it.seat].sameAs ? " The small blind uses the cutoff's hands." : '');
}

export function edgesDrill(root, params = {}) {
  if (isSeatFilter(params.filter)) seatFilter = params.filter;
  const main = shell(root, { title: 'Lowest hand', back: 'ch-open' });
  main.classList.add('page--drill');

  let round;
  let q;
  let result;
  let second; // true while a missed question is having its second try

  function start() {
    round = newRound(ROUND);
    round.asked = [];
    round.slips = { many: 0, few: 0 };
    ask();
  }

  function ask() {
    const again = dueRetry(round);
    second = !!again;
    const it = again
      || (seatFilter === 'ALL' && Math.random() < REVERSED ? pickSeatQuestion(round.asked) : pickRow(seatsFor(seatFilter), round.asked));
    const key = keyOf(it);
    if (!second) round.asked.push(key);
    q = {
      ...it,
      key,
      correct: it.kind === 'seat' ? (it.first >= 0 ? LADDER[it.first] : null) : POS[it.seat].rows[it.row].lowest,
      // Suited rows show two cards of one suit; pairs and offsuit rows show two suits.
      suits: dealSuits(it.kind === 'seat' ? it.hand : it.row !== 'pairs' && it.row[1] === 's' ? 'AKs' : 'AKo'),
    };
    result = null;
    draw();
  }

  function answer(choice) {
    if (result) return;
    const ok = choice === q.correct;
    // Which way a miss went. Going lower than the lowest hand, or naming an
    // earlier seat, means opening too many hands; the reverse, too few.
    let slip = null;
    if (!ok && q.kind === 'row') {
      const all = rowHands(q.row);
      const at = (hand) => (hand == null ? -1 : all.indexOf(hand));
      slip = at(choice) > at(q.correct) ? 'many' : 'few';
    } else if (!ok) {
      const at = (seat) => (seat == null ? LADDER.length : LADDER.indexOf(seat));
      slip = at(choice) < at(q.correct) ? 'many' : 'few';
    }
    result = { ok, choice, slip };
    batch(() => {
      record(TOPIC, 'edges', q.key, ok);
      if (!second) logAnswer(LOG, ok ? 1 : 0, round.t);
    });
    if (slip && !second) round.slips[slip] += 1;
    score(round, q.key, ok, null, { kind: q.kind, seat: q.seat, row: q.row, hand: q.hand, first: q.first });
    draw();
  }

  function summary() {
    result = null;
    roundSummary(main, round, {
      back: 'ch-open',
      again: start,
      note: roundNote(logOf(LOG), round.i, round.right),
      extra: workOn([
        { name: 'Too many hands', n: round.slips.many, tip: 'You went below the lowest hand, or named a seat that is too early. The ranges are tighter than they feel.' },
        { name: 'Too few hands', n: round.slips.few, tip: 'You stopped above the lowest hand, or named a seat that is too late. Look the row up on the cheat sheet.' },
      ]),
      next: nextSteps(LOG, { missed: round.misses.length > 0 }),
      missRow: (it) => (it.kind === 'seat'
        ? [[handTag(it.hand), h('span', { class: 'misses__title' }, 'First seat to open it')],
          `${it.first >= 0 ? LADDER[it.first] : 'None'}. ${ruleOf(it)}`]
        : [[h('span', { class: 'hand' }, rowLabel(it.row)), h('span', { class: 'tag' }, it.seat)], ruleOf(it)]),
    });
  }

  const advance = () => (roundOver(round) ? summary() : ask());

  function option(value, label) {
    let cls = 'opt';
    if (result) {
      if (value === q.correct) cls += ' is-right';
      else if (value === result.choice) cls += ' is-wrong';
      else cls += ' is-dim';
    }
    return h('button', { type: 'button', class: cls, disabled: !!result, onclick: () => answer(value) }, label);
  }

  function feedback() {
    const { ok, choice, slip } = result;
    let head = 'Correct.';
    if (!ok && q.kind === 'row') {
      head = `${slip === 'many' ? 'Too many hands' : 'Too few hands'}. You chose ${choice ? handWords(choice) : 'none'}; `
        + `${q.correct ? `the lowest is ${handWords(q.correct)}` : 'the answer is none'}.`;
    } else if (!ok) {
      head = `${slip === 'many' ? 'Too early' : 'Too late'}. You chose ${choice || 'none'}; `
        + `${q.correct ? `the first seat to open ${handWords(q.hand)} is ${q.correct}` : `no seat opens ${handWords(q.hand)}`}.`;
    }
    const hook = ok ? null
      : q.kind === 'seat' ? hooksFor(q.correct || LADDER[LADDER.length - 1], rowOf(q.hand), q.hand)[0]
      : hooksFor(q.seat, q.row)[0];
    return h('div', { class: 'feedback__body' },
      verdict(ok, head),
      h('p', { class: 'feedback__rule' }, ruleOf(q)),
      hook ? hookNote(hook) : null);
  }

  function draw() {
    const byRow = q.kind === 'row';
    const question = byRow
      ? `What is the lowest ${rowNoun(q.row)} you open ${atSeat(q.seat, false)}?`
      : `Which is the first seat to open ${handWords(q.hand)}?`;
    fill(main,
      // A new selection is a new round: the answers so far are already saved.
      filterRow('Practise', SEAT_OPTIONS, seatFilter, (v) => { seatFilter = v; start(); }),
      progressRow(round),
      second ? h('p', { class: 'banner' }, 'You missed this one earlier. Try it again.') : null,
      h('section', { class: 'felt felt--compact' },
        byRow ? seatStrip(q.seat) : null,
        byRow ? rowCards(q.row, q.suits) : handCards(q.hand, q.suits),
        h('p', { class: 'felt__hand' }, question)),
      byRow
        ? h('div', { class: 'opts' },
          rowHands(q.row).map((hand) => option(hand, hand)),
          q.row === 'pairs' ? null : option(null, 'None'))
        : h('div', { class: 'opts opts--five' }, LADDER.map((seat) => option(seat, seat)), option(null, 'None')),
      result ? h('div', { class: 'feedback feedback--open', 'aria-live': 'polite' }, feedback()) : null,
      result
        ? h('div', { class: 'actions actions--next' },
          h('button', { type: 'button', class: 'btn btn--primary btn--wide', onclick: advance },
            roundOver(round) ? 'See the round' : 'Next'))
        : null,
    );
    if (result) main.querySelector('.feedback').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // At a desk, Enter or Space moves on.
  const next = () => (result ? advance() : false);
  const offKeys = onKeys({ enter: next, ' ': next });
  start();
  return offKeys;
}
