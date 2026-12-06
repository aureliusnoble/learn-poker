// Poker maths: the book's sums come out as the book prints them, and every
// spot the four drills deal states the answer that the cards and the chips
// give when it is worked out again here, by other means.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as data from '../js/data/maths.js';
import * as maths from '../js/maths.js';
import lessons from '../js/data/lessons/maths.js';
import { CHAPTERS, pathOf } from '../js/chapters.js';
import { PATH, CHAPTER_LINE } from '../js/data/map.js';
import { sourceFor } from '../js/sources.js';
import { readSpot, actionStory, isBoardSpot } from '../js/table.js';

const N = 2400;
const round = () => ({ recent: [] });

// ---- An evaluator of its own: the best five of up to seven cards, by trying every five.

const RANKS = '23456789TJQKA';
const value = (card) => RANKS.indexOf(card[0]) + 2;
const SUITS = ['s', 'h', 'd', 'c'];
const PACK = SUITS.flatMap((s) => [...RANKS].map((r) => r + s));

function fives(cards) {
  const out = [];
  const go = (from, picked) => {
    if (picked.length === 5) return out.push(picked);
    for (let i = from; i < cards.length; i++) go(i + 1, [...picked, cards[i]]);
  };
  go(0, []);
  return out;
}

/** 0 high card, 1 pair, 2 two pair, 3 three of a kind, 4 straight, 5 flush, 6 full house, 7 four of a kind, 8 straight flush. */
function rankFive(five) {
  const vals = five.map(value).sort((a, b) => a - b);
  const flush = five.every((c) => c[1] === five[0][1]);
  const distinct = new Set(vals).size === 5;
  const wheel = distinct && vals.join() === '2,3,4,5,14';
  const straight = distinct && (vals[4] - vals[0] === 4 || wheel);
  const groups = Object.values(vals.reduce((n, v) => ({ ...n, [v]: (n[v] || 0) + 1 }), {})).sort((a, b) => b - a);
  if (straight && flush) return 8;
  if (groups[0] === 4) return 7;
  if (groups[0] === 3 && groups[1] === 2) return 6;
  if (flush) return 5;
  if (straight) return 4;
  if (groups[0] === 3) return 3;
  if (groups[0] === 2 && groups[1] === 2) return 2;
  return groups[0] === 2 ? 1 : 0;
}
const best = (cards) => Math.max(...fives(cards).map(rankFive));

/**
 * The cards that help, counted the book's way: one that makes a straight or a
 * flush, one that pairs a card of yours higher than the whole board, or the
 * third of your pocket pair. Returns [{ card, makes }].
 */
function helpers(hero, board) {
  const seen = new Set([...hero, ...board]);
  const now = best([...hero, ...board]);
  const top = Math.max(...board.map(value));
  const pocket = hero[0][0] === hero[1][0];
  const out = [];
  for (const card of PACK) {
    if (seen.has(card)) continue;
    const then = best([...hero, ...board, card]);
    if (now < 4 && (then === 5 || then === 8)) out.push({ card, makes: 'flush' });
    else if (now < 4 && then === 4) out.push({ card, makes: 'straight' });
    else if (pocket ? card[0] === hero[0][0] : hero.some((c) => c[0] === card[0]) && value(card) > top) out.push({ card, makes: pocket ? 'set' : 'pair' });
  }
  return out;
}

/** The suit exactly two of the flop's three cards share, or null. */
function flopPairSuit(board) {
  const flop = board.slice(0, 3);
  return SUITS.find((s) => flop.filter((c) => c[1] === s).length === 2) || null;
}

/** The outs of a dealt spot, worked out from its cards: { clean: [...], dirty: [...], makes: Set }. */
function count(hero, board) {
  const all = helpers(hero, board);
  const suit = flopPairSuit(board);
  // A suit you hold yourself is your own flush draw, not his.
  const his = suit && !hero.some((c) => c[1] === suit) ? suit : null;
  const dirty = all.filter((x) => his && x.card[1] === his).map((x) => x.card);
  return { clean: all.filter((x) => !dirty.includes(x.card)).map((x) => x.card), dirty, makes: new Set(all.map((x) => x.makes)), his };
}

const same = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());
const exactPrice = (pot, bet, callers = 0) => (100 * bet) / (pot + bet * (callers + 2));

// ---- The book's sums

test('every price the book works out comes out as printed', () => {
  for (const p of data.BOOK_PRICES) {
    assert.equal(maths.pricePct(p.pot, p.bet, p.callers), p.pct, p.id);
    assert.equal(Math.round(exactPrice(p.pot, p.bet, p.callers)), p.pct, p.id);
    if (p.printed) assert.equal(Math.round(10 * exactPrice(p.pot, p.bet, p.callers)) / 10, p.printed, p.id);
  }
  // The book's own lines: 100 into 200 is 100/400; 25 into 50 with a caller is 25/125.
  assert.equal(maths.price(200, 100, 100), 0.25);
  assert.equal(maths.price(50, 50, 25), 0.2);
});

test('the four prices by heart follow from the book\'s formula', () => {
  assert.deepEqual(data.PRICES.map((p) => p.pct), [17, 25, 29, 33]);
  for (const p of data.PRICES) {
    const [top, bottom] = p.of;
    for (const pot of [12, 60, 300]) assert.equal(maths.pricePct(pot, (pot * top) / bottom), p.pct, p.id);
  }
});

test('the four draws and the rule of 2 and 4 are the book\'s', () => {
  assert.deepEqual(data.DRAWS.map((d) => [d.id, d.outs]), [['flush', 9], ['oesd', 8], ['over', 6], ['gut', 4]]);
  for (const [outs, flop, flopAllIn, turn] of data.BOOK_RULE) {
    assert.equal(maths.chance(outs, 'flop', false), flop);
    assert.equal(maths.chance(outs, 'flop', true), flopAllIn);
    assert.equal(maths.chance(outs, 'turn', false), turn);
    assert.equal(maths.chance(outs, 'turn', true), turn, 'the turn is × 2 all-in or not');
  }
  // 4/52 × 3/51, as the book prints it.
  assert.equal(Math.round(((4 / 52) * (3 / 51)) * 100000) / 1000, data.POCKET_ACES.pct);
});

test('the chart is the book\'s, row for row, with the 15-outs row as printed', () => {
  assert.equal(data.CHART.length, 15);
  assert.deepEqual(data.CHART.map((r) => r[0]), Array.from({ length: 15 }, (_, i) => i + 1));
  assert.deepEqual(data.CHART[5], [6, 12.8, 24, '3.1:1', 12.8, '6.7:1']);
  assert.deepEqual(data.CHART[4].slice(0, 3), [5, 10.6, 20.3]);
  assert.deepEqual(data.CHART[11].slice(0, 3), [12, 25.5, 45]);
  assert.deepEqual(data.CHART[14], [15, 31.2, 54.1, '.8:1', 32.3, '2.1:1']);
  for (const row of data.CHART.slice(0, 14)) assert.equal(row[1], row[4], `${row[0]} outs: flop and turn are equal`);
  // The rule is close to the chart everywhere: within 3 points for × 2, a little more for × 4 at the very top.
  for (const [outs, flop, flopAllIn] of data.CHART) {
    assert.ok(Math.abs(maths.chance(outs, 'flop') - flop) <= 3, `${outs} × 2`);
    if (outs <= 12) assert.ok(Math.abs(maths.chance(outs, 'flop', true) - flopAllIn) <= 3, `${outs} × 4`);
    assert.equal(maths.chartPct(outs, 'flop', true), flopAllIn);
  }
  assert.equal(maths.chartPct(16, 'flop'), null);
});

test('every hand the book counts has the outs the book gives, counted here card by card', () => {
  for (const [id, hand] of Object.entries(data.BOOK_HANDS)) {
    const all = helpers(hand.hero, hand.board).filter((x) => !hand.only || x.makes === hand.only).map((x) => x.card);
    for (const card of hand.drop || []) {
      assert.ok(all.includes(card), `${id}: ${card} would make the hand`);
      assert.equal(card[1], flopPairSuit(hand.board), `${id}: ${card} is of the suit the flop has two of`);
    }
    assert.equal(all.length - (hand.drop || []).length, hand.outs, id);
    // The app's own evaluator says the same.
    assert.equal(maths.improvers(hand.hero, hand.board).filter((x) => !hand.only || x.makes === hand.only).length, all.length, id);
  }
});

test('the book\'s two calling exercises: price, chance and verdict', () => {
  for (const c of data.BOOK_CALLS) {
    assert.equal(maths.pricePct(c.pot, c.bet), c.price);
    assert.equal(maths.chance(c.outs, 'flop', false), c.chance);
    assert.equal(c.chance > c.price ? 'call' : 'fold', c.play);
    if (c.allInChance) assert.equal(maths.chance(c.outs, 'flop', true), c.allInChance);
  }
  assert.equal(data.IMPLIED.length, 6);
});

test('the app\'s evaluator agrees with trying every five cards', () => {
  for (let i = 0; i < 3000; i++) {
    const cards = [...PACK].sort(() => Math.random() - 0.5).slice(0, 5 + (i % 3));
    assert.equal(maths.handClass(cards), best(cards), cards.join(' '));
  }
});

// ---- The drills

const isPct = (spot, n) => spot.correct.length === 1 && spot.correct[0] === `p${n}` && spot.options.some((o) => o.id === `p${n}` && o.label === `${n}%`);

test('Name the price: the stated price is the formula\'s, for every spot dealt', () => {
  const seen = new Set();
  const r = round();
  for (let i = 0; i < N; i++) {
    const s = maths.nextPriceSpot(r);
    seen.add(s.key);
    const exact = exactPrice(s.pot, s.bet, s.callers);
    const answer = Math.round(exact);
    assert.ok(isPct(s, answer), `${s.key}: ${s.pot} ${s.bet} ${s.callers}`);
    assert.ok(Number.isInteger(s.pot) && Number.isInteger(s.bet) && s.bet > 0, s.key);
    assert.deepEqual(s.options.map((o) => o.label), maths.PRICE_ANSWERS.map((n) => `${n}%`));
    // No other answer on the row is as close to the exact price.
    for (const n of maths.PRICE_ANSWERS) if (n !== answer) assert.ok(Math.abs(n - exact) > Math.abs(answer - exact) + 1.5, `${s.key}: ${n}% is too close`);
    assert.ok(s.why[0].includes(`${s.bet} ÷ ${s.pot + s.bet * (s.callers + 2)} = ${answer}%`), s.why[0]);
    // The picture shows what the sum uses.
    const info = readSpot(s);
    assert.equal(info.total, s.pot + s.bet * (s.callers + 2));
    assert.equal(Math.round(100 * info.price), answer);
  }
  assert.equal(seen.size, maths.PRICE_DECK.length);
  // Only the four bet sizes of the lesson.
  for (const item of maths.PRICE_DECK) assert.ok(data.PRICES.some((p) => p.id === item.bet), item.key);
});

function checkOuts(s) {
  const got = count(s.hero.cards, s.board);
  assert.equal(got.clean.length, s.sum.outs, `${s.key}: ${s.hero.cards} on ${s.board}`);
  same(got.clean, s.sum.cards);
  same(got.dirty, s.sum.dropped);
  assert.equal(new Set([...s.hero.cards, ...s.board]).size, s.board.length + 2, 'no card twice');
  assert.ok(best([...s.hero.cards, ...s.board]) === 0, `${s.key}: nothing made yet`);
  // No out that is counted puts a third card of a suit on the board, unless the flush is yours.
  for (const card of got.clean) {
    const third = [...s.board, card].filter((c) => c[1] === card[1]).length >= 3;
    assert.ok(!third || s.hero.cards.every((c) => c[1] === card[1]), `${s.key}: ${card} on ${s.board}`);
  }
  return got;
}

test('Count the outs: the stated count is the count of the cards, and a clean flop holds one draw', () => {
  for (const filter of ['clean', 'dirty', 'ALL']) {
    const seen = new Set();
    const r = round();
    for (let i = 0; i < N; i++) {
      const s = maths.nextOutsSpot(r, filter);
      seen.add(s.key);
      const got = checkOuts(s);
      assert.equal(s.board.length, 3);
      assert.deepEqual(s.correct, [`n${got.clean.length}`]);
      assert.deepEqual(s.options.map((o) => o.label), maths.OUTS_ANSWERS.map(String));
      const [how, kind] = s.key.split(':');
      if (how === 'clean') {
        assert.equal(got.dirty.length, 0, s.key);
        // One draw and nothing else: every out makes the same thing, and it is the draw's own number.
        assert.equal(got.makes.size, 1, `${s.key}: ${[...got.makes]}`);
        assert.equal(got.clean.length, data.drawOf(kind).outs, s.key);
        // No flush for him to draw to, unless the suit is your own flush draw.
        if (kind !== 'flush') assert.equal(new Set(s.board.map((c) => c[1])).size, 3, `${s.key}: three suits on the flop`);
        else assert.ok(s.hero.cards.every((c) => c[1] === flopPairSuit(s.board)), s.key);
      } else {
        assert.ok(got.his, `${s.key}: two of a suit you do not hold`);
        assert.ok(got.dirty.length >= 1, s.key);
        assert.ok(got.dirty.every((c) => c[1] === got.his));
      }
      // An ace to pair is counted only where the spot says what he holds.
      if (got.makes.has('pair') && got.makes.size > 1) assert.match(s.story.join(' '), /He has a pair of /, s.key);
      if (filter === 'clean') assert.equal(how, 'clean');
    }
    const want = maths.OUTS_DECK.filter((k) => filter !== 'clean' || k.startsWith('clean'));
    assert.equal(seen.size, want.length, filter);
  }
});

test('Your chance: outs × 2, or × 4 all-in on the flop, on the cards dealt', () => {
  const seen = new Set();
  const r = round();
  for (let i = 0; i < N; i++) {
    const s = maths.nextChanceSpot(r);
    seen.add(s.key);
    const got = checkOuts(s);
    const [, street, how] = s.key.split(':');
    assert.equal(s.board.length, street === 'flop' ? 3 : 4, s.key);
    assert.equal(!!s.allIn, how === 'allin');
    const answer = got.clean.length * (street === 'flop' && s.allIn ? 4 : 2);
    assert.ok(isPct(s, answer), s.key);
    assert.equal(got.dirty.length, 0);
    assert.equal(got.makes.size, 1);
    assert.deepEqual(s.options.map((o) => o.label), maths.CHANCE_ANSWERS.map((n) => `${n}%`));
    assert.ok(s.story.join(' ').includes(`${got.clean.length} outs`), 'the outs are given');
  }
  assert.equal(seen.size, maths.CHANCE_DECK.length);
});

test('Call or fold: price by the formula, chance from the cards, verdict by comparing', () => {
  for (const filter of ['price', 'implied', 'ALL']) {
    const r = round();
    let calls = 0;
    for (let i = 0; i < N; i++) {
      const s = maths.nextCallSpot(r, filter);
      const got = checkOuts(s);
      assert.ok([3, 4].includes(s.board.length));
      assert.ok(!s.allIn, 'not all-in');
      const exact = exactPrice(s.pot, s.bet);
      const price = Math.round(exact);
      const chance = got.clean.length * 2;
      assert.equal(s.sum.price, price, s.key);
      assert.equal(s.sum.chance, chance, s.key);
      // Never a tie, never a gap under 3 points.
      assert.ok(Math.abs(chance - price) >= maths.MIN_GAP, `${s.key}: ${chance}% against ${price}%`);
      // The book's chart gives the same answer as the rule, on this street.
      const street = s.board.length === 3 ? 'flop' : 'turn';
      const chart = maths.chartPct(got.clean.length, street, false);
      assert.equal(chart > exact, chance > price, `${s.key}: the chart says ${chart}% against ${exact}%`);
      const onPrice = chance > price ? 'call' : 'fold';
      const read = s.read ? s.read.text : null;
      let want = onPrice;
      if (read) {
        const pays = /pays you off|keeps betting/.test(read);
        const shuts = /Shuts down/.test(read);
        assert.ok(pays !== shuts, read);
        if (pays) want = 'call';
        // The app says how he plays only when the price is good, or bad by a margin near the book's example.
        if (onPrice === 'fold') assert.ok(price - chance <= maths.IMPLIED_MAX_GAP, `${s.key}: gap ${price - chance}`);
        assert.equal(s.question, 'Call or fold?');
      } else {
        assert.equal(s.question, 'On the price alone: call or fold?');
      }
      assert.deepEqual(s.correct, [want], `${s.key}: ${chance}% against ${price}%, ${read}`);
      assert.deepEqual(s.options.map((o) => o.id), ['fold', 'call']);
      assert.equal(s.options[1].label, `Call ${s.bet}`);
      if (got.makes.has('pair') && got.makes.size > 1) assert.match(s.story.join(' '), /He has a pair of /, s.key);
      // The three lines of the feedback carry the same numbers.
      assert.ok(s.why[0].includes(`${s.bet} ÷ ${s.pot + 2 * s.bet} = ${price}%`), s.why[0]);
      assert.ok(s.why[1].includes(`${got.clean.length} outs × 2 = ${chance}%`), s.why[1]);
      assert.ok(s.why[2].includes(`: ${want}`), s.why[2]);
      if (filter === 'price') {
        assert.ok(!s.read, 'the price alone');
        assert.equal(got.dirty.length, 0, 'dirty outs come after their lesson');
      }
      if (filter === 'implied') assert.ok(s.read, s.key);
      if (want === 'call') calls += 1;
    }
    assert.ok(calls / N > 0.35 && calls / N < 0.65, `${filter}: ${calls} calls in ${N}`);
  }
});

test('every item of Call or fold keeps the never-deal rules, on the flop and on the turn', () => {
  for (const item of maths.CALL_DECK) {
    assert.ok(Math.abs(item.chance - item.price) >= maths.MIN_GAP, item.key);
    const [top, bottom] = maths.BETS[item.bet].of;
    const exact = (100 * top) / (2 * top + bottom);
    for (const street of ['flop', 'turn']) {
      const chart = maths.chartPct(item.outs, street, false);
      assert.ok(chart !== exact);
      assert.equal(chart > exact ? 'call' : 'fold', item.play, `${item.key} on the ${street}`);
    }
  }
  assert.equal(new Set(maths.CALL_DECK.map((x) => x.key)).size, maths.CALL_DECK.length);
});

// ---- The chapter

test('the chapter is on the path: six lessons, each followed by its drill, and the mixed drill last', () => {
  const chapter = CHAPTERS.find((c) => c.id === 'maths');
  assert.equal(chapter.title, 'Poker maths');
  assert.deepEqual(PATH.at(-1).chapters, ['maths']);
  assert.equal(PATH.at(-1).title, 'The maths');
  assert.ok(CHAPTER_LINE.maths);
  assert.deepEqual(lessons.map((l) => l.id), ['m-price', 'm-outs', 'm-rule', 'm-call', 'm-dirty', 'm-implied']);
  const path = pathOf(chapter);
  assert.equal(path.length, 13);
  assert.deepEqual(path.filter((s) => s.kind === 'drill').map((s) => s.href),
    ['m-price', 'm-outs/clean', 'm-chance', 'm-call/price', 'm-outs/dirty', 'm-call/implied', 'm-call']);
  for (const d of chapter.drills) {
    const source = sourceFor(d.route);
    assert.ok(source, d.route);
    assert.equal(source.log, d.log);
    const spot = source.fresh(null, new Set());
    assert.ok(spot && isBoardSpot(spot), d.route);
    const again = source.find(spot.key);
    assert.equal(again.key, spot.key);
    assert.deepEqual(again.correct, spot.correct, `${d.route}: an item has one answer, whatever cards it is dealt`);
    assert.ok(source.label(spot.key).text, d.route);
  }
});

test('an item is one answer: dealt again by its key, the answer is the same', () => {
  const sets = [
    [maths.PRICE_DECK.map((x) => x.key), maths.priceSpot],
    [maths.OUTS_DECK, maths.outsSpot],
    [maths.CHANCE_DECK, maths.chanceSpot],
    [maths.CALL_DECK.map((x) => x.key), maths.callSpot],
  ];
  for (const [keys, make] of sets) {
    for (const key of keys) {
      const answers = new Set(Array.from({ length: 6 }, () => make(key).correct[0]));
      assert.equal(answers.size, 1, key);
    }
    assert.equal(make('no-such-item'), null);
  }
});

test('every lesson table is a post-flop spot the table can read, and its sums are right', () => {
  for (const lesson of lessons) {
    for (const step of lesson.steps) {
      if (!step.spot) continue;
      assert.ok(isBoardSpot(step.spot), `${lesson.id}: ${step.head}`);
      const info = readSpot(step.spot);
      assert.ok(actionStory(step.spot, info).length || !step.spot.pot);
      const cards = [...(step.spot.hero.cards || []), ...step.spot.board];
      assert.equal(new Set(cards).size, cards.length, `${lesson.id}: ${step.head}`);
    }
  }
  // The questions whose answer is a sum on the table in front of them.
  const at = (id, head) => lessons.find((l) => l.id === id).steps.find((s) => s.head === head);
  const priceOf = (step) => Math.round(100 * readSpot(step.spot).price);
  for (const [id, head] of [['m-price', 'A bigger pot'], ['m-price', 'A caller in front'], ['m-price', 'A small bet'], ['m-price', 'Half the pot'], ['m-price', 'Name the price'], ['m-call', 'The same hand, a bigger bet']]) {
    const step = at(id, head);
    assert.equal(String(priceOf(step)), step.ask.correct, `${id}: ${head}`);
  }
  const outsOf = (step) => count(step.spot.hero.cards, step.spot.board).clean.length;
  assert.equal(String(outsOf(at('m-outs', 'A flush draw'))), at('m-outs', 'A flush draw').ask.correct);
  assert.equal(String(outsOf(at('m-outs', 'A gutshot'))), at('m-outs', 'A gutshot').ask.correct);
  assert.equal(outsOf(at('m-outs', 'Name the draw')), 8);
  assert.equal(String(outsOf(at('m-dirty', 'Count the outs'))), at('m-dirty', 'Count the outs').ask.correct);
  assert.equal(outsOf(at('m-rule', 'On the turn')), 9);
  assert.equal(outsOf(at('m-rule', 'Your chance')) * 4, Number(at('m-rule', 'Your chance').ask.correct));
  const last = at('m-call', 'All three steps');
  assert.ok(outsOf(last) * 2 > priceOf(last));
  assert.equal(last.ask.correct, 'call');
  const hidden = at('m-implied', 'A hidden draw');
  assert.equal(outsOf(hidden) * 2, 16);
  assert.equal(priceOf(hidden), 25);
});
