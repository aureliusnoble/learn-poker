// Chapter 3, "3-betting": one value range everywhere, a drill that cannot
// contradict itself, plays that name an action, and words that were taught.
import test from 'node:test';
import assert from 'node:assert/strict';
import { expand } from '../js/ranges.js';
import { readSpot, hasPosition, PLAYER_TYPES } from '../js/table.js';
import { VALUE_BY_OPENER } from '../js/data/squeeze.js';
import * as data from '../js/data/threebet.js';
import lessons from '../js/data/lessons/threebet.js';
import { CHAPTERS } from '../js/chapters.js';
import { SITUATIONS } from '../js/play.js';
import { pickSpots } from '../js/spotdrill.js';
import {
  whichThreeBet, whichSpot, nextWhichSpot, WHICH_DECK, WHICH_FILTERS, READS, LATE, GROUPS, STUDY_CHARTS, SEAT_CHARTS, describeAgainst,
} from '../js/threebet/model.js';

const { rangeText, valueText, VALUE_ROWS, VALUE_GROUPS, SPOTS, FACTS, CHEAT_FIRST, CHEAT, TRICKS, BLUFF_TOKENS, MERGED } = data;
const plain = (text) => String(text).replace(/\u2060/g, '').replace(/\u00a0/g, ' ');
const setOf = (tokens) => new Set(tokens.flatMap(expand));
const chapter = CHAPTERS.find((c) => c.id === 'threebet');

/** Every table a lesson step can show: its own, the one after its question, and each what-if. */
const tablesOf = (step) => [step.spot, step.after, ...(step.whatIf || []).map((w) => w.spot)].filter(Boolean);

test('a range is written one way', () => {
  assert.equal(rangeText(['JJ+', 'AQs+', 'AQo+', 'AJs']), 'JJ+, AQ+, AJs');
  assert.equal(rangeText(['KK+', 'AKs']), 'KK+, AKs');
  assert.equal(rangeText(['JJ', 'AKo', 'AQs']), 'JJ, AKo, AQs');
  assert.equal(rangeText(['AKs', 'AKo', 'QQ']), 'AK, QQ');
  assert.deepEqual(VALUE_ROWS, [['UTG raises', 'KK+, AKs'], ['MP raises', 'QQ+, AKs'], ['CO or BTN raises', 'JJ+, AQ+, AJs']]);
  // The groups are the shared table, seat for seat.
  for (const v of VALUE_BY_OPENER) {
    const group = VALUE_GROUPS.find((g) => g.seats.includes(v.id));
    assert.deepEqual([group.default, group.optional], [v.default, v.optional], v.id);
    assert.equal(valueText(v.id), rangeText(v.default));
  }
});

test('the lesson, the cheat sheet and the facts quote the value ranges from the one table', () => {
  // The lesson's table of ranges is the shared one.
  const tables = lessons.flatMap((l) => l.steps).filter((s) => s.rows && s.rows.some(([k]) => /^(UTG|MP|CO or BTN) raises$/.test(k)));
  assert.ok(tables.some((s) => JSON.stringify(s.rows) === JSON.stringify(VALUE_ROWS)));
  assert.ok(tables.some((s) => JSON.stringify(s.rows) === JSON.stringify(data.OPTIONAL_ROWS)));

  // The cheat sheet shows each range, then the optional hands, and says when they are added.
  const block = CHEAT_FIRST.find((b) => /by who raised/.test(b.title));
  assert.deepEqual(block.rows.slice(0, VALUE_ROWS.length), VALUE_ROWS);
  assert.ok(block.rows.some(([k, v]) => /Not a 3-bet/.test(k) && /chapter 4/.test(v)));
  const optional = CHEAT_FIRST.find((b) => b.title === 'Optional hands');
  assert.ok(optional.rows.some(([, v]) => /opens many hands/.test(v)));
  for (const row of data.OPTIONAL_ROWS) assert.ok(optional.rows.some((r) => JSON.stringify(r) === JSON.stringify(row)));

  // The charts are drawn from it too.
  for (const g of VALUE_GROUPS) {
    const chart = STUDY_CHARTS.find((c) => c.id === g.seats.join('-'));
    assert.deepEqual([...chart.category('value').hands].sort(), [...setOf(g.default)].sort());
    // The optional hands on a chart are the one list the lessons, the drill and the cheat sheet use.
    assert.deepEqual([...chart.category('merged').hands].sort(), [...setOf(data.optionalTokens(g.seats[0]))].sort());
    assert.equal(chart.category('merged').label, 'Optional hands');
    for (const hand of setOf(g.optional)) assert.ok(chart.category('merged').hands.has(hand), hand);
  }
  assert.deepEqual(SEAT_CHARTS.map((c) => c.id), VALUE_BY_OPENER.map((v) => v.id));

  // The facts.
  const fact = (id) => FACTS.find((f) => f.id === id);
  assert.equal(fact('val-utg').a, valueText('UTG'));
  assert.equal(fact('val-mp').a, valueText('MP'));
  assert.equal(fact('val-co').a, valueText('CO'));
  assert.equal(valueText('CO'), valueText('BTN'));
});

test('every range a spot quotes is the range for the seat that raised', () => {
  let quoted = 0;
  for (const s of SPOTS.filter((x) => x.hero)) {
    const info = readSpot(s);
    if (info.level !== 2) continue;
    for (const m of plain(s.why).matchAll(/(?:value range (?:is|narrows to|widens to)|cutoff raise:) ([^.]+?)(?:\.|, and)/g)) {
      assert.equal(m[1], valueText(info.villain), `${s.id} quotes "${m[1]}" against ${info.villain}`);
      quoted += 1;
    }
    // And the answer agrees with it when there is no read to change it.
    if (!s.reads && !s.notes) {
      const result = whichThreeBet(info.villain, 'none', s.hero.hand);
      if (result) assert.equal(result.answer === 'value' ? '3bet' : 'pass', s.correct[0], s.id);
    }
  }
  assert.ok(quoted >= 6, `only ${quoted} ranges checked`);
  // No spot calls any other range "standard".
  for (const s of SPOTS) assert.ok(!/standard value range|every value chart/.test(s.why), s.id);
});

test('"Which 3-bet?" answers from the value range, the bluff candidates and the read', () => {
  const reads = Object.keys(READS);
  for (const v of VALUE_BY_OPENER) {
    // In the value range: a value 3-bet whatever the read.
    for (const hand of setOf(v.default)) for (const read of reads) assert.equal(whichThreeBet(v.id, read, hand).answer, 'value', `${v.id} ${read} ${hand}`);
    // A "maybe" hand: value against a raiser who opens too many hands, and otherwise not asked.
    for (const hand of setOf(v.optional)) {
      assert.equal(whichThreeBet(v.id, 'loose', hand).answer, 'value', `${v.id} ${hand}`);
      for (const read of ['none', 'folds', 'sticky']) assert.equal(whichThreeBet(v.id, read, hand), null, `${v.id} ${read} ${hand}`);
    }
    // A bluff candidate: a bluff only when the read says they fold.
    for (const hand of setOf(BLUFF_TOKENS)) {
      assert.equal(whichThreeBet(v.id, 'folds', hand).answer, 'bluff', `${v.id} ${hand}`);
      for (const read of ['none', 'sticky', 'loose']) assert.equal(whichThreeBet(v.id, read, hand).answer, 'none', `${v.id} ${read} ${hand}`);
    }
  }
  // Merged hands: only against a late raiser who opens too many hands.
  for (const seat of LATE) {
    for (const hand of setOf([...MERGED.named, ...MERGED.chart])) {
      assert.equal(whichThreeBet(seat, 'loose', hand).answer, 'value', `${seat} ${hand}`);
      if (!setOf(VALUE_BY_OPENER.find((v) => v.id === seat).default).has(hand)) {
        for (const read of ['none', 'folds', 'sticky']) assert.notEqual((whichThreeBet(seat, read, hand) || {}).answer, 'value', `${seat} ${read} ${hand}`);
      }
    }
  }
  // The spots the lessons walk through.
  assert.equal(whichThreeBet('CO', 'none', 'AQo').answer, 'value');
  assert.equal(whichThreeBet('UTG', 'none', 'AQo').answer, 'none');
  assert.equal(whichThreeBet('MP', 'none', 'AQo').answer, 'none');
  assert.equal(whichThreeBet('UTG', 'none', 'JJ').answer, 'none');
  assert.equal(whichThreeBet('BTN', 'none', 'JJ').answer, 'value');
  assert.equal(whichThreeBet('CO', 'loose', 'KQs').answer, 'value');
  assert.equal(whichThreeBet('CO', 'folds', 'A4s').answer, 'bluff');
  assert.equal(whichThreeBet('CO', 'sticky', 'A4s').answer, 'none');
  assert.equal(whichThreeBet('CO', 'folds', 'K7o').answer, 'none');
});

test('the same visible situation never gets two verdicts', () => {
  const seen = new Map();
  for (const x of WHICH_DECK) {
    const key = `${x.seat}:${x.read}:${x.hand}`;
    const answer = whichThreeBet(x.seat, x.read, x.hand).answer;
    assert.ok(!seen.has(key) || seen.get(key) === answer, key);
    seen.set(key, answer);
    // The read on the table is the read the answer was worked out from.
    const spot = whichSpot(x.seat, x.read, x.hand);
    assert.equal(spot.key, key);
    assert.deepEqual(spot.correct, [answer]);
    assert.equal(readSpot(spot).villain, x.seat);
    assert.equal((spot.notes || {})[x.seat] || null, READS[x.read].note);
    if (x.read === 'loose') assert.ok(LATE.includes(x.seat), key);
  }
  // Every seat is asked, and every kind of answer in every part of the drill but the first.
  for (const { value } of WHICH_FILTERS) {
    const part = WHICH_DECK.filter((x) => value === 'ALL' || (value === 'reads' ? x.part !== 'seat' : x.part === value));
    const answers = new Set(part.map((x) => whichThreeBet(x.seat, x.read, x.hand).answer));
    assert.ok(answers.has('value') && answers.has('none'), value);
    assert.equal(answers.has('bluff'), value === 'ALL' || value === 'bluff' || value === 'reads', value);
  }
  assert.deepEqual([...new Set(WHICH_DECK.map((x) => x.seat))].sort(), VALUE_BY_OPENER.map((v) => v.id).sort());
});

test('the drill deals answerable spots with a reason and no chart to recall', () => {
  for (const { value } of WHICH_FILTERS) {
    const next = nextWhichSpot(() => value);
    const round = { recent: [] };
    const answers = { value: 0, bluff: 0, none: 0 };
    for (let i = 0; i < 400; i++) {
      const spot = next(round);
      round.recent.push(spot.key);
      if (round.recent.length > 6) round.recent.shift();
      assert.deepEqual(spot.options.map((o) => o.label), ["Don't 3-bet", 'Bluff 3-bet', 'Value 3-bet']);
      assert.ok(spot.options.some((o) => o.id === spot.correct[0]), spot.key);
      assert.ok(/\?$/.test(spot.question) && spot.title && spot.why.length > 40, spot.key);
      assert.ok(!/chart|polari/i.test(`${spot.question} ${spot.why} ${spot.title}`), spot.why);
      assert.ok(!spot.lens && !spot.banner, spot.key);
      // "Don't 3-bet" says where the other half of the decision is taught.
      assert.equal(spot.note, spot.correct[0] === 'none' ? data.CALL_OR_FOLD : undefined, spot.key);
      for (const o of spot.options) if (o.id !== spot.correct[0]) assert.ok(spot.explain(o.id), `${spot.key}: nothing to say about ${o.id}`);
      const info = readSpot(spot);
      assert.equal(info.level, 2);
      assert.equal(info.high, 3);
      answers[spot.correct[0]] += 1;
    }
    // No answer is right so often that tapping it blindly passes the round.
    for (const n of Object.values(answers)) assert.ok(n / 400 < 0.7, `${value}: ${JSON.stringify(answers)}`);
  }
  // The record of misses reads the same key.
  assert.equal(describeAgainst('UTG', 'KK'), 'Always a value 3-bet against a UTG raise.');
  assert.match(describeAgainst('MP', 'JJ'), /^An optional hand: .*opens many hands/);
  assert.match(describeAgainst('CO', '76s'), /folds to 3-bets/);
  assert.equal(describeAgainst('UTG', 'T9o'), 'Not a 3-bet against a UTG raise.');
});

// ---- Words

const walkText = lessons.flatMap((l) => [l.title, l.blurb, ...l.steps.flatMap((s) => [
  s.head, ...[].concat(s.text || []), ...(s.rows || []).flat(), s.callout && s.callout.title, s.callout && s.callout.text, s.play,
  ...(s.ask ? [s.ask.q, s.ask.why, ...s.ask.options.flatMap((o) => [o.label, o.why])] : []),
  ...(s.whatIf || []).flatMap((w) => [w.label, w.head, w.text, w.play]),
  ...tablesOf(s).flatMap((t) => Object.values(t.notes || {})),
])]);
const spotText = SPOTS.flatMap((s) => [s.title, s.question, s.why, s.note, ...Object.values(s.notes || {}), ...s.options.map((o) => (typeof o === 'string' ? null : o.label))]);
const sheetText = [...[...CHEAT_FIRST, ...CHEAT].flatMap((b) => [b.title, ...b.rows.flat()]), ...TRICKS, ...FACTS.flatMap((f) => [f.q, f.a, f.why, ...f.wrong])];
const reasoning = data.LESSONS.filter((l) => l.id !== 'words').flatMap((l) => [l.title, ...l.points.flat()]);
const simText = () => SITUATIONS.filter((s) => s.chapter === 'threebet').flatMap((s) => Array.from({ length: 150 }, () => s.make({ recent: [] })))
  .flatMap((s) => [s.title, s.why, ...Object.values(s.notes || {})]);
const deckText = WHICH_DECK.map((x) => whichSpot(x.seat, x.read, x.hand)).flatMap((s) => [s.title, s.why, ...s.options.map((o) => s.explain(o.id))]);

test('no untaught or vague words reach the learner', () => {
  const banned = /\b(continues?|continued|defend\w*|dominated|equity|flips?|light|jam\w*|polari[sz]ed|depolari[sz]ed|crushed|micro stakes|these stakes|now and then|No [34]-bet|happy to|steal\w*)\b/i;
  const all = [...walkText, ...spotText, ...sheetText, ...reasoning, ...simText(), ...deckText].filter(Boolean).map(plain);
  assert.ok(all.length > 600);
  for (const text of all) {
    assert.ok(!banned.test(text), `"${text}"`);
    assert.ok(!/[!\u2014]| -- /.test(text), `"${text}"`);
  }
  // The two words the book uses for range shapes are defined where they are mentioned, and nowhere drilled.
  const words = data.LESSONS.find((l) => l.id === 'words');
  assert.deepEqual(words.points.map((p) => p[0]), ['Depolarized', 'Polarized']);
});

test('every play names an action', () => {
  const action = /^(Fold|Call \d+(\.5)?bb|Don't 3-bet|3-bet to \d+(\.5)?bb|4-bet to \d+bb|4-bet)$/;
  let plays = 0;
  for (const lesson of lessons) {
    for (const step of lesson.steps) {
      for (const play of [step.play, ...(step.whatIf || []).map((w) => w.play)].filter(Boolean)) {
        assert.match(play, action, `${lesson.id}: "${play}"`);
        plays += 1;
      }
      // A what-if always says what the play becomes.
      for (const w of step.whatIf || []) assert.ok(w.play && w.head, `${lesson.id}: ${w.label}`);
    }
  }
  // Every step that shows a table and no question names its play; a question's answer is its play.
  assert.ok(plays >= 15, `only ${plays} plays`);
  for (const lesson of lessons) {
    for (const step of lesson.steps) {
      if (step.spot && !step.ask && step.whatIf) assert.ok(step.play, `${lesson.id}: "${step.head}" has what-ifs and no play`);

    }
  }
  // In the drills too: "Don't 3-bet" is offered only where the spot decides just that, with the pointer to chapter 4.
  for (const s of SPOTS.filter((x) => x.hero)) {
    const info = readSpot(s);
    if (s.options.includes('pass')) {
      assert.equal(info.level, 2, s.id);
      assert.deepEqual(s.options, ['pass', '3bet'], s.id);
    }
    assert.equal(s.note, s.correct.includes('pass') ? data.CALL_OR_FOLD : undefined, s.id);
    if (info.level === 3) assert.deepEqual(s.options, ['fold', 'call', '4bet'], s.id);
    if (info.level === 4) assert.deepEqual(s.options, ['fold', 'call', 'jam'], s.id);
    // One right play, except where the book allows a call or an all-in, and then the default is named.
    if (s.correct.length > 1) assert.ok(info.level === 4 && s.why.includes(data.FACING_4BET_DEFAULT), s.id);
  }
});

test('a question is a question, and its options are actions', () => {
  for (const lesson of lessons) {
    for (const step of lesson.steps.filter((s) => s.ask)) {
      assert.match(step.ask.q, /\?$/, `${lesson.id}: ${step.ask.q}`);
      const right = [].concat(step.ask.correct);
      for (const o of step.ask.options) {
        assert.ok(!/^(yes|no)$/i.test(o.label), `${lesson.id}: ${o.label}`);
        // Every wrong choice says what is wrong with it.
        assert.equal(!!o.why, !right.includes(o.id), `${lesson.id}: ${step.ask.q} / ${o.label}`);
      }
    }
  }
  for (const s of SPOTS.filter((x) => x.question)) assert.match(s.question, /\?$/, s.id);
  for (const f of FACTS) {
    assert.match(f.q, /\?$/, f.id);
    assert.ok(!f.wrong.includes(f.a) && new Set(f.wrong).size === f.wrong.length, f.id);
  }
  // Each lesson asks every two or three steps and ends on a question.
  for (const lesson of lessons) {
    assert.ok(lesson.steps.length >= 6 && lesson.steps.length <= 16, lesson.id);
    assert.ok(lesson.steps.filter((s) => s.ask).length >= 3, lesson.id);
  }
});

// ---- Bet sizes

/** Checks that every raise after the first is the size the chapter teaches. */
function assertSizes(spot, at) {
  const raises = (spot.action || []).filter(([, kind]) => kind === 'raise');
  for (let i = 1; i < raises.length; i++) {
    const [seat, , to] = raises[i];
    const [against, , before] = raises[i - 1];
    const inPosition = hasPosition(seat, against);
    const want = i === 1 ? before * (inPosition ? 3.5 : 3) : Math.round(before * (inPosition ? 2.2 : 2.5));
    assert.equal(to, want, `${at}: ${seat} makes it ${to}bb over ${before}bb ${inPosition ? 'in' : 'out of'} position`);
  }
}

test('everyone sizes 3-bets and 4-bets by the taught rule', () => {
  assert.deepEqual(data.THREE_BET_SIZE, { inPosition: 3.5, outOfPosition: 3 });
  for (const s of SPOTS.filter((x) => x.hero)) assertSizes(s, s.id);
  for (const lesson of lessons) lesson.steps.forEach((step, i) => tablesOf(step).forEach((t) => assertSizes(t, `${lesson.id} step ${i + 1}`)));
  for (const situation of SITUATIONS.filter((s) => s.chapter === 'threebet')) {
    for (let i = 0; i < 200; i++) assertSizes(situation.make({ recent: [] }), situation.value);
  }
  // The button's 3-bet over 3bb is 10.5bb, the blinds' 9bb.
  const threeBets = SPOTS.filter((s) => s.hero && readSpot(s).level === 3).map((s) => s.action[1]);
  assert.ok(threeBets.some(([seat, , to]) => seat === 'BTN' && to === 10.5) && threeBets.some(([seat, , to]) => seat === 'BB' && to === 9));
  // The sizes the lessons name are the sizes the rule gives.
  const plays = lessons.flatMap((l) => l.steps.flatMap((s) => [s.play, ...(s.whatIf || []).map((w) => w.play)])).filter(Boolean);
  assert.ok(plays.includes('3-bet to 10.5bb') && plays.includes('3-bet to 9bb') && plays.includes('4-bet to 26bb'));
});

test('the size facts agree with the size rule', () => {
  const fact = (id) => FACTS.find((f) => f.id === id);
  assert.equal(fact('size-ip').a, `${data.THREE_BET_SIZE.inPosition} × their raise`);
  assert.equal(fact('size-oop').a, `${data.THREE_BET_SIZE.outOfPosition} × their raise`);
  assert.equal(fact('size-ip-3').a, `${3 * data.THREE_BET_SIZE.inPosition}bb`);
  assert.equal(fact('size-oop-3').a, `${3 * data.THREE_BET_SIZE.outOfPosition}bb`);
  // The book gives a range for each 4-bet; the app teaches the top of it, one number each way.
  assert.equal(fact('size-4ip').a, `${data.FOUR_BET.sizeInPosition.at(-1)} × their 3-bet`);
  assert.equal(fact('size-4oop').a, `${data.FOUR_BET.sizeOutOfPosition.at(-1)} × their 3-bet`);
  assert.equal(fact('4b-core').a, rangeText(data.FOUR_BET.value));
  const sizes = CHEAT_FIRST[0];
  assert.equal(sizes.title, 'Every size, on one card');
  assert.ok(sizes.rows.some(([k, v]) => k === '3-bet' && v === '3.5 × their raise in position · 3 × out of position'));
  // The lesson's row of hands that always 4-bet is the data's.
  const always = lessons.flatMap((l) => l.steps).flatMap((s) => s.rows || []).find(([k]) => k === 'Always');
  assert.equal(always[1], rangeText(data.FOUR_BET.value));
});

// ---- The lessons and where they lead

test('each lesson practises its own drill on its own filter', () => {
  const drill = chapter.drills.find((d) => d.route === 'tb-spots');
  assert.equal(drill.title, 'Read the table');
  assert.equal(chapter.drills.find((d) => d.route === 'tb-charts').title, '3-bet or not');
  assert.deepEqual(lessons.map((l) => [l.id, l.practice.route, l.practice.label, l.practice.params.filter]), [
    ['tb-threebet', 'tb-charts', '3-bet or not', 'seat'],
    ['tb-reads', 'tb-charts', '3-bet or not', 'reads'],
    ['tb-facing', 'tb-spots', 'Read the table', 'face'],
    ['tb-fourbet', 'tb-spots', 'Read the table', 'four'],
  ]);
  assert.ok(lessons.slice(0, 2).every((l) => WHICH_FILTERS.some((f) => f.value === l.practice.params.filter)));
  for (const g of GROUPS.filter((x) => x.lessons)) {
    const spots = SPOTS.filter((s) => g.lessons.includes(s.lesson));
    assert.ok(spots.length >= 10, `${g.label}: ${spots.length} spots`);
    // A filter never deals another lesson's kind of spot.
    const levels = new Set(spots.filter((s) => s.hero).map((s) => readSpot(s).level));
    if (g.value === 'bet') assert.deepEqual([...levels], [2]);
    if (g.value === 'face') assert.deepEqual([...levels], [3]);
    if (g.value === 'four') assert.deepEqual([...levels].sort(), [3, 4]);
  }
  assert.deepEqual(GROUPS.map((g) => g.label), ['All', '3-betting', 'Facing a 3-bet', '4-bets']);
  // "Your misses" hands the drill a list of keys.
  assert.deepEqual(pickSpots(SPOTS, ['f3-kk-strong', '4b-kk']).map((s) => s.id), ['f3-kk-strong', '4b-kk']);
  assert.equal(new Set(SPOTS.map((s) => s.id)).size, SPOTS.length);
});

test('player types are introduced before they appear on a table', () => {
  const steps = lessons.flatMap((l) => l.steps);
  const intro = steps.findIndex((s) => s.rows && s.rows.some(([k]) => k === 'Opens few hands'));
  const firstRead = steps.findIndex((s) => tablesOf(s).some((t) => t.reads));
  assert.ok(intro >= 0 && intro < firstRead, `types at step ${intro + 1}, first read at step ${firstRead + 1}`);
  // Every label a table in this chapter can carry is in that list, under the name the seat shows.
  const taught = new Set(steps[intro].rows.map(([k]) => k));
  const used = new Set([
    ...steps.flatMap(tablesOf),
    ...SPOTS.filter((s) => s.hero),
    ...WHICH_DECK.map((x) => whichSpot(x.seat, x.read, x.hand)),
  ].flatMap((t) => Object.values(t.reads || {})));
  // One way of describing a player: every type's line opens with one of the taught behaviours.
  for (const type of used) assert.ok([...taught].some((words) => PLAYER_TYPES[type].text.startsWith(words)), `${type} is on a table but not in the list`);
  // A read is never left as a bare label: the line under the table says what was seen.
  for (const t of [...steps.flatMap(tablesOf), ...SPOTS.filter((s) => s.hero)]) {
    for (const seat of Object.keys(t.reads || {})) assert.ok((t.notes || {})[seat], `${seat} has a label and no note`);
  }
});

test('a what-if changes exactly one thing', () => {
  for (const lesson of lessons) {
    let base = null;
    lesson.steps.forEach((step, i) => {
      base = step.spot || base;
      for (const w of step.whatIf || []) {
        const parts = (s) => [s.hero.seat, s.hero.hand, JSON.stringify(s.action || []), JSON.stringify([s.reads || {}, s.notes || {}])];
        const a = parts(base);
        const changed = parts(w.spot).filter((x, k) => x !== a[k]).length;
        assert.equal(changed, 1, `${lesson.id} step ${i + 1}: "${w.label}" changes ${changed} things`);
      }
    });
  }
});

test('"When they 3-bet you" opens on the table before your raise', () => {
  const [first] = lessons.find((l) => l.id === 'tb-facing').steps;
  assert.deepEqual(first.spot.action || [], []);
  assert.ok(first.ask && first.after);
  // Once you answer, your raise is on the table and the 3-bet has arrived.
  const after = readSpot(first.after);
  assert.equal(after.level, 2);
  assert.equal(first.after.action[0][0], first.spot.hero.seat);
  assert.equal(readSpot(lessons.find((l) => l.id === 'tb-facing').steps[1].spot).level, 3);
  // Nobody still to act is drawn as folded on the opening picture.
  const seats = readSpot(first.spot).frames.at(-1).seats;
  assert.deepEqual(['BTN', 'SB', 'BB'].map((s) => seats[s].status), ['toact', 'toact', 'toact']);
});
