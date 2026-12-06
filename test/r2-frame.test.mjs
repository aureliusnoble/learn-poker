// Round 2, the frame: the round, its words, its order, and what survives a reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROUND, PASS, passMark, newRound, nextItem, missesOf, score, roundOver, verdictText, orderAnswers, pack, unpack, leaveText,
} from '../js/drill.js';
import { makeChart } from '../js/charts.js';
import { readSpot, placeOf, SEAT_NAMES, TABLE_SEATS } from '../js/table.js';
import { rowFill } from '../js/components.js';

test('a round is 12 questions and passes at 80%', () => {
  assert.equal(ROUND, 12);
  assert.equal(newRound().total, 12);
  assert.equal(PASS, 0.8);
  assert.equal(passMark(12), 10);
  assert.equal(passMark(20), 16);
  assert.equal(passMark(10), 8);
  assert.equal(passMark(3), 3);
});

test('the verdict has one grammar', () => {
  assert.equal(verdictText({ ok: true }), 'Correct.');
  assert.equal(verdictText({ ok: false, leak: 'loose', play: 'fold' }), 'Too loose. The play: fold.');
  assert.equal(verdictText({ ok: false, leak: 'tight', play: 'raise to 3bb' }), 'Too tight. The play: raise to 3bb.');
  assert.equal(verdictText({ ok: false, leak: 'size', size: '10.5bb' }), 'Wrong size. It is 10.5bb.');
  assert.equal(verdictText({ ok: false, size: '10.5bb' }), 'Wrong size. It is 10.5bb.');
  assert.equal(verdictText({ ok: false, leak: 'wild', play: 'not 3-bet' }), 'Overplayed. The play: do not 3-bet.');
  assert.equal(verdictText({ ok: false, answer: 'the cutoff' }), 'Not quite. It is the cutoff.');
  // A long written answer is marked on its button instead.
  assert.equal(verdictText({ ok: false, answer: 'Because the raiser opens few hands and calls with better' }), 'Not quite.');
});

test('answers come in one fixed order', () => {
  const ids = (list) => orderAnswers(list.map((label) => ({ id: label, label }))).map((o) => o.id);
  assert.deepEqual(ids(['Raise 3bb', 'Fold']), ['Fold', 'Raise 3bb']);
  assert.deepEqual(ids(['3-bet', 'Call 3bb', 'Fold']), ['Fold', 'Call 3bb', '3-bet']);
  assert.deepEqual(ids(['Raise 3bb', 'Raise 2.5bb', 'Fold']), ['Fold', 'Raise 2.5bb', 'Raise 3bb']);
  assert.deepEqual(ids(["Don't 3-bet", '3-bet']), ["Don't 3-bet", '3-bet']);
  assert.deepEqual(ids(['BTN', 'MP', 'BB', 'UTG', 'SB', 'CO']), TABLE_SEATS);
  assert.deepEqual(ids(['The button', 'The big blind', 'Under the gun']), ['Under the gun', 'The button', 'The big blind']);
  assert.deepEqual(ids(['10.5bb', '9bb', '12bb', '7.5bb']), ['7.5bb', '9bb', '10.5bb', '12bb']);
  assert.deepEqual(ids(['67%', '40%', '57%']), ['40%', '57%', '67%']);
  // Written answers have no order of their own.
  assert.equal(orderAnswers([{ id: 'a', label: 'Position matters more' }, { id: 'b', label: 'Fold' }]), null);
});

test('a miss comes back once in the round, and opens the next round', () => {
  const round = newRound(4);
  let n = 0;
  const deal = () => ({ key: `new${n++}` });
  let asked = 0;
  let seconds = 0;
  while (!roundOver(round) && asked < 20) {
    const { item, second } = nextItem(round, deal);
    asked += 1;
    if (second) seconds += 1;
    // The first question is missed once, then got right on its second try.
    score(round, item.key, !(item.key === 'new0' && !second), null, item);
  }
  assert.equal(round.i, 4, 'the round asks its full number of new questions');
  assert.equal(seconds, 1, 'the miss had one second try');
  assert.equal(round.right, 3);
  assert.equal(round.misses.length, 1);
  assert.equal(round.misses[0].fixed, true);
  assert.deepEqual(missesOf(round), [{ key: 'new0' }]);

  const again = newRound(4, { carry: missesOf(round) });
  const first = nextItem(again, deal);
  assert.equal(first.carried, true);
  assert.equal(first.item.key, 'new0');
  score(again, first.item.key, true, null, first.item);
  assert.equal(nextItem(again, deal).carried, false);
});

test('a round survives being written down and read back', () => {
  const chart = makeChart({ id: 'r2-test', name: 'Test chart', categories: [{ id: 'value', label: 'Value', tokens: ['AA', 'KK'] }] });
  const round = newRound(12);
  round.rules = new Set(['one rule']);
  round.leaks = { loose: 2 };
  score(round, 'a', false, null, { key: 'a', lens: { chart, hand: 'AA' }, size: { correct: '3', explain: () => 'x' } });
  const back = unpack(pack({ round }));
  assert.equal(back.round.i, 1);
  assert.ok(back.round.rules instanceof Set);
  assert.ok(back.round.rules.has('one rule'));
  assert.equal(back.round.misses[0].item.lens.chart, chart, 'a chart is found again by its name');
  assert.equal(back.round.misses[0].item.size.explain, undefined, 'functions are dropped, not broken');
  assert.equal(back.round.retry.length, 1);
});

test('leaving asks only when a round is part-way', () => {
  const round = newRound(12);
  assert.equal(leaveText(round), null);
  score(round, 'a', true, null, {});
  assert.match(leaveText(round).text, /1 of 12 answered/);
  for (let i = 0; i < 11; i++) score(round, `k${i}`, true, null, {});
  assert.equal(leaveText(round), null);
});

test('the hero is at the bottom and the others run clockwise', () => {
  assert.equal(placeOf('BTN', 'BTN'), 0);
  // Clockwise from the button: small blind, big blind, under the gun, middle position, cutoff.
  assert.deepEqual(['SB', 'BB', 'UTG', 'MP', 'CO'].map((s) => placeOf(s, 'BTN')), [1, 2, 3, 4, 5]);
  // Round 3: a four-handed table has its own four places, so nobody leaves a hole.
  assert.equal(placeOf('BB', 'CO', 4), 3);
  assert.equal(placeOf('BTN', 'CO', 4), 1);
  for (const name of Object.values(SEAT_NAMES)) assert.match(name, /^[A-Z][a-z ]+$/, `${name} is sentence case`);
});

test('a chip says what its seat did, in words (round 3: no order numbers)', () => {
  const info = readSpot({ hero: { seat: 'CO', hand: 'AKs' }, action: [['CO', 'raise', 3], ['BTN', 'raise', 10.5]] });
  const last = info.frames[info.frames.length - 1].seats;
  assert.equal(last.CO.chip, 'Raise 3bb');
  assert.equal(last.BTN.chip, '3-bet 10.5bb');
  assert.equal(last.SB.chip, 'SB 0.5');
});

test('painting by row fills from the top of the row down to the hand tapped', () => {
  assert.deepEqual(rowFill('KTs'), ['KQs', 'KJs', 'KTs']);
  assert.deepEqual(rowFill('ATo'), ['AKo', 'AQo', 'AJo', 'ATo']);
  assert.deepEqual(rowFill('QQ'), ['AA', 'KK', 'QQ']);
});
