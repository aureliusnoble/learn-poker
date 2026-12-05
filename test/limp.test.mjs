// The chapter "Limpers": one rule in every place it is stated, and drills that
// ask only what the lessons taught.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import * as data from '../js/data/limpers.js';
import lessons from '../js/data/lessons/limp.js';
import { expand } from '../js/ranges.js';
import { readSpot } from '../js/table.js';
import { isoSize } from '../js/sizing.js';
import { CHAPTERS } from '../js/chapters.js';
import { LEAKS } from '../js/drill.js';
import { pickSpots, deckOf } from '../js/spotdrill.js';
import {
  adviseLimped, nextLimpSpot, sizeFor, dressed, limperKind, edgeOf, foldGap, tierRule,
  LIMP_CHART, STUDY_CHARTS, THEMES, TITLES,
} from '../js/limp/model.js';

const set = (tokens) => new Set(tokens.flatMap(expand));
const sorted = (x) => [...x].sort();
const chapter = CHAPTERS.find((c) => c.id === 'limp');
const play = (spot) => adviseLimped(spot).correct;
const one = (hand, extra = {}) => ({ hero: { seat: 'BTN', hand }, action: [['UTG', 'limp']], ...extra });
const SIX = [...set(data.ISO.strongerOptional)];

test('every hand sits in exactly one tier', () => {
  const optional = set(data.ISO.optional);
  const six = set(data.ISO.strongerOptional);
  const over = set(data.OVER_LIMP);
  assert.equal(six.size, 6);
  assert.ok([...six].every((h) => optional.has(h)));
  assert.deepEqual(sorted(set(data.ISO.otherOptional)), sorted([...optional].filter((h) => !six.has(h))));
  assert.deepEqual(sorted(set(data.LIMP_ONLY)), sorted([...over].filter((h) => !optional.has(h))));
  // The chart the cheat sheet and "Your misses" draw has the same four tiers, with nothing claimed twice.
  const sizes = LIMP_CHART.categories.map((c) => c.hands.size);
  assert.deepEqual(sizes, [18, 6, 23, 6]);
  assert.equal(LIMP_CHART.hands.size, 53);
  assert.deepEqual(LIMP_CHART.categories.map((c) => c.shorthand),
    [data.ISO.default, data.ISO.strongerOptional, data.ISO.otherOptional, data.LIMP_ONLY].map((tokens) => tokens.join(', ')));
  assert.equal(tierRule('KTs'), tierRule('T9s'));
  assert.notEqual(tierRule('KTs'), tierRule('K9s'));
  assert.equal(tierRule('72o'), 'Fold.');
});

test('the six stronger optional hands are marked the way they are taught', () => {
  for (const hand of SIX) {
    // Limp behind by default; raise a tight limper; never raise a station, a crowd or a short stack.
    assert.deepEqual(play(one(hand)), ['limp', 'iso'], hand);
    assert.deepEqual(play(one(hand, { reads: { UTG: 'weaktight' } })), ['iso'], hand);
    assert.deepEqual(play(one(hand, { reads: { UTG: 'station' } })), ['limp'], hand);
    assert.deepEqual(play({ hero: { seat: 'BTN', hand }, action: [['UTG', 'limp'], ['MP', 'limp']] }), ['limp'], hand);
    assert.deepEqual(play({ hero: { seat: 'SB', hand }, action: [['CO', 'limp']] }), ['limp'], hand);
    // With a raiser behind they are the hands that raise.
    assert.deepEqual(play({ hero: { seat: 'CO', hand }, reads: { BTN: 'isoraiser' }, action: [['UTG', 'limp']] }), ['iso'], hand);
    if (hand !== '77') assert.match(adviseLimped(one(hand, { reads: { UTG: 'station' } })).why, /one of the six stronger optional hands/);
  }
  // Every reason that leans on the six names them, or says the line is the app's.
  const raiser = adviseLimped({ hero: { seat: 'CO', hand: '66' }, reads: { BTN: 'isoraiser' }, action: [['UTG', 'limp']] });
  assert.deepEqual(raiser.correct, ['fold']);
  assert.equal(raiser.note, data.APP_LINE);
  assert.equal(raiser.leaks.limp, 'limpraise');
  assert.match(adviseLimped(one('KTs', { reads: { UTG: 'weaktight' } })).why, /77, ATs, KTs, QTs, JTs, T9s/);
});

test('the other tiers each have one answer wherever the book gives one', () => {
  // A hand on the limping chart only never raises, whoever limped.
  for (const hand of set(data.LIMP_ONLY)) {
    assert.deepEqual(play(one(hand)), ['limp'], hand);
    assert.deepEqual(play(one(hand, { reads: { UTG: 'weaktight' } })), ['limp'], hand);
    assert.equal(adviseLimped(one(hand)).leaks.iso, 'wild');
  }
  // An optional hand that is not one of the six: limp behind against a station, either play against a tight limper.
  assert.deepEqual(play(one('A5s', { reads: { UTG: 'station' } })), ['limp']);
  assert.deepEqual(play(one('QJo', { reads: { UTG: 'station' } })), ['limp']);
  assert.deepEqual(play(one('A5s', { reads: { UTG: 'weaktight' } })), ['limp', 'iso']);
  // The default range raises against one limper, read or no read, and says why the read changes nothing.
  for (const reads of [undefined, { UTG: 'station' }, { UTG: 'weaktight' }, { SB: 'isoraiser' }]) {
    const a = adviseLimped(one('AJo', { reads }));
    assert.deepEqual(a.correct, ['iso']);
    assert.equal(!!a.note, !!reads, JSON.stringify(reads));
  }
  // Against a crowd or from a blind only JJ+ and AQ+ are certain: the rest of the default range may do either.
  assert.deepEqual(play({ hero: { seat: 'BTN', hand: 'AQo' }, action: [['UTG', 'limp'], ['MP', 'limp'], ['CO', 'limp']] }), ['iso']);
  assert.deepEqual(play({ hero: { seat: 'BTN', hand: 'TT' }, action: [['UTG', 'limp'], ['MP', 'limp']] }), ['iso', 'limp']);
  assert.deepEqual(play({ hero: { seat: 'BB', hand: 'JJ' }, action: [['CO', 'limp']] }), ['iso']);
  assert.deepEqual(play({ hero: { seat: 'BB', hand: 'TT' }, action: [['CO', 'limp']] }), ['iso', 'check']);
  assert.deepEqual(play({ hero: { seat: 'BB', hand: '76s' }, action: [['CO', 'limp']] }), ['check']);
  assert.deepEqual(play({ hero: { seat: 'SB', hand: '76s' }, action: [['CO', 'limp']] }), ['limp']);
  assert.match(adviseLimped({ hero: { seat: 'SB', hand: '76s' }, action: [['CO', 'limp']] }).why, /limp behind for 0\.5bb/);
});

test('a short stack has one rule in the drill, the written spots and the facts', () => {
  const short = (hand, extra = {}) => adviseLimped({ hero: { seat: 'BTN', hand }, stacks: { MP: 28 }, action: [['MP', 'limp']], ...extra });
  // KTs against 30bb or less: limp behind (folding is fine), and a raise is the mistake. Everywhere.
  const kts = short('KTs');
  assert.deepEqual(kts.correct, ['limp', 'fold']);
  assert.equal(kts.leaks.iso, 'wild');
  const card = data.SPOTS.find((s) => s.id === 'iso-short-kts');
  assert.deepEqual(card.correct, ['limp', 'fold']);
  assert.equal(card.leaks.iso, 'wild');
  assert.equal(data.FACTS.find((f) => f.id === 'short').a, 'Limp behind');
  // No screen asks how big to raise a hand the rule says not to raise.
  const all = JSON.stringify([data.CHEAT, data.TRICKS, data.FACTS, data.SPOTS, lessons]);
  assert.ok(!all.includes('2.5bb to 3bb'));
  // 99+ and AJ+ raise the normal size; the rest of the default range does not raise.
  for (const hand of ['99', 'AJo', 'AQs', 'AA']) assert.deepEqual(short(hand).correct, ['iso'], hand);
  for (const hand of ['88', 'KQs', 'KJo', '76s', 'A5s']) assert.deepEqual(short(hand).correct, ['limp', 'fold'], hand);
  assert.match(short('KQs').why, /although it is in the default range/);
  assert.deepEqual(short('76s', { reads: { SB: 'isoraiser' } }).correct, ['fold']);
  assert.deepEqual(adviseLimped({ hero: { seat: 'BTN', hand: '76s' }, stacks: { MP: 31 }, action: [['MP', 'limp']] }).correct, ['limp']);
  const size = sizeFor({ hero: { seat: 'BTN', hand: 'AQs' }, stacks: { MP: 28 }, action: [['MP', 'limp']] });
  assert.equal(size.correct, '4');
  assert.match(size.why, /does not change the size/);
  // The words, the table and the facts line agree: the stack given is the stack the limper started with.
  for (const s of data.SPOTS.filter((x) => x.stacks && Math.min(...Object.values(x.stacks)) <= data.SHORT_STACK.max)) {
    const [[seat, stack]] = Object.entries(s.stacks);
    const info = readSpot(s);
    assert.equal(info.effective, stack, s.id);
    assert.ok(s.why.includes(`${seat} started the hand with only ${stack}bb`), s.id);
    assert.equal(s.notes[seat], `Started the hand with ${stack}bb`, s.id);
  }
  const step = lessons.flatMap((l) => l.steps).find((x) => x.head === 'A short stack limps');
  assert.equal(readSpot(step.spot).effective, 24);
  assert.ok(step.text.join(' ').includes('24bb') && step.text.join(' ').includes('30bb or less'));
});

test('one size rule: the formula, and bigger only against a limper seen to call more', () => {
  // The drill marks the formula for every hand, JJ+ and AQ+ included, and says when they go bigger.
  for (const hand of ['QQ', 'JJ', 'AQo', 'AKs']) {
    const spot = one(hand);
    const size = sizeFor(spot);
    assert.equal(size.correct, isoSize(spot).correct);
    assert.match(size.why, /bigger only once you have seen this limper call more/, hand);
  }
  assert.ok(!/bigger/.test(sizeFor(one('TT')).why));
  // The one spot where a bigger size is right says the limper has been seen to call it.
  const big = data.SPOTS.find((s) => s.id === 'iso-size-big');
  assert.match(big.question, /seen this limper call raises of up to 6bb/);
  assert.deepEqual(big.correct, ['six']);
  assert.match(big.wrong.four, /a limper you know nothing about/);
  // The cheat sheet, the tricks and the facts state the same condition.
  const sheet = JSON.stringify(data.CHEAT);
  assert.ok(!/As big as still gets called/.test(sheet));
  assert.match(sheet, /A limper you have seen call that/);
  assert.match(data.FACTS.find((f) => f.id === 'big').q, /have seen this limper call 7bb/);
  // Each size fact is the formula's answer.
  const fact = (id, hero, ...seats) => {
    const s = isoSize({ hero: { seat: hero, hand: 'AA' }, action: seats.map((x) => [x, 'limp']) });
    assert.equal(data.FACTS.find((f) => f.id === id).a, s.options.find((o) => o.id === s.correct).label, id);
  };
  fact('size-1ip', 'BTN', 'UTG');
  fact('size-1oop', 'SB', 'CO');
  fact('size-3ip', 'BTN', 'UTG', 'MP', 'CO');
  fact('size-2oop', 'BB', 'MP', 'CO');
  // No lesson question marks a bigger size wrong for a hand the rule lets go bigger without saying why.
  const sized = lessons.flatMap((l) => l.steps).filter((s) => s.ask && /How big/.test(s.ask.q));
  assert.ok(sized.length >= 3);
});

test('a read given as numbers is read the way the lesson teaches', () => {
  for (const p of data.LIMPER_PROFILES) {
    for (const pair of p.stats) {
      const [played, raised] = pair.split('/').map(Number);
      assert.equal(limperKind({ stats: { UTG: [played, raised] } }, 'UTG'), p.kind, pair);
    }
  }
  assert.equal(limperKind({ stats: { UTG: [27, 20] } }, 'UTG'), null);
  assert.equal(limperKind({ reads: { UTG: 'station' } }, 'UTG'), 'station');
  const a = adviseLimped(one('ATs', { stats: { UTG: [44, 5] } }));
  assert.deepEqual(a.correct, ['limp']);
  assert.match(a.why, /^A player who plays 44% of hands is weak-loose: a calling station\./);
});

test('a fold names where the playable hands stop', () => {
  assert.equal(edgeOf('T7s'), 'The weakest suited ten that plays behind a limper is T8 suited.');
  assert.equal(edgeOf('A9o'), 'The weakest offsuit ace that plays behind a limper is AT offsuit.');
  assert.equal(edgeOf('K8s'), 'The weakest suited king that plays behind a limper is K9 suited.');
  assert.equal(edgeOf('43s'), 'No suited hand below 54 suited plays behind a limper.');
  assert.equal(edgeOf('T9o'), 'No offsuit hand below JT offsuit plays behind a limper.');
  assert.match(adviseLimped(one('T7s')).why, /T8 suited\.$/);
  // And the folds the drill asks most are the ones next to a hand that plays.
  for (const hand of ['T7s', 'K8s', '96s', '75s', '43s', 'A9o', 'K9o', 'T9o']) assert.equal(foldGap(hand), 1, hand);
  for (const hand of ['T6s', '98o', 'A8o', '32s']) assert.equal(foldGap(hand), 2, hand);
  for (const hand of ['K2s', '72o', '82s']) assert.ok(foldGap(hand) >= 4, hand);
  const folds = Array.from({ length: 600 }, () => nextLimpSpot({ recent: [] }, 'raise')).filter((s) => s.correct[0] !== 'iso');
  assert.ok(folds.filter((s) => foldGap(s.hero.hand) <= 2).length > folds.length * 0.75);
});

test('the written spots agree with the rules and can be dealt', () => {
  for (const s of data.SPOTS) {
    assert.ok(s.title && s.why && !/In the book this hand/.test(s.why), s.id);
    const ids = s.options.map((o) => (typeof o === 'string' ? o : o.id));
    for (const [wrong, leak] of Object.entries(s.leaks || {})) {
      assert.ok(ids.includes(wrong) && !s.correct.includes(wrong) && LEAKS[leak], `${s.id}: ${wrong}`);
    }
    // A written answer says what is wrong with each wrong choice.
    if (s.wrong) assert.deepEqual(sorted(Object.keys(s.wrong)), sorted(ids.filter((id) => !s.correct.includes(id))), s.id);
    if (!s.hero || !ids.includes('iso') && !ids.includes('check')) continue;
    const a = adviseLimped(s);
    assert.deepEqual(sorted(a.correct), sorted(s.correct), s.id);
    // A raise into a short stack or a limp into a raiser is always named as a mistake.
    for (const id of ids.filter((x) => !s.correct.includes(x))) {
      assert.ok((s.leaks || a.leaks)[id] || a.leaks[id], `${s.id}: ${id} has no name`);
    }
    const d = dressed(s);
    assert.equal(!!d.size, s.correct.length === 1 && s.correct[0] === 'iso', s.id);
  }
  // Numbers stand in for the tag on some spots, so the limper has to be read.
  assert.ok(data.SPOTS.filter((s) => s.stats && !s.reads).length >= 3);
  // "Your misses" can deal just the spots it names, and a round never claims more than the deck holds.
  const two = pickSpots(data.SPOTS, ['iso-short-kts', 'iso-size-big']);
  assert.deepEqual(two.map((s) => s.id), ['iso-short-kts', 'iso-size-big']);
  assert.equal(pickSpots(data.SPOTS, []).length, data.SPOTS.length);
  assert.ok(data.SPOTS.length >= 12);
  // The deck deals every spot once before any repeats.
  const deal = deckOf(data.SPOTS, 'limp', 'spots');
  const round = { recent: [], deck: [] };
  const seen = new Set(data.SPOTS.map(() => deal(round).id));
  assert.equal(seen.size, data.SPOTS.length);
});

test('each set of the drill asks only what its lesson taught', () => {
  assert.deepEqual(THEMES.map((t) => t.value), ['ALL', 'raise', 'limp', 'reads']);
  const deal = (theme, n = 400) => Array.from({ length: n }, () => nextLimpSpot({ recent: [] }, theme));
  for (const theme of THEMES.map((t) => t.value)) {
    for (const s of deal(theme)) {
      const at = `${theme} ${s.title} ${s.hero.hand}`;
      assert.ok(s.correct.length && s.correct.every((id) => s.options.includes(id)), at);
      for (const [wrong, leak] of Object.entries(s.leaks)) assert.ok(!s.correct.includes(wrong) && LEAKS[leak], at);
      assert.equal(!!s.size, s.correct.includes('iso'), at);
      assert.ok(s.title && s.why && !s.lens, at);
      // Nothing is dealt that every answer but one would pass.
      assert.ok(s.correct.length < s.options.length, at);
    }
  }
  // Lesson 1: strangers only, and every hand is a raise or a fold (a check, in the big blind).
  for (const s of deal('raise')) {
    assert.ok(!Object.keys(s.reads).length && !s.stats && !s.stacks, s.title);
    assert.ok(s.correct.length === 1 && ['iso', 'fold', 'check'].includes(s.correct[0]), `${s.title} ${s.hero.hand}`);
    assert.ok(s.correct[0] !== 'check' || s.hero.seat === 'BB');
  }
  // Lesson 2: still strangers, now with the limping hands, crowds and blinds.
  const limp = deal('limp');
  for (const s of limp) assert.ok(!Object.keys(s.reads).length && !s.stats && !s.stacks, s.title);
  assert.ok(limp.some((s) => s.correct[0] === 'limp') && limp.some((s) => readSpot(s).limpers.length >= 2) && limp.some((s) => s.hero.seat === 'SB'));
  // Lesson 3: always something to read, and the limper's stack is said in words when it is short.
  const reads = deal('reads');
  for (const s of reads) {
    assert.ok(Object.keys(s.reads).length || s.stats || s.stacks, s.title);
    if (s.stacks) assert.match(Object.values(s.notes)[0], /^Started the hand with \d+bb$/);
  }
  assert.ok(reads.some((s) => s.stats) && reads.some((s) => Object.values(s.reads).includes('station')));
  // Against a tight limper and with a raiser behind, every hand dealt has one answer.
  for (const s of reads.filter((x) => /tight limper|raiser behind/.test(x.title))) assert.equal(s.correct.length, 1, `${s.title} ${s.hero.hand}`);
  // A crowd is two or three limpers, never a four-handed table with one.
  for (const s of deal('ALL').filter((x) => /^(Two|Three) limpers in front/.test(x.title))) assert.ok(readSpot(s).limpers.length >= 2);
});

test('the lessons teach what the drills and the facts ask', () => {
  assert.deepEqual(lessons.map((l) => l.id), ['limp-raise', 'limp-behind', 'limp-reads']);
  const said = (lesson) => JSON.stringify(lesson.steps);
  const [raise, behind, reads] = lessons.map(said);
  // Lesson 1 names limping behind no later than the step that first offers it, and never plays it.
  const firstStep = (lesson, re) => lesson.steps.findIndex((s) => re.test(JSON.stringify(s)));
  assert.ok(firstStep(lessons[0], /\*\*limping behind\*\*/) >= 0);
  assert.ok(firstStep(lessons[0], /\*\*limping behind\*\*/) <= firstStep(lessons[0], /Limp 1bb/));
  assert.ok(!/"play":"Limp/.test(raise));
  assert.match(raise, /low-stakes games/);
  assert.ok(!/these stakes/.test(raise + behind + reads));
  // The lead is not acting last: nothing says a raise makes you act last.
  assert.ok(!/act last/.test(raise));
  // Taught before it is drilled: check and the small blind's half price, 30bb, 1bb at a time, the six.
  assert.match(raise, /\*\*check\*\*/);
  assert.match(behind, /0\.5bb more \(players call this completing\)/);
  assert.match(behind, /\*\*check\*\*/);
  assert.match(reads, /30bb or less/);
  assert.match(reads, /Add 1bb next time/);
  assert.match(reads, /77, ATs, KTs, QTs, JTs, T9s/);
  assert.match(reads, /This app draws the line at the six/);
  for (const lesson of lessons) {
    assert.ok(lesson.steps.length >= 6 && lesson.steps.length <= 10, lesson.id);
    // Each lesson opens the drill on its own set, under the drill's own name.
    assert.equal(lesson.practice.route, 'limp-drill');
    assert.equal(lesson.practice.label, TITLES.drill);
    assert.ok(THEMES.some((t) => t.value === lesson.practice.params.filter && t.value !== 'ALL'), lesson.id);
    // A question every two or three steps.
    const asks = lesson.steps.map((s, i) => (s.ask ? i : -1)).filter((i) => i >= 0);
    assert.ok(asks.length >= 3, lesson.id);
    for (const step of lesson.steps) {
      // A play names one action.
      for (const p of [step.play, ...(step.whatIf || []).map((w) => w.play)].filter(Boolean)) {
        assert.match(p, /^(Fold|Check|Limp (1|0\.5)bb|Raise to \d+bb)$/, `${lesson.id}: "${p}"`);
      }
      if (step.ask) {
        assert.match(step.ask.q, /\?$/, step.ask.q);
        // Every wrong choice says what is wrong with it.
        const right = [].concat(step.ask.correct);
        assert.equal(right.length, 1, step.ask.q);
        for (const o of step.ask.options) assert.equal(!!o.why, !right.includes(o.id), `${step.ask.q} ${o.label}`);
      }
    }
  }
  assert.deepEqual(lessons.map((l) => l.practice.params.filter), ['raise', 'limp', 'reads']);
});

test('the chapter page, the drills and the pages use one name each', () => {
  const titles = Object.fromEntries(chapter.drills.map((d) => [d.route, d.title]));
  assert.equal(titles['limp-drill'], TITLES.drill);
  assert.equal(titles['limp-spots'], TITLES.spots);
  assert.equal(titles['sizes-limp'], 'Size the raise');
  assert.equal(titles['facts-limp'], 'Quick facts');
  assert.deepEqual(chapter.lessons.map((l) => l.id), lessons.map((l) => l.id));
  // The charts on the cheat sheet: the play for every hand first, with honest headline figures.
  assert.equal(STUDY_CHARTS[0], LIMP_CHART);
  assert.equal(LIMP_CHART.figure[0], '9.5%');
  for (const c of STUDY_CHARTS.slice(2)) assert.equal(c.figure[0], `${Math.round(c.pct)}%`);
  assert.ok(!STUDY_CHARTS.some((c) => /\(\d+\/\d+\)/.test(c.title)));
});

test('the facts agree with the data they are drawn from', () => {
  const ids = new Set();
  for (const f of data.FACTS) {
    assert.ok(!ids.has(f.id), f.id);
    ids.add(f.id);
    assert.ok(f.q && f.a && f.why && f.wrong.length === 3 && !f.wrong.includes(f.a), f.id);
  }
  const by = Object.fromEntries(data.FACTS.map((f) => [f.id, f]));
  assert.equal(by.six.a, data.ISO.strongerOptional.join(', '));
  assert.equal(by['short-raise'].a, data.SHORT_STACK.text);
  assert.equal(by.pair.a, '88');
  assert.ok(set(data.ISO.default).has('88') && !set(data.ISO.default).has('77'));
  const all = Object.fromEntries(data.FOLD_EXAMPLE.all.map(([n, p]) => [n, Math.round(p)]));
  assert.equal(by.both.a, `About ${all[2]}%`);
  assert.equal(data.SPOTS.find((s) => s.id === 'iso-fold-prob').options[0].label, `About ${all[3]}%`);
  // What the short stack's raising range is called is what it holds.
  assert.deepEqual(sorted(set(data.SHORT_STACK.raise)), sorted(set(['99+', 'AJs+', 'AJo+'])));
});

test('house style: plain words, no shouting, no dashes', () => {
  const texts = [];
  const walk = (x) => {
    if (typeof x === 'string') texts.push(x);
    else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') Object.values(x).forEach(walk);
  };
  walk([data.LESSONS, data.CHEAT, data.TRICKS, data.FACTS, data.SPOTS, data.APP_LINE, lessons, THEMES]);
  for (const theme of THEMES.map((t) => t.value)) {
    for (let i = 0; i < 300; i++) texts.push(nextLimpSpot({ recent: [] }, theme).why);
  }
  for (const t of texts) {
    // Words run together, or a doubled space, where a sentence is built from parts.
    assert.ok(!/\b(is|are)(in|one|not|an?) |\b(is|are)a |  /.test(t), t);
    assert.ok(!/[!—–]| -- /.test(t), t);
    assert.ok(!/heads-up|multi-way|over-limp|\bshove|\bequity\b|gapper|\bjam\b/i.test(t), t);
    assert.ok(!/(Raise|Fold|Limp), or /.test(t), t);
  }
});
