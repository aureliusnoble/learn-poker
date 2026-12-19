// The advisor for a full game (js/game/advisor.js) and the winning hand's
// five cards (js/game/winning.js).
//
// The matching test is the one that matters: for every chapter before the
// flop, a large sample of the drill's own spots is set up at a real table
// (the game's engine, js/game/hand.js), played up to the hero's turn, and
// read back through the translator. What advise() then says must be what it
// says of the drill's spot: the play, every accepted play, the size, the item.
// And no play the drill accepts may ever be judged a mistake.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };

const store = await import('../js/store.js');
const { readSpot, SEATS_BY_COUNT } = await import('../js/table.js');
const { advise, asHand, WRITTEN, plainPlay } = await import('../js/advise.js');
const deal = await import('../js/deal.js');
const coldcall = await import('../js/coldcall/model.js');
const limp = await import('../js/limp/model.js');
const squeeze = await import('../js/squeeze/model.js');
const blinds = await import('../js/blinds/model.js');
const { Hand, makeTable, HERO, replay } = await import('../js/game/hand.js');
const { newView, apply } = await import('../js/game/view.js');
const { loadData, createGame } = await import('../js/game/session.js');
const adv = await import('../js/game/advisor.js');
const { bestFive, winningCards } = await import('../js/game/winning.js');
const saved = await import('../js/game/saved.js');
const { gameToFile } = await import('../js/game/tablepage.js');
const { recordDecision, wordsOf, countsLine, countsRest, accuracyText, contextNote, THREE_ANSWERS } = await import('../js/game/advisorview.js');
const { stepRaise } = await import('../js/game/results.js');
const today = await import('../js/today.js');

const RANKS = '23456789TJQKA';
const number = (text) => RANKS.indexOf(text[0]) * 4 + 'cdhs'.indexOf(text[1]);
const sorted = (list) => [...list].sort();
const sizeOf = (size) => (size ? size.options.find((o) => o.id === size.correct).label : null);
const tableOf = ({ players, hero, action, reads, notes, stacks, stats, sizeBase }) => {
  const t = { players: players || 6, hero, action: action || [] };
  for (const [k, v] of Object.entries({ reads, notes, stacks, stats, sizeBase })) if (v) t[k] = v;
  return t;
};

// ---- The winning hand's five cards

test('which five: the best five of seven, in the order given', () => {
  // a pair in the hand with one board pair: two pair and the best kicker left
  assert.deepEqual(sorted(bestFive(['Ks', 'Kd'], ['7c', '7d', '2h', '9s', 'Qc']).five), sorted(['Ks', 'Kd', '7c', '7d', 'Qc']));
  // a flush takes the five highest of the suit, the hand's low heart is left out
  assert.deepEqual(sorted(bestFive(['Ah', '3h'], ['Kh', 'Qh', '9h', '5h', '2c']).five), sorted(['Ah', 'Kh', 'Qh', '9h', '5h']));
  // a full house: three of the hand's rank with the board pair
  assert.deepEqual(sorted(bestFive(['8s', '8d'], ['8c', 'Jd', 'Jh', '2s', 'Ac']).five), sorted(['8s', '8d', '8c', 'Jd', 'Jh']));
  assert.equal(bestFive(['8s', '8d'], ['8c', 'Jd']), null);
});

test('which five: kickers', () => {
  // one pair: the pair and the three highest other cards, so the king plays and the four does not
  assert.deepEqual(sorted(bestFive(['As', 'Kd'], ['Ac', '9d', '7h', '4s', '2c']).five), sorted(['As', 'Ac', 'Kd', '9d', '7h']));
  // the queen kicker loses to it, and its five say why
  assert.deepEqual(sorted(bestFive(['Ah', 'Qd'], ['Ac', '9d', '7h', '4s', '2c']).five), sorted(['Ah', 'Ac', 'Qd', '9d', '7h']));
  assert.ok(bestFive(['As', 'Kd'], ['Ac', '9d', '7h', '4s', '2c']).score > bestFive(['Ah', 'Qd'], ['Ac', '9d', '7h', '4s', '2c']).score);
  // a kicker too low to play: the board's cards are the kickers, only the ace of the hand is ringed
  assert.deepEqual(sorted(bestFive(['As', '3d'], ['Ac', 'Kd', 'Qh', 'Js', '2c']).five), sorted(['As', 'Ac', 'Kd', 'Qh', 'Js']));
  // four of a kind on the board: the hand's ace is the kicker
  assert.deepEqual(sorted(bestFive(['As', '3d'], ['9c', '9d', '9h', '9s', 'Kc']).five), sorted(['9c', '9d', '9h', '9s', 'As']));
});

test('which five: wheel straights', () => {
  // ace to five: the ace plays low, the king does not
  assert.deepEqual(sorted(bestFive(['As', 'Kd'], ['2c', '3d', '4h', '5s', '9c']).five), sorted(['As', '2c', '3d', '4h', '5s']));
  // a six makes the higher straight, and then the ace is out
  assert.deepEqual(sorted(bestFive(['As', '6d'], ['2c', '3d', '4h', '5s', '9c']).five), sorted(['6d', '2c', '3d', '4h', '5s']));
  // a wheel in one suit is a straight flush, ahead of the ace-high flush
  assert.deepEqual(sorted(bestFive(['Ah', '9h'], ['2h', '3h', '4h', '5h', 'Kc']).five), sorted(['Ah', '2h', '3h', '4h', '5h']));
});

test('which five: when the board plays, the board is the five', () => {
  const board = ['Ts', 'Js', 'Qs', 'Ks', 'As'];
  assert.deepEqual(bestFive(['2c', '2d'], board).five, board);
  // a card in the hand equal to one on the board: the board's card is the one ringed
  const straight = ['5c', '6d', '7h', '8s', '9c'];
  assert.deepEqual(bestFive(['9d', '2s'], straight).five, straight);
  // board pair of aces with king, queen, jack: a hand of low cards plays the board
  const high = ['Ac', 'Ad', 'Kh', 'Qs', 'Jc'];
  assert.deepEqual(bestFive(['3d', '2s'], high).five, high);
});

// A hand with chosen cards at a real table, played by `script`, as the view the page draws.
function dealtView({ players, want, script, sb = 10, bb = 20, button = 0 }) {
  const info = { hand: 1, level: 0, sb, bb, unit: 5, blindsUp: false };
  const run = (deck) => {
    const hand = new Hand({ table: makeTable({ sb, bb, players, button }), deck, info, showCards: false });
    while (!hand.over) script(hand, hand.ids[hand.actor]);
    return hand;
  };
  const probe = run(Array.from({ length: 52 }, (_, k) => k));
  const deck = new Array(52).fill(null);
  probe.ids.forEach((id, i) => probe.holes[i].forEach((place, k) => { deck[place] = number(want[id][k]); }));
  probe.tr.board.forEach((place, k) => { deck[place] = number(want.board[k]); });
  const used = new Set(deck.filter((c) => c !== null));
  const rest = Array.from({ length: 52 }, (_, k) => k).filter((c) => !used.has(c));
  const hand = run(deck.map((c) => (c === null ? rest.shift() : c)));
  const view = newView();
  const events = hand.take();
  for (const e of events) apply(view, e);
  return { view, events, record: hand.record };
}
const checkDown = (hand) => { hand.play({ type: hand.legal().actions.find((x) => x.type === 'check' || x.type === 'call').type }); };
const three = (a = 1000, b = 1000, c = 1000) => [{ id: 'a', seat: 0, stack: a }, { id: 'b', seat: 1, stack: b }, { id: HERO, seat: 2, stack: c }];

test('at a showdown the winner\'s five are ringed: hole cards and board together', () => {
  const { view } = dealtView({ players: three(), want: { a: ['As', 'Kd'], b: ['Ah', 'Qd'], [HERO]: ['7c', '2d'], board: ['Ac', '9d', '7h', '4s', '3c'] }, script: checkDown });
  assert.ok(view.result);
  assert.deepEqual(sorted(winningCards(view)), sorted(['As', 'Kd', 'Ac', '9d', '7h']));
});

test('a split pot rings every winner\'s five; the board playing rings the board alone', () => {
  // the same pair of aces with the same kicker: both aces and both kings are ringed, with the board's three
  const split = dealtView({ players: three(), want: { a: ['As', 'Kd'], b: ['Ah', 'Kc'], [HERO]: ['7c', '2d'], board: ['Ac', '9d', '8h', '4s', '3c'] }, script: checkDown });
  const main = split.view.result.pots.find((p) => p.winners.length);
  assert.equal(main.winners.length, 2);
  assert.deepEqual(sorted(winningCards(split.view)), sorted(['As', 'Kd', 'Ah', 'Kc', 'Ac', '9d', '8h']));
  // a straight on the board that nobody beats: three winners, five cards ringed, none of them in a hand
  const board = ['5c', '6d', '7h', '8s', '9c'];
  const plays = dealtView({ players: three(), want: { a: ['As', 'Kd'], b: ['Ah', 'Kc'], [HERO]: ['2c', '2d'], board }, script: checkDown });
  assert.equal(plays.view.result.pots.find((p) => p.winners.length).winners.length, 3);
  assert.deepEqual(sorted(winningCards(plays.view)), sorted(board));
});

test('with side pots the main pot\'s winner is ringed', () => {
  // a is all-in for 100 with aces; b and the hero play on, and b's kings take the side pot
  const script = (hand, id) => {
    const legal = hand.legal();
    const sized = legal.actions.find((x) => x.type === 'bet' || x.type === 'raise');
    if (id === 'a' && sized) hand.play({ type: sized.type, amount: sized.max });
    else checkDown(hand);
  };
  const { view } = dealtView({ players: three(100, 1000, 1000), want: { a: ['As', 'Ah'], b: ['Ks', 'Kh'], [HERO]: ['Qs', 'Qh'], board: ['2c', '7d', '9h', 'Js', '3d'] }, script });
  assert.ok(view.result.pots.length >= 1);
  assert.deepEqual(sorted(winningCards(view)), sorted(['As', 'Ah', '9h', 'Js', '7d']));
});

test('no showdown, nothing ringed', () => {
  const fold = (hand, id) => {
    const legal = hand.legal();
    if (id !== 'a' && legal.actions.some((x) => x.type === 'fold')) hand.play({ type: 'fold' });
    else checkDown(hand);
  };
  const { view } = dealtView({ players: three(), want: { a: ['As', 'Kd'], b: ['Ah', 'Qd'], [HERO]: ['7c', '2d'], board: ['Ac', '9d', '7h', '4s', '3c'] }, script: fold });
  assert.ok(view.result);
  assert.deepEqual(winningCards(view), []);
  assert.deepEqual(winningCards(newView()), []);
  assert.deepEqual(winningCards(null), []);
});

// ---- The translator and the judge, by hand

const state = (over = {}) => ({
  n: 6, bb: 20, hand: 'AKs', hero: 'CO',
  seats: { a: 'SB', b: 'BB', c: 'UTG', d: 'MP', [HERO]: 'CO', f: 'BTN' },
  stacks: { a: 2000, b: 2000, c: 2000, d: 2000, [HERO]: 2000, f: 2000 },
  acts: [], allIn: false, ...over,
});
const F = (id) => ({ id, kind: 'fold', to: 0 });
const C = (id, to = 20) => ({ id, kind: 'call', to });
const R = (id, to) => ({ id, kind: 'raise', to });

test('the seats of a short table: two and three players sit at the end of a four-handed one', () => {
  assert.deepEqual(adv.seatNames(6), { players: 6, names: ['SB', 'BB', 'UTG', 'MP', 'CO', 'BTN'] });
  assert.deepEqual(adv.seatNames(5), { players: 5, names: ['SB', 'BB', ...SEATS_BY_COUNT[5].slice(0, 3)] });
  assert.deepEqual(adv.seatNames(4), { players: 4, names: ['SB', 'BB', 'CO', 'BTN'] });
  assert.deepEqual(adv.seatNames(3), { players: 4, names: ['SB', 'BB', 'BTN'] });
  assert.deepEqual(adv.seatNames(2), { players: 4, names: ['BB', 'SB'] });
  assert.equal(adv.handCode(['Kc', 'Th']), 'KTo');
  assert.equal(adv.handCode(['2s', 'As']), 'A2s');
  assert.equal(adv.handCode(['7d', '7s']), '77');
});

test('the translator names each table the lessons cover, with the spot the drills use', () => {
  const open = adv.translate(state({ acts: [F('c'), F('d')] }));
  assert.equal(open.situation, 'unopened');
  assert.deepEqual(open.spot, { players: 6, hero: { seat: 'CO', hand: 'AKs' }, action: [] });
  assert.equal(open.note, null);
  const limped = adv.translate(state({ acts: [C('c'), F('d')] }));
  assert.equal(limped.situation, 'limped');
  assert.deepEqual(limped.spot.action, [['UTG', 'limp']]);
  const raised = adv.translate(state({ acts: [R('c', 60), F('d')] }));
  assert.equal(raised.situation, 'raised');
  assert.deepEqual(raised.spot.action, [['UTG', 'raise', 3]]);
  const squeeze_ = adv.translate(state({ acts: [R('c', 40), C('d', 40)] }));
  assert.equal(squeeze_.situation, 'raise and callers');
  assert.deepEqual(squeeze_.spot.action, [['UTG', 'raise', 2], ['MP', 'call']]);
  assert.equal(squeeze_.spot.sizeBase, 3, 'a squeeze over a min-raise is sized from a normal raise');
  const three_ = adv.translate(state({ acts: [F('c'), F('d'), R(HERO, 60), R('f', 180), F('a'), F('b')] }));
  assert.equal(three_.situation, 'facing a 3-bet');
  assert.deepEqual(three_.spot.action, [['CO', 'raise', 3], ['BTN', 'raise', 9]]);
  const four = adv.translate(state({ acts: [R('c', 60), F('d'), R(HERO, 180), F('f'), F('a'), F('b'), R('c', 420)] }));
  assert.equal(four.situation, 'facing a 4-bet');
  assert.deepEqual(four.spot.action, [['UTG', 'raise', 3], ['CO', 'raise', 9], ['UTG', 'raise', 21]]);
});

test('the translator passes stacks on only when a stack is not 100bb, in big blinds as the hand began', () => {
  assert.equal(adv.translate(state()).spot.stacks, undefined);
  const deep = adv.translate(state({ stacks: { a: 2000, b: 2000, c: 1500, d: 2000, [HERO]: 3000, f: 2000 }, acts: [R('c', 60), F('d')] }));
  assert.equal(deep.spot.hero.stack, 150);
  assert.deepEqual(deep.spot.stacks, { SB: 100, BB: 100, UTG: 75, MP: 100, BTN: 100 });
  assert.equal(deep.effective, 75, 'against a raise the hero can win what the raiser has: the lessons\' effective stack');
  const unopened = adv.translate(state({ stacks: { a: 2000, b: 2000, c: 1500, d: 2000, [HERO]: 3000, f: 2000 }, acts: [F('c'), F('d')] }));
  assert.equal(unopened.effective, 100, 'with no raise, what the biggest stack still in covers');
});

test('tables the lessons do not cover are no rule yet, each with its reason', () => {
  const none = (s) => { const t = adv.translate(s); assert.equal(t.spot, null); return t.none; };
  assert.equal(none(state({ allIn: true })), 'allin');
  assert.equal(none(state({ acts: [C('c'), R('d', 80)] })), 'limpraise');
  assert.equal(none(state({ acts: [R('c', 60), R('d', 180)] })), '3betpot');
  assert.equal(none(state({ acts: [R('c', 120), F('d')] })), 'bigraise');
  assert.equal(none(state({ acts: [R('c', 120), C('d', 120)] })), 'bigraise');
  assert.equal(adv.translate(state({ acts: [R('c', 100), F('d')] })).none, null, 'five big blinds is still a raise the charts know');
  // the hero in the big blind, the small blind completes
  const bbHero = { seats: { a: 'SB', [HERO]: 'BB', c: 'UTG', d: 'MP', e: 'CO', f: 'BTN' }, stacks: { a: 2000, [HERO]: 2000, c: 2000, d: 2000, e: 2000, f: 2000 }, hero: 'BB' };
  assert.equal(none(state({ ...bbHero, acts: [F('c'), F('d'), F('e'), F('f'), C('a')] })), 'sblimp');
  // a second move the lessons do not follow: the hero limped and is raised
  assert.equal(none(state({ acts: [F('c'), F('d'), C(HERO), R('f', 80), F('a'), F('b')] })), 'again');
  // the hero called a raise and is squeezed
  assert.equal(none(state({ acts: [R('c', 60), F('d'), C(HERO, 60), R('f', 240), F('a'), F('b'), C('c', 240)] })), 'again');
  // the hero opened, was called and then re-raised: not the heads-up 3-bet of the lessons
  assert.equal(none(state({ acts: [F('c'), F('d'), R(HERO, 60), C('f', 60), R('a', 240), F('b')] })), 'again');
});

test('short stacks: under 20bb no rule, under 50bb a note; three players no note of their own', () => {
  const stacks = (hero, rest) => ({ a: rest, b: rest, c: rest, d: rest, [HERO]: hero, f: rest });
  assert.equal(adv.SHORT_NO_RULE_BB, 20);
  assert.equal(adv.SHORT_NOTE_BB, 50);
  assert.equal(adv.translate(state({ stacks: stacks(380, 2000) })).none, 'short');
  assert.equal(adv.translate(state({ stacks: stacks(2000, 390) })).none, 'short', 'every other stack is short: that is all the hero can win');
  const twenty = adv.translate(state({ stacks: stacks(400, 2000) }));
  assert.equal(twenty.none, null);
  assert.deepEqual(twenty.note, { short: 20 });
  assert.equal(adv.translate(state({ stacks: stacks(1000, 2000) })).note, null, '50bb is judged without a note');
  assert.deepEqual(adv.translate(state({ stacks: stacks(980, 2000) })).note, { short: 49 });
  // a folded short stack no longer counts
  const mixed = { a: 2000, b: 2000, c: 100, d: 2000, [HERO]: 2000, f: 2000 };
  assert.equal(adv.translate(state({ stacks: mixed, acts: [F('c'), F('d')] })).effective, 100);
  const heads = adv.translate({ n: 2, bb: 20, hand: 'A5s', hero: 'SB', seats: { a: 'BB', [HERO]: 'SB' }, stacks: { a: 2000, [HERO]: 2000 }, acts: [], allIn: false });
  assert.equal(heads.spot, null, 'two players: every seat\'s rule rests on position at a fuller table');
  assert.equal(heads.none, 'two');
  const threeUp = adv.translate({ n: 3, bb: 20, hand: 'A5s', hero: 'BTN', seats: { a: 'SB', b: 'BB', [HERO]: 'BTN' }, stacks: { a: 1500, b: 1500, [HERO]: 600 }, acts: [], allIn: false });
  // Three players are judged like four to six (owner's decision): only the short stack makes a note.
  assert.deepEqual(threeUp.note, { short: 30 });
  assert.equal(contextNote(threeUp.note), 'The charts are made for 100bb stacks. Here: 30bb to win or lose. Take this as a guide.');
  assert.doesNotMatch(contextNote(twenty.note), /players/, 'the note names stacks only, at every table size');
  const threeDeep = adv.translate({ n: 3, bb: 20, hand: 'A5s', hero: 'BTN', seats: { a: 'SB', b: 'BB', [HERO]: 'BTN' }, stacks: { a: 2000, b: 2000, [HERO]: 2000 }, acts: [], allIn: false });
  assert.equal(threeDeep.note, null);
  assert.equal(contextNote(null), null);
});

test('the judge: four verdicts', () => {
  const open = { players: 6, hero: { seat: 'CO', hand: 'AKs' }, action: [] };
  const a = advise(open);
  assert.deepEqual(a.plays, ['raise']);
  const j = (move, advice = a, spot = open) => adv.judge(advice, spot, { max: 100, ...move });
  assert.equal(j({ type: 'raise', to: 3 }).verdict, 'correct');
  assert.deepEqual([j({ type: 'fold' }).verdict, j({ type: 'fold' }).kind], ['mistake', 'play']);
  assert.deepEqual([j({ type: 'call' }).verdict, j({ type: 'call' }).play], ['mistake', 'limp']);
  // the right play at the wrong size is a mistake of its own kind
  const big = j({ type: 'raise', to: 5 });
  assert.deepEqual([big.verdict, big.kind, big.sizeOk], ['mistake', 'size', false]);
  // no advice, no rule
  assert.equal(adv.judge(null, null, { type: 'fold' }).verdict, 'none');
  // a fold that is the book's fold
  const junk = { players: 6, hero: { seat: 'UTG', hand: '72o' }, action: [] };
  assert.equal(adv.judge(advise(junk), junk, { type: 'fold', max: 100 }).verdict, 'correct');
  assert.equal(adv.judge(advise(junk), junk, { type: 'raise', to: 3, max: 100 }).verdict, 'mistake');
  // two plays accepted: either
  let both = null;
  for (let i = 0; i < 4000 && !both; i++) {
    const s = tableOf(coldcall.nextCallSpot(() => 'ALL', { sim: true })({ recent: [], i: 0 }));
    if (!s.reads && !s.notes && !s.stats && advise(s).plays.length === 2) both = s;
  }
  if (both) {
    const two = advise(both);
    for (const play of two.plays) {
      const move = play === 'raise' ? { type: 'raise', to: adv.bookSize(two, both).lo } : { type: play === 'limp' ? 'call' : play };
      assert.equal(adv.judge(two, both, { max: 100, ...move }).verdict, 'either');
    }
  }
});

test('a raise\'s size: exact to the control\'s half big blind, and all-in when the stack cannot do better', () => {
  const one = { lo: 3, hi: 3 };
  assert.ok(adv.sizeIsBook(3, one));
  assert.ok(adv.sizeIsBook(3.2, one) && adv.sizeIsBook(2.8, one), 'a chip or two off the half big blind');
  for (const off of [2, 2.5, 3.5, 4]) assert.ok(!adv.sizeIsBook(off, one), `${off}bb is not 3bb`);
  // 10.5bb can be made exactly, so the whole big blinds either side are wrong sizes
  const half = { lo: 10.5, hi: 10.5 };
  assert.ok(adv.sizeIsBook(10.5, half));
  assert.ok(!adv.sizeIsBook(10, half) && !adv.sizeIsBook(11, half));
  // a range (the 4-bet)
  const range = { lo: 19.8, hi: 22.5 };
  assert.ok(adv.sizeIsBook(20, range) && adv.sizeIsBook(22, range) && adv.sizeIsBook(22.5, range));
  assert.ok(!adv.sizeIsBook(19.5, range) && !adv.sizeIsBook(23, range));
  // the book's size is more than the hero has: all-in is the size, and nothing less
  assert.ok(adv.sizeIsBook(8, { lo: 10.5, hi: 10.5 }, 8));
  assert.ok(!adv.sizeIsBook(7, { lo: 10.5, hi: 10.5 }, 8));
  // the book's size would leave under 2bb behind: all-in is not a wrong size
  assert.ok(adv.sizeIsBook(21, { lo: 19.5, hi: 19.5 }, 21));
  assert.ok(!adv.sizeIsBook(22, { lo: 19.5, hi: 19.5 }, 22), 'with 2.5bb left behind it is');
  // an odd big blind: half of it is not a whole chip, so the control rounds and the judge follows
  assert.ok(adv.sizeIsBook(43 / 5, { lo: 8.5, hi: 8.5 }, Infinity, 5));
  assert.ok(adv.sizeIsBook(9, { lo: 8.5, hi: 8.5 }, Infinity, 1), 'a big blind of one chip: the nearest chip');
  assert.ok(!adv.sizeIsBook(10, { lo: 8.5, hi: 8.5 }, Infinity, 1));
  // the sizes the chapters teach, read from the advice
  const open = { players: 6, hero: { seat: 'CO', hand: 'AKs' }, action: [] };
  assert.deepEqual(adv.bookSize(advise(open), open), { lo: 3, hi: 3, text: '3bb' });
  assert.equal(adv.bookSize(advise({ players: 6, hero: { seat: 'UTG', hand: '72o' }, action: [] }), open), null);
});

// ---- The matching test: the drills' spots at a real table

// The seats in the order they act before the flop, written out here: the test does not ask the advisor.
const ORDER = {
  6: ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'], 5: ['MP', 'CO', 'BTN', 'SB', 'BB'], 4: ['CO', 'BTN', 'SB', 'BB'],
  3: ['BTN', 'SB', 'BB'], 2: ['SB', 'BB'],
};
/** A first deal with plain names, to learn from the engine itself who sits where: { probe, seatOf: { id: seat } }. */
function engineSeats(n, bb) {
  const info = { hand: 1, level: 0, sb: bb / 2, bb, unit: 5, blindsUp: false };
  const plain = Array.from({ length: n }, (_, k) => ({ id: `p${k}`, seat: k, stack: 100 * bb }));
  const probe = new Hand({ table: makeTable({ sb: bb / 2, bb, players: plain, button: 0 }), deck: Array.from({ length: 52 }, (_, k) => k), info });
  const posts = probe.take().filter((e) => e.type === 'post');
  const seatOf = {};
  // everyone just calls: the order they are asked in is the order of the seats
  for (let k = 0; k < n; k++) {
    const id = probe.ids[probe.actor];
    assert.ok(!(id in seatOf));
    seatOf[id] = ORDER[n][k];
    probe.play({ type: probe.legal().actions.some((x) => x.type === 'call') ? 'call' : 'check' });
  }
  // and the players who posted the blinds are the ones in the blinds
  for (const e of posts) assert.equal(seatOf[e.id], e.blind === 'sb' ? 'SB' : 'BB');
  return { probe, plain, seatOf, info };
}

/**
 * Sets a drill's spot up at a real table and plays it to the hero's turn.
 * Returns { hand, events, extra }: the engine's hand waiting for the hero,
 * every event so far, and what the drill knows about the players. `n` is the
 * number of players at the real table, when it is not the spot's (three
 * players are given the charts of a four-handed table).
 */
function seatSpot(spot, BB = 20, n = null) {
  const t = tableOf(spot);
  n = n || t.players;
  const { probe, plain, seatOf: seatOfPlain, info } = engineSeats(n, BB);
  const chipsOf = (seat) => Math.round(((seat === t.hero.seat ? t.hero.stack : (t.stacks || {})[seat]) ?? 100) * BB);
  const players = plain.map((p) => ({ id: seatOfPlain[p.id] === t.hero.seat ? HERO : `at${seatOfPlain[p.id]}`, seat: p.seat, stack: chipsOf(seatOfPlain[p.id]) }));
  // the hero's two cards: the places in the deck that went to that seat
  const heroAt = probe.ids.findIndex((id) => seatOfPlain[id] === t.hero.seat);
  const code = t.hero.hand;
  const cards = code.length === 2 ? [`${code[0]}s`, `${code[1]}h`] : code[2] === 's' ? [`${code[0]}s`, `${code[1]}s`] : [`${code[0]}s`, `${code[1]}d`];
  const deck = Array.from({ length: 52 }, (_, k) => k);
  cards.forEach((card, k) => {
    const place = probe.holes[heroAt][k];
    const from = deck.indexOf(number(card));
    [deck[place], deck[from]] = [deck[from], deck[place]];
  });
  const hand = new Hand({ table: makeTable({ sb: BB / 2, bb: BB, players, button: 0 }), deck, info });
  const events = [...hand.take()];
  const pending = [...t.action];
  const seatOf = (id) => (id === HERO ? t.hero.seat : id.slice(2));
  for (let guard = 0; guard < 40 && !hand.over; guard++) {
    const id = hand.ids[hand.actor];
    const seat = seatOf(id);
    const legal = hand.legal().actions;
    if (pending.length && pending[0][0] === seat) {
      const [, kind, to] = pending.shift();
      if (kind === 'raise') hand.play({ type: 'raise', amount: Math.round(to * BB) });
      else hand.play({ type: 'call' });
    } else if (id === HERO) {
      assert.equal(pending.length, 0, `the hero's turn comes after the action given: ${JSON.stringify(t)}`);
      break;
    } else hand.play({ type: legal.some((x) => x.type === 'fold') ? 'fold' : 'check' });
    events.push(...hand.take());
  }
  assert.ok(!hand.over && hand.ids[hand.actor] === HERO, `the table waits for the hero: ${JSON.stringify(t)}`);
  const extra = {};
  for (const key of ['reads', 'notes', 'stats']) if (t[key]) extra[key] = t[key];
  return { hand, events, extra, BB };
}

/** A table built in the engine, the hero's move made on it, and the advisor's decision on that move. */
function decided(spot, move, { bb = 20, n = null } = {}) {
  const { hand, events } = seatSpot(spot, bb, n);
  const legal = hand.legal().actions;
  if (move.type === 'raise') {
    const r = legal.find((x) => x.type === 'raise' || x.type === 'bet');
    hand.play({ type: r.type, amount: move.allIn ? r.max : Math.round(move.to * bb) });
  } else hand.play({ type: move.type });
  return adv.decisionsOf([...events, ...hand.take()]).pop();
}

const same = (got, want, at, item = want) => {
  assert.ok(got, `the advisor has advice: ${at}`);
  assert.equal(got.play, want.play, at);
  assert.deepEqual(sorted(got.plays), sorted(want.plays), at);
  assert.deepEqual(sorted(got.correct.map(plainPlay)), sorted(want.correct.map(plainPlay)), at);
  assert.equal(sizeOf(got.size), sizeOf(want.size), at);
  assert.equal(got.sizeBb, want.sizeBb, at);
  assert.equal(got.size ? got.size.key : null, want.size ? want.size.key : null, at);
  want = item;
  assert.equal(got.key, want.key, at);
  assert.equal(got.topic, want.topic, at);
  assert.equal(got.bucket, want.bucket, at);
  assert.equal(got.kind, want.kind, at);
};

// The hero's move for a play the book names, at the size the advice itself prints ("10.5bb").
function moveFor(play, advice, spot, max) {
  if (play === 'raise') return { type: 'raise', to: advice.sizeBb ? Math.min(max, parseFloat(advice.sizeBb)) : 3, max };
  if (play === 'allin') return { type: 'raise', to: max, max };
  return { type: play === 'limp' ? 'call' : play, max };
}

/**
 * One drill spot through the real table and the translator. Checks that the
 * advice is the drill's, that no accepted play is judged a mistake and every
 * other play is, and (for a table with nothing the game cannot see) that the
 * hand played on with the accepted play is judged the same from its events.
 */
function matchSpot(spot, { id = null, bb: BB = 20 } = {}) {
  const t = tableOf(spot);
  const at = JSON.stringify(t);
  const want = advise(id ? { ...t, id } : t);
  assert.ok(want, `the drill's spot has an answer: ${at}`);
  const { hand, events, extra } = seatSpot(spot, BB);
  const seen = adv.pendingSpot(events, extra);
  // The one place the advisor is quieter than a drill: with under 20bb to win or lose it has no
  // rule, where the set-mining sum still answers. Silence is allowed; a wrong verdict is not.
  if (seen && seen.none === 'short') {
    assert.ok(seen.effective < adv.SHORT_NO_RULE_BB, at);
    return 'short';
  }
  assert.ok(seen && seen.spot, `the translator covers the table (${seen && seen.none}): ${at}`);
  const got = advise(seen.spot);
  // A drill that writes "100bb" beside every stack it names deals the table the charts assume.
  // The translator gives that table no stacks, as the chapter's own drill deals it, so the
  // practice item is the chart's; the play, the accepted plays and the size are the same.
  const named = [t.hero.stack, ...Object.values(t.stacks || {})].filter((x) => x != null);
  const plain = named.length && named.every((x) => x === 100);
  const { stacks: dropped, ...bare } = t;
  same(got, want, at, plain ? advise({ ...bare, hero: { seat: t.hero.seat, hand: t.hero.hand } }) : want);
  if (plain) want.key = got.key;
  const max = hand.stacks[hand.index[HERO]] / BB;
  const row = asHand(seen.spot, got).options.filter((o) => typeof o === 'string').map(plainPlay);
  for (const play of new Set([...row, 'fold'])) {
    if (play === 'check' && !hand.legal().actions.some((x) => x.type === 'check')) continue;
    const verdict = adv.judge(got, seen.spot, moveFor(play, got, seen.spot, max));
    if (want.plays.includes(play)) assert.notEqual(verdict.verdict, 'mistake', `${play} is accepted by the drill: ${at}`);
    else if (!(play === 'fold' && want.plays.includes('check'))) assert.equal(verdict.verdict, 'mistake', `${play} is not accepted by the drill: ${at}`);
    if (want.plays.includes(play)) assert.equal(verdict.verdict, want.plays.length > 1 ? 'either' : 'correct', at);
  }
  // The game itself knows no reads: where the drill needs none either, the hand's own events are judged.
  if (!Object.keys(extra).length) {
    const play = want.plays[0];
    const move = moveFor(play, got, seen.spot, max);
    const legal = hand.legal().actions;
    if (move.type === 'raise') {
      const r = legal.find((x) => x.type === 'raise' || x.type === 'bet');
      hand.play({ type: r.type, amount: Math.max(r.min, Math.min(r.max, Math.round(move.to * BB))) });
    } else hand.play({ type: move.type === 'check' && !legal.some((x) => x.type === 'check') ? 'call' : move.type });
    const all = [...events, ...hand.take()];
    const d = adv.decisionsOf(all).pop();
    assert.ok(d, at);
    // The drill's play is never a mistake. It is a guide on a table the charts were not made for, and
    // where the play is an optional squeeze (the lesson's play only with a read, and the game has none).
    if (d.verdict === 'guide') assert.ok(d.guide.kind === 'table' ? !!seen.note : d.guide.kind === 'read' && want.kind === 'squeeze' && want.plays.length === 2 && play === 'raise', `${play} played at the table: ${at}`);
    else assert.equal(d.verdict, want.plays.length > 1 ? 'either' : 'correct', `${play} played at the table: ${at}`);
    assert.equal(d.advice.key, want.key, at);
    return 'played';
  }
  return 'judged';
}

const round = () => ({ recent: [], i: 0 });
const DRILLS = {
  'blinds: stealing (bl-steal)': () => blinds.nextStealSpot(round()),
  'blinds: defending (bl-defend)': () => blinds.nextDefendSpot(round()),
  'limpers (limp-drill)': () => limp.nextLimpSpot(round()),
  'squeeze (sq-drill)': () => squeeze.nextSqueezeSpot(round()),
  'a raise in front (call-drill)': () => coldcall.nextCallSpot(() => 'ALL', { sim: true })(round()),
  'set mining (call-sets)': () => coldcall.nextSetSum('enough'),
};
export const SAMPLE = 500;

for (const [name, next] of Object.entries(DRILLS)) {
  test(`matching: ${name}, ${SAMPLE} drill spots at a real table give the drill's advice`, () => {
    const how = { played: 0, judged: 0, short: 0 };
    // at three blind levels in turn: 10/20, 15/30 and 25/50
    for (let i = 0; i < SAMPLE; i++) how[matchSpot(next(), { bb: [20, 30, 50][i % 3] })] += 1;
    if (process.env.ADVISOR_REPORT) console.log(`# ${name}: ${JSON.stringify(how)}`);
    // only the set-mining sums deal stacks that short
    if (!name.startsWith('set mining')) assert.equal(how.short, 0);
    assert.ok(how.played + how.judged > SAMPLE / 2);
  });
}

test('matching: opening, every seat of every table size with every hand', () => {
  const hands = [];
  for (let a = 12; a >= 0; a--) for (let b = a; b >= 0; b--) {
    if (a === b) hands.push(RANKS[a] + RANKS[b]);
    else hands.push(`${RANKS[a]}${RANKS[b]}s`, `${RANKS[a]}${RANKS[b]}o`);
  }
  assert.equal(hands.length, 169);
  let count = 0;
  for (const n of [4, 5, 6]) {
    for (const seat of SEATS_BY_COUNT[n].filter((s) => s !== 'BB')) {
      for (const hand of hands) { matchSpot({ players: n, hero: { seat, hand }, action: [] }, { bb: count % 2 ? 30 : 20 }); count += 1; }
    }
  }
  assert.equal(count, 169 * (3 + 4 + 5));
});

test('matching: every written hand of the chapters (the 3-bet chapter\'s among them)', () => {
  let found = 0;
  let own = 0;
  for (const [id, { spot }] of WRITTEN) {
    const t = tableOf(spot);
    const level = readSpot(t).level;
    // What the table alone says: this is all the game can know.
    const byTable = advise(t);
    if (!byTable) {
      // A written hand with no answer from its table alone: the advisor must have none either.
      const { events, extra } = seatSpot(spot);
      const seen = adv.pendingSpot(events, extra);
      assert.ok(!seen.spot || !advise(seen.spot), id);
      continue;
    }
    matchSpot(spot);
    found += 1;
    // "They 3-bet you" and "they 4-bet you" are found from the table: the answer is the written hand's own.
    if (level >= 3) {
      const { events, extra } = seatSpot(spot);
      const got = advise(adv.pendingSpot(events, extra).spot);
      assert.deepEqual(sorted(got.correct), sorted(WRITTEN.get(got.key).spot.correct), id);
      assert.equal(got.topic, 'threebet');
      own += 1;
    }
  }
  assert.ok(found >= 50, `${found} written hands answered from their table`);
  assert.ok(own >= 10, `${own} hands of the 3-bet chapter`);
});

test('matching: hands as Play hands deals them, every chapter mixed', () => {
  const all = () => true;
  const ids = deal.kindsReady(all, 'ALL').map((k) => k.id);
  const kinds = {};
  for (let r = 0; r < 60; r++) {
    const plan = { i: 0, total: 12, recent: [], plan: deal.planRound(12, ids) };
    for (let i = 0; i < 12; i++) {
      const hand = deal.dealHand(plan, ids, all);
      plan.recent.push(hand.key);
      if (plan.recent.length > 6) plan.recent.shift();
      plan.i += 1;
      // The game cannot know which written hand a table is: it is judged by its table alone.
      if (!advise(tableOf(hand))) continue;
      matchSpot(hand);
      kinds[hand.kind] = (kinds[hand.kind] || 0) + 1;
    }
  }
  for (const kind of ['open', 'limp', 'raised', 'squeeze', 'defend']) assert.ok(kinds[kind] > 10, `${kind}: ${kinds[kind]}`);
});

// ---- A hand's events, a whole game

await loadData();

// Plays a game with a fixed seed to its end; the hero picks among the legal moves by `pick`.
function playGame(seed, pick, { players = 6, hands = 400, startStack = 3000 } = {}) {
  const game = createGame({ seed, players, preset: 'mix', startStack, sb: 10, bb: 20 });
  const live = [];
  for (let guard = 0; guard < 200000; guard++) {
    const e = game.next();
    if (e.type === 'gameEnd') break;
    if (e.type === 'needHero') {
      const before = game.events();
      game.act(pick(e.legal, guard));
      game.next();
      const d = adv.currentDecision(game.events());
      if (d) live.push({ n: game.view().hand, d, before });
    }
    if (e.type === 'handEnd' && game.view().hand >= hands) break;
  }
  return { game, live };
}
const callOrCheck = (legal) => ({ type: legal.actions.find((a) => a.type === 'check' || a.type === 'call').type });
const varied = (legal, k) => {
  const pick = (k * 7 + 3) % 10;
  const sized = legal.actions.find((x) => x.type === 'raise' || x.type === 'bet');
  const quiet = legal.actions.find((x) => x.type === 'check') || legal.actions.find((x) => x.type === 'call');
  if (pick < 2 && sized) return { type: sized.type, amount: sized.presets[k % 2 ? 0 : 1].amount };
  if (pick < 6 && quiet) return { type: quiet.type };
  return { type: (legal.actions.find((x) => x.type === 'fold') || quiet).type };
};

test('a live hand and its record give the same verdicts: nothing is kept per decision', () => {
  for (const seed of [3, 11, 29]) {
    const { game, live } = playGame(seed, varied, { hands: 60 });
    assert.ok(live.length > 10);
    const records = game.history.filter((r) => r.players.some((p) => p.id === HERO));
    const byHand = {};
    for (const r of records) byHand[r.hand] = adv.decisionsOf(replay(r));
    for (const { n, d } of live) {
      if (!byHand[n]) continue; // the hand in progress when the game was stopped
      const again = byHand[n][d.k];
      assert.ok(again, `hand ${n} move ${d.k}`);
      assert.equal(again.verdict, d.verdict);
      assert.equal(again.kind, d.kind);
      assert.equal(again.none, d.none);
      assert.equal(again.situation, d.situation);
      assert.deepEqual(again.spot, d.spot);
      assert.equal(again.advice ? again.advice.key : null, d.advice ? d.advice.key : null);
    }
    // the game's count is the sum of its hands
    const { counts, mistakes } = adv.gameCounts(records);
    const total = Object.values(byHand).reduce((sum, list) => sum + list.length, 0);
    assert.equal(counts.reduce((a, b) => a + b, 0), total);
    assert.equal(mistakes.length, counts[1]);
    for (const m of mistakes) assert.equal(byHand[m.n][m.k].verdict, 'mistake');
  }
});

test('the current decision is the hero\'s latest move, and only before the flop', () => {
  const { game } = playGame(5, callOrCheck, { hands: 1 });
  const record = game.history.find((r) => r.players.some((p) => p.id === HERO));
  const events = replay(record);
  const flop = events.findIndex((e) => e.type === 'street');
  const heroPre = events.findIndex((e) => e.type === 'action' && e.id === HERO && e.street === 0);
  if (heroPre >= 0) {
    assert.equal(adv.currentDecision(events.slice(0, heroPre)), null, 'nothing before the hero has moved');
    assert.ok(adv.currentDecision(events.slice(0, heroPre + 1)), 'the move just made');
    if (flop > heroPre) assert.ok(adv.currentDecision(events.slice(0, flop + 1)), 'it stays while the hero has not moved again');
    const heroPost = events.findIndex((e) => e.type === 'action' && e.id === HERO && e.street > 0);
    if (heroPost > 0) assert.equal(adv.currentDecision(events.slice(0, heroPost + 1)), null, 'silent once the hero has moved after the flop');
  }
  assert.equal(adv.currentDecision([]), null);
  assert.deepEqual(adv.decisionsOf([]), []);
  assert.deepEqual(adv.decisionsOf([{ type: 'deal', players: [{ id: 'x' }], cards: {} }]), []);
});

test('accuracy is by the book over by the book and mistakes; either and no rule are not counted', () => {
  assert.equal(adv.accuracy([31, 5, 4, 9]), 31 / 36);
  assert.equal(adv.accuracy([0, 0, 4, 9]), null);
  assert.equal(adv.accuracy(null), null);
  assert.equal(adv.accuracy([31, 5, 4, 9, 20]), 31 / 36, 'guides are not counted either');
  assert.equal(adv.accuracy([0, 0, 4, 9, 20]), null);
  assert.equal(countsLine([31, 5, 4, 9, 0]), '31 of 36 moves by the book');
  assert.equal(countsLine([1, 0, 0, 0, 0]), '1 of 1 move by the book');
  assert.equal(countsLine([0, 0, 2, 2, 3]), null);
  assert.equal(accuracyText([31, 5, 4, 9, 2]), '86%');
  assert.equal(countsRest([31, 5, 4, 9, 2]), 'Moves before the flop that the lessons decide. Not counted: 2 with a guide only, 9 with no rule yet, 4 where either play is fine.');
  assert.equal(countsRest([3, 1, 0, 0, 0]), 'Moves before the flop that the lessons decide.');
  assert.ok(adv.goodCounts([1, 2, 3, 4, 5]));
  for (const bad of [null, [1, 2, 3], [1, 2, 3, 4], [1, 2, 3, 4, -1], [1, 2, 3, 4, 1.5], '12345', [1, 2, 3, 4, '5']]) assert.equal(adv.goodCounts(bad), null);
});

test('a game is filed with the advisor\'s count; a line without one, or with a bad one, still loads', () => {
  const kept = new Map();
  saved.useStorage({ getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: (k) => { kept.delete(k); } });
  const { game } = playGame(7, varied, { hands: 400 });
  const setup = { players: 6, preset: 'mix', stack: 1500, sb: 10, bb: 20, rise: 0 };
  const { line, rest } = gameToFile({ id: 'g1', setup, names: {} }, game, { abandoned: !game.over });
  assert.ok(adv.goodCounts(line.adv), 'five whole numbers on the line');
  assert.deepEqual(line.adv, adv.gameCounts(rest.records).counts);
  assert.ok(line.adv.reduce((a, b) => a + b, 0) > 0);
  saved.fileGame(line, rest);
  assert.deepEqual(saved.games()[0].adv, line.adv);
  assert.deepEqual(saved.fullGame('g1').adv, line.adv);
  // an older line has no count; a damaged count is dropped and the line stays
  const list = JSON.parse(kept.get('learn-poker:games:v1'));
  const { adv: gone, ...old } = list.games[0];
  list.games = [{ ...old, id: 'old' }, { ...old, id: 'bad', adv: [1, 2, 'x', 4, 5] }, { ...old, id: 'long', adv: [1, 2, 3, 4, 5, 6] }, list.games[0]];
  kept.set('learn-poker:games:v1', JSON.stringify(list));
  const back = saved.games();
  assert.deepEqual(back.map((g) => g.id), ['old', 'bad', 'long', 'g1']);
  assert.deepEqual(back.map((g) => 'adv' in g), [false, false, false, true]);
  // the option: off by default, remembered, and a wrong value is not taken
  assert.equal(saved.options().advisor, false);
  saved.setOption('advisor', true);
  assert.equal(saved.options().advisor, true);
  const raw = JSON.parse(kept.get('learn-poker:games:v1'));
  raw.options.advisor = 'yes';
  kept.set('learn-poker:games:v1', JSON.stringify(raw));
  assert.equal(saved.options().advisor, false);
  saved.useStorage({ getItem: () => null, setItem: () => {}, removeItem: () => {} });
});

// ---- Practice

const decisionFor = (spot, move, over = {}) => {
  const advice = advise(spot);
  return { players: spot.players, spot, advice, note: null, ...adv.judge(advice, spot, { max: 100, ...move }), ...over };
};

test('practice: a mistake is a miss under the advice\'s own item; a right move only for an item already met', () => {
  store.resetProgress();
  const done = () => true;
  const open = { players: 6, hero: { seat: 'CO', hand: 'K4o' }, action: [] };
  const a = advise(open);
  assert.equal(a.play, 'fold');
  // a right fold of a hand never met: nothing is recorded
  assert.equal(recordDecision(decisionFor(open, { type: 'fold' }), done), null);
  assert.equal(store.stat(a.topic, a.bucket, a.key), null);
  // the mistake is a miss
  assert.equal(recordDecision(decisionFor(open, { type: 'raise', to: 3 }), done), 'miss');
  const after = store.stat(a.topic, a.bucket, a.key);
  assert.ok(after && after.n === 1 && after.c === 0, JSON.stringify(after));
  // now the item is on the schedule: the right move counts
  assert.equal(recordDecision(decisionFor(open, { type: 'fold' }), done), 'right');
  assert.equal(store.stat(a.topic, a.bucket, a.key).c, 1);
});

test('practice: nothing is recorded for no rule, a table with a note, or a lesson not done', () => {
  store.resetProgress();
  const open = { players: 6, hero: { seat: 'CO', hand: 'K4o' }, action: [] };
  const a = advise(open);
  const wrong = { type: 'raise', to: 3 };
  assert.equal(recordDecision({ advice: null, verdict: 'none' }, () => true), null);
  assert.equal(recordDecision(decisionFor(open, wrong, { note: { players: 3, short: null } }), () => true), null);
  assert.equal(recordDecision(decisionFor(open, wrong), () => false), null);
  // a table that is not six-handed needs "Find your seat"
  const five = { players: 5, hero: { seat: 'CO', hand: 'K4o' }, action: [] };
  assert.equal(recordDecision(decisionFor(five, wrong), (id) => id !== 'table-seats'), null);
  assert.equal(store.stat(a.topic, a.bucket, a.key), null);
  assert.equal(recordDecision(decisionFor(five, wrong), () => true), 'miss');
});

test('practice: a raise of the right hand at the wrong size marks the size, not the play', () => {
  store.resetProgress();
  const open = { players: 6, hero: { seat: 'CO', hand: 'AKs' }, action: [] };
  const a = advise(open);
  const d = decisionFor(open, { type: 'raise', to: 5 });
  assert.deepEqual([d.verdict, d.kind], ['mistake', 'size']);
  assert.equal(recordDecision(d, () => true), null, 'the play was right and the hand is not on the schedule');
  assert.equal(store.stat(a.topic, a.bucket, a.key), null);
  const size = store.stat('table', 'sizes', a.size.key);
  assert.ok(size && size.n === 1 && size.c === 0);
});

test('the words: a verdict in the drills\' grammar, a reason, the lesson, and plain text', () => {
  const open = { players: 6, hero: { seat: 'CO', hand: 'K4o' }, action: [] };
  const wrong = wordsOf({ ...decisionFor(open, { type: 'raise', to: 3 }), none: null });
  assert.equal(wrong.tone, 'bad');
  assert.match(wrong.head, /The play: fold\.$/);
  assert.ok(wrong.first && wrong.why.length >= 1);
  assert.ok(wrong.source && wrong.source.label, 'a mistake links to its lesson');
  const right = wordsOf({ ...decisionFor(open, { type: 'fold' }), none: null });
  assert.equal(right.line, 'Correct: fold.');
  const none = wordsOf({ verdict: 'none', none: 'allin' });
  assert.equal(none.tone, 'none');
  assert.match(none.line, /^No rule yet: /);
  // every sentence the advisor can say: no em dash, no exclamation mark
  const { live } = playGame(13, varied, { hands: 80 });
  assert.ok(live.length > 20);
  for (const { d } of live) {
    const w = wordsOf(d);
    for (const text of [w.head, w.line, w.note, ...(w.why || [])].filter(Boolean)) assert.ok(!/[—!]/.test(text), text);
  }
});

// ---- The fixes of the review: each built at a real table

const say = (d) => { const w = wordsOf(d); if (process.env.ADVISOR_REPORT) console.log(`# ${d.verdict}${d.guide ? `/${d.guide.kind}` : ''}${d.kind ? `/${d.kind}` : ''} | ${w.line} | ${(w.why || []).join(' / ')} | ${w.note || ''} | ${w.source ? w.source.label : ''}`); return w; };
const raise = (seat, to = 3) => [seat, 'raise', to];

test('every seat at every table size: the seat counted from the button, its own chart, sentence and lesson', () => {
  const { OPEN_LESSON } = { OPEN_LESSON: { UTG: 'open-first', MP: 'open-mp', CO: 'open-co', BTN: 'open-btn', SB: 'open-sb' } };
  const WORD = { UTG: /under the gun/i, MP: /middle position|\bMP\b/i, CO: /cutoff/i, BTN: /button/i, SB: /small blind/i };
  for (const n of [2, 3, 4, 5, 6]) {
    for (const bb of [20, 30]) {
      for (const seat of ORDER[n]) {
        // 72 offsuit, folded to the hero: every chart folds it, and the reason names the seat
        const d = seat === 'BB'
          ? decided({ players: Math.max(n, 4), hero: { seat, hand: '72o' }, action: [raise(ORDER[n][0])] }, { type: 'fold' }, { bb, n })
          : decided({ players: Math.max(n, 4), hero: { seat, hand: '72o' }, action: [] }, { type: 'raise', to: 3 }, { bb, n });
        const at = `${n} players, ${seat}`;
        assert.equal(d.seat, seat, at);
        assert.equal(d.players, n, at);
        if (n === 2) { assert.deepEqual([d.verdict, d.none], ['none', 'two'], at); assert.match(say(d).line, /two players/); continue; }
        const w = say(d);
        if (seat === 'BB') {
          // the big blind against the first seat's raise: a late raise is the defending chart's, an early one has no chart
          const late = ['CO', 'BTN'].includes(ORDER[n][0]);
          assert.equal(d.verdict, late ? 'correct' : 'none', at);
          if (late) { assert.equal(d.advice.lens.chart.id, 'BB', at); assert.equal(d.advice.source.lessons[0], 'bl-defend', at); }
          continue;
        }
        assert.equal(d.spot.hero.seat, seat, at);
        assert.equal(d.spot.players, Math.max(n, 4), at);
        assert.equal(d.advice.kind, 'open', at);
        assert.equal(d.advice.lens.chart.id, seat, `${at}: the chart shown is the seat's own`);
        assert.equal(d.advice.lens.chart.title, `${{ UTG: 'Under the gun', MP: 'Middle position', CO: 'Cutoff', BTN: 'Button', SB: 'Small blind' }[seat]} opening range`, at);
        assert.deepEqual(d.advice.source.lessons, [OPEN_LESSON[seat]], at);
        assert.match((w.why || []).join(' '), WORD[seat], `${at}: the sentence names the seat`);
        // three to six players: a firm mistake (three players are the six-player table folded to the button)
        assert.deepEqual([d.verdict, d.kind], ['mistake', 'play'], at);
        assert.match(w.head, /The play: fold\.$/);
      }
    }
  }
});

// The owner's decision (PLAN17): three players are the six-player table folded to the button,
// so the advisor is as firm there as at four; the one shape the book has no chart for stays no rule.
test('three players: firm verdicts on the charts that exist; the big blind against a small-blind raise is no rule yet', () => {
  for (const bb of [20, 30]) {
    const at = `${bb}bb`;
    const btn = (hand, move) => decided({ players: 4, hero: { seat: 'BTN', hand }, action: [] }, move, { bb, n: 3 });
    assert.deepEqual([btn('72o', { type: 'raise', to: 3 }).verdict, btn('72o', { type: 'raise', to: 3 }).kind], ['mistake', 'play'], at);
    assert.equal(btn('AKs', { type: 'raise', to: 3 }).verdict, 'correct', at);
    assert.equal(btn('AKs', { type: 'fold' }).verdict, 'mistake', at);
    assert.equal(btn('AKs', { type: 'fold' }).guide, undefined, `${at}: no "Guide" at three players`);
    // the small blind opens with the cutoff's chart
    const sb = decided({ players: 4, hero: { seat: 'SB', hand: 'AKs' }, action: [] }, { type: 'fold' }, { bb, n: 3 });
    assert.deepEqual([sb.verdict, sb.advice.lens.chart.id], ['mistake', 'SB'], at);
    // the blinds against a button raise: the defending charts
    const bbBtn = decided({ players: 4, hero: { seat: 'BB', hand: 'AKs' }, action: [raise('BTN')] }, { type: 'fold' }, { bb, n: 3 });
    assert.equal(bbBtn.verdict, 'mistake', at);
    // the big blind against a small-blind raise: no chart in the book, so no rule yet
    for (const move of [{ type: 'fold' }, { type: 'call' }]) {
      const gap = decided({ players: 4, hero: { seat: 'BB', hand: 'AKs' }, action: [raise('SB')] }, move, { bb, n: 3 });
      assert.deepEqual([gap.verdict, gap.none], ['none', 'book'], `${at}: ${move.type}`);
      assert.match(say(gap).line, /^No rule yet: /);
    }
  }
});

test('the advisor judges the live game: the player-count setting changes no verdict', () => {
  const verdicts = () => {
    const out = [];
    for (const players of [3, 4, 6]) {
      const { live } = playGame(17, varied, { players, hands: 40 });
      out.push(...live.map(({ d }) => [d.verdict, d.kind || null, d.none || null, d.guide ? d.guide.kind : null, d.key || null, d.players]));
    }
    out.push(...['72o', 'AKs', 'T9s'].map((hand) => {
      const d = decided({ players: 4, hero: { seat: 'BTN', hand }, action: [] }, { type: 'fold' }, { n: 3 });
      return [d.verdict, d.kind || null, d.none || null];
    }));
    return JSON.stringify(out);
  };
  delete mem['learn-poker:players'];
  const six = verdicts();
  for (const n of ['2', '4', '6']) {
    mem['learn-poker:players'] = n;
    assert.equal(verdicts(), six, `setting ${n}`);
  }
  delete mem['learn-poker:players'];
});

test('KK+ facing a 3-bet is a 4-bet in every position, sized from the 3-bet at this table', () => {
  const tables = [
    ['CO', 'BTN', 9], ['CO', 'BB', 10.5], ['UTG', 'MP', 9], ['BTN', 'SB', 10.5], ['BTN', 'BB', 14], ['MP', 'BTN', 12], ['CO', 'BTN', 6], ['SB', 'BB', 9],
  ];
  for (const [hero, villain, threeBet] of tables) {
    for (const hand of ['AA', 'KK']) {
      const spot = { players: 6, hero: { seat: hero, hand }, action: [raise(hero), raise(villain, threeBet)] };
      const at = `${hand} ${hero} against ${villain} to ${threeBet}bb`;
      const ip = readSpot(spot).inPosition;
      const [lo, hi] = ip ? [2, 2.2] : [2.2, 2.5]; // the lesson's range, written out
      const top = Math.round(threeBet * hi);
      for (const move of [{ type: 'fold' }, { type: 'call' }]) {
        const d = decided(spot, move);
        assert.deepEqual([d.verdict, d.kind], ['mistake', 'play'], `${at}: ${move.type}`);
        assert.match(say(d).head, /The play: 4-bet to /);
      }
      const right = decided(spot, { type: 'raise', to: top });
      assert.equal(right.verdict, 'correct', `${at}: a 4-bet to ${top}bb`);
      assert.equal(right.advice.sizeBb, `${top}bb`, at);
      assert.match(right.advice.size.why, new RegExp(`${hi} × ${String(threeBet).replace('.', '\\.')}bb is about ${top}bb`), `${at}: the sum is this table's`);
      assert.match(right.advice.size.why, ip ? /^In position/ : /^Out of position/, at);
      assert.equal(decided(spot, { type: 'raise', to: Math.ceil(threeBet * lo * 2) / 2 }).verdict, 'correct', `${at}: the bottom of the range`);
      // well over the top of the range is a wrong size, and the size named is this table's
      const big = decided(spot, { type: 'raise', to: top + 4 });
      assert.deepEqual([big.verdict, big.kind], ['mistake', 'size'], at);
      assert.match(say(big).head, new RegExp(`\\(${top}bb\\)\\.$`), at);
    }
  }
});

test('facing a 3-bet or a 4-bet with any other hand: a guide built from the lesson, never a mistake', () => {
  const three = (hand, hero = 'CO', villain = 'BB') => ({ players: 6, hero: { seat: hero, hand }, action: [raise(hero), raise(villain, villain === 'BTN' ? 9 : 10.5)] });
  const lines = {};
  for (const hand of ['QJs', 'KQs', 'AJs', 'JJ', 'QQ', 'AKs', 'AKo', 'A5s', 'T9s', '72o', 'TT']) {
    for (const move of [{ type: 'fold' }, { type: 'call' }, { type: 'raise', to: 23 }]) {
      const d = decided(three(hand), move);
      assert.deepEqual([d.verdict, d.guide.kind, d.guide.level], ['guide', 'reraise', 3], hand);
      const w = say(d);
      assert.equal(w.tone, 'guide');
      assert.match(w.line, /^Guide: /);
      assert.match(w.why[0], /^No hard rule: it depends on who 3-bet\.$/);
      assert.equal(w.source.label.split(': ')[1], 'When they 3-bet you');
      lines[hand] = w;
    }
  }
  assert.deepEqual(THREE_ANSWERS.rows.map((r) => r[1]), ['4-bet', 'Fold', 'Call']);
  // exactly what the worked hands and tables say, and the lesson's test where they say nothing
  assert.equal(lines.KQs.why[1], 'Against a player who 3-bets few hands, fold. Against one who 3-bets a lot, call.');
  assert.equal(lines.KQs.line, 'Guide: against few 3-bets, fold. Against a lot, call.');
  assert.equal(lines.QQ.why[1], 'Against a player who 3-bets few hands, fold. Against one who 3-bets a lot, 4-bet.');
  assert.equal(lines.JJ.why[1], 'Against a player who 3-bets a lot, 4-bet.');
  assert.match(lines.JJ.why[2], /^Against anyone else, the lesson's test: ahead of their range, 4-bet\. Behind it, fold\. Ahead often enough, call, most of all in position\.$/);
  assert.equal(lines.AKo.why[1], 'Against a player who 3-bets a lot, 4-bet.');
  assert.equal(lines.QJs.why[1], 'Against a player who 3-bets few hands, fold.');
  assert.equal(lines.TT.why.length, 2);
  assert.match(lines.TT.why[1], /^The lesson's test: /);
  assert.equal(lines.TT.line, 'Guide: no hard rule. It depends on who 3-bet.');
  // facing a 4-bet: the lesson gives plays for JJ and QQ only
  const four = (hand) => ({ players: 6, hero: { seat: 'BTN', hand }, action: [raise('CO'), raise('BTN', 9), raise('CO', 23)] });
  for (const hand of ['QQ', 'JJ', 'AA', 'AKs']) {
    for (const move of [{ type: 'fold' }, { type: 'call' }, { type: 'raise', allIn: true }]) {
      const d = decided(four(hand), move);
      assert.deepEqual([d.verdict, d.guide.kind, d.guide.level], ['guide', 'reraise', 4], hand);
      const w = say(d);
      assert.match(w.why[0], /who 4-bet\.$/);
      if (hand === 'QQ' || hand === 'JJ') assert.equal(w.why[1], 'Against a player who 4-bets only KK+, fold. Against one who 4-bets with bluffs too, call or go all-in.');
      else assert.equal(w.why[1], 'The lesson gives plays here only for JJ and QQ.');
    }
  }
});

test('a raiser with a short stack: what can be won is the raiser\'s stack, so the 100bb charts are not asked', () => {
  // the cutoff raises to 3bb with few chips behind; the blinds behind the hero are deep
  for (const stack of [3.5, 5, 10, 15, 19]) {
    for (const [hand, move] of [['AA', { type: 'call' }], ['AQs', { type: 'call' }], ['77', { type: 'fold' }], ['JJ', { type: 'raise', allIn: true }]]) {
      const d = decided({ players: 6, hero: { seat: 'BTN', hand }, action: [raise('CO')], stacks: { CO: stack } }, move);
      assert.deepEqual([d.verdict, d.none], ['none', 'short'], `${hand} against a ${stack}bb raiser`);
      assert.equal(d.effective, stack);
    }
  }
  // a raiser with 30bb: the chart's play as a guide, never a mistake
  const d = decided({ players: 6, hero: { seat: 'BTN', hand: 'AA' }, action: [raise('CO')], stacks: { CO: 30 } }, { type: 'call' });
  assert.deepEqual([d.verdict, d.guide.kind, d.guide.short], ['guide', 'table', 30]);
  assert.match(say(d).line, /^Guide: the chart's play is 3-bet to 180 \(9bb\)\. It assumes full stacks\.$/);
});

test('an optional squeeze is not the play with no read: the other play is, and a squeeze is a guide', () => {
  const tables = [
    [{ players: 6, hero: { seat: 'BTN', hand: 'QQ' }, action: [raise('UTG'), ['MP', 'call']] }, 'call'],
    [{ players: 6, hero: { seat: 'BB', hand: 'AJo' }, action: [raise('BTN'), ['SB', 'call']] }, 'fold'],
  ];
  for (const [spot, other] of tables) {
    const drill = advise(spot);
    assert.deepEqual(drill.correct, ['3bet', other], 'the drill accepts both, as before');
    const quiet = decided(spot, { type: other });
    assert.equal(quiet.verdict, 'correct');
    assert.ok(!/squeeze is fine/i.test(say(quiet).why.join(' ')));
    const squeezed = decided(spot, { type: 'raise', to: parseFloat(drill.sizeBb) });
    assert.deepEqual([squeezed.verdict, squeezed.guide.kind], ['guide', 'read']);
    const w = say(squeezed);
    assert.match(w.why[0], new RegExp(`^Only with a read: the raiser opens many hands and the caller calls a lot\\. With none, the play is ${other === 'call' ? 'call \\d+' : 'fold'}\\.$`));
    assert.match(w.line, /^Guide: only with a read\. With none, the play is /);
    // the third play is a mistake, and its words are about the play with no read
    const third = decided(spot, { type: other === 'call' ? 'fold' : 'call' });
    assert.deepEqual([third.verdict, third.kind], ['mistake', 'play']);
    const head = say(third).head;
    assert.ok(!/squeeze/.test(head), head);
    if (other === 'fold') assert.match(say(third).why[0], /^You called with a hand that folds here\.$/);
  }
});

test('a play the lessons make only with a read is a guide, not a mistake', () => {
  const guide = (spot, move, when, none) => {
    const d = decided(spot, move);
    assert.deepEqual([d.verdict, d.guide && d.guide.kind], ['guide', 'read'], JSON.stringify(spot));
    const w = say(d);
    assert.equal(w.why[0], `Only with a read: ${when}. With none, ${none}.`);
    assert.equal(w.tone, 'guide');
    assert.equal(w.first, null);
    return d;
  };
  const open = (seat, hand) => ({ players: 6, hero: { seat, hand }, action: [] });
  // an optional steal
  guide(open('BTN', 'T8o'), { type: 'raise', to: 3 }, 'both blinds fold a lot', 'the play is fold');
  // the small steal, from each stealing seat
  guide(open('BTN', 'AA'), { type: 'raise', to: 2.5 }, 'both blinds fold a lot', 'the size is 60 (3bb)');
  guide(open('CO', 'AA'), { type: 'raise', to: 2 }, 'both blinds fold a lot', 'the size is 60 (3bb)');
  guide(open('SB', 'AA'), { type: 'raise', to: 2.5 }, 'the big blind folds a lot', 'the size is 60 (3bb)');
  // not from a seat that does not steal, and not a size no read gives
  assert.deepEqual([decided(open('UTG', 'AA'), { type: 'raise', to: 2.5 }).verdict], ['mistake']);
  assert.deepEqual([decided(open('BTN', 'AA'), { type: 'raise', to: 4 }).verdict], ['mistake']);
  assert.deepEqual([decided(open('BTN', '72o'), { type: 'raise', to: 3 }).verdict], ['mistake'], 'no read makes seven-two a steal');
  // a bigger raise against a limper seen to call it
  guide({ players: 6, hero: { seat: 'BTN', hand: 'QQ' }, action: [['CO', 'limp']] }, { type: 'raise', to: 6 }, 'you have seen the limper call that much', 'the size is 80 (4bb)');
  assert.equal(decided({ players: 6, hero: { seat: 'BTN', hand: 'QQ' }, action: [['CO', 'limp']] }, { type: 'raise', to: 3 }).verdict, 'mistake', 'a smaller raise is a wrong size');
  // a 3-bet bluff, and an optional 3-bet from a blind
  guide({ players: 6, hero: { seat: 'BTN', hand: 'A4s' }, action: [raise('CO')] }, { type: 'raise', to: 9 }, 'the raiser folds to 3-bets', 'the play is fold');
  guide({ players: 6, hero: { seat: 'BB', hand: 'KQs' }, action: [raise('BTN')] }, { type: 'raise', to: 10.5 }, 'the raiser opens many hands', 'the play is call 40');
  // folds the lessons make with a player behind who re-raises
  guide({ players: 6, hero: { seat: 'CO', hand: 'T9s' }, action: [raise('UTG')] }, { type: 'fold' }, 'a player still to act 3-bets a lot', 'the play is call 60');
  guide({ players: 6, hero: { seat: 'CO', hand: '76s' }, action: [['MP', 'limp']] }, { type: 'fold' }, 'a player still to act raises limpers', 'the play is limp behind');
});

test('a guide is never counted, never recorded, and never a card', () => {
  store.resetProgress();
  const guides = [
    decided({ players: 6, hero: { seat: 'BTN', hand: '72o', stack: 30 }, action: [] }, { type: 'raise', to: 3 }),
    decided({ players: 6, hero: { seat: 'BTN', hand: 'T8o' }, action: [] }, { type: 'raise', to: 3 }),
    decided({ players: 6, hero: { seat: 'CO', hand: 'KQs' }, action: [raise('CO'), raise('BB', 10.5)] }, { type: 'call' }),
  ];
  assert.deepEqual(guides.map((d) => d.guide.kind), ['table', 'read', 'reraise']);
  const before = JSON.stringify(store.getState ? store.getState() : mem);
  for (const d of guides) {
    assert.equal(d.verdict, 'guide');
    assert.equal(recordDecision(d, () => true), null);
    const w = say(d);
    assert.equal(w.tone, 'guide');
    assert.equal(w.first, null, 'nothing for a card to show');
    assert.match(w.line, /^Guide: /);
  }
  assert.equal(JSON.stringify(store.getState ? store.getState() : mem), before, 'nothing was written');
  // a whole game: guides have their own count, and the share by the book leaves them out
  const { game } = playGame(11, varied, { hands: 400, startStack: 800 });
  const records = game.history.filter((r) => r.players.some((p) => p.id === HERO));
  const { counts, mistakes } = adv.gameCounts(records);
  if (process.env.ADVISOR_REPORT) console.log(`# counts ${counts}`);
  assert.equal(counts.length, 5);
  let seen = 0;
  for (const r of records) for (const d of adv.decisionsOf(replay(r))) if (d.verdict === 'guide') { seen += 1; assert.ok(!mistakes.some((m) => m.n === r.hand && m.k === d.k)); }
  assert.equal(counts[4], seen);
  assert.ok(seen > 0, 'this game has guides');
  assert.equal(adv.accuracy(counts), counts[0] + counts[1] ? counts[0] / (counts[0] + counts[1]) : null);
  // the short table's set-mining sum is the lessons' own rule for those stacks: firm, not a guide
  const sum = decided({ players: 6, hero: { seat: 'BTN', hand: '44', stack: 35 }, action: [raise('MP')], stacks: { MP: 120 } }, { type: 'call' });
  assert.deepEqual([sum.verdict, sum.kind], ['mistake', 'play']);
});

test('under 100bb the calling charts still answer: a firm verdict from 50bb, a guide under it', () => {
  for (const [hero, hand, villain] of [['BTN', 'T9s', 'UTG'], ['BTN', 'KTs', 'CO']]) {
    const full = advise({ players: 6, hero: { seat: hero, hand }, action: [raise(villain)] });
    assert.ok(full.plays.includes('call'));
    for (const stack of [99, 75, 50]) {
      const d = decided({ players: 6, hero: { seat: hero, hand, stack }, action: [raise(villain)], stacks: Object.fromEntries(ORDER[6].filter((s) => s !== hero).map((s) => [s, stack])) }, { type: 'call' });
      assert.ok(d.verdict === 'correct' || d.verdict === 'either', `${hand} against ${villain} at ${stack}bb: ${d.verdict}`);
      assert.equal(d.advice.key, full.key);
    }
    const short = decided({ players: 6, hero: { seat: hero, hand, stack: 40 }, action: [raise(villain)] }, { type: 'call' });
    assert.deepEqual([short.verdict, short.guide.kind], ['guide', 'table']);
  }
});

test('either is fine names both plays; a mistake card shows the rule; sizes are in chips and big blinds', () => {
  // an optional raise behind one limper: limp behind or raise
  const limped = { players: 6, hero: { seat: 'SB', hand: 'KJo' }, action: [['CO', 'limp']] };
  const lean = decided(limped, { type: 'call' }, { bb: 30 });
  assert.equal(lean.verdict, 'either');
  assert.equal(say(lean).line, 'Either is fine: raise to 150 (5bb) or limp behind.');
  assert.equal(say(lean).head, say(lean).line);
  assert.match(say(lean).why.join(' '), /default/i, 'which way it leans stays in the why');
  // the card: the rule that decides, not "You raised a hand that folds here."
  const loose = decided({ players: 6, hero: { seat: 'UTG', hand: 'A7o' }, action: [] }, { type: 'raise', to: 3 });
  const w = say(loose);
  assert.match(w.why[0], /^You raised a hand that folds here\.$/);
  assert.equal(w.first, w.why[1]);
  assert.match(w.first, /Under the gun/);
  // sizes as the table shows them, at two blind levels
  for (const bb of [20, 30]) {
    const right = decided({ players: 6, hero: { seat: 'CO', hand: 'AKs' }, action: [] }, { type: 'raise', to: 3 }, { bb });
    assert.equal(say(right).line, `Correct: raise to ${3 * bb} (3bb).`);
    const size = decided({ players: 6, hero: { seat: 'SB', hand: 'AA' }, action: [['CO', 'limp']] }, { type: 'raise', to: 4 }, { bb });
    assert.deepEqual([size.verdict, size.kind], ['mistake', 'size']);
    assert.equal(say(size).head, `Wrong size. It is ${5 * bb} (5bb).`);
    assert.equal(say(size).source.label.split(': ')[1], 'Raising a limper', 'the lesson that teaches the size');
    const call = decided({ players: 6, hero: { seat: 'BTN', hand: 'T9s' }, action: [raise('UTG')] }, { type: 'call' }, { bb });
    assert.equal(say(call).line, `Correct: call ${3 * bb}.`);
  }
  // a wrong squeeze size links the lesson on the squeeze's size
  const sq = decided({ players: 6, hero: { seat: 'BTN', hand: 'AA' }, action: [raise('UTG'), ['MP', 'call']] }, { type: 'raise', to: 9 });
  assert.deepEqual([sq.verdict, sq.kind], ['mistake', 'size']);
  assert.match(say(sq).source.label, /squeeze/i);
});

test('limped pots: a stack that is not 100bb is not a read, so the lesson is the one that teaches the hand', () => {
  const stacks = Object.fromEntries(ORDER[6].map((s) => [s, 97]));
  const plain = { players: 6, hero: { seat: 'BTN', hand: 'AJo' }, action: [['CO', 'limp']] };
  const { BTN, ...rest } = stacks;
  const deep = { ...plain, hero: { ...plain.hero, stack: 97 }, stacks: rest };
  assert.deepEqual(advise(deep).source, advise(plain).source);
  assert.deepEqual(advise(deep).source.lessons, ['limp-raise']);
  assert.deepEqual(advise({ ...deep, stacks: { ...rest, CO: 26 } }).source.lessons, ['limp-reads'], 'a short limper is one');
  // what the drill deals: a limped table that names stacks always has a short limper, so nothing it deals changed
  let withStacks = 0;
  for (let i = 0; i < 6000; i++) {
    const s = tableOf(limp.nextLimpSpot(round()));
    if (!s.stacks && !s.hero.stack) continue;
    withStacks += 1;
    const info = readSpot(s);
    assert.ok(info.limpers.some((x) => info.stackOf(x) <= 30), JSON.stringify(s));
  }
  assert.ok(withStacks > 100);
});

test('the bet control makes every size the lessons teach, at every blind level', () => {
  const sizes = new Set([2, 2.5, 3, 4, 5, 6, 7, 8]);
  // 3-bets and squeezes over raises of 2bb to 5bb, in and out of position, with up to three callers
  for (const open of [2, 2.5, 3, 3.5, 4, 4.5, 5]) for (const m of [3, 3.5]) for (const callers of [0, 1, 2, 3]) sizes.add(Math.round((open * m + 3 * callers) * 2) / 2);
  // 4-bets: the whole number the lesson gives
  for (const threeBet of [6, 7.5, 9, 10.5, 12, 14, 16.5]) for (const m of [2.2, 2.5]) sizes.add(Math.round(threeBet * m));
  assert.ok(sizes.has(7.5) && sizes.has(10.5) && sizes.has(13.5) && sizes.has(15.5));
  for (const bb of [2, 5, 20, 25, 30, 50, 100, 150, 300, 3, 1]) {
    for (const size of sizes) {
      const book = { lo: size, hi: size };
      const bounds = { bb, min: 2 * bb, max: 200 * bb };
      // from the least raise, up
      let amount = bounds.min;
      const made = new Set([amount]);
      for (let k = 0; k < 400 && amount < bounds.max; k++) { amount = stepRaise(amount, 1, bounds); made.add(amount); }
      const hits = [...made].filter((a) => adv.sizeIsBook(a / bb, book, 200, bb));
      assert.ok(hits.length >= 1, `${size}bb at a big blind of ${bb}`);
      // from an amount off the steps (a pot-sized raise), down and up land on the steps again
      const off = Math.round(size * bb) + (bb >= 20 ? 3 : 0);
      const down = stepRaise(off, -1, bounds);
      assert.ok(down < off || off === bounds.min);
      assert.ok(Number.isInteger(down) && Number.isInteger(stepRaise(off, 1, bounds)));
      if (bb >= 20) assert.ok(adv.sizeIsBook(down / bb, book, 200, bb), `${size}bb at ${bb}: one step down from just over it`);
    }
    // each step moves, by half a big blind (rounded to a chip), and stays inside the bounds
    const bounds = { bb, min: 2 * bb, max: 12 * bb };
    let a = bounds.min;
    for (let k = 0; k < 30; k++) { const next = stepRaise(a, 1, bounds); assert.ok(next > a || a === bounds.max); assert.ok(next - a <= Math.ceil(bb / 2)); a = next; }
    assert.equal(a, bounds.max);
    for (let k = 0; k < 30; k++) { const next = stepRaise(a, -1, bounds); assert.ok(next < a || a === bounds.min); a = next; }
    assert.equal(a, bounds.min);
  }
  // the usual size the control opens on is the lessons' size for the table
  assert.equal(adv.usualSize({ players: 6, hero: { seat: 'CO', hand: '72o' }, action: [] }), 3);
  assert.equal(adv.usualSize({ players: 6, hero: { seat: 'SB', hand: '72o' }, action: [['CO', 'limp']] }), 5);
  assert.equal(adv.usualSize({ players: 6, hero: { seat: 'BTN', hand: '72o' }, action: [raise('CO')] }), 9);
  assert.equal(adv.usualSize({ players: 6, hero: { seat: 'BB', hand: '72o' }, action: [raise('BTN', 2.5)] }), 9);
  assert.equal(adv.usualSize({ players: 6, hero: { seat: 'BB', hand: '72o' }, action: [raise('BTN'), ['SB', 'call']] }), 13.5);
  assert.equal(adv.usualSize({ players: 6, hero: { seat: 'CO', hand: '72o' }, action: [raise('CO'), raise('BTN', 9)] }), 23);
});

test('practice: a game\'s miss is due today, is no answer of the day, and is filed only where a drill can deal it', () => {
  store.resetProgress();
  const done = () => true;
  const open = { players: 6, hero: { seat: 'CO', hand: 'K4o' }, action: [] };
  const a = advise(open);
  const days = () => JSON.stringify(store.dayStats ? store.dayStats() : null);
  const answersBefore = today.answersToday ? today.answersToday() : null;
  assert.equal(recordDecision(decisionFor(open, { type: 'raise', to: 3 }), done), 'miss');
  const item = store.stat(a.topic, a.bucket, a.key);
  assert.ok(store.isDue(item), 'due today, not tomorrow');
  assert.ok(today.dueItems().some((x) => x.key === a.key), 'today\'s practice has it');
  if (today.answersToday) assert.equal(today.answersToday(), answersBefore, 'not an answer of the day');
  assert.equal(JSON.stringify(mem).includes('"days":{}') || !/"days":\{"\d/.test(mem['learn-poker:v1'] || ''), true, 'no day of the streak is earned');
  // answered right in today's practice, it is due tomorrow
  store.record(a.topic, a.bucket, a.key, true);
  assert.ok(!store.isDue(store.stat(a.topic, a.bucket, a.key)));
  // a hand no drill deals back: nothing is filed
  const junk = { players: 6, hero: { seat: 'BTN', hand: '52o' }, action: [raise('CO')] };
  const j = advise(junk);
  assert.equal(recordDecision(decisionFor(junk, { type: 'call' }), done), null);
  assert.equal(store.stat(j.topic, j.bucket, j.key), null);
  void days;
});
