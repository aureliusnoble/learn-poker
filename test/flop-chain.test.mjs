// Post-flop basics, Three questions on one flop: wet or dry, how strong, and,
// for a hand that bets, how much. Each is asked on the same table and only
// after the one before is right; a miss ends the spot at the part it was made
// on; a reload picks up at the same part. And each drill stop on the path has
// a history of its own.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const session = {};
globalThis.sessionStorage = { getItem: (k) => (k in session ? session[k] : null), setItem: (k, v) => { session[k] = String(v); }, removeItem: (k) => { delete session[k]; } };

const F = await import('../js/flop.js');
const { partAt, followAnswer, resumePhase } = await import('../js/spotdrill.js');
const { newRound, saveRound, loadRound } = await import('../js/drill.js');
const store = await import('../js/store.js');
const { CHAPTERS, pathOf, chapterState } = await import('../js/chapters.js');
const { sourceFor } = await import('../js/sources.js');

/** The first answer, as the runner takes it: right and with a part to come, the part is asked. */
const first = (spot, id) => (spot.correct.includes(id) && spot.size && spot.size.when === id ? { ask: { id } } : { done: { id, ok: spot.correct.includes(id) } });
const wrongOf = (options, right) => options.find((o) => o.id !== right).id;
/** Some spots of every item: a draw is asked how much only some of the time. */
const spots = () => F.THREE_DECK.flatMap((key) => Array.from({ length: 25 }, () => F.threeSpot(key)));

test('three questions: right answers in a row finish the spot right, on the same table', () => {
  let two = 0;
  let three = 0;
  for (const spot of spots()) {
    const one = first(spot, spot.correct[0]);
    assert.ok(one.ask, `${spot.key}: the right texture asks the hand`);
    assert.equal(partAt(spot, 1), spot.size);
    const kind = followAnswer(spot, one.ask, spot.size.correct);
    if (!spot.size.then) {
      // A hand that does not bet: two questions, and the spot is done.
      assert.deepEqual(kind.done, { id: spot.correct[0], ok: true, playOk: true, sizeId: spot.size.correct, sizeOk: true, at: 1, leak: null });
      two += 1;
      continue;
    }
    assert.deepEqual(kind.next, { id: spot.correct[0], at: 2 }, `${spot.key}: the right kind asks how much`);
    assert.equal(partAt(spot, 2), spot.size.then);
    const size = followAnswer(spot, kind.next, 'threequarters');
    assert.ok(size.done && !size.next, 'three questions, no fourth');
    assert.deepEqual(size.done, { id: spot.correct[0], ok: true, playOk: true, sizeId: 'threequarters', sizeOk: true, at: 2, leak: null });
    three += 1;
  }
  assert.ok(two > 0 && three > 0, `${two} of two questions, ${three} of three`);
});

test('three questions: a miss at any part ends the spot there, and the part has its own reasons', () => {
  for (const spot of spots()) {
    // A miss on wet or dry: nothing more is asked.
    const miss0 = first(spot, wrongOf(spot.options, spot.correct[0]));
    assert.ok(miss0.done && !miss0.ask, spot.key);
    assert.equal(miss0.done.ok, false);
    // The reason is the board's alone: one line, and nothing about the hand.
    assert.equal(spot.why.length, 1);
    assert.match(spot.why[0], /^(Wet|Dry)\. /);
    assert.equal(spot.terse, true);
    // A miss on the kind: how much is not asked.
    const kind = spot.size;
    const miss1 = followAnswer(spot, { id: spot.correct[0] }, wrongOf(kind.options, kind.correct));
    assert.ok(miss1.done && !miss1.next, spot.key);
    assert.deepEqual([miss1.done.ok, miss1.done.at], [false, 1]);
    assert.equal(partAt(spot, miss1.done.at), kind, 'the feedback is the kind\'s');
    assert.ok(kind.why.length === 2 && /^Usually: /.test(kind.why[1]), spot.key);
    if (!kind.then) continue;
    // A miss on the size: the spot ends at the third part.
    const size = kind.then;
    const miss2 = followAnswer(spot, { id: spot.correct[0], at: 2 }, wrongOf(size.options, size.correct));
    assert.ok(miss2.done && !miss2.next, spot.key);
    assert.deepEqual([miss2.done.ok, miss2.done.at], [false, 2]);
    assert.equal(partAt(spot, miss2.done.at), size);
    assert.match(size.why[0], /^Three-quarters of the pot\. Half of \d+ is \d+, half of that is \d+: bet \d+\.$/);
  }
});

test('three questions through a reload: the round picks up at the part it was on', () => {
  const key = 'f-three:';
  const spot = F.threeSpot('value:wet');
  const round = newRound(8);
  round.i = 2;
  for (const [phase, result, want, at] of [
    ['ask', null, 'ask', null],
    ['size', { id: 'wet' }, 'size', 1],
    ['size', { id: 'wet', at: 2 }, 'size', 2],
    ['done', { id: 'wet', ok: false, sizeId: 'medium', sizeOk: false, at: 1 }, 'done', 1],
  ]) {
    saveRound(key, round, { spot, phase, result, second: false, carried: false, follow: null, chained: false, order: spot.options.map((o) => o.id) });
    const saved = loadRound(key);
    assert.ok(saved, phase);
    const back = saved.extra;
    assert.equal(resumePhase(back.phase, back.spot, back.result), want, phase);
    assert.deepEqual(back.result, result);
    assert.deepEqual([saved.round.total, saved.round.i], [8, 2]);
    // The same table, the same ringed cards, and the same question it was asking.
    assert.deepEqual([back.spot.board, back.spot.hero, back.spot.mark], [spot.board, spot.hero, spot.mark]);
    if (at) assert.deepEqual(partAt(back.spot, (back.result && back.result.at) || 1), partAt(spot, at));
  }
});

test('a round of the two-answer drills keeps its tally through a reload: the halves stay even', () => {
  for (const [key, next, name] of [['f-river:', F.nextRiverSpot, 'bets'], ['f-commit:', F.nextCommitSpot, 'commits']]) {
    const round = newRound(8);
    for (let i = 0; i < 3; i++) round.recent.push(next(round).key);
    const [yes, no] = round[name];
    assert.equal(yes + no, 3);
    saveRound(key, round, {});
    assert.deepEqual(loadRound(key).round[name], [yes, no]);
  }
});

test('each drill stop has its own history, the one its drill writes, and no stop ticks another', () => {
  const chapter = CHAPTERS.find((c) => c.id === 'flop');
  const path = pathOf(chapter);
  const stop = (route) => path.find((s) => s.kind === 'drill' && s.route === route);
  const stateOf = (route) => chapterState(chapter).steps.find((s) => s.step === stop(route)).state;
  /** Plays n answers as the drill page does: the runner writes the drill's one history. */
  const play = (route, n, right = 1) => {
    const src = sourceFor(route);
    const round = { recent: [] };
    for (let i = 0; i < n; i++) {
      const spot = src.fresh(null, new Set());
      round.recent.push(spot.key);
      store.logAnswer([src.log], right, Date.now());
    }
  };
  // Before the lessons are read, a drill played early ticks nothing.
  play('f-hand', 20);
  assert.equal(stateOf('f-hand').early, true);
  assert.equal(stateOf('f-hand').done, false);
  for (const lesson of chapter.lessons) store.record('guide', 'done', lesson.id, true, { countsToday: false });
  assert.equal(stateOf('f-hand').done, true, 'the hand drill is ticked from flop/hand@flop');
  assert.equal(store.logOf('flop/hand@flop').r.length, 20);
  // Nothing more is written to the history the published version kept for flop and river hands together.
  assert.equal(store.logOf('flop/hand'), null);
  // The chapter's progress page reads the same history as the path.
  for (const d of chapter.drills) assert.equal(d.log, sourceFor(d.route).log, d.route);
  for (const s of path.filter((x) => x.kind === 'drill')) assert.equal(s.log, sourceFor(s.route).log, s.route);
  for (const route of ['f-texture', 'f-three', 'f-river', 'f-commit']) assert.equal(stateOf(route).n, 0, `${route}: nothing written to it`);
  // 15 right of 20 is not enough, 16 is.
  play('f-three', 5, 0);
  play('f-three', 15, 1);
  assert.equal(stateOf('f-three').done, false, '15 of 20');
  play('f-three', 1, 1);
  assert.equal(stateOf('f-three').done, true, '16 of the last 20');
  assert.equal(stateOf('f-river').done, false);
  // Will he fold? is off the path: playing it ticks nothing.
  play('f-bluff', 20);
  assert.deepEqual(['f-texture', 'f-river', 'f-commit'].map((r) => stateOf(r).done), [false, false, false]);
  play('f-texture', 20);
  play('f-river', 20);
  play('f-commit', 20);
  assert.equal(chapterState(chapter).complete, true);
});
