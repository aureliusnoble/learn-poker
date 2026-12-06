// Round 4, workstream P: content and correctness. Every "same" and "plus" on
// the map is computed from the chapters' data, a read on the raiser gives one
// answer in every engine, the sizes are the book's, and the lessons say how
// they relate to the bases.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };

const { MAP, MAP_ANSWERS, CHAPTER_LINE, BASE_CHAPTERS } = await import('../js/data/map.js');
const { POSITION_RULE, SIZES_CARD } = await import('../js/data/cards.js');
const { RANKS, expand, POS, OPEN_SIZE_BB } = await import('../js/ranges.js');
const { CHAPTERS } = await import('../js/chapters.js');
const { advise } = await import('../js/advise.js');
const { threeBetSize } = await import('../js/sizing.js');
const tbData = await import('../js/data/threebet.js');
const sqData = await import('../js/data/squeeze.js');
const { DEFENCE } = await import('../js/data/blinds.js');
const { ISO_SIZE } = await import('../js/data/limpers.js');
const threebet = await import('../js/threebet/model.js');
const squeeze = await import('../js/squeeze/model.js');
const blinds = await import('../js/blinds/model.js');
const limp = await import('../js/limp/model.js');
const lessonFiles = await Promise.all(['open', 'threebet', 'coldcall', 'limp', 'squeeze', 'blinds', 'maths'].map((f) => import(`../js/data/lessons/${f}.js`)));
const LESSONS = lessonFiles.flatMap((m) => m.default);
const lesson = (id) => LESSONS.find((l) => l.id === id);

const HANDS = [];
for (let i = 0; i < RANKS.length; i++) for (let j = 0; j < RANKS.length; j++) {
  if (i === j) HANDS.push(RANKS[i] + RANKS[j]);
  else if (i < j) HANDS.push(`${RANKS[i]}${RANKS[j]}s`, `${RANKS[i]}${RANKS[j]}o`);
}
const strings = (x) => (typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(strings) : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []);
const label = (size) => size.options.find((o) => o.id === size.correct).label;
const num = (size) => Number(label(size).replace('bb', ''));
const setOf = (tokens) => new Set(tokens.flatMap(expand));

test('the map uses three words, and every row opens a real chapter or lesson', () => {
  assert.equal(HANDS.length, 169);
  const answers = new Set(MAP_ANSWERS.map((a) => a.id));
  for (const row of MAP) {
    assert.ok(['base', 'same', 'plus', 'instead'].includes(row.relation), row.id);
    assert.ok(answers.has(row.answer), row.id);
    const chapter = CHAPTERS.find((c) => c.id === row.chapter);
    assert.ok(chapter, row.id);
    if (row.lesson) assert.ok(chapter.lessons.some((l) => l.id === row.lesson), `${row.id}: ${row.lesson}`);
    if (row.under) assert.ok(['open', 'raise'].includes(row.under), row.id);
  }
  for (const c of CHAPTERS) assert.ok(CHAPTER_LINE[c.id], c.id);
  assert.deepEqual(BASE_CHAPTERS, ['table', 'open', 'threebet', 'coldcall']);
});

test('same: with no read, a steal is the opening raise, hand for hand and at the same size', () => {
  assert.equal(MAP.find((r) => r.id === 'steal').relation, 'same');
  for (const seat of ['CO', 'BTN', 'SB']) {
    for (const hand of HANDS) {
      const spot = { players: 6, hero: { seat, hand } };
      const advice = blinds.adviseSteal(spot);
      assert.deepEqual(advice.correct, [POS[seat].hands.has(hand) ? 'open' : 'fold'], `${seat} ${hand}`);
      if (advice.correct[0] === 'open') assert.equal(num(blinds.stealSizeFor(spot, advice)), OPEN_SIZE_BB);
    }
  }
});

test('plus: a squeeze is the 3-bet range, and the 3-bet size plus 3bb for each caller', () => {
  assert.equal(MAP.find((r) => r.id === 'squeeze').relation, 'plus');
  // The range: the hands that always 3-bet a raiser are the hands that always squeeze them.
  for (const v of sqData.VALUE_BY_OPENER) {
    const always = setOf(v.default);
    for (const hand of HANDS) {
      assert.equal(threebet.whichThreeBet(v.id, 'none', hand)?.kind === 'always', always.has(hand), `${v.id} ${hand}`);
      const hero = v.id === 'BTN' ? 'BB' : 'BTN';
      const caller = v.id === 'BTN' ? 'SB' : v.id === 'CO' ? 'SB' : 'CO';
      const table = { players: 6, hero: { seat: v.id === 'CO' ? 'BB' : hero, hand }, action: [[v.id, 'raise', 3], [caller, 'call']] };
      const advice = squeeze.adviseSqueeze(table);
      if (always.has(hand)) assert.deepEqual(advice.correct, ['3bet'], `${v.id} ${hand}`);
      else assert.notDeepEqual(advice.correct, ['3bet'], `${v.id} ${hand}`);
    }
  }
  // The size.
  for (const open of [2.5, 3, 4]) {
    for (const [hero, raiser, callers] of [['BTN', 'UTG', ['MP', 'CO']], ['BB', 'UTG', ['MP', 'CO']], ['SB', 'CO', ['BTN']]]) {
      const bare = num(threeBetSize({ players: 6, hero: { seat: hero, hand: 'AA' }, action: [[raiser, 'raise', open]] }));
      callers.forEach((_, i) => {
        const action = [[raiser, 'raise', open], ...callers.slice(0, i + 1).map((s) => [s, 'call'])];
        assert.equal(num(threeBetSize({ players: 6, hero: { seat: hero, hand: 'AA' }, action })), bare + sqData.SQUEEZE_PER_CALLER * (i + 1), `${hero} ${open}`);
      });
    }
  }
});

test('same: a blind 3-bets the hands of chapter 3 against a cutoff or button raise, at the same size', () => {
  const blind = setOf(DEFENCE.value3bet);
  for (const seat of ['CO', 'BTN']) {
    const v = sqData.VALUE_BY_OPENER.find((x) => x.id === seat);
    assert.deepEqual([...setOf(v.default)].sort(), [...blind].sort(), seat);
  }
  const spot = { players: 6, hero: { seat: 'BB', hand: 'AA' }, action: [['BTN', 'raise', 3]] };
  assert.equal(label(threeBetSize(spot)), '10.5bb');
});

test('the sizes are the book\'s: 3 times in position, 3.5 times out, and nothing says otherwise', () => {
  assert.deepEqual(tbData.THREE_BET_SIZE, { inPosition: 3, outOfPosition: 3.5 });
  assert.deepEqual(sqData.SQUEEZE_MULTIPLE, tbData.THREE_BET_SIZE);
  assert.equal(label(threeBetSize({ players: 6, hero: { seat: 'BTN', hand: 'AA' }, action: [['CO', 'raise', 3]] })), '9bb');
  assert.equal(POSITION_RULE, 'Out of position, raise bigger.');
  // Bigger out of position everywhere the rule applies: over limpers, 3-bets, 4-bets.
  assert.ok(ISO_SIZE.outOfPosition > 0);
  assert.ok(tbData.THREE_BET_SIZE.outOfPosition > tbData.THREE_BET_SIZE.inPosition);
  assert.ok(tbData.FOUR_BET.sizeOutOfPosition.at(-1) > tbData.FOUR_BET.sizeInPosition.at(-1));
  const shown = strings([LESSONS, SIZES_CARD, tbData.CHEAT_FIRST, tbData.CHEAT, tbData.TRICKS, tbData.FACTS, sqData.CHEAT, sqData.TRICKS, sqData.FACTS]);
  for (const text of shown) assert.doesNotMatch(text, /book prints|not as the book|departs? from the book|the app's sizes/i, text);
  // The position rule is said in the same words in every chapter that sizes a raise by position.
  for (const chapter of ['threebet', 'limp', 'squeeze', 'blinds']) {
    const words = strings(LESSONS.filter((l) => l.chapter === chapter)).join('\n');
    assert.ok(words.includes(POSITION_RULE.slice(0, -1)), chapter);
  }
});

test('a read on the raiser gives one answer: the chapter 3 drill and every other engine agree', () => {
  let checked = 0;
  for (const seat of ['UTG', 'MP', 'CO', 'BTN']) {
    for (const read of ['folds', 'loose']) {
      for (const hand of HANDS) {
        const result = threebet.whichThreeBet(seat, read, hand);
        if (!result) continue;
        const known = threebet.READS[read];
        for (const hero of seat === 'BTN' ? ['SB', 'BB'] : seat === 'CO' ? ['BTN', 'SB', 'BB'] : ['BTN']) {
          const table = { players: 6, hero: { seat: hero, hand }, reads: { [seat]: known.type }, notes: { [seat]: known.note }, action: [[seat, 'raise', 3]] };
          const advice = advise(table);
          if (!advice) continue;
          checked += 1;
          const threeBets = advice.correct.includes('3bet');
          if (result.answer === 'none') assert.ok(advice.correct.some((p) => p !== '3bet'), `${seat} ${read} ${hand} from ${hero}: the drill says no 3-bet`);
          else assert.ok(threeBets, `${seat} ${read} ${hand} from ${hero}: the drill says ${result.answer} 3-bet, the engine ${advice.correct}`);
          if (result.kind === 'merged' || result.kind === 'bluff') {
            assert.deepEqual(advice.correct, ['3bet']);
            assert.equal(advice.source.lessons[0], 'tb-reads');
          }
        }
      }
    }
  }
  assert.ok(checked > 1000, `checked ${checked}`);
  // The four tables the review named.
  const btn = (hand, note, type, hero = 'BB') => advise({ players: 6, hero: { seat: hero, hand }, reads: { BTN: type }, notes: { BTN: note }, action: [['BTN', 'raise', 3]] });
  assert.deepEqual(btn('TT', 'Opens many hands', 'lag').correct, ['3bet']);
  assert.deepEqual(btn('KQo', 'Opens many hands', 'lag').correct, ['3bet']);
  assert.deepEqual(btn('A4s', 'Folds a lot to 3-bets', 'tag').correct, ['3bet']);
  assert.deepEqual(advise({ players: 6, hero: { seat: 'BTN', hand: 'TT' }, reads: { CO: 'lag' }, notes: { CO: 'Opens many hands' }, action: [['CO', 'raise', 3]] }).correct, ['3bet']);
  // With no read nothing changes.
  assert.deepEqual(advise({ players: 6, hero: { seat: 'BB', hand: 'TT' }, action: [['BTN', 'raise', 3]] }).correct, ['call']);
});

test('a 3-bettor still to act takes the weak calls away in chapter 4 too', () => {
  const at = (hand, more = {}) => advise({ players: 6, hero: { seat: 'CO', hand }, reads: { BTN: 'aggro3b' }, action: [['UTG', 'raise', 3]], ...more });
  assert.deepEqual(at('T9s').correct, ['fold']);
  assert.ok(at('AQs').correct.includes('call'));
  assert.ok(at('JJ').correct.includes('call'));
  assert.deepEqual(at('AA').correct, ['3bet']);
  assert.deepEqual(advise({ players: 6, hero: { seat: 'CO', hand: 'T9s' }, action: [['UTG', 'raise', 3]] }).correct, ['call']);
});

test('every lesson outside the two bases opens by saying same, plus or instead, and its recap repeats it', () => {
  const outside = ['tb-facing', 'limp-raise', 'limp-behind', 'limp-reads', 'sq-squeeze', 'sq-size', 'sq-overcall', 'bl-who', 'bl-size', 'bl-defend', 'bl-steal'];
  const WORD = /\b(Same|Plus|Instead)\b/;
  for (const id of outside) {
    const l = lesson(id);
    assert.ok(l, id);
    const first = l.steps[0];
    assert.match(`${first.head} ${first.text}`, WORD, `${id}: the first step`);
    const rest = l.steps.slice(1).map((s) => `${s.head} ${s.text || ''} ${strings(s.rows || []).join(' ')} ${s.callout ? s.callout.text : ''}`).join('\n');
    assert.match(rest, /\b(Same|Plus|Instead|same as|as with)\b/, `${id}: said again later`);
  }
  // Every lesson of chapters 5, 6 and 7 is one of them.
  for (const l of LESSONS.filter((x) => ['limp', 'squeeze', 'blinds'].includes(x.chapter))) assert.ok(outside.includes(l.id), l.id);
});

test('on a miss, a rule that is the same as one already learned says so, and no other does', () => {
  const steal = blinds.adviseSteal({ players: 6, hero: { seat: 'BTN', hand: 'K7s' } });
  assert.match(steal.link, /same as your opening raise/);
  const defend = blinds.adviseDefend({ players: 6, hero: { seat: 'BB', hand: 'AA' }, action: [['BTN', 'raise', 3]] });
  assert.match(defend.link, /same hands you 3-bet in chapter 3/);
  assert.equal(blinds.adviseDefend({ players: 6, hero: { seat: 'BB', hand: '22' }, action: [['BTN', 'raise', 3]] }).link, undefined);
  const sq = squeeze.adviseSqueeze({ players: 6, hero: { seat: 'BB', hand: 'AA' }, action: [['UTG', 'raise', 3], ['MP', 'call']] });
  assert.match(sq.link, /same range as your 3-bet/);
  // "Instead" topics carry no such clause.
  assert.equal(limp.adviseLimped({ players: 6, hero: { seat: 'BTN', hand: 'AJo' }, action: [['UTG', 'limp']] }).link, undefined);
  assert.equal(squeeze.adviseSqueeze({ players: 6, hero: { seat: 'BTN', hand: '99' }, action: [['UTG', 'raise', 3], ['MP', 'call']] }).link, undefined);
});

test('each list of optional hands is named for what it does', () => {
  const heads = LESSONS.flatMap((l) => l.steps.map((s) => s.head));
  for (const head of heads) assert.doesNotMatch(head, /^(The )?optional hands$|^The (stronger )?six$/i, head);
  const shown = strings([LESSONS, tbData.CHEAT_FIRST, tbData.CHEAT, sqData.CHEAT]);
  for (const text of shown) assert.doesNotMatch(text, /optional hands?\b/i, text);
  for (const name of ['optional 3-bets', 'optional raises', 'optional squeezes', 'optional steals']) assert.ok(shown.some((t) => t.includes(name)), name);
});

test('pocket fours: the two lessons name each other', () => {
  const setmine = strings(lesson('call-setmine')).join('\n');
  assert.match(setmine, /book's own hand[^.]*\.[^.]*chapter 6/);
  assert.match(strings(lesson('sq-overcall')).join('\n'), /chapter 4/i);
  // The chart stays the rule: behind a raise and a call, fours fold.
  assert.deepEqual(squeeze.adviseSqueeze({ players: 6, hero: { seat: 'BTN', hand: '44' }, action: [['UTG', 'raise', 3], ['MP', 'call']] }).correct, ['fold']);
});

test('the corrections of round 4 hold', () => {
  const all = strings(LESSONS).join('\n');
  assert.doesNotMatch(all, /Chapter 7 adds one exception/);
  assert.doesNotMatch(all, /open under the gun\. Raise them whoever/);
  assert.doesNotMatch(all, /normal range against anyone/);
  // The book has no blind chart against an early raise, and the lesson says so.
  assert.equal(advise({ players: 6, hero: { seat: 'BB', hand: 'KQs' }, action: [['UTG', 'raise', 3]] }), null);
  assert.match(strings(lesson('bl-defend')).join('\n'), /none against UTG or MP/);
});
