// Chapter 4, "Calling a raise": every place that states a fact must agree with
// the charts and the 15-times rule in js/data/coldcall.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { expand, rowHands, ROW_KEYS } from '../js/ranges.js';
import { readSpot } from '../js/table.js';
import * as data from '../js/data/coldcall.js';
import lessons from '../js/data/lessons/coldcall.js';
import {
  CHARTS, explain, lineFor, edgesOf, setPairs, nextCallSpot, nextSetSum,
  SET_HANDS, SUM_KINDS, READ_DECK, PRACTICE_POOL,
  temptingFold,
} from '../js/coldcall/model.js';
import { SET_ROUND } from '../js/coldcall/pages.js';
import { CHAPTERS } from '../js/chapters.js';

const chart = (id) => CHARTS.find((c) => c.id === id);
const { SET_MINING, CALL_SPOTS, SET_SPOTS, FACTS } = data;
const RULE = SET_MINING.ruleMultiple;
const chapter = CHAPTERS.find((c) => c.id === 'coldcall');

// Every string a learner can read in this chapter's data and lessons.
function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => strings(v, out));
  return out;
}

test('the calling charts are whole, and their edges are where the prose says', () => {
  for (const c of data.CALL_CHARTS) {
    const calls = new Set([...c.gap, ...c.weaker].flatMap(expand));
    assert.deepEqual([...new Set(c.callLine.split(', ').flatMap(expand))].sort(), [...calls].sort(), `${c.id}: the call line is not the chart`);
    // Each row of the chart runs down from its top hand without a hole, so "the suited kings stop at KT" is true.
    const built = chart(c.id);
    for (const key of ROW_KEYS) {
      const inside = rowHands(key).filter((h) => built.hands.has(h));
      if (key === 'pairs' || !inside.length) continue;
      const all = rowHands(key);
      const from = all.indexOf(inside[0]);
      assert.deepEqual(inside, all.slice(from, from + inside.length), `${c.id} ${key} has a hole`);
    }
  }
  assert.deepEqual(edgesOf(chart('UTG')), { pair: '44', connector: '98s' });
  assert.deepEqual(edgesOf(chart('MP')), { pair: '22', connector: '76s' });
  assert.deepEqual(edgesOf(chart('CO')), { pair: '22', connector: '54s' });
  // One pair below the 3-bets: the top pair that calls, by raiser.
  const topCall = (id) => rowHands('pairs').find((h) => ['gap', 'weaker'].includes(chart(id).categoryOf(h)));
  assert.deepEqual(['UTG', 'MP', 'CO'].map(topCall), ['QQ', 'JJ', 'TT']);
  assert.deepEqual(['UTG', 'MP', 'CO'].map((id) => chart(id).source.value3bet[0]), ['KK+', 'QQ+', 'JJ+']);
});

test('one sentence explains each hand, in the words the lesson taught', () => {
  assert.deepEqual(explain(chart('UTG'), 'AQs').plays, ['call']);
  assert.match(explain(chart('UTG'), 'AQs').why, /is ahead of the hands UTG raises/);
  // King-ten suited against the cutoff is a call, and not because it is ahead.
  assert.deepEqual(explain(chart('CO'), 'KTs').plays, ['call']);
  assert.match(explain(chart('CO'), 'KTs').why, /is not ahead of the hands the cutoff raises/);
  assert.deepEqual(explain(chart('UTG'), 'KTs').plays, ['fold']);
  assert.equal(explain(chart('MP'), '88').why, 'Pocket eights are ahead of the hands MP raises. That is enough to call, and not enough to 3-bet for value.');
  assert.equal(explain(chart('UTG'), '44').why, 'Pocket fours are not ahead of the hands UTG raises. You call to flop a set and win a big pot. Fours are the smallest pair that calls a UTG raise.');
  assert.deepEqual(explain(chart('MP'), 'AKo').plays, ['call', '3bet']);
  assert.doesNotMatch(explain(chart('MP'), 'AKo').why, /not strong enough/);
  assert.equal(explain(chart('UTG'), 'KK').why, 'Pocket kings are strong enough to 3-bet a UTG raise for value. Against UTG the 3-bets are KK+, AKs.');
  // A fold names the line it fell below.
  assert.equal(lineFor(chart('MP'), '65s'), 'Against MP the suited connectors stop at 76 suited.');
  assert.equal(lineFor(chart('CO'), 'K9s'), 'Against the cutoff the suited kings stop at KT suited.');
  assert.equal(lineFor(chart('UTG'), '33'), 'Against UTG the pairs stop at fours.');
  assert.equal(lineFor(chart('UTG'), 'QJs'), 'No suited queens play against a UTG raise.');
  assert.equal(lineFor(chart('CO'), 'ATo'), 'Against the cutoff the offsuit aces stop at AJ offsuit.');
});

test('"Call, 3-bet or fold" asks the chart, six-handed, and nothing about sizes', () => {
  const next = nextCallSpot(() => 'ALL');
  const seen = { fold: 0, call: 0, '3bet': 0 };
  for (let i = 0; i < 800; i++) {
    const spot = next({ recent: [] });
    const info = readSpot(spot);
    const c = chart(info.villain);
    assert.equal(spot.players, 6);
    assert.ok(!spot.size && !spot.quick, 'the chapter drill is about the play alone');
    assert.deepEqual(spot.correct, explain(c, spot.hero.hand).plays, spot.key);
    assert.equal(spot.why, explain(c, spot.hero.hand).why);
    // Folds are borderline, never trivia.
    if (spot.correct[0] === 'fold') {
      assert.ok(c.dist.get(spot.hero.hand) <= 2, `${spot.key} is far from the chart`);
      assert.ok(temptingFold(spot.hero.hand), `${spot.key} is a fold nobody needs asking`);
    }
    // Threes and twos against UTG say why the chart folds a pair the stacks would cover.
    if (['22', '33'].includes(spot.hero.hand) && info.villain === 'UTG') assert.equal(spot.note, SET_MINING.chartFirst);
    else assert.equal(spot.note, null);
    seen[spot.correct[0]] += 1;
  }
  assert.ok(seen.fold > 150 && seen.call > 250 && seen['3bet'] > 60, JSON.stringify(seen));
  assert.equal(nextCallSpot(() => 'CO')({ recent: [] }).action[0][0], 'CO');
  // The simulator's version sizes its 3-bets.
  const sim = nextCallSpot(() => 'ALL', { sim: true });
  for (let i = 0; i < 200; i++) {
    const spot = sim({ recent: [] });
    assert.equal(!!spot.size, spot.correct.includes('3bet'));
  }
});

test('threes and twos fold to a UTG raise everywhere they are mentioned', () => {
  for (const hand of ['22', '33']) assert.deepEqual(explain(chart('UTG'), hand).plays, ['fold']);
  assert.deepEqual(setPairs(chart('UTG')), ['55', '44']);
  assert.equal(setPairs(chart('MP')).length, 4);
  assert.equal(setPairs(chart('CO')).length, 4);
  assert.match(SET_MINING.chartFirst, /threes and twos fold/);
  assert.match(FACTS.find((f) => f.id === 'pairs-utg').why, /33 and 22 fold/);
});

test('every set-mining sum on screen is the sum the table shows', () => {
  for (const s of SET_SPOTS) {
    const info = readSpot(s);
    assert.equal(s.math.call, info.toCall, `${s.id}: the call`);
    assert.equal(s.math.effective, info.effective, `${s.id}: the effective stack`);
    const text = [s.why, ...s.factors.map((f) => f[2])].join(' ');
    // "Need 45bb" is 15 times the call, and "12.7 times the call" is the stack over the call.
    for (const [, need] of text.matchAll(/[Nn]eed (\d+(?:\.\d+)?)bb/g)) assert.equal(Number(need), info.toCall * RULE, `${s.id}: need ${need}bb`);
    for (const [, times] of text.matchAll(/(\d+(?:\.\d+)?) times the call(?! but)/g)) {
      if (![RULE, SET_MINING.breakEvenMultiple].includes(Number(times))) assert.equal(times, (info.effective / info.toCall).toFixed(1), `${s.id}: ${times} times`);
    }
    // The rule decides it, except in the one gap the book plays by the player.
    const ratio = info.effective / info.toCall;
    if (ratio >= RULE) assert.deepEqual(s.correct, ['call'], s.id);
    else if (ratio < SET_MINING.breakEvenMultiple) assert.deepEqual(s.correct, ['fold'], s.id);
    else assert.deepEqual(s.correct, [s.reads[info.villain] === 'nit' ? 'call' : 'fold'], s.id);
    // And the pair is one the chart calls, when a chart applies.
    const c = info.level === 2 ? chart(info.villain) : null;
    if (c) assert.ok(c.categoryOf(s.hero.hand), `${s.id}: ${s.hero.hand} folds to ${info.villain} by the chart`);
  }
  // The maniac hand: from the big blind the call is 3bb, and every line says so.
  const maniac = SET_SPOTS.find((s) => s.id === 'sm-book-1');
  assert.equal(readSpot(maniac).toCall, 3);
  assert.match(maniac.factors[0][2], /Need 45bb, 100bb to win/);
});

test('generated sums never argue with the chart or the rule', () => {
  const keys = new Set();
  const shortOne = { you: 0, raiser: 0 };
  for (let i = 0; i < 1500; i++) {
    const s = nextSetSum();
    const info = readSpot(s);
    keys.add(s.key);
    assert.ok(chart(info.villain).categoryOf(s.hero.hand), `${s.hero.hand} against ${info.villain}`);
    assert.equal(s.math.call, info.toCall);
    const ids = s.options.map((o) => (typeof o === 'string' ? o : o.id));
    assert.ok(s.correct.length === 1 && ids.includes(s.correct[0]), s.key);
    if (!s.key.startsWith('sum:enough')) {
      const right = s.options.find((o) => o.id === s.correct[0]).label;
      assert.equal(right, `${info.toCall * (s.key === 'sum:need' ? RULE : SET_MINING.breakEvenMultiple)}bb`);
      continue;
    }
    assert.equal(s.math.effective, info.effective);
    assert.ok(s.hideDepth, 'the readout must not give the smaller stack away');
    const ratio = info.effective / info.toCall;
    assert.deepEqual(s.correct, [ratio >= RULE ? 'call' : 'fold'], s.title);
    assert.ok(ratio >= RULE * 1.1 || ratio <= RULE * 0.9, `${s.title} is too close to call`);
    shortOne[(s.hero.stack || 100) < info.stackOf(info.villain) ? 'you' : 'raiser'] += 1;
  }
  assert.ok(shortOne.you > 100 && shortOne.raiser > 100, 'either player can be the short one');
  assert.deepEqual([...keys].sort(), SUM_KINDS.map((k) => k.key).sort());
  for (const kind of SUM_KINDS) assert.equal(kind.make().key, kind.key);
});

// What makes two tables the same table: the hand, the seats, the action and what is known.
const sig = (s) => JSON.stringify([
  s.hero.seat, s.hero.hand, s.hero.stack || 100, s.action,
  Object.entries(s.reads || {}).filter(([, v]) => v !== 'unknown').sort(), Object.entries(s.notes || {}).sort(), Object.entries(s.stacks || {}).sort(),
]);

test('"Read the table" tests reading, not recall', () => {
  assert.ok(READ_DECK.length >= 15);
  const shown = new Set(lessons.flatMap((l) => l.steps.flatMap((step) => [step.spot, step.after, ...(step.whatIf || []).map((w) => w.spot)])).filter(Boolean).map(sig));
  for (const s of [...READ_DECK, ...SET_SPOTS]) assert.ok(!shown.has(sig(s)), `${s.id} is a lesson's own example`);
  // The one hand the first lesson walks through is the one the deck leaves out.
  const walked = CALL_SPOTS.filter((s) => s.walked);
  assert.deepEqual(walked.map((s) => s.id), ['cc-book-4']);
  assert.ok(shown.has(sig({ ...walked[0], reads: {} })));

  const count = (id) => READ_DECK.filter((s) => s.correct[0] === id).length;
  assert.ok(count('fold') >= 4 && count('call') >= 4 && count('3bet') >= 3, 'fold, call and 3-bet are all asked');
  assert.ok(Math.max(count('fold'), count('call')) <= READ_DECK.length / 2, 'no one answer wins the round');
  // At most a third are tables with nothing to read, where the bare chart answers.
  const bare = READ_DECK.filter((s) => !s.notes && !s.stacks && Object.values(s.reads || {}).every((v) => v === 'unknown'));
  assert.ok(bare.length <= READ_DECK.length / 3, `${bare.length} bare-chart spots`);
  for (const s of bare) assert.deepEqual(s.correct, explain(chart(readSpot(s).villain), s.hero.hand).plays, s.id);
  // A 3-bettor behind: fold is the play, and the bluff needs the read. Both ace-ten spots say so.
  const [plain, withRead] = ['cc-book-2', 'cc-derived-2c'].map((id) => CALL_SPOTS.find((s) => s.id === id));
  assert.deepEqual(plain.correct, ['fold']);
  assert.ok(plain.note && withRead.correct.includes('3bet') && withRead.correct.includes('fold'));
  assert.ok(withRead.notes.MP.includes('Folds a lot to 3-bets'));
  // Every factor is filed under one of the five checks.
  const ids = data.CRITERIA.map((c) => c.id);
  for (const s of CALL_SPOTS) for (const [id] of s.factors) assert.ok(ids.includes(id), `${s.id}: ${id}`);
  for (const s of SET_SPOTS) for (const [id] of s.factors) assert.ok(data.SET_CRITERIA.some((c) => c.id === id), `${s.id}: ${id}`);
});

test('a round is never longer than its deck, and every miss can be practised', () => {
  assert.equal([...SET_ROUND].filter((c) => c === 'h').length, SET_HANDS.length);
  assert.equal(SET_ROUND.length, 12);
  const keys = PRACTICE_POOL.map((s) => s.key || s.id);
  assert.equal(new Set(keys).size, keys.length);
  for (const s of [...CALL_SPOTS, ...SET_SPOTS, ...SUM_KINDS]) assert.ok(keys.includes(s.key || s.id));
  for (const s of SET_HANDS) assert.deepEqual([s.bucket, s.leaks.fold, s.leaks.call], ['sets', false, false]);
});

test('the lessons show the charts and teach what their drills ask', () => {
  assert.deepEqual(lessons.map((l) => l.practice.route), ['call-drill', 'call-drill', 'call-spots', 'call-sets']);
  for (const lesson of lessons) {
    assert.ok(lesson.steps.length >= 6 && lesson.steps.length <= 16, `${lesson.id}: ${lesson.steps.length} steps`);
    // The Practise button names the drill by its title.
    assert.equal(lesson.practice.label, chapter.drills.find((d) => d.route === lesson.practice.route).title);
    assert.ok(lesson.steps.filter((s) => s.ask).length >= 3, `${lesson.id}: too few questions`);
    for (const step of lesson.steps) {
      if (!step.ask) continue;
      assert.ok(step.ask.q.trim().endsWith('?'), `${lesson.id}: "${step.ask.q}" is not a question`);
      for (const o of step.ask.options) assert.ok(o.why || [].concat(step.ask.correct).includes(o.id), `${lesson.id}: "${o.label}" needs its own reason`);
    }
  }
  // The first two lessons show all three calling ranges, as the data has them: UTG first, then MP and the cutoff.
  const charts = [...lessons[0].steps, ...lessons[1].steps].filter((s) => s.chart).map((s) => JSON.stringify([s.chart.lit, s.chart.also]));
  assert.deepEqual([...new Set(charts)], data.CALL_CHARTS.map((c) => JSON.stringify([[...c.gap, ...c.weaker], c.value3bet])));
  assert.ok(lessons[0].steps.filter((s) => s.chart).every((s) => JSON.stringify(s.chart.also) === JSON.stringify(data.CALL_CHARTS[0].value3bet)));
  // The categories the prose leans on.
  const cat = (id, hand) => chart(id).categoryOf(hand);
  assert.deepEqual([cat('UTG', 'AQs'), cat('UTG', 'KTs'), cat('CO', 'KTs'), cat('UTG', 'T9s')], ['gap', null, 'weaker', 'weaker']);
  assert.deepEqual([cat('CO', 'T8s'), cat('MP', '98s'), cat('MP', 'AQo'), cat('MP', '76s'), cat('CO', 'JJ')], [null, 'weaker', 'gap', 'weaker', 'value3bet']);
  assert.ok(!chart('UTG').optional.has('AQs') && !chart('UTG').optional.has('JJ'));

  // Set mining: the exception is taught as a rule before the hand that needs it,
  // and the last question is settled by the rule itself.
  const mine = lessons[3];
  const taught = mine.steps.findIndex((s) => s.callout && s.callout.text === SET_MINING.between);
  const asked = mine.steps.findIndex((s) => s.ask && s.spot && readSpot(s.spot).level === 3);
  assert.ok(taught >= 0 && asked > taught, 'the nit hand must come after its rule');
  for (const step of mine.steps.filter((s) => s.ask && s.spot)) {
    const info = readSpot(step.spot);
    const ratio = info.effective / info.toCall;
    const byRule = ratio >= RULE ? 'call' : 'fold';
    if (step === mine.steps.at(-1) || info.level === 2) assert.equal(step.ask.correct, byRule, step.head);
    else assert.ok(ratio > SET_MINING.breakEvenMultiple && ratio < RULE && step.spot.reads[info.villain] === 'nit', step.head);
  }
  // Each what-if is decided the same way: short of 15 times the call, only the nit is called.
  for (const step of mine.steps) {
    for (const w of step.whatIf || []) {
      const info = readSpot(w.spot);
      const short = info.effective / info.toCall < RULE;
      assert.equal(w.play, short && w.spot.reads?.[info.villain] !== 'nit' ? 'Fold' : `Call ${info.toCall}bb`, w.label);
    }
  }
});

test('names: one for each thing, and the same on every page', () => {
  const names = [chapter.title, ...lessons.map((l) => l.title), ...chapter.drills.map((d) => d.title), ...chapter.tools.map((t) => t.title)];
  assert.equal(new Set(names).size, names.length, names.join(' | '));
  assert.deepEqual(chapter.lessons.map((l) => l.title), ['When to call', 'Later raisers', 'The five checks', 'Set mining']);
  assert.deepEqual(chapter.drills.map((d) => d.title), ['Call, 3-bet or fold', 'Read the table', 'Set mine or fold', 'Quick facts']);
  // The five checks carry one set of labels: lesson rows, cheat sheet rows and feedback all read CRITERIA.
  const rows = data.CRITERIA.map((c) => [c.name, c.ask]);
  assert.deepEqual(lessons[2].steps.find((s) => s.rows && s.rows.length === 5).rows, rows);
  assert.deepEqual(data.CHEAT.find((c) => c.title === 'Five checks before you call').rows, rows);
  assert.deepEqual(lessons[3].steps.find((s) => s.rows && s.rows.length === 3).rows, data.SET_CRITERIA.map((c) => [c.name, c.ask]));
});

test('the quick facts agree with the charts and the rule', () => {
  const fact = (id) => FACTS.find((f) => f.id === id);
  const calledPairs = (id) => rowHands('pairs').filter((h) => ['gap', 'weaker'].includes(chart(id).categoryOf(h)));
  for (const [id, seat] of [['pairs-utg', 'UTG'], ['pairs-mp', 'MP'], ['pairs-co', 'CO']]) {
    const pairs = calledPairs(seat);
    assert.equal(fact(id).a, `${pairs[0]} down to ${pairs.at(-1)}`);
  }
  assert.equal(fact('connectors').a, '76 suited');
  assert.equal(edgesOf(chart('MP')).connector, '76s');
  assert.deepEqual(explain(chart('UTG'), 'KTs').plays, ['fold']);
  assert.equal(fact('kts').a, 'Fold');
  assert.equal(fact('set-odds').a, `1 time in ${SET_MINING.hitOneIn}`);
  assert.equal(fact('set-even').a, `${SET_MINING.breakEvenMultiple} times`);
  assert.equal(fact('set-rule').a, `${RULE} times the call`);
  assert.equal(fact('set-45').a, `${3 * RULE}bb`);
  const ids = new Set();
  for (const f of FACTS) {
    assert.ok(!ids.has(f.id), f.id);
    ids.add(f.id);
    assert.ok(f.q.trim().endsWith('?') || f.q.trim().endsWith('...'), f.q);
    assert.equal(new Set([f.a, ...f.wrong]).size, 4, f.id);
    assert.ok(f.why);
  }
  // 1 in 8.5 is the 11.76% the book prints, and 9 is that figure rounded up.
  assert.equal((100 / SET_MINING.hitOneIn).toFixed(2), SET_MINING.flopSetPct.toFixed(2));
  assert.equal(Math.ceil(SET_MINING.hitOneIn), SET_MINING.breakEvenMultiple);
});

test('one vocabulary, in the house style', () => {
  const generated = [];
  for (const c of CHARTS) for (const hand of c.hands) generated.push(explain(c, hand).why);
  for (let i = 0; i < 60; i++) generated.push(...strings(nextSetSum()));
  const all = [...strings(data), ...strings(lessons), ...strings({ ...chapter, lessons: null }), ...strings(SUM_KINDS.map((k) => [k.title, k.why])), ...generated];
  for (const s of all) {
    assert.doesNotMatch(s, /15[- ]to[- ]1|9[- ]to[- ]1/, s);
    assert.doesNotMatch(s, /weaker starting hand|gap concept call|equity edge|enough behind|money behind|re-rais/i, s);
    assert.doesNotMatch(s, /—| -- |!/, s);
  }
  // The hit rate is said one way: 1 in 8.5. Where 1 in 9 appears, the same sentence says it is 8.5 rounded up.
  for (const s of all) {
    assert.doesNotMatch(s, /\bin 8\b(?!\.5)/, s);
    if (/\b1 (time |hit |flop )?in 9\b/.test(s)) assert.ok(s.includes('8.5'), s);
  }
});
