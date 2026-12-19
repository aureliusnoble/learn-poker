// Round 3, workstream Y: the table's words (chips and the action line), the
// seat maps for four, five and six players, and the frame's tap guard.
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { readSpot, actionText, actionStory, layoutOf, placeOf, SEATS_BY_COUNT } from '../js/table.js';
import { tapGuard, TAP_GUARD_MS } from '../js/drill.js';

const last = (spot) => {
  const info = readSpot(spot);
  return info.frames[info.frames.length - 1].seats;
};

test('every chip carries its action in words, and a seat shows only its latest', () => {
  const s = last({ hero: { seat: 'BTN', hand: 'QQ' }, action: [['CO', 'raise', 3], ['BTN', 'raise', 10.5], ['CO', 'raise', 24]] });
  assert.equal(s.CO.chip, '4-bet 24bb');
  assert.equal(s.BTN.chip, '3-bet 10.5bb');
  assert.equal(s.SB.chip, 'SB 0.5');
  assert.equal(s.BB.chip, 'BB 1');
  const t = last({ hero: { seat: 'BB', hand: '87s' }, action: [['UTG', 'limp'], ['CO', 'raise', 5], ['BTN', 'call']] });
  assert.equal(t.UTG.chip, 'Limp');
  assert.equal(t.CO.chip, 'Raise 5bb');
  assert.equal(t.BTN.chip, 'Call');
  // A raise of the whole stack is said as that.
  assert.equal(last({ hero: { seat: 'BB', hand: '77' }, action: [['CO', 'raise', 22]], stacks: { CO: 22 } }).CO.chip, 'All-in 22bb');
});

test('the action line tells the story in order and ends with where you are', () => {
  const line = (spot) => actionText(spot);
  assert.equal(line({ hero: { seat: 'BB', hand: 'AJs' }, action: [['CO', 'raise', 3], ['BTN', 'call']] }),
    'CO raises to 3bb. BTN calls. You are in the big blind, out of position against CO.');
  assert.equal(line({ hero: { seat: 'CO', hand: 'AJs' }, action: [['CO', 'raise', 3], ['SB', 'raise', 10]] }),
    'You raise to 3bb in the cutoff. SB 3-bets to 10bb. You are in position against SB.');
  assert.equal(line({ hero: { seat: 'BTN', hand: '76s' }, action: [['UTG', 'limp'], ['MP', 'limp']] }),
    'UTG and MP limp. You are on the button, in position against the limpers.');
  assert.equal(line({ hero: { seat: 'BTN', hand: 'K9s' } }), 'Everyone folds to you on the button.');
  assert.equal(line({ hero: { seat: 'UTG', hand: 'K9s' } }), 'You are under the gun, first to act.');
  assert.equal(line({ hero: { seat: 'MP', hand: 'K9s' } }), 'UTG folds. You are in middle position.');
  assert.equal(line({ players: 4, hero: { seat: 'CO', hand: 'K9s' } }), 'You are in the cutoff, first to act.');
  assert.equal(line({ hero: { seat: 'CO', hand: 'K9s' }, dealt: true }), 'You are in the cutoff.');
  // Seats are not named while the learner is finding their own.
  assert.deepEqual(actionStory({ hero: { seat: 'CO', hand: 'K9s' } }, undefined, { hideSeat: true }), []);
});

test('stacks are said only when they are not 100bb, and whose they are', () => {
  const base = { hero: { seat: 'BTN', hand: '55' }, action: [['MP', 'raise', 3]] };
  assert.doesNotMatch(actionText(base), /has|Stacks|You have/);
  assert.match(actionText({ ...base, stacks: { MP: 28 } }), /MP has 28bb\.$/);
  assert.match(actionText({ ...base, hero: { ...base.hero, stack: 40 } }), /You have 40bb\.$/);
  assert.match(actionText({ ...base, hero: { ...base.hero, stack: 40 }, stacks: { MP: 40 } }), /Stacks 40bb\.$/);
  // Near enough to 100bb changes nothing, so it is not said.
  assert.doesNotMatch(actionText({ ...base, stacks: { MP: 104 }, hero: { ...base.hero, stack: 104 } }), /104/);
});

test('the action line fits two lines on a small phone for every sequence the app deals', () => {
  // About 52 characters fit a line at 360px in the smaller size the long lines use.
  const seq = (order, hero) => {
    const before = order.slice(0, order.indexOf(hero));
    const after = order.slice(order.indexOf(hero) + 1);
    const out = [[]];
    for (const r of before) {
      out.push([[r, 'raise', 3]], [[r, 'limp']]);
      const mid = before.slice(before.indexOf(r) + 1);
      out.push([[r, 'raise', 3], ...mid.map((s) => [s, 'call'])]);
      out.push(before.slice(before.indexOf(r)).map((s) => [s, 'limp']));
      out.push([[r, 'raise', 3], [hero, 'raise', 10.5], [r, 'raise', 24]]);
      if (mid.length) out.push([[r, 'raise', 3], [mid[0], 'raise', 10.5]]);
    }
    for (const v of after) out.push([[hero, 'raise', 3], [v, 'raise', 10.5]]);
    return out;
  };
  for (const n of [4, 5, 6]) {
    for (const hero of SEATS_BY_COUNT[n]) {
      for (const action of seq(SEATS_BY_COUNT[n], hero)) {
        const text = actionText({ players: n, hero: { seat: hero, hand: 'AKs' }, action, stacks: action.length ? { [action[0][0]]: 40 } : {} });
        assert.ok(text.length <= 112, `${text.length}: ${text}`);
        assert.doesNotMatch(text, /undefined|NaN|  /, text);
      }
    }
  }
});

test('two to six players each get their own evenly spaced places', () => {
  for (const n of [2, 3, 4, 5, 6]) {
    const map = layoutOf(n);
    assert.equal(map.places.length, n, `${n} places for ${n} players`);
    assert.equal(map.places[0].side, 'b', 'the hero is at the bottom');
    // Mirror symmetry: the k-th seat from the left matches the k-th from the right.
    for (let k = 1; k < n; k++) {
      const a = map.places[k].seat;
      const b = map.places[n - k].seat;
      assert.ok(Math.abs(a[0] + b[0] - 100) < 0.01 && a[1] === b[1], `${n} players: place ${k} mirrors place ${n - k}`);
    }
    // Every seat present takes a different place, whoever the hero is.
    for (const hero of SEATS_BY_COUNT[n]) {
      const taken = new Set(SEATS_BY_COUNT[n].map((s) => placeOf(s, hero, n)));
      assert.equal(taken.size, n);
      assert.equal(placeOf(hero, hero, n), 0);
    }
    // A chip sits between its seat and the middle of the table.
    for (const p of map.places.slice(1)) {
      const [sx] = p.seat;
      const [cx] = p.chip;
      assert.ok(Math.abs(cx - 50) <= Math.abs(sx - 50), 'the chip is nearer the middle than its seat');
    }
  }
});

test('a tap just after the screen changes is ignored', () => {
  let now = 1000;
  const guard = tapGuard(() => now);
  guard.changed('ask');
  assert.equal(guard.blocked(), true, 'at once');
  now += TAP_GUARD_MS - 1;
  assert.equal(guard.blocked(), true, 'just inside the window');
  now += 2;
  assert.equal(guard.blocked(), false, 'after it');
  // The same screen drawn again (a chart opened, a what-if switched) does not restart the clock.
  guard.changed('ask');
  assert.equal(guard.blocked(), false);
  guard.changed('feedback');
  assert.equal(guard.blocked(), true);
  assert.equal(TAP_GUARD_MS, 400);
});

// ---- Seats at any table: the count from the button

test('a seat is taught as its count back from the button, never as its place in the queue', async () => {
  const { RULER } = await import('../js/components.js');
  const { ANY_TABLE } = await import('../js/data/map.js');
  const { seatSpotAt } = await import('../js/sources.js');
  const { HOOKS, FACTS } = await import('../js/data/preflop-ranges.js');
  const lesson = (await import('../js/data/lessons/table.js')).default[0];
  const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

  // The ruler: the six seats in order, each early seat with its count, the blinds after the button with none.
  assert.deepEqual(RULER, [['UTG', '3'], ['MP', '2'], ['CO', '1'], ['BTN', 'D'], ['SB', ''], ['BB', '']]);
  assert.deepEqual(RULER.map(([id]) => id), SEATS_BY_COUNT[6]);
  // The count holds at every table size: a smaller table only loses the far end of the ruler.
  for (const n of [4, 5, 6]) {
    const seats = SEATS_BY_COUNT[n];
    assert.deepEqual(seats, RULER.map(([id]) => id).slice(6 - n), `${n} players`);
    for (const [id, count] of RULER.slice(0, 3)) {
      if (seats.includes(id)) assert.equal(seats.indexOf('BTN') - seats.indexOf(id), Number(count), `${id} at ${n}`);
    }
    assert.deepEqual(seats.slice(-2), ['SB', 'BB']);
  }

  // Chapter 1 names the three seats by the count, with the ruler as the picture, before it says who acts first.
  const at = lesson.steps.findIndex((s) => s.ruler);
  assert.equal(lesson.steps.filter((s) => s.ruler).length, 1);
  assert.match(lesson.steps[at].text, /One before it is the \*\*cutoff\*\* \(CO\)\. Two before is \*\*middle position\*\* \(MP\)\. Three before is \*\*under the gun\*\* \(UTG\)\./);
  assert.match(lesson.steps[at].ask.why, /button, one, two, three/);
  assert.match(lesson.steps[at + 1].text, /At this table of six that is under the gun/);
  const words = JSON.stringify(lesson);
  assert.match(words, /at any table, count your seat from the button\. Place a player who raises the same way\./);
  assert.doesNotMatch(words, /called \*\*under the gun\*\*|clockwise from UTG|from the first seat/);
  assert.equal(lesson.steps.length, 13);

  // Nothing calls under the gun "first to act" as its definition, or counts "the first three seats".
  assert.match(seatSpotAt(6, 'UTG').why, /^You are three seats before the button: under the gun\./);
  for (const file of ['js/sources.js', 'js/data/preflop-ranges.js', 'js/data/lessons/open.js', 'js/data/lessons/table.js']) {
    assert.doesNotMatch(read(file), /first three seats|and first to act/, file);
  }
  assert.ok([...HOOKS.map((k) => k.text), ...FACTS.map((f) => f.why)].every((t) => !/first three/.test(t)));

  // One line says which table the charts show; the map and the opening cheat sheet both read it, and the sheet draws the ruler.
  assert.equal(ANY_TABLE, 'The charts are drawn for six players. At any table, count your seat from the button.');
  // At six players (the default) the line is ANY_TABLE; at a smaller table, its own count's line (js/players.js).
  const { tableLine } = await import('../js/data/map.js');
  assert.equal(tableLine(6), ANY_TABLE);
  assert.match(read('js/chapter.js'), /class: 'mapline' \}, tableLine\(n\)/);
  assert.match(read('js/preflop/learn.js'), /seatRuler\(count\),\s+h\('p', \{ class: 'okey' \}, tableLine\(count\)\)/);
  // Lessons are drawn at six: the ruler in a lesson shows every seat.
  assert.match(read('js/walkthrough.js'), /def\.ruler \? seatRuler\(6\)/);
});
