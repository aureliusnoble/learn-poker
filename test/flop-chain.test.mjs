// Post-flop basics, Read the table: the whole spot. Three questions in a row on
// one table (who is the aggressor, wet or dry, your hand), each asked only after
// the one before is right; a miss ends the spot at the part it was made on; a
// reload picks up at the same part. And the path step has a history of its own:
// the one-question answers of step 2 never tick it.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const session = {};
globalThis.sessionStorage = { getItem: (k) => (k in session ? session[k] : null), setItem: (k, v) => { session[k] = String(v); }, removeItem: (k) => { delete session[k]; } };

const F = await import('../js/flop.js');
const { partAt, followAnswer, resumePhase } = await import('../js/spotdrill.js');
const { newRound, saveRound, loadRound, verdictText, midSentence } = await import('../js/drill.js');
const store = await import('../js/store.js');
const { CHAPTERS, pathOf, chapterState } = await import('../js/chapters.js');
const { sourceFor } = await import('../js/sources.js');

/** The first answer, as the runner takes it: right and with a part to come, the part is asked. */
const first = (spot, id) => (spot.correct.includes(id) && spot.size && spot.size.when === id ? { ask: { id } } : { done: { id, ok: spot.correct.includes(id) } });
const wrongOf = (options, right) => options.find((o) => o.id !== right).id;
const label = (part, id) => part.options.find((o) => o.id === id).label;

test('the whole spot: three right answers in a row finish it right, on the same table', () => {
  for (const key of F.TABLE_READ) {
    const spot = F.tableSpot(key);
    const one = first(spot, spot.correct[0]);
    assert.ok(one.ask, `${key}: the right aggressor asks wet or dry`);
    assert.equal(partAt(spot, 1), spot.size);
    assert.match(partAt(spot, 1).question, /aggressor\. Is the board wet or dry\?$/);
    const two = followAnswer(spot, one.ask, spot.size.correct);
    assert.deepEqual(two.next, { id: spot.correct[0], at: 2 }, `${key}: the right texture asks the hand`);
    assert.equal(partAt(spot, 2), spot.size.then);
    assert.match(partAt(spot, 2).question, /^(Wet|Dry)\. What kind of hand is yours\?$/);
    const three = followAnswer(spot, two.next, spot.size.then.correct);
    assert.ok(three.done && !three.next, 'three questions, no fourth');
    assert.deepEqual(three.done, { id: spot.correct[0], ok: true, playOk: true, sizeId: spot.size.then.correct, sizeOk: true, at: 2, leak: null });
  }
});

test('the whole spot: a miss at any part ends it there, and the verdict names the right answer', () => {
  for (const key of F.TABLE_READ) {
    const spot = F.tableSpot(key);
    // A miss on who raised last: nothing more is asked.
    const miss0 = first(spot, wrongOf(spot.options, spot.correct[0]));
    assert.ok(miss0.done && !miss0.ask, key);
    assert.equal(miss0.done.ok, false);
    // A miss on wet or dry: the hand is not asked.
    const wet = spot.size;
    const miss1 = followAnswer(spot, { id: spot.correct[0] }, wrongOf(wet.options, wet.correct));
    assert.ok(miss1.done && !miss1.next, key);
    assert.equal(miss1.done.ok, false);
    assert.equal(miss1.done.at, 1);
    assert.equal(partAt(spot, miss1.done.at), wet, 'the feedback is the texture part\'s');
    assert.equal(verdictText({ ok: false, answer: midSentence(label(wet, wet.correct)) }), `Not quite. It is ${wet.correct}.`);
    // A miss on the hand: the spot ends at the third part.
    const kind = wet.then;
    const miss2 = followAnswer(spot, { id: spot.correct[0], at: 2 }, wrongOf(kind.options, kind.correct));
    assert.ok(miss2.done && !miss2.next, key);
    assert.deepEqual([miss2.done.ok, miss2.done.at], [false, 2]);
    assert.equal(partAt(spot, miss2.done.at), kind);
    assert.match(verdictText({ ok: false, answer: midSentence(label(kind, kind.correct)) }), /^Not quite\. It is (strong|medium|drawing|weak)\.$/);
    // Its reasons: a miss on the hand has its own, naming the right kind.
    assert.ok(kind.whyMiss && kind.whyMiss.length, key);
  }
});

test('how deep keeps its two questions: the band, then commit, and a miss of either ends the spot', () => {
  for (const key of F.SPR_DECK) {
    const spot = F.sprSpot(key);
    assert.ok(!spot.size.then, key);
    const right = followAnswer(spot, { id: spot.correct[0] }, spot.size.correct);
    assert.deepEqual(right.done, { id: spot.correct[0], ok: true, playOk: true, sizeId: spot.size.correct, sizeOk: true, at: 1, leak: null });
    const wrong = followAnswer(spot, { id: spot.correct[0] }, wrongOf(spot.size.options, spot.size.correct));
    assert.deepEqual([wrong.done.ok, wrong.done.at], [false, 1]);
  }
});

test('the whole spot through a reload: the round picks up at the part it was on', () => {
  const key = 'f-table:ALL';
  const spot = F.tableSpot('read:3b-him-cbet');
  const round = newRound(F.tableRound('ALL'));
  assert.equal(round.total, 6);
  round.i = 2;
  for (const [phase, result, want, at] of [
    ['ask', null, 'ask', null],
    ['size', { id: spot.correct[0] }, 'size', 1],
    ['size', { id: spot.correct[0], at: 2 }, 'size', 2],
    ['done', { id: spot.correct[0], ok: false, sizeId: 'dry', sizeOk: false, at: 1 }, 'done', 1],
  ]) {
    saveRound(key, round, { spot, phase, result, second: false, carried: false, follow: null, chained: false, order: spot.options.map((o) => o.id) });
    const saved = loadRound(key);
    assert.ok(saved, phase);
    const back = saved.extra;
    assert.equal(resumePhase(back.phase, back.spot, back.result), want, phase);
    assert.deepEqual(back.result, result);
    assert.equal(saved.round.total, 6);
    assert.equal(saved.round.i, 2);
    if (at) {
      // The same table, and the same question it was asking.
      assert.deepEqual(back.spot.board, spot.board);
      assert.deepEqual(back.spot.hero, spot.hero);
      assert.deepEqual(partAt(back.spot, (back.result && back.result.at) || 1), partAt(spot, at));
    }
  }
});

test('step 11 has its own history: step 2\'s answers never tick it, its own do', () => {
  const chapter = CHAPTERS.find((c) => c.id === 'flop');
  const path = pathOf(chapter);
  const step2 = path[1];
  const step11 = path[10];
  assert.deepEqual([step2.route, step2.filter, step2.log], ['f-table', 'role', 'flop/table@role']);
  assert.deepEqual([step11.route, step11.filter, step11.log], ['f-table', null, 'flop/read']);
  // Every lesson read, so no step is held back as early.
  for (const lesson of chapter.lessons) store.record('guide', 'done', lesson.id, true, { countsToday: false });
  /** Plays n answers as the drill page does: the router sets the filter, the runner writes the drill's log and the spot's own. */
  const play = (filter, n, right = 1) => {
    store.setLogContext({ log: 'flop/table', filter });
    const round = { recent: [] };
    for (let i = 0; i < n; i++) {
      const spot = F.nextTableSpot(round, filter);
      round.recent.push(spot.key);
      store.logAnswer(['flop/table', ...(spot.alsoLog || [])], right, Date.now());
    }
    store.setLogContext(null);
  };
  const stateOf = (step) => chapterState(chapter).steps.find((s) => s.step === step).state;
  play('role', 20);
  assert.equal(stateOf(step2).done, true, 'step 2 is ticked');
  assert.equal(stateOf(step11).done, false, 'step 11 is not');
  assert.equal(stateOf(step11).n, 0, 'step 2 wrote nothing to it');
  // The whole spot: 15 right of 20 is not enough, 16 is.
  play('ALL', 5, 0);
  play('ALL', 15, 1);
  assert.equal(stateOf(step11).done, false, '15 of 20');
  play('ALL', 1, 1);
  assert.equal(stateOf(step11).done, true, '16 of the last 20');
  // Today's practice deals the whole spot for step 11 and the one question for step 2.
  const src = sourceFor('f-table');
  for (let i = 0; i < 20; i++) {
    assert.match(src.fresh(null, new Set()).key, /^read:/);
    assert.match(src.fresh('role', new Set()).key, /^(who|bet):/);
  }
  assert.equal(src.left(null), F.TABLE_READ.filter((k) => !store.stat('flop', 'table', k)).length);
});
