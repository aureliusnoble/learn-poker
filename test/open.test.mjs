// Chapter 2, "Opening ranges": the words, the lessons and the drills all have
// to agree with the ranges in js/data/preflop-ranges.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  POS, POSITIONS, LADDER, ALL_HANDS, NOTE_ROWS, ROW_KEYS, expand, explain, rowRule, rowLabel, rowHands, rowOf, rowGap,
  additions, firstSeat,
} from '../js/ranges.js';
import { HOOKS, FACTS, SHARE_WORDS, OPEN_SIZE_BB, SEAT_CODES } from '../js/data/preflop-ranges.js';
import lessons from '../js/data/lessons/open.js';
import { CHAPTERS } from '../js/chapters.js';
import {
  borderline, pickHand, neighbour, weakDeck, fromKeys, quizRows, pickRow, SEAT_QUIZ, pickSeatQuestion, hooksFor,
} from '../js/preflop/model.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = (file) => readFileSync(root + file, 'utf8');
const chapter = CHAPTERS.find((c) => c.id === 'open');
const seats = POSITIONS.map((p) => p.id);
const low = (id, row) => POS[id].rows[row].lowest;

// Every string a lesson shows, with where it came from.
function lessonStrings(lesson) {
  const out = [];
  lesson.steps.forEach((step, i) => {
    const add = (...texts) => texts.flat().filter(Boolean).forEach((t) => out.push([`${lesson.id} step ${i + 1}`, String(t)]));
    add(step.head, step.text, step.play, step.base, (step.rows || []).flat());
    if (step.callout) add(step.callout.title, step.callout.text);
    if (step.ask) add(step.ask.q, step.ask.why, step.ask.options.flatMap((o) => [o.label, o.why]));
    for (const w of step.whatIf || []) add(w.label, w.head, w.text, w.play);
  });
  return out;
}

test('one idea has one name: "lowest hand", never "cut-off" or "edge"', () => {
  const shown = [
    ...lessons.flatMap(lessonStrings),
    ...HOOKS.map((k) => ['hook', k.text]),
    ...FACTS.flatMap((f) => [f.q, f.a, f.why, ...f.wrong].map((t) => [`fact ${f.id}`, t])),
    ...chapter.drills.flatMap((d) => [[d.route, d.title], [d.route, d.text]]),
    ['sheet', chapter.sheet.text],
    ...seats.flatMap((id) => ALL_HANDS.map((hand) => [`explain ${id} ${hand}`, explain(id, hand).rule])),
    ...seats.flatMap((id) => ROW_KEYS.map((row) => [`rule ${id} ${row}`, rowRule(id, row)])),
  ];
  for (const [where, text] of shown) {
    assert.ok(!/cut-off|\bedges?\b|first in\b|folded to you/i.test(text), `${where}: ${text}`);
    // House style: no exclamation marks, no dashes used as asides.
    assert.ok(!/!|—|–| -- /.test(text), `${where}: ${text}`);
    assert.ok(!/undefined|null|NaN/.test(text), `${where}: ${text}`);
  }
  // The pages themselves: nothing a reader sees says "cut-off" either.
  for (const file of ['edges', 'learn', 'model', 'open', 'paint', 'parts', 'progress']) {
    assert.ok(!/cut-off/i.test(source(`js/preflop/${file}.js`)), `js/preflop/${file}.js`);
  }
});

test('every hand at every seat gets a rule in words', () => {
  for (const id of seats) {
    for (const hand of ALL_HANDS) {
      const { inRange, rule } = explain(id, hand);
      assert.equal(inRange, POS[id].hands.has(hand));
      assert.match(rule, /^(Under the gun|In middle position|In the cutoff|On the button|In the small blind) /, `${id} ${hand}`);
      assert.ok(rule.endsWith('.'), `${id} ${hand}: ${rule}`);
      // A hand just outside the range is told how far below the lowest it is.
      if (rowGap(id, hand) > 0) assert.match(rule, / below (it|the lowest)\./, `${id} ${hand}: ${rule}`);
    }
  }
  assert.equal(explain('CO', '75s').rule, 'In the cutoff the only suited seven you open is 76 suited. 75 suited is one below it.');
  assert.equal(explain('BTN', 'A5o').rule, 'On the button you open any offsuit ace (A2o+).');
  assert.equal(explain('CO', '22').rule, 'In the cutoff you open every pair (22+). Pocket twos are the lowest.');
  assert.equal(rowLabel('Qs'), 'Suited queens');
  assert.equal(rowLabel('Ao'), 'Offsuit aces');
  assert.equal(rowLabel('pairs'), 'Pairs');
});

test('a row never has a gap in it, so its lowest hand tells the whole row', () => {
  for (const pos of POSITIONS) {
    for (const key of ROW_KEYS) {
      const all = rowHands(key);
      pos.rows[key].hands.forEach((hand, i) => assert.equal(hand, all[i], `${pos.id} ${key}`));
    }
  }
});

test('the ways to remember say what the ranges say', () => {
  const text = (start) => HOOKS.find((k) => k.text.startsWith(start)).text;
  assert.deepEqual(['UTG', 'MP', 'CO'].map((id) => low(id, 'pairs')), ['66', '55', '22']);
  assert.match(text('Pairs'), /66 and up under the gun, 55 and up in middle position, every pair from the cutoff/);
  assert.deepEqual(LADDER.map((id) => low(id, 'Ks')), ['KJs', 'KTs', 'K9s', 'K7s']);
  assert.match(text('Suited kings'), /KJ under the gun, KT in middle position, K9 in the cutoff, then a jump to K7 on the button/);
  assert.deepEqual(LADDER.map((id) => low(id, 'Ao')), ['AJo', 'ATo', 'A9o', 'A2o']);
  assert.match(text('Offsuit aces'), /AJ under the gun, AT in middle position, A9 in the cutoff, then any ace on the button/);
  assert.deepEqual(LADDER.map((id) => low(id, 'As')), ['ATs', 'A9s', 'A2s', 'A2s']);
  assert.match(text('Suited aces'), /AT under the gun, A9 in middle position, any suited ace from the cutoff/);
  assert.ok(POS.UTG.hands.has('ATs') && !POS.UTG.hands.has('ATo'));
  assert.ok(POS.UTG.hands.has('JTs') && !POS.UTG.hands.has('QJs') && !POS.UTG.hands.has('QTs'));
  // The lowest suited hand with cards one rank apart, seat by seat.
  const neighbours = expand('AKs-32s');
  assert.deepEqual(LADDER.map((id) => neighbours.filter((hand) => POS[id].hands.has(hand)).at(-1)), ['JTs', 'T9s', '76s', '54s']);
  assert.match(text('Suited cards one rank apart'), /JT under the gun, T9 in middle position, 76 in the cutoff, 54 on the button/);
  assert.equal(POS.SB.sameAs, 'CO');
  // "About 1 hand in N" is within three points of the real share.
  for (const id of seats) {
    const n = Number(SHARE_WORDS[id].match(/1 hand in (\d+)/)[1]);
    assert.ok(Math.abs(1 / n - POS[id].pct / 100) < 0.035, `${id}: ${SHARE_WORDS[id]} against ${POS[id].pct.toFixed(1)}%`);
  }
  for (const k of HOOKS) for (const row of k.rows || []) assert.ok(ROW_KEYS.includes(row), row);
});

test('a missed hand is shown the way to remember its row', () => {
  assert.match(hooksFor('UTG', 'Js', 'J9s')[0], /^The odd one under the gun/);
  assert.match(hooksFor('UTG', 'Ao', 'ATo')[0], /^Offsuit has to be stronger/);
  assert.match(hooksFor('MP', 'Ao', 'A9o')[0], /^Offsuit aces/);
  assert.match(hooksFor('SB', 'Ks', 'K8s')[0], /^Suited kings/);
  assert.match(hooksFor('BTN', '4s', '43s')[0], /^Suited cards one rank apart/);
  assert.match(hooksFor('CO', '7s')[0], /^Suited cards one rank apart/);
  assert.match(hooksFor('MP', 'pairs', '44')[0], /^Pairs/);
  // No hook is better than one that does not fit.
  assert.deepEqual(hooksFor('CO', 'Js', 'J8s'), []);
  assert.deepEqual(hooksFor('BTN', 'Qo', 'Q9o'), []);
});

test('the quick facts are the facts', () => {
  const fact = (id) => FACTS.find((f) => f.id === id);
  assert.equal(fact('size').a, `${OPEN_SIZE_BB}bb`);
  assert.match(fact('size').why, /^Raise to 3 big blinds every time, whatever you hold\. Later chapters make it smaller against some opponents, never for your cards\.$/);
  assert.equal(fact('pair-utg').a, low('UTG', 'pairs'));
  assert.equal(fact('pair-mp').a, low('MP', 'pairs'));
  assert.equal(low('CO', 'pairs'), '22');
  assert.equal(fact('king-utg').a, 'KJ suited');
  assert.equal(fact('king-co').a, 'K9 suited');
  assert.equal(fact('king-btn').a, 'K7 suited');
  assert.equal(low('UTG', 'Ao'), 'AJo');
  assert.equal(fact('offsuit').a, 'AJ offsuit');
  assert.deepEqual(LADDER.filter((id) => low(id, 'Ao') === 'A2o'), ['BTN']);
  const ids = new Set();
  for (const f of FACTS) {
    assert.ok(!ids.has(f.id), f.id);
    ids.add(f.id);
    assert.ok(f.q.endsWith('?'), `${f.id}: a question ends with a question mark`);
    assert.ok(f.wrong.length === 3 && !f.wrong.includes(f.a) && new Set(f.wrong).size === 3, f.id);
    assert.ok(!['Yes', 'No'].includes(f.a), f.id);
  }
});

test('six lessons, one seat at a time, each ending in a question, each leading to its drill', () => {
  // Under the gun first (two short lessons), then one lesson for each later seat.
  assert.deepEqual(lessons.map((l) => l.id), ['open-first', 'open-chart', 'open-mp', 'open-co', 'open-btn', 'open-sb']);
  assert.deepEqual(lessons.map((l) => l.practice.route), ['open-drill', 'open-edges', 'open-drill', 'open-drill', 'open-drill', 'open-drill']);
  assert.deepEqual(lessons.map((l) => l.practice.params.filter), ['UTG', 'UTG', 'MP', 'CO', 'BTN', 'SB']);
  // Each seat's lesson states that seat's code.
  for (const [id, seat] of [['open-first', 'UTG'], ['open-mp', 'MP'], ['open-co', 'CO'], ['open-btn', 'BTN']]) {
    assert.ok(JSON.stringify(lessons.find((l) => l.id === id).steps).includes(SEAT_CODES[seat]), id);
  }
  for (const lesson of lessons) {
    assert.equal(lesson.chapter, 'open');
    assert.ok(lesson.steps.length >= 5 && lesson.steps.length <= 16, `${lesson.id}: ${lesson.steps.length} steps`);
    assert.ok(lesson.steps.at(-1).ask, `${lesson.id} ends on a question`);
    // The button at the end names the drill by its title on the chapter page.
    const drill = chapter.drills.find((d) => d.route === lesson.practice.route);
    assert.equal(lesson.practice.label, drill.title);
    // A question at least every third step.
    let since = 0;
    for (const step of lesson.steps) {
      since = step.ask ? 0 : since + 1;
      assert.ok(since <= 3, `${lesson.id}: four steps in a row without a question`);
    }
    for (const step of lesson.steps) {
      if (!step.ask) continue;
      assert.ok(step.ask.q.endsWith('?'), `${lesson.id}: "${step.ask.q}" is not a question`);
      for (const o of step.ask.options) assert.ok(!/^(yes|no)$/i.test(o.label), step.ask.q);
      // Every wrong choice says what is wrong with it.
      for (const o of step.ask.options) assert.ok([].concat(step.ask.correct).includes(o.id) || o.why, `${step.ask.q}: ${o.label}`);
    }
    // Each chart lights real hands.
    for (const step of lesson.steps) {
      if (!step.chart) continue;
      for (const token of [...(step.chart.lit || []), ...(step.chart.also || [])]) assert.ok(expand(token).length, token);
      if (step.chart.focus) assert.ok(ALL_HANDS.includes(step.chart.focus));
    }
  }
});

test('the lessons teach the chart, the notation, pairs and the lowest hand', () => {
  const [first, chart, mp] = lessons;
  const all = (lesson) => lessonStrings(lesson).map(([, text]) => text).join('\n');
  // "Open" is defined once, as being the first to raise, and so is "lowest hand".
  assert.match(all(first), /Being the first to raise is called \*\*opening\*\*/);
  assert.equal(all(first).match(/\*\*lowest hand\*\*/g).length, 1);
  assert.match(all(first), /Raise to 3bb every time, whatever you hold\. Later chapters make it smaller against some opponents, never for your cards\./);
  assert.match(all(first), /\*\*pocket pair\*\*/);
  assert.match(all(chart), /\*\*row\*\*/);
  assert.match(all(chart), /\*\*range\*\*/);
  assert.ok(chart.steps.filter((s) => s.chart).length >= 5, 'the chart is shown, not described');

  // What the words say about the first seat is what the ranges say.
  const rows = (lesson, head) => Object.fromEntries(lesson.steps.find((s) => s.head === head).rows);
  assert.deepEqual(rows(first, 'Four hands to remember'),
    { Pairs: 'Sixes', 'Suited aces': 'AT suited', 'Offsuit aces': 'AJ offsuit', 'Suited kings': 'KJ suited' });
  assert.deepEqual(['pairs', 'As', 'Ao', 'Ks'].map((key) => low('UTG', key)), ['66', 'ATs', 'AJo', 'KJs']);
  assert.deepEqual(LADDER.map((id) => low(id, 'Ks')), ['KJs', 'KTs', 'K9s', 'K7s']);
  assert.deepEqual(NOTE_ROWS.filter((key) => POS.UTG.rows[key].single).map((key) => low('UTG', key)), ['KQo', 'JTs']);
  assert.equal(additions('UTG', 'MP').length, 7);
  assert.match(all(mp), /the 7 hands middle position adds/);
  assert.equal(low('CO', 'Ko'), 'KTo');
  assert.deepEqual(expand('K7s+'), ['KQs', 'KJs', 'KTs', 'K9s', 'K8s', 'K7s']);
  // Hand names are spelled out in the prose: no bare code like "K9s" outside the chart lesson.
  for (const [where, text] of lessonStrings(first)) assert.ok(!/\b[AKQJT2-9]{2}[so]\b/.test(text), `${where}: ${text}`);
});

test('the drills come in the order to work through them', () => {
  assert.deepEqual(chapter.drills.map((d) => d.title), ['Raise or fold', 'Lowest hand', 'One seat later', 'Paint the range', 'Quick facts']);
  assert.deepEqual(chapter.drills.map((d) => d.route), ['open-drill', 'open-edges', 'open-layers', 'open-paint', 'facts-open']);
  // A drill's page title is its title on the chapter page.
  assert.ok(source('js/preflop/open.js').includes("title: 'Raise or fold'"));
  assert.ok(source('js/preflop/edges.js').includes("title: 'Lowest hand'"));
  assert.ok(source('js/preflop/paint.js').includes("title: 'One seat later'") && source('js/preflop/paint.js').includes("title: 'Paint the range'"));
  assert.ok(source('js/preflop/learn.js').includes("title: 'Cheat sheet'"));
  // The chapter's detail is opened from the Progress page, under the chapter's own name.
  assert.ok(source('js/preflop/progress.js').includes("title: 'Opening ranges', back: 'progress'"));
});

test('Raise or fold asks borderline hands, not obvious ones', () => {
  for (const id of seats) {
    const { raise, fold } = borderline(id);
    assert.ok(raise.length >= 6 && fold.length >= 6, id);
    assert.equal(new Set([...raise, ...fold]).size, raise.length + fold.length, id);
    for (const hand of raise) {
      assert.ok(POS[id].hands.has(hand), `${id} ${hand}`);
      assert.ok(rowGap(id, hand) === 0 || rowGap(id, hand) === -1, `${id} ${hand}`);
    }
    for (const hand of fold) {
      assert.ok(!POS[id].hands.has(hand), `${id} ${hand}`);
      const gap = rowGap(id, hand);
      // One or two below the lowest hand, or the best hand of a row the seat does not open.
      assert.ok(gap === 1 || gap === 2 || (gap === null && rowHands(rowOf(hand))[0] === hand), `${id} ${hand}`);
    }
    // Every row's lowest hand is in, and the hand just below it.
    for (const key of NOTE_ROWS) {
      if (!low(id, key)) continue;
      assert.ok(raise.includes(low(id, key)), `${id} ${key}`);
      const below = rowHands(key)[rowHands(key).indexOf(low(id, key)) + 1];
      if (below) assert.ok(fold.includes(below), `${id} ${below}`);
    }
  }
  assert.ok(borderline('UTG').fold.includes('QJs') && borderline('UTG').fold.includes('55'));

  let raises = 0;
  const asked = new Set();
  for (let i = 0; i < 4000; i++) {
    const { seat, hand } = pickHand(seats, []);
    const { raise, fold } = borderline(seat);
    assert.ok(raise.includes(hand) || fold.includes(hand), `${seat} ${hand} is not borderline`);
    if (POS[seat].hands.has(hand)) raises += 1;
    asked.add(`${seat}:${hand}`);
  }
  assert.ok(raises > 1700 && raises < 2300, `${raises} raises in 4000`);
  for (const obvious of ['UTG:72o', 'MP:42o', 'SB:K5s', 'UTG:AA', 'BTN:AKs']) assert.ok(!asked.has(obvious), obvious);

  // A hand already asked this round does not come back while others are left.
  const round = [];
  for (let i = 0; i < 20; i++) {
    const { seat, hand } = pickHand(['UTG'], round);
    assert.ok(!round.includes(`${seat}:${hand}`), `${hand} twice`);
    round.push(`${seat}:${hand}`);
  }
  // The couple of easy hands in a round are far from any lowest hand.
  for (let i = 0; i < 300; i++) {
    const { seat, hand } = pickHand(seats, [], { easy: true });
    assert.ok(POS[seat].dist.get(hand) >= 3, `${seat} ${hand}`);
  }
});

test('the round of missed hands pairs each with a neighbour on the other side', () => {
  assert.equal(neighbour('CO', '75s'), '76s');
  assert.equal(neighbour('BTN', 'Q6s'), 'Q8s');
  assert.equal(neighbour('UTG', '66'), '55');
  assert.equal(neighbour('CO', 'K9s'), 'K8s');
  for (const id of seats) {
    for (const hand of ALL_HANDS) {
      const other = neighbour(id, hand);
      assert.ok(ALL_HANDS.includes(other), `${id} ${hand}`);
      assert.notEqual(POS[id].hands.has(other), POS[id].hands.has(hand), `${id} ${hand} and ${other} go the same way`);
    }
  }
  const weak = [{ seat: 'BTN', hand: 'Q6s' }, { seat: 'CO', hand: '75s' }, { seat: 'CO', hand: 'T5s' }];
  const deck = weakDeck(weak);
  assert.equal(deck.length, 6);
  assert.equal(new Set(deck.map((d) => `${d.seat}:${d.hand}`)).size, 6);
  // So the right answer is not "fold" every time.
  assert.equal(deck.filter((d) => POS[d.seat].hands.has(d.hand)).length, 3);
  // A hand and its neighbour both missed are still asked once each.
  assert.equal(weakDeck([{ seat: 'CO', hand: '75s' }, { seat: 'CO', hand: '76s' }]).length, 2);
  assert.deepEqual(fromKeys(['CO:75s', 'XX:75s', 'CO:nope', 'first:K9s']), [{ seat: 'CO', hand: '75s' }]);
});

test('Lowest hand asks every row a seat opens, and the first empty one', () => {
  assert.deepEqual(quizRows('UTG'), ['pairs', 'As', 'Ks', 'Qs', 'Js', 'Ts', 'Ao', 'Ko', 'Qo']);
  for (const id of seats) {
    for (const key of NOTE_ROWS) if (low(id, key)) assert.ok(quizRows(id).includes(key), `${id} ${key}`);
  }
  for (let i = 0; i < 300; i++) {
    const it = pickRow(['MP'], []);
    assert.ok(it.kind === 'row' && it.seat === 'MP' && quizRows('MP').includes(it.row));
  }
  // The question the other way round: which seat opens this hand first?
  assert.ok(SEAT_QUIZ.length >= 30);
  for (const it of SEAT_QUIZ) assert.equal(it.first, firstSeat(it.hand), it.hand);
  const first = (hand) => SEAT_QUIZ.find((it) => it.hand === hand).first;
  assert.deepEqual(['KJs', 'KTs', 'K9s', 'K7s', 'K6s'].map(first), [0, 1, 2, 3, -1]);
  assert.deepEqual(['66', '55', '22'].map(first), [0, 1, 2]);
  assert.equal(pickSeatQuestion([]).kind, 'seat');
});
