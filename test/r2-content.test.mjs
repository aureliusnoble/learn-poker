// Round 2, content: what every lesson step may hold, the path each chapter
// lays out, one name for each drill, one term for the hands that are sometimes
// played, one way of describing an opponent, and the cards chapters share.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAPTERS } from '../js/chapters.js';
import { POS, expand } from '../js/ranges.js';
import { PLAYER_TYPES } from '../js/table.js';
import { SEAT_CODES } from '../js/data/preflop-ranges.js';
import { LADDER_CARD, SIZES_CARD, POSITION_RULE } from '../js/data/cards.js';
import { VALUE_BY_OPENER, CHEAT as SQUEEZE_CHEAT, SQUEEZE_PER_CALLER } from '../js/data/squeeze.js';
import * as threebet from '../js/data/threebet.js';
import { CHEAT as CALL_CHEAT, CALL_CHARTS } from '../js/data/coldcall.js';
import { CHEAT as LIMP_CHEAT, ISO, ISO_SIZE } from '../js/data/limpers.js';
import { SMALL_STEAL } from '../js/data/blinds.js';
import table from '../js/data/lessons/table.js';
import open from '../js/data/lessons/open.js';
import tb from '../js/data/lessons/threebet.js';
import call from '../js/data/lessons/coldcall.js';
import limp from '../js/data/lessons/limp.js';
import squeeze from '../js/data/lessons/squeeze.js';
import blinds from '../js/data/lessons/blinds.js';
import maths from '../js/data/lessons/maths.js';
import flop from '../js/data/lessons/flop.js';
import cbet from '../js/data/lessons/cbet.js';

const LESSONS = [...table, ...open, ...tb, ...call, ...limp, ...squeeze, ...blinds, ...maths, ...flop, ...cbet];
const words = (text) => String(text).replace(/\*\*/g, '').split(/\s+/).filter(Boolean).length;
const source = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const strings = (x) => (x == null ? [] : typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(strings) : typeof x === 'object' ? Object.entries(x).filter(([k]) => !['id', 'lesson', 'kind', 'key'].includes(k)).flatMap(([, v]) => strings(v)) : []);

test('a lesson step holds one idea: one heading, about 30 words, one callout or one short table', () => {
  for (const lesson of LESSONS) {
    lesson.steps.forEach((step, i) => {
      const at = `${lesson.id} step ${i + 1} "${step.head}"`;
      assert.ok(step.head, at);
      assert.ok(words([].concat(step.text || []).join(' ')) <= 40, `${at}: the text runs to ${words([].concat(step.text || []).join(' '))} words`);
      assert.ok(!(step.rows && step.callout), `${at}: rows and a callout`);
      assert.ok(!step.rows || step.rows.length <= 6, `${at}: ${step.rows && step.rows.length} rows`);
      if (step.callout) assert.ok(words(step.callout.text) <= 32, `${at}: a long callout`);
      for (const w of step.whatIf || []) assert.ok(words(w.text) <= 40, `${at}: what-if "${w.label}" is long`);
      if (!step.ask) return;
      // A question stands alone: the rule it leads to has the next step to itself. In post-flop
      // basics the rule, or a short list, comes under the answer instead: it is shown only once
      // the question is answered, and the lesson is a step shorter for it. Continuation betting does the same.
      if (!['flop', 'cbet'].includes(lesson.chapter)) assert.ok(!step.rows && !step.callout, `${at}: a question with rows or a callout`);
      // The reason is one sentence.
      assert.ok(words(step.ask.why) <= 32, `${at}: the reason runs to ${words(step.ask.why)} words`);
      for (const o of step.ask.options) if (o.why) assert.ok(words(o.why) <= 30, `${at}: "${o.label}" has a long reason`);
    });
    assert.ok(lesson.steps.at(-1).ask, `${lesson.id} ends on a question`);
    // Asked before told: never more than three steps running without a question.
    let quiet = 0;
    for (const step of lesson.steps) {
      quiet = step.ask ? 0 : quiet + 1;
      assert.ok(quiet <= 3, `${lesson.id}: four steps running without a question at "${step.head}"`);
    }
  }
});

test('every chapter has one path: a lesson, its drill on that lesson\'s set, and a mixed drill to finish', () => {
  for (const chapter of CHAPTERS) {
    assert.ok(Array.isArray(chapter.path) && chapter.path.length, chapter.id);
    const onPath = chapter.path.filter((s) => s.lesson).map((s) => s.lesson);
    assert.deepEqual(onPath, chapter.lessons.map((l) => l.id), `${chapter.id}: every lesson is on the path, in order`);
    chapter.path.forEach((step, i) => {
      if (step.drill) {
        assert.ok(chapter.drills.some((d) => d.route === step.drill), `${chapter.id}: ${step.drill} is not a drill of the chapter`);
        return;
      }
      const lesson = LESSONS.find((l) => l.id === step.lesson);
      assert.ok(lesson, step.lesson);
      const next = chapter.path[i + 1];
      // The sums behind a steal close chapter 7: their drill is more practice, off the path.
      if (!next) return assert.equal(step.lesson, 'bl-steal');
      // Three lessons of post-flop basics and three of continuation betting have no drill and no Practise button: they go back to the chapter, where the next lesson waits.
      if (next.lesson) return assert.ok(['f-role', 'f-range', 'f-bluff', 'c-plan', 'c-draws', 'c-streets'].includes(step.lesson) && !lesson.practice, `${step.lesson} is followed by ${next.lesson}`);
      // What follows a lesson is the drill its own Practise button opens, on the same set.
      assert.equal(next.drill, lesson.practice.route, `${step.lesson} is followed by ${next.drill || next.lesson}`);
      const set = (lesson.practice.params || {}).filter;
      assert.ok(!set || next.filter === set || (set === 'ALL' && next.filter === 'ALL'), `${step.lesson}: the drill opens on ${next.filter}, the lesson on ${set}`);
    });
    // Facts, sums, sizes and painting a whole chart are more practice, off the path.
    for (const d of chapter.drills.filter((x) => x.extra)) assert.ok(!chapter.path.some((s) => s.drill === d.route), d.route);
    for (const d of chapter.drills) if (/^(facts|sizes)/.test(d.route) || /paint|layers|sums/.test(d.route)) assert.ok(d.extra, `${d.route} belongs under more practice`);
  }
});

test('a drill is named for the decision it asks, and the same kind of drill has the same name everywhere', () => {
  const names = Object.fromEntries(CHAPTERS.map((c) => [c.id, c.drills.filter((d) => !d.extra).map((d) => d.title)]));
  assert.deepEqual(names.open, ['Raise or fold', 'Lowest hand']);
  assert.deepEqual(names.threebet, ['3-bet or not', 'Read the table']);
  assert.deepEqual(names.coldcall, ['Call, 3-bet or fold', 'Read the table', 'Set mine or fold']);
  assert.deepEqual(names.limp, ['Raise, limp or fold', 'Read the table']);
  assert.deepEqual(names.squeeze, ['Squeeze, over-call or fold', 'Read the table']);
  assert.deepEqual(names.blinds, ['Steal or fold', 'Call, 3-bet or fold', 'Read the table']);
  // The old names are gone from every page a learner can reach.
  const old = /Play the spot|Which 3-bet\?|Limpers in front|Tricky spots|Hands and reasons|Steal the blinds|Defend your blind|Set-mining practice/;
  for (const file of ['js/chapters.js', 'js/threebet/pages.js', 'js/coldcall/pages.js', 'js/limp/pages.js', 'js/limp/model.js', 'js/squeeze/pages.js', 'js/blinds/pages.js']) {
    assert.ok(!old.test(source(file)), file);
  }
  // Every lesson has a Practise button but three of post-flop basics (who raised last, his range, bluffing)
  // and three of continuation betting (each of its two drills follows the last lesson of its part).
  assert.deepEqual(LESSONS.filter((l) => !l.practice).map((l) => l.id), ['f-role', 'f-range', 'f-bluff', 'c-plan', 'c-draws', 'c-streets']);
  for (const lesson of LESSONS.filter((l) => l.practice)) {
    const chapter = CHAPTERS.find((c) => c.id === lesson.chapter);
    const drill = chapter.drills.find((d) => d.route === lesson.practice.route);
    assert.ok(drill, `${lesson.id}: ${lesson.practice.route}`);
    assert.equal(lesson.practice.label, drill.title, lesson.id);
  }
});

test('every round is 12 questions, and a written deck deals 12 from its pool', () => {
  for (const file of ['js/threebet/pages.js', 'js/coldcall/pages.js', 'js/limp/pages.js', 'js/squeeze/pages.js', 'js/blinds/pages.js']) {
    const text = source(file);
    for (const m of text.matchAll(/total: (.+?),?\n/g)) {
      assert.match(m[1], /^(12|ROUND|Math\.min\((12|ROUND), [\w.()]+\)|\(\) => Math\.min\(12, pool\(\)\.length\)|deck\.length|only \? only\.length : SET_ROUND\.length)$/, `${file}: total: ${m[1]}`);
    }
  }
  assert.match(source('js/limp/pages.js'), /const ROUND = 12;/);
  assert.match(source('js/preflop/edges.js'), /const ROUND = 12;/);
  assert.ok(!/all: 20/.test(source('js/preflop/open.js')), 'Raise or fold is 12 hands on every filter');
});

test('one term: optional hands', () => {
  const shown = [
    LESSONS, threebet.CHEAT_FIRST, threebet.CHEAT, threebet.TRICKS, threebet.FACTS, threebet.SPOTS,
    CALL_CHEAT, LIMP_CHEAT, SQUEEZE_CHEAT,
  ].flatMap(strings);
  for (const text of shown) {
    assert.doesNotMatch(text, /\bmaybe\b|\bmerged\b|\bdotted\b|extra hands?\b|\bpremium\b/i, text);
    assert.doesNotMatch(text, /too many hands|calls too much|folds too much|know nothing about|\bstranger\b/i, text);
  }
  for (const file of ['js/threebet/model.js', 'js/coldcall/model.js', 'js/coldcall/pages.js', 'js/limp/model.js', 'js/squeeze/model.js', 'js/blinds/model.js', 'js/blinds/pages.js', 'js/data/blinds.js', 'js/data/limpers.js', 'js/data/squeeze.js', 'js/data/coldcall.js']) {
    const labels = [...source(file).matchAll(/label: [`'"]([^`'"]+)[`'"]/g)].map((m) => m[1]);
    for (const label of labels) assert.doesNotMatch(label, /maybe|merged|dotted|^extra|Optional: /i, `${file}: ${label}`);
    assert.doesNotMatch(source(file), /extra hands|calling station(?!\))|weak-tight(?!\))|weak-loose(?!,)/, file);
  }
  // Chapter 3's optional hands are one list for each raiser, built from the book's own columns.
  for (const v of VALUE_BY_OPENER) {
    const optional = new Set(threebet.optionalTokens(v.id).flatMap(expand));
    for (const hand of v.optional.flatMap(expand)) assert.ok(optional.has(hand), `${v.id} ${hand}`);
    for (const hand of v.default.flatMap(expand)) assert.ok(!optional.has(hand), `${v.id} ${hand} is always a 3-bet`);
  }
  // Chapter 5: one tier on the chart, with the six the book names inside it.
  assert.ok(ISO.strongerOptional.every((hand) => ISO.optional.flatMap(expand).includes(hand)));
});

test('one way of describing an opponent: what they do, in the same few words', () => {
  const FIXED = /^(No read|Opens few hands|Opens many hands|Folds a lot|Calls a lot|Raises a lot)/;
  for (const [id, type] of Object.entries(PLAYER_TYPES)) assert.match(type.text, FIXED, id);
  // A note under a lesson's table opens with the same words, or states a bare fact (a stack, a number seen).
  const FACT = /^(Started the hand with|Plays \d+% of hands|Has \d|3-bets few hands|4-bets few hands|Folds to \d+%)/;
  for (const lesson of LESSONS) {
    for (const step of lesson.steps) {
      for (const spot of [step.spot, step.after, ...(step.whatIf || []).map((w) => w.spot)].filter(Boolean)) {
        for (const note of Object.values(spot.notes || {})) assert.ok(FIXED.test(note) || FACT.test(note), `${lesson.id}: "${note}"`);
      }
    }
  }
  // The book's own names for the types are given once, in brackets, where reads are introduced.
  const intro = tb.find((l) => l.id === 'tb-reads').steps.find((s) => s.rows && s.rows.some(([k]) => k === 'Opens few hands'));
  assert.ok(intro && /Nit/.test(JSON.stringify(intro.rows)) && /brackets/.test(intro.text));
});

test('the seat codes say what the ranges say', () => {
  const RANK = { T: 'T', J: 'J', Q: 'Q', K: 'K', A: 'A' };
  for (const [seat, code] of Object.entries(SEAT_CODES)) {
    const [pair, suitedAce, offsuitAce, suitedKing] = code.split('-').map((r) => RANK[r] || r);
    const low = (row) => POS[seat].rows[row].lowest;
    assert.deepEqual([low('pairs'), low('As'), low('Ao'), low('Ks')], [`${pair}${pair}`, `A${suitedAce}s`, `A${offsuitAce}o`, `K${suitedKing}s`], seat);
  }
  // Each later seat's lesson states the compression in its code, and the first seat's lesson names all four hands.
  assert.equal(SEAT_CODES.SB, SEAT_CODES.CO);
});

test('the ladder and the sizes are one card each, shown under one name wherever they are used', () => {
  // The ladder is the lowest pair in each value range.
  const lowestPair = (seat) => VALUE_BY_OPENER.find((v) => v.id === seat).default.find((t) => /^(\w)\1\+$/.test(t));
  assert.deepEqual(['UTG', 'MP', 'CO', 'BTN'].map(lowestPair), ['KK+', 'QQ+', 'JJ+', 'JJ+']);
  assert.deepEqual(LADDER_CARD.rows.map(([, v]) => v), ['Kings or better', 'Queens or better', 'Jacks or better']);
  // Chapter 4 calls one pair below each rung.
  assert.deepEqual(CALL_CHARTS.map((c) => c.value3bet.find((t) => /^(\w)\1\+$/.test(t))), ['KK+', 'QQ+', 'JJ+']);
  // Chapters 3, 4 and 6 show the same card: on the cheat sheet, and as a lesson step under its name.
  assert.ok(threebet.CHEAT_FIRST.includes(LADDER_CARD) && CALL_CHEAT.includes(LADDER_CARD));
  for (const lessons of [tb, call, squeeze]) {
    const step = lessons.flatMap((l) => l.steps).find((s) => s.head === LADDER_CARD.title);
    assert.ok(step, 'the ladder is a step of its own');
    assert.deepEqual(step.rows, LADDER_CARD.rows);
  }
  // The sizes card is on every chapter's cheat sheet that has a raise to size.
  assert.ok(threebet.CHEAT_FIRST.includes(SIZES_CARD) && CALL_CHEAT.includes(SIZES_CARD) && LIMP_CHEAT.includes(SIZES_CARD) && SQUEEZE_CHEAT.includes(SIZES_CARD));
  assert.match(source('js/blinds/pages.js'), /cheatSheet\(\[SIZES_CARD\]/);
  assert.match(source('js/preflop/learn.js'), /SIZES_CARD/);
  // And it says what the chapters' own data says.
  const row = (name) => SIZES_CARD.rows.find(([k]) => k.startsWith(name))[1];
  assert.equal(row('3-bet'), `${threebet.THREE_BET_SIZE.inPosition} × their raise in position · ${threebet.THREE_BET_SIZE.outOfPosition} × out of position`);
  assert.equal(row('4-bet'), `${threebet.FOUR_BET.sizeInPosition.at(-1)} × their 3-bet in position · ${threebet.FOUR_BET.sizeOutOfPosition.at(-1)} × out of position`);
  assert.equal(row('Raise over limpers'), `${ISO_SIZE.base}bb, + ${ISO_SIZE.perLimper}bb for each limper, + ${ISO_SIZE.outOfPosition}bb out of position`);
  assert.equal(row('Squeeze'), `Your 3-bet, + ${SQUEEZE_PER_CALLER}bb for each caller`);
  assert.equal(row('Open into blinds'), `${SMALL_STEAL.at(-1)}bb`);
  // Round 4: the sizes are the book's, and the position rule is said the same way everywhere.
  assert.ok(!SIZES_CARD.rows.some(([k]) => k === 'Not as the book prints it'));
  assert.ok(SIZES_CARD.rows.some(([k]) => `${k}.` === POSITION_RULE));
  assert.ok(tb.flatMap((l) => l.steps).some((s) => JSON.stringify(s).includes(POSITION_RULE.slice(0, -1))));
});
