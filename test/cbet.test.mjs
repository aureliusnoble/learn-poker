// Continuation betting: the drills mark only what the plan allows, the dealt
// flops and the written hands are what they say they are (worked out again
// here, with this file's own reading of the cards), and the chapter is wired
// like the others.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const session = {};
globalThis.sessionStorage = { getItem: (k) => (k in session ? session[k] : null), setItem: (k, v) => { session[k] = String(v); }, removeItem: (k) => { delete session[k]; } };

const C = await import('../js/cbet.js');
const D = await import('../js/data/cbet.js');
const F = await import('../js/flop.js');
const T = await import('../js/table.js');
const { default: LESSONS } = await import('../js/data/lessons/cbet.js');
const { LESSONS: ALL_LESSONS } = await import('../js/data/lessons.js');
const { CHAPTERS, pathOf, partsOf } = await import('../js/chapters.js');
const { PATH, CHAPTER_LINE } = await import('../js/data/map.js');
const { sourceFor } = await import('../js/sources.js');
const { newRound } = await import('../js/drill.js');
const { record } = await import('../js/store.js');

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// ---- This file's own reading of the cards

const ORDER = '23456789TJQKA';
const SUITS = ['s', 'h', 'd', 'c'];
const DECK = SUITS.flatMap((s) => [...ORDER].map((r) => r + s));
const rank = (c) => ORDER.indexOf(c[0]) + 2;
const desc = (list) => [...list].sort((x, y) => y - x);

function runTop(ranks) {
  const set = new Set(ranks);
  if (set.has(14)) set.add(1);
  for (let lo = 10; lo >= 1; lo--) if ([0, 1, 2, 3, 4].every((i) => set.has(lo + i))) return lo + 4;
  return 0;
}

/** The best five of these cards: [category, ...ranks that break ties]. */
function score(cards) {
  const ranks = cards.map(rank);
  const count = new Map();
  for (const r of ranks) count.set(r, (count.get(r) || 0) + 1);
  const groups = [...count.entries()].sort((x, y) => y[1] - x[1] || y[0] - x[0]);
  const of = (n) => groups.filter((g) => g[1] >= n).map((g) => g[0]);
  const rest = (not, n) => desc([...count.keys()].filter((r) => !not.includes(r))).slice(0, n);
  const suit = SUITS.find((s) => cards.filter((c) => c[1] === s).length >= 5);
  const flush = suit ? desc(cards.filter((c) => c[1] === suit).map(rank)) : null;
  if (flush && runTop(flush)) return [8, runTop(flush)];
  if (of(4).length) return [7, of(4)[0], ...rest([of(4)[0]], 1)];
  if (of(3).length && of(2).length > 1) {
    const t = of(3)[0];
    return [6, t, desc(of(2).filter((r) => r !== t))[0]];
  }
  if (flush) return [5, ...flush.slice(0, 5)];
  if (runTop(ranks)) return [4, runTop(ranks)];
  if (of(3).length) return [3, of(3)[0], ...rest([of(3)[0]], 2)];
  if (of(2).length > 1) {
    const [p, q] = desc(of(2)).slice(0, 2);
    return [2, p, q, ...rest([p, q], 1)];
  }
  if (of(2).length) return [1, of(2)[0], ...rest([of(2)[0]], 3)];
  return [0, ...desc(ranks).slice(0, 5)];
}
const beats = (x, y) => {
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
/** The share of the two-card hands he can hold that beat yours on this board. */
function beaten(hero, board) {
  const left = DECK.filter((c) => !hero.includes(c) && !board.includes(c));
  const mine = score([...hero, ...board]);
  let all = 0;
  let better = 0;
  for (let i = 0; i < left.length; i++) {
    for (let j = i + 1; j < left.length; j++) {
      all += 1;
      if (beats(score([left[i], left[j], ...board]), mine)) better += 1;
    }
  }
  return better / all;
}
/** The cards that make a straight, a flush, or a pair with a card above the board. */
function outsOf(hero, flop) {
  const top = Math.max(...flop.map(rank));
  return DECK.filter((c) => !hero.includes(c) && !flop.includes(c)).filter((c) => {
    const cat = score([...hero, ...flop, c])[0];
    return cat >= 4 || (cat === 1 && rank(c) > top && hero.some((x) => x[0] === c[0]));
  });
}
const suitCount = (cards, s) => cards.filter((c) => c[1] === s).length;
const words = (text) => text.split(/\s+/).filter(Boolean).length;

/** The house style, as far as a test can read it. */
function plain(text, where) {
  assert.equal(typeof text, 'string', where);
  assert.ok(text.length > 0, where);
  assert.doesNotMatch(text, /[!—–{}]|undefined|null|NaN/, `${where}: ${text}`);
  assert.match(text, /[.:]$/, `${where}: ${text}`);
}

// ---- Bet or check?

const SAMPLE = 3000;
function sample() {
  const round = newRound(SAMPLE);
  const out = [];
  for (let i = 0; i < SAMPLE; i++) {
    const spot = C.nextBetSpot(round);
    round.recent = [...(round.recent || []), spot.key].slice(-6);
    out.push(spot);
  }
  return out;
}
const SPOTS = sample();

test('Bet or check?: bet and check come up about equally, and every item is dealt', () => {
  const bet = SPOTS.filter((s) => s.correct[0] === 'bet').length;
  assert.ok(Math.abs(bet / SAMPLE - 0.5) < 0.05, `${bet} of ${SAMPLE} are a bet`);
  for (const key of C.BET_DECK) assert.ok(SPOTS.some((s) => s.key === key), key);
  assert.equal(C.BET_DECK.filter(C.bets).length, 5);
  assert.equal(C.BET_DECK.length, 11);
  assert.equal(new Set(C.BET_DECK).size, 11);
});

test('Bet or check?: every dealt flop is what its item says, and is marked as the plan allows', () => {
  for (const spot of SPOTS) {
    const { hero, flop, villains, read, answer, kind } = spot.sum;
    const at = `${spot.key} ${hero.join('')} ${flop.join('')}`;
    assert.equal(new Set([...hero, ...flop]).size, 5, at);
    assert.deepEqual(spot.board, flop);
    assert.deepEqual(spot.hero.cards, hero);
    assert.deepEqual(spot.correct, [answer]);
    assert.deepEqual(spot.options.map((o) => o.id), ['check', 'bet']);
    assert.equal(spot.shuffle, false);
    assert.ok(!spot.either, at);
    assert.equal(spot.pot, 4 + 4 * villains, at);
    assert.equal(spot.villains || 1, villains, at);
    assert.ok([1, 2, 3].includes(villains), at);
    const cat = score([...hero, ...flop])[0];
    const top = Math.max(...flop.map(rank));
    const [hi, lo] = desc(hero.map(rank));
    const boardCat = score(flop)[0];
    const outs = outsOf(hero, flop).length;
    const fourSuit = SUITS.some((s) => suitCount([...hero, ...flop], s) === 4 && suitCount(hero, s) > 0);
    // What is never dealt: a lean.
    assert.ok(!(read === 'folder' && kind === 'weak'), `${at}: a weak hand is never dealt against a player who folds a lot`);
    if (kind === 'strong') {
      assert.equal(answer, 'bet', at);
      assert.ok(cat >= 1 && cat <= 4, `${at}: no monster`);
      assert.equal(boardCat, 0, at);
      if (cat === 1) assert.ok((hi === lo && hi > top) || (hi !== lo && (hi === top || lo === top) && (hi === top ? lo : hi) >= 11), `${at}: top pair with a good kicker, or an overpair`);
      // Top set is dealt only on a wet board: on a dry one the book considers a check.
      if (cat === 3 && hi === lo && hi === top) assert.equal(F.texture(flop).wet, true, at);
      assert.ok(!C.monster(hero, flop), at);
      assert.ok([null, 'station'].includes(read), at);
    } else if (kind === 'weak') {
      assert.equal(answer, 'check', at);
      // No pair and no draw: the book's two chapters disagree on bottom pair and small pocket pairs.
      assert.equal(cat, 0, `${at}: a marked weak hand has no pair`);
      assert.ok(!fourSuit, `${at}: no flush draw`);
      assert.ok(outs < 8, `${at}: no real draw (${outs})`);
      assert.ok([null, 'station'].includes(read), `${at}: never against a player who folds a lot`);
    } else if (kind === 'medium') {
      assert.equal(answer, 'check', at);
      assert.equal(cat, 1, at);
      assert.ok(villains >= 2, `${at}: against one player a medium hand is a lean`);
      assert.equal(read, null, at);
    } else {
      assert.equal(kind, 'draw', at);
      assert.equal(cat, 0, at);
      if (answer === 'bet') {
        assert.ok(outs >= 14, `${at}: ${outs} outs`);
        assert.equal(spot.sum.outs, outs, at);
        assert.equal(villains, 1, `${at}: a strong draw is a rule against one player only`);
        assert.ok([null, 'folder'].includes(read), at);
        assert.equal(spot.sum.draw, 'strong');
      } else {
        assert.equal(spot.sum.draw, 'weak');
        assert.equal(read, null, at);
        assert.equal(villains, 1, at);
        if (spot.key === 'draw:gutshot') {
          assert.equal(outs, 4, at);
          assert.ok(hi < top, `${at}: no overcard`);
          assert.ok(!SUITS.some((s) => suitCount(hero, s) > 0 && suitCount([...hero, ...flop], s) >= 3), `${at}: no backdoor flush draw`);
        } else {
          assert.equal(spot.key, 'draw:lowflush');
          const s = flop[0][1];
          assert.ok(flop.every((c) => c[1] === s), at);
          const mine = hero.filter((c) => c[1] === s);
          assert.equal(mine.length, 1, at);
          assert.ok(rank(mine[0]) <= 7, at);
          assert.ok(outs < 14, `${at}: ${outs} outs is a strong draw, not a weak one`);
        }
      }
    }
    // The classifiers of the two chapters agree with the item.
    const k = C.kindOn(hero, flop);
    assert.ok(k && k.kind === kind, `${at}: read as ${k && k.kind}`);
    if (kind === 'draw') assert.equal(C.drawKind(hero, flop).strength, spot.sum.draw, at);
    else assert.equal(F.handKind(hero, flop).kind, kind, at);
    // The read on the table is the one the answer was worked out with.
    assert.deepEqual(spot.read || null, read ? D.READS[read] : null, at);
    assert.equal(C.bets(spot.key), answer === 'bet', at);
  }
});

test('Bet or check?: the feedback is short, says the play, and answers the mistake', () => {
  for (const spot of SPOTS.slice(0, 1200)) {
    const at = `${spot.key} ${spot.sum.hero.join('')} ${spot.sum.flop.join('')}`;
    for (const text of [spot.why, spot.whyAll]) {
      plain(text, at);
      assert.ok(words(text) <= 42, `${at}: ${words(text)} words: ${text}`);
    }
    assert.notEqual(spot.why, spot.whyAll, at);
    assert.equal(spot.terse, true);
    const play = spot.correct[0] === 'bet' ? /\b[Bb]et\b/ : /\b[Cc]heck\b/;
    assert.match(spot.why, play, at);
    assert.match(spot.whyAll, play, at);
    if (spot.sum.read === 'folder') assert.match(spot.whyAll, /folds a lot/, at);
    if (spot.sum.read === 'station') assert.match(spot.whyAll, /calls a lot/, at);
    assert.equal(spot.title, C.labelOf('bet', spot.key));
    assert.ok(spot.mark.every((c) => [...spot.sum.hero, ...spot.sum.flop].includes(c)), at);
    // The table can be told in words.
    const story = T.actionText(spot);
    assert.match(story, villainsWords(spot), `${at}: ${story}`);
  }
});
function villainsWords(spot) {
  if (!spot.checked) return /You are first to act\./;
  return spot.villains === 3 ? /All three check\./ : spot.villains === 2 ? /They both check\./ : /He checks\./;
}

test('the classifiers read the book\'s own examples as the book does', () => {
  for (const m of D.BOOK.monsters) assert.equal(C.monster(m.hero, m.flop), true, m.name);
  // An ordinary strong hand is no monster: top pair, an overpair, two pair, bottom set, top set on a wet board.
  for (const [hero, flop] of [[['As', 'Kd'], ['Kh', '8d', '2c']], [['Qs', 'Qd'], ['Jh', '7c', '3d']], [['Ac', 'Kd'], ['Ah', 'Ks', '6d']], [['5d', '5c'], ['Ks', '9h', '5s']], [['Js', 'Jd'], ['Jh', 'Th', '9c']]]) {
    assert.equal(C.monster(hero, flop), false, hero.join(''));
  }
  const [lowEnd, lowFlush] = D.BOOK.weakDraws;
  const g = C.drawKind(lowEnd.hero, lowEnd.flop);
  assert.deepEqual([g.strength, g.sub, g.lowEnd, g.out, g.bigger], ['weak', 'gutshot', true, 8, 12]);
  const f = C.drawKind(lowFlush.hero, lowFlush.flop);
  assert.deepEqual([f.strength, f.sub, f.card], ['weak', 'lowflush', '3c']);
  // The book's 15-out draws are strong; a bare flush draw and a bare open-ended draw are in between.
  assert.deepEqual([C.drawKind(['As', 'Ks'], ['Qs', '7s', '2d']).strength, C.drawKind(['As', 'Ks'], ['Qs', '7s', '2d']).outs], ['strong', 15]);
  assert.deepEqual([C.drawKind(['9s', '8s'], ['7s', '6s', 'Kd']).sub, C.drawKind(['9s', '8s'], ['7s', '6s', 'Kd']).outs], ['combo', 15]);
  assert.equal(C.drawKind(['Td', '9d'], ['Kd', '6d', '2s']).strength, null);
  assert.equal(C.drawKind(['9s', '8s'], ['7s', '6d', 'Kh']).strength, null);
  // A gutshot with an overcard, or with a backdoor flush draw, is not called weak.
  assert.equal(C.drawKind(['As', '5d'], ['4h', '3c', 'Kd']).strength, null);
  assert.equal(C.drawKind(['7s', '6s'], ['Js', 'Td', '9h']).strength, null);
  // A hand with a pair is no draw here.
  assert.equal(C.drawKind(['As', 'Qs'], ['Qd', '7s', '2s']), null);
  // The three run-outs: strong on the flop and the turn, medium on the river.
  for (const r of D.BOOK.runouts) {
    assert.deepEqual([3, 4, 5].map((n) => C.kindOn(r.hero, r.board.slice(0, n)).kind), ['strong', 'strong', 'medium'], r.id);
  }
  for (const m of D.BOOK.medium) assert.equal(C.kindOn(m.hero, m.flop).kind, 'medium', m.hero.join(''));
});

// ---- Play the hand

const STREET = ['flop', 'turn', 'river'];

test('Play the hand: enough hands, and each covers what the plan lists', () => {
  assert.ok(D.HANDS.length >= 16, `${D.HANDS.length} hands`);
  assert.equal(new Set(D.HANDS.map((x) => x.id)).size, D.HANDS.length);
  assert.equal(new Set(D.HANDS.map((x) => x.title)).size, D.HANDS.length);
  assert.deepEqual(C.HAND_DECK, D.HANDS.map((x) => `hand:${x.id}`));
  const kinds = (x) => x.streets.map((s) => s.kind).join('>');
  const has = (fn, what) => assert.ok(D.HANDS.some(fn), what);
  has((x) => x.streets.length === 3 && x.streets.every((s) => s.rule === 'bet'), 'three bets for value');
  has((x) => kinds(x) === 'strong>strong>medium', 'a strong hand the river weakens');
  has((x) => kinds(x).startsWith('strong>medium'), 'a strong hand the turn weakens');
  has((x) => kinds(x).startsWith('medium>strong') || kinds(x).startsWith('weak>strong'), 'a hand a card improves');
  has((x) => x.streets[0].draw === 'strong', 'a strong draw');
  has((x) => x.streets[0].draw === 'weak', 'a weak draw');
  has((x) => x.streets[0].kind === 'draw' && x.streets[2] && x.streets[2].kind === 'weak', 'a draw that misses');
  has((x) => x.streets[0].kind === 'draw' && x.streets[1].kind === 'strong', 'a draw that gets there');
  has((x) => x.streets[0].kind === 'strong' && x.streets[0].lean === 'check', 'a slow play');
  has((x) => x.streets[0].kind === 'medium' && x.streets[0].lean === 'check' && x.streets[1].lean === 'bet', 'pot control, then a late bet');
  has((x) => x.streets[0].kind === 'weak' && x.streets.at(-1).kind === 'weak' && x.streets.at(-1).open, 'a late bluff, after two checked streets');
  for (const n of [2, 3]) has((x) => x.opponents === n, `${n} opponents`);
  const streets = D.HANDS.flatMap((x) => x.streets);
  assert.deepEqual([streets.length, streets.filter((s) => s.rule).length, streets.filter((s) => s.lean).length, streets.filter((s) => s.open).length], [50, 32, 16, 2], 'streets: all, marked, leans, no rule');
  assert.ok(streets.filter((s) => s.rule === 'check').length >= 8, 'a fair number of marked checks');
  // No hand is all leans: each has a marked street.
  for (const x of D.HANDS) assert.ok(x.streets.some((s) => s.rule), `${x.id}: no marked street`);
});

test('Play the hand: every street is the kind it says, worked out again from the cards', () => {
  for (const hand of D.HANDS) {
    const cards = [...hand.hero, ...hand.board];
    assert.equal(new Set(cards).size, cards.length, hand.id);
    assert.ok(cards.every((c) => DECK.includes(c)), hand.id);
    assert.ok(hand.streets.length >= 2 && hand.streets.length <= 3, hand.id);
    assert.equal(hand.board.length, hand.streets.length + 2, `${hand.id}: a card for every street`);
    hand.streets.forEach((street, i) => {
      const at = `${hand.id} ${STREET[i]}`;
      const board = hand.board.slice(0, 3 + i);
      const k = C.kindOn(hand.hero, board);
      assert.ok(k, `${at}: not read`);
      assert.equal(k.kind, street.kind, at);
      if (i === 0 && street.kind === 'draw') {
        const d = C.drawKind(hand.hero, board);
        assert.equal(d.strength || 'between', street.draw, at);
      } else {
        assert.equal(street.draw, undefined, at);
      }
      // This file's reading of the same cards.
      const cat = score([...hand.hero, ...board])[0];
      const share = beaten(hand.hero, board);
      if (street.kind === 'strong') assert.ok(cat >= 1 && share < 0.12, `${at}: ${Math.round(100 * share)}% of hands beat a strong hand`);
      if (street.kind === 'medium') assert.ok(cat >= 1 && share > 0.04 && share < 0.45, `${at}: ${Math.round(100 * share)}% beat a medium hand`);
      if (street.kind === 'weak') assert.ok(cat <= 1, at);
      if (street.kind === 'draw') {
        assert.equal(cat, 0, at);
        assert.ok(i < 2, `${at}: no draw on the river`);
        if (i === 0) {
          const outs = outsOf(hand.hero, board).length;
          if (street.draw === 'strong') assert.ok(outs >= 14, `${at}: ${outs} outs`);
          if (street.draw === 'weak') assert.ok(outs <= 4, `${at}: ${outs} outs`);
          if (street.draw === 'between') assert.ok(outs > 4 && outs < 14, `${at}: ${outs} outs`);
        }
      }
    });
    // A hand a card weakens: more hands beat it than the street before.
    hand.streets.forEach((street, i) => {
      if (i && street.kind === 'medium' && hand.streets[i - 1].kind === 'strong') {
        const before = beaten(hand.hero, hand.board.slice(0, 2 + i));
        const now = beaten(hand.hero, hand.board.slice(0, 3 + i));
        assert.ok(now > before + 0.03, `${hand.id}: ${before.toFixed(3)} then ${now.toFixed(3)}`);
      }
    });
  }
});

test('Play the hand: a street is marked only where the plan allows it', () => {
  for (const hand of D.HANDS) {
    const many = (hand.opponents || 1) > 1;
    hand.streets.forEach((street, i) => {
      const at = `${hand.id} ${STREET[i]}`;
      assert.equal([street.rule, street.lean, street.open].filter(Boolean).length, 1, `${at}: a rule, a lean or neither, and only one`);
      if (street.open) {
        // "No rule here": no lean is given, so the hand cannot go on from it.
        assert.equal(i, hand.streets.length - 1, `${at}: only a last street has no line`);
        assert.match(street.say, /^No rule here\. /, at);
      } else {
        assert.ok(['bet', 'check'].includes(street.rule || street.lean), at);
      }
      if (street.lean) assert.match(street.say, new RegExp(`^The book leans to a ${street.lean}\\b`), at);
      if (street.rule) {
        for (const text of [street.right, street.miss]) assert.ok(text && words(text) <= 32, `${at}: ${text}`);
        assert.equal(street.say, undefined, at);
      } else {
        assert.ok(street.say && words(street.say) <= 36, `${at}: ${street.say && words(street.say)} words`);
        assert.equal(street.right, undefined, at);
        assert.equal(street.miss, undefined, at);
      }
      const before = i ? hand.streets[i - 1] : null;
      if (i === 0) {
        const flop = hand.board.slice(0, 3);
        const expect = street.kind === 'strong' ? (C.monster(hand.hero, flop) ? null : 'bet')
          : street.kind === 'weak' ? (hand.read === 'folder' ? null : 'check')
            : street.kind === 'medium' ? (many ? 'check' : null)
              : street.draw === 'strong' ? (many ? null : 'bet')
                : street.draw === 'weak' ? 'check' : null;
        assert.equal(street.rule || null, expect, at);
        return;
      }
      if (!street.rule) return;
      // Later streets: still strong, strong turned medium, or a draw that missed after two called bets.
      const still = street.kind === 'strong' && before.kind === 'strong' && street.rule === 'bet';
      const weakened = street.kind === 'medium' && before.kind === 'strong' && street.rule === 'check';
      const gaveUp = i === 2 && street.kind === 'weak' && street.rule === 'check'
        && hand.streets[0].kind === 'draw' && hand.streets[1].kind === 'draw'
        && C.lineOf(hand.streets[0]) === 'bet' && C.lineOf(hand.streets[1]) === 'bet';
      assert.ok(still || weakened || gaveUp, `${at}: ${before.kind} then ${street.kind} is marked ${street.rule}`);
    });
  }
});

test('Play the hand: the dealt hand is a chain of its streets, with the suits turned', () => {
  for (const key of C.HAND_DECK) {
    const hand = D.HANDS.find((x) => `hand:${x.id}` === key);
    const course = C.courseOf(hand);
    for (let n = 0; n < 12; n++) {
      const first = C.handSpot(key);
      const { suits, hero, board } = first.sum;
      assert.deepEqual(Object.keys(suits).sort(), [...SUITS].sort());
      assert.equal(new Set(Object.values(suits)).size, 4, key);
      assert.deepEqual(hero, hand.hero.map((c) => c[0] + suits[c[1]]));
      assert.deepEqual(board, hand.board.map((c) => c[0] + suits[c[1]]));
      assert.deepEqual(first.recap.play.toLowerCase().split(', ').filter(Boolean), hand.streets.map((s, i) => (s.rule ? `${STREET[i]}: ${s.rule}` : null)).filter(Boolean));
      plain(first.recap.why, key);
      let spot = first;
      hand.streets.forEach((street, i) => {
        const at = `${key} ${STREET[i]}`;
        assert.ok(spot, at);
        assert.equal(spot.key, key);
        assert.equal(spot.chain, true);
        assert.equal(spot.title, hand.title);
        assert.deepEqual(spot.board, board.slice(0, 3 + i), at);
        assert.deepEqual(spot.hero.cards, hero, at);
        assert.equal(spot.pot, course[i].pot, at);
        assert.equal(spot.villains || 1, course[i].villains, at);
        assert.deepEqual(spot.options.map((o) => o.id), ['check', 'bet']);
        if (street.rule) {
          assert.deepEqual(spot.correct, [street.rule], at);
          assert.ok(!spot.either && spot.terse, at);
          plain(spot.whyAll, at);
        } else {
          assert.deepEqual(spot.correct, ['bet', 'check'], at);
          assert.equal(spot.either, true, at);
          assert.match(spot.why, street.open ? /^No rule here\./ : new RegExp(`^The book leans to a ${street.lean}\\b`), at);
        }
        plain(spot.why, at);
        // Every card the words name is on the table, in the turned suit.
        for (const text of [spot.why, spot.whyAll || '']) {
          for (const [, r, s] of text.matchAll(/([2-9TJQKA])([♠♥♦♣])/g)) {
            const card = r + { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' }[s];
            assert.ok([...hero, ...spot.board].includes(card), `${at}: ${card} in "${text}"`);
          }
        }
        if (spot.mark) assert.ok(spot.mark.every((c) => [...hero, ...spot.board].includes(c)), at);
        const story = T.actionText(spot);
        // The street is named in the question, and the hand says which way it goes on.
        assert.equal(spot.question, i ? `The ${STREET[i]}. Bet or check?` : 'Bet or check?', at);
        assert.equal(spot.line, i < hand.streets.length - 1 ? C.lineOf(street) : undefined, at);
        if (i) {
          // For a player who tapped the other answer the street before is told as supposed.
          assert.match(spot.storyOther[0], C.lineOf(hand.streets[i - 1]) === 'bet' ? /^Say you bet and / : /^Say (you both|everyone) checked\.$/, at);
          assert.deepEqual(spot.storyOther.slice(1), spot.story.slice(1), at);
          assert.match(story, new RegExp(`^The ${STREET[i - 1]} (went|was) `), `${at}: ${story}`);
          assert.match(story, new RegExp(`Pot ${course[i].pot}\\.`), at);
        }
        assert.match(story, /checks?( again)?\.$/, `${at}: ${story}`);
        if (hand.read) assert.deepEqual(spot.read, D.READS[hand.read]);
        spot = spot.next;
      });
      assert.equal(spot, undefined, `${key}: nothing after the last street`);
    }
  }
});

test('Play the hand: the pot and the players follow the line the book takes', () => {
  for (const hand of D.HANDS) {
    const course = C.courseOf(hand);
    let pot = 4 + 4 * (hand.opponents || 1);
    let villains = hand.opponents || 1;
    hand.streets.forEach((street, i) => {
      assert.deepEqual([course[i].pot, course[i].villains], [pot, villains], `${hand.id} ${STREET[i]}`);
      if (C.lineOf(street) === 'bet') {
        pot += 2 * Math.round(0.75 * pot);
        villains = 1;
      }
    });
    assert.equal(course[0].went, null);
  }
  // A suit word turns with its cards.
  assert.equal(C.turnWords('The {5s}: three {spades}, one {club}.', { s: 'h', h: 's', d: 'c', c: 'd' }), 'The 5♥: three hearts, one diamond.');
});

test('Play the hand: a round deals every hand once before any comes again', () => {
  const round = newRound(D.HANDS.length);
  const seen = [];
  for (let i = 0; i < D.HANDS.length; i++) seen.push(C.nextHandSpot(round).key);
  assert.equal(new Set(seen).size, D.HANDS.length);
  const again = C.nextHandSpot(round);
  assert.ok(C.HAND_DECK.includes(again.key));
});

test('Play the hand: rounds of six meet every hand before any hand comes twice', () => {
  const met = new Set();
  for (let n = 0; n < D.HANDS.length / 6; n++) {
    const round = newRound(6);
    for (let i = 0; i < 6; i++) {
      const key = C.nextHandSpot(round).key;
      assert.ok(!met.has(key), `round ${n + 1}: ${key} came again before every hand was met`);
      met.add(key);
      record('cbet', 'hand', key, i % 2 === 0);
    }
  }
  assert.equal(met.size, D.HANDS.length);
});

// ---- What the words say about the board

const RANK_WORD = { ace: 14, king: 13, queen: 12, jack: 11, ten: 10, nine: 9, eight: 8, seven: 7, six: 6, five: 5, four: 4, three: 3, two: 2 };
const ALL_RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
/** The holdings that make a straight with this board: ranks that do it alone, and pairs of ranks ('12-10'). */
function straights(board) {
  const br = board.map(rank);
  const singles = ALL_RANKS.filter((r) => runTop([...br, r]) > 0);
  const pairs = [];
  for (const hi of ALL_RANKS) {
    for (const lo of ALL_RANKS) {
      if (lo < hi && !singles.includes(hi) && !singles.includes(lo) && runTop([...br, hi, lo]) > 0) pairs.push(`${hi}-${lo}`);
    }
  }
  return { singles, pairs };
}
const suited = (board, s) => suitCount(board, s);
const flushPossible = (board) => SUITS.some((s) => suited(board, s) >= 3);
const suitOf = (word) => word[0];
const NUMBER_WORD = { two: 2, three: 3, third: 3, four: 4, fourth: 4 };

/**
 * Every sentence a hand says about straights, flushes or what a card did is
 * one of these claims, and each is worked out from the cards. `m` is the
 * match; `x` is { hero, board, prev, card } for the street.
 */
const CLAIMS = [
  [/no flush is possible/i, (m, x) => !flushPossible(x.board)],
  [/(?:only (\w+)-(\w+) makes a straight|helps only (\w+)-(\w+))/i, (m, x) => {
    const [hi, lo] = [m[1] || m[3], m[2] || m[4]].map((w) => RANK_WORD[w.toLowerCase()]);
    const now = straights(x.board);
    return now.singles.length === 0 && now.pairs.join() === `${hi}-${lo}`;
  }],
  // A card that changed nothing: no straight and no flush is possible that was not before.
  [/(?:completes|changes) nothing|helps nobody|quiet river|nothing changed on the/i, (m, x) => {
    const [now, was] = [straights(x.board), straights(x.prev)];
    return now.pairs.every((p) => was.pairs.includes(p)) && now.singles.every((r) => was.singles.includes(r)) && (!flushPossible(x.board) || flushPossible(x.prev));
  }],
  [/nothing changed: /i, (m, x) => score([...x.hero, ...x.board])[0] === score([...x.hero, ...x.prev])[0]],
  [/no fourth \{(\w+?)s?\} came/i, (m, x) => suited(x.board, suitOf(m[1])) < 4],
  [/is no \{(\w+?)s?\}/i, (m, x) => x.card[1] !== suitOf(m[1])],
  [/(?<!no )\b(two|three|third|four|fourth) \{(\w+?)s?\}/i, (m, x) => suited(x.board, suitOf(m[2])) === NUMBER_WORD[m[1].toLowerCase()]],
  [/four to a straight on the board|with Q-J-T-9 out/i, (m, x) => straights(x.board).singles.length > 0 && straights(x.prev).singles.length === 0],
  [/any (\w+) (?:now beats you|makes a bigger straight)/i, (m, x) => {
    const r = ORDER[RANK_WORD[m[1]] - 2];
    const his = DECK.filter((c) => c[0] === r && !x.hero.includes(c) && !x.board.includes(c));
    return his.length > 0 && his.every((c) => beats(score([c, ...x.board]), score([...x.hero, ...x.board])));
  }],
  [/(\w+)-(\w+) now makes a straight/i, (m, x) => {
    const pair = `${RANK_WORD[m[1].toLowerCase()]}-${RANK_WORD[m[2].toLowerCase()]}`;
    return straights(x.board).pairs.includes(pair) && !straights(x.prev).pairs.includes(pair);
  }],
  [/a flush and a straight both got there/i, (m, x) => flushPossible(x.board) && !flushPossible(x.prev) && straights(x.board).pairs.some((p) => !straights(x.prev).pairs.includes(p))],
  [/a flush draw see the turn/i, (m, x) => SUITS.some((s) => suited(x.board, s) === 2)],
  [/makes your flush/i, (m, x) => score([...x.hero, ...x.board])[0] === 5 && score([...x.hero, ...x.prev])[0] < 5],
  [/best flush|the best one possible/i, (m, x) => score([...x.hero, ...x.board])[0] === 5 && beaten(x.hero, x.board) === 0],
  [/with the ace on top/i, (m, x) => SUITS.some((s) => x.hero.includes(`A${s}`) && suited([...x.hero, ...x.board], s) >= 5)],
  [/^(?:still )?a straight\b(?! draw)/i, (m, x) => score([...x.hero, ...x.board])[0] === 4],
  [/only an? (\w+) makes your straight/i, (m, x) => {
    const outs = new Set(DECK.filter((c) => !x.hero.includes(c) && !x.board.includes(c) && score([...x.hero, ...x.board, c])[0] === 4).map(rank));
    return outs.size === 1 && outs.has(RANK_WORD[m[1]]);
  }],
  [/an? (\w+) also gives a (\w+) a bigger straight/i, (m, x) => {
    const [out, his] = [m[1], m[2]].map((w) => ORDER[RANK_WORD[w] - 2]);
    const card = DECK.find((c) => c[0] === out && !x.hero.includes(c) && !x.board.includes(c));
    return beats(score([`${his}s`, card, ...x.board].filter((c, i, all) => all.indexOf(c) === i)), score([...x.hero, card, ...x.board]));
  }],
  [/open-ended straight draw with a backdoor flush draw/i, (m, x) => {
    const outs = DECK.filter((c) => !x.hero.includes(c) && !x.board.includes(c) && score([...x.hero, ...x.board, c])[0] === 4);
    return outs.length === 8 && SUITS.some((s) => suited(x.hero, s) === 2 && suited(x.board, s) === 1);
  }],
  [/flush draw too: (\d+) outs/i, (m, x) => SUITS.some((s) => suited([...x.hero, ...x.board], s) === 4) && outsOf(x.hero, x.board).length === Number(m[1])],
  [/a flush draw and one overcard: (\d+) outs/i, (m, x) => outsOf(x.hero, x.board).length === Number(m[1])],
  [/a draw that completes is a strong hand now/i, (m, x) => score([...x.hero, ...x.board])[0] >= 4 && score([...x.hero, ...x.prev])[0] < 4],
  [/no straight and no flush for you/i, (m, x) => score([...x.hero, ...x.board])[0] < 4],
];
const BOARD_WORDS = /straight|flush|got there|completes|quiet|helps|changes nothing|nothing changed/i;

test('Play the hand: what the words say about the board is true of the cards', () => {
  let checked = 0;
  for (const hand of D.HANDS) {
    hand.streets.forEach((street, i) => {
      const board = hand.board.slice(0, 3 + i);
      const x = { hero: hand.hero, board, prev: board.slice(0, -1), card: board[board.length - 1] };
      for (const text of [street.right, street.miss, street.say].filter(Boolean)) {
        for (const sentence of text.split(/(?<=\.)\s+/)) {
          const found = CLAIMS.map(([re, ok]) => [re, ok, sentence.match(re)]).filter((c) => c[2]);
          // A sentence about straights or flushes that no claim reads cannot be checked: word it as one that can.
          if (BOARD_WORDS.test(sentence)) assert.ok(found.length, `${hand.id} ${STREET[i]}: no check for "${sentence}"`);
          for (const [re, ok, m] of found) {
            assert.ok(ok(m, x), `${hand.id} ${STREET[i]}: "${sentence}" is not true of ${hand.hero.join(' ')} on ${board.join(' ')} (${re})`);
            checked += 1;
          }
        }
      }
    });
  }
  assert.ok(checked >= 40, `${checked} claims checked`);
  // The checks themselves: the three rivers that once said no straight was possible.
  assert.deepEqual(straights(['Ks', '9h', '5s', '2c', 'Jd']).pairs, ['12-10']);
  assert.deepEqual(straights(['Jd', 'Tc', '4h', '2s', '7d']).pairs, ['9-8']);
  assert.deepEqual(straights(['Ah', '8d', '3s', 'Tc', '6h']).pairs, ['9-7']);
  assert.deepEqual(straights(['Jc', 'Td', '9h', '2c', 'Qs']).singles, [8, 13]);
});

test('Play the hand: no street says what you did on the street before', () => {
  // After a lean the tap may have been either answer, and the hand goes on one way: the words must hold for both.
  for (const hand of D.HANDS) {
    hand.streets.forEach((street, i) => {
      for (const text of [street.right, street.miss, street.say].filter(Boolean)) {
        assert.doesNotMatch(text, /you have made it|was the slow play|\byou (bet|checked|did)\b|your (bet|check)\b|he did not bet/i, `${hand.id} ${STREET[i]}: ${text}`);
      }
    });
  }
});

// ---- Lessons

test('lessons: five, in the order of the path, each question with its right answer among the options', () => {
  assert.deepEqual(LESSONS.map((l) => l.id), ['c-plan', 'c-draws', 'c-crowd', 'c-streets', 'c-later']);
  assert.deepEqual(LESSONS.map((l) => l.steps.length), [5, 5, 4, 6, 6]);
  for (const lesson of LESSONS) {
    assert.equal(lesson.chapter, 'cbet');
    assert.ok(ALL_LESSONS.includes(lesson), lesson.id);
    assert.ok(lesson.steps.length >= 4 && lesson.steps.length <= 6, `${lesson.id}: ${lesson.steps.length} steps`);
    assert.ok(lesson.steps.filter((s) => s.ask).length >= lesson.steps.length - 2, `${lesson.id}: most steps end in a question`);
    lesson.steps.forEach((step, i) => {
      const at = `${lesson.id} step ${i + 1}`;
      if (step.ask) {
        const ids = step.ask.options.map((o) => o.id);
        assert.ok(ids.includes(step.ask.correct), at);
        assert.equal(new Set(ids).size, ids.length, at);
        assert.ok(ids.length >= 2 && ids.length <= 3, at);
        // The right answer carries no "why not"; every wrong one does.
        for (const o of step.ask.options) assert.equal(!!o.why, o.id !== step.ask.correct, `${at}: ${o.id}`);
        plain(step.ask.why, at);
        if (ids.join() === 'check,bet') assert.deepEqual(step.ask.options.map((o) => o.label), ['Check', 'Bet'], at);
      }
      for (const spot of [step.spot, step.after].filter(Boolean)) {
        const cards = [...spot.hero.cards, ...spot.board];
        assert.equal(new Set(cards).size, cards.length, at);
        assert.ok(cards.every((c) => DECK.includes(c)), at);
        assert.ok(T.actionText(spot).length > 0, at);
        if (spot.mark) assert.ok(spot.mark.every((c) => cards.includes(c)), at);
        // Every card the step names is on its table.
        for (const [, r, s] of `${step.text} ${step.ask ? step.ask.why : ''}`.matchAll(/([2-9TJQKA])([♠♥♦♣])/g)) {
          const card = r + { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' }[s];
          assert.ok(cards.includes(card) || (step.after && step.after.board.includes(card)), `${at}: ${card}`);
        }
      }
    });
  }
});

test('lessons: a bet-or-check question is asked only where the plan allows a mark', () => {
  for (const lesson of LESSONS) {
    lesson.steps.forEach((step, i) => {
      if (!step.ask || step.ask.fact || step.ask.options.map((o) => o.id).join() !== 'check,bet') return;
      const at = `${lesson.id} step ${i + 1}`;
      // With no table the question is about a kind of hand, and says "mostly".
      if (!step.spot) return assert.match(step.ask.q, /mostly/, at);
      const { hero, board } = step.spot;
      const k = C.kindOn(hero.cards, board);
      assert.ok(k, at);
      const many = (step.spot.villains || 1) > 1;
      if (board.length === 3) {
        const d = k.kind === 'draw' ? C.drawKind(hero.cards, board).strength : null;
        const expect = { strong: 'bet', weak: 'check', medium: 'check', draw: d === 'strong' ? 'bet' : 'check' }[k.kind];
        assert.equal(step.ask.correct, expect, at);
        if (k.kind === 'strong') assert.ok(!C.monster(hero.cards, board), at);
        // A medium hand against one player is "mostly": the question says so.
        if (k.kind === 'medium' && !many) assert.match(step.ask.q, /mostly/, at);
        if (k.kind === 'draw') assert.ok(d === 'strong' || d === 'weak', `${at}: a draw in between is not asked`);
      } else {
        const before = C.kindOn(hero.cards, board.slice(0, -1));
        const ok = (k.kind === 'strong' && before.kind === 'strong' && step.ask.correct === 'bet')
          || (k.kind === 'medium' && before.kind === 'strong' && step.ask.correct === 'check')
          || (board.length === 5 && k.kind === 'weak' && before.kind === 'draw' && step.ask.correct === 'check');
        assert.ok(ok, `${at}: ${before.kind} then ${k.kind}, asked as ${step.ask.correct}`);
      }
    });
  }
});

// ---- Quick facts

test('quick facts: short, one right answer and three wrong, and nothing a drill asks', () => {
  assert.deepEqual(D.FACTS.map((f) => f.id), ['barrel', 'delayed', 'slowplay', 'potcontrol', 'strongdraw']);
  for (const f of D.FACTS) {
    assert.equal(f.wrong.length, 3, f.id);
    assert.equal(new Set([f.a, ...f.wrong]).size, 4, f.id);
    assert.match(f.q, /\?$/, f.id);
    plain(f.why, f.id);
    assert.ok(words(f.why) <= 26, f.id);
    for (const text of [f.a, ...f.wrong]) assert.ok(words(text) <= 10, `${f.id}: ${text}`);
  }
});

// ---- Wiring

test('the chapter is on the map, after post-flop basics, with its own line', () => {
  const chapter = CHAPTERS.find((c) => c.id === 'cbet');
  assert.ok(chapter);
  assert.equal(chapter.title, 'Continuation betting');
  assert.equal(CHAPTERS.findIndex((c) => c.id === 'cbet'), CHAPTERS.findIndex((c) => c.id === 'flop') + 1);
  assert.deepEqual(PATH.at(-1).chapters, ['flop', 'cbet']);
  assert.equal(CHAPTER_LINE.cbet, 'You raised before the flop. Do you bet again?');
  const path = pathOf(chapter);
  assert.deepEqual(path.map((s) => (s.kind === 'drill' ? s.route : s.lesson.id)), ['c-plan', 'c-draws', 'c-crowd', 'c-bet', 'c-streets', 'c-later', 'c-hand']);
  assert.deepEqual(chapter.parts.map((p) => p.title), ['On the flop', 'The turn and the river']);
  assert.equal(chapter.parts.reduce((n, p) => n + p.steps, 0), path.length);
  // At every count the parts are recounted to the steps on the path there (js/players.js).
  for (const n of [2, 3, 4, 5, 6]) assert.equal(partsOf(chapter, n).reduce((sum, p) => sum + p.steps, 0), pathOf(chapter, n).length, `${n} players`);
  assert.deepEqual(chapter.drills.map((d) => d.route), ['c-bet', 'c-hand', 'facts-cbet']);
  assert.deepEqual(chapter.drills.slice(0, 2).map((d) => d.log), ['cbet/bet', 'cbet/hand']);
});

test('both drills and the facts feed today\'s practice under stable ids', () => {
  assert.deepEqual(C.BUCKETS, ['bet', 'hand']);
  for (const [route, bucket] of [['c-bet', 'bet'], ['c-hand', 'hand']]) {
    const source = sourceFor(route);
    assert.ok(source, route);
    assert.equal(C.logFor(bucket), `cbet/${bucket}`);
    for (const key of C.keysFor(bucket)) {
      const spot = C.spotAt(key);
      assert.equal(spot.key, key);
      assert.equal(spot.topic, 'cbet');
      assert.equal(spot.bucket, bucket);
      assert.ok(C.labelOf(bucket, key), key);
    }
    for (const item of C.itemsOf(bucket)) plain(item.why, item.key);
  }
  assert.ok(sourceFor('facts-cbet'));
  // A hand is several decisions long: one session of today's practice holds four at most.
  assert.equal(sourceFor('c-hand').most, 4);
  assert.equal(sourceFor('c-bet').most, undefined);
  assert.equal(C.spotAt('nothing'), null);
  // The ids are kept with the player's history: they must not change.
  assert.deepEqual(C.BET_DECK, ['strong:one', 'strong:crowd', 'strong:station', 'draw:nutflush', 'draw:combo', 'weak:one', 'weak:crowd', 'weak:station', 'medium:crowd', 'draw:gutshot', 'draw:lowflush']);
  assert.deepEqual(D.HANDS.map((x) => x.id), ['set', 'toptwo', 'run-straight', 'run-set', 'run-twopair', 'turn-ace', 'kicker', 'backdoor', 'nutflush', 'monster-set', 'monster-boat', 'medium-crowd', 'bluff-late', 'weak-improves', 'crowd-toppair', 'crowd-twopair', 'crowd-draw', 'lowend']);
});

test('the app has the routes, and the service worker keeps every file of the chapter', () => {
  const app = read('js/app.js');
  for (const route of ['c-bet', 'c-hand', 'c-missed', 'c-progress']) assert.match(app, new RegExp(`'${route}':`), route);
  const sw = read('sw.js');
  for (const file of ['js/cbet.js', 'js/cbet/pages.js', 'js/data/cbet.js', 'js/data/lessons/cbet.js']) assert.ok(sw.includes(`'./${file}'`) || sw.includes(`'${file}'`) || sw.includes(`"./${file}"`), file);
  assert.match(read('js/store.js'), /cbet: \['bet', 'hand', 'facts', 'time'\]/);
});

// ---- The table with several opponents

test('the table: several opponents are told as such, and one opponent as before', () => {
  const base = { board: ['Kh', '8d', '2c'], hero: { cards: ['As', 'Kd'] }, pot: 12, acts: { you: 'raised', him: 'called' }, checked: true };
  assert.match(T.actionText({ ...base, villains: 2 }), /They both check\.$/);
  assert.match(T.actionText({ ...base, villains: 3 }), /All three check\.$/);
  assert.match(T.actionText(base), /He checks\.$/);
  assert.match(T.actionText({ ...base, villains: 1 }), /He checks\.$/);
});
