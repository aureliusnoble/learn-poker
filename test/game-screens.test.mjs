// The game's screens, without a browser: the numbers and words they print
// (js/game/results.js), which hands count as played, the blinds a set-up gives,
// and where games are kept (js/game/saved.js): the last twenty in full, older
// ones as a line, the oldest dropped when the browser is full.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TABLES, tableName, chips, signed, ordinal, scaleSchedule, gameOptions, DEFAULT_SETUP, checkSetup, handsToRise,
  heroCards, heroNet, playedHand, handLines, chipLine, finishWords, finishShort, totals, sayEvent, chipWords, endWords, together, chipsShort, usualRaise, highFirst, NAMES,
} from '../js/game/results.js';
import * as saved from '../js/game/saved.js';
import { gameToFile, fileBroken } from '../js/game/tablepage.js';
import { newView, apply, potParts } from '../js/game/view.js';
import { loadData, createGame, restoreGame, PRESETS, HERO } from '../js/game/session.js';

// A hand record with only what these functions read. The hero is player 1.
const record = (n, net, actions, holes = 'AsKd') => ({
  hand: n, players: [{ id: 'opp1' }, { id: HERO }, { id: 'opp2' }], holes: ['2c2d', holes, '3c3d'], net: [-net, net, 0], actions,
});

test('numbers are printed the way the app prints them', () => {
  assert.equal(chips(1240), '1,240');
  assert.equal(chips(1000000), '1,000,000');
  assert.equal(signed(340), '+340');
  assert.equal(signed(-1200), '−1,200');
  assert.equal(signed(0), '0');
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd']);
});

test('every table the set-up offers is one the game can deal, and every preset is offered', () => {
  assert.deepEqual(TABLES.map((t) => t.value).sort(), PRESETS.filter((p) => p !== 'data').sort());
  assert.deepEqual(TABLES.map((t) => t.label), ['Like a home game', 'Mostly callers', 'A mix', 'Tough', 'All good players', 'Surprise me']);
  assert.equal(tableName('competent'), 'All good players');
  assert.equal(tableName('nothing'), 'Like a home game');
});

test('the blinds start where the set-up says and rise from there', () => {
  assert.equal(scaleSchedule(10, 20, 0), null);
  const usual = scaleSchedule(10, 20, 10);
  assert.equal(usual.everyHands, 10);
  assert.deepEqual(usual.levels[0], [10, 20]);
  const big = scaleSchedule(50, 100, 20);
  assert.deepEqual(big.levels[0], [50, 100]);
  for (const s of [usual, big, scaleSchedule(1, 2, 10), scaleSchedule(25, 25, 10)]) {
    for (let k = 1; k < s.levels.length; k++) {
      const [sb, bb] = s.levels[k];
      assert.ok(Number.isInteger(sb) && Number.isInteger(bb) && sb >= 1 && bb >= sb);
      assert.ok(bb >= s.levels[k - 1][1], 'the big blind never goes down');
    }
    assert.ok(s.levels[s.levels.length - 1][1] > s.levels[0][1]);
  }
  const options = gameOptions(DEFAULT_SETUP, 'seed');
  assert.deepEqual([options.players, options.preset, options.startStack, options.sb, options.bb], [6, 'home', 1500, 10, 20]);
  assert.ok(!options.playOut, 'the page finishes the game in slices: the game must not do it all at once');
  // amounts a card room would use: no 8/15, no 575/1,100
  const text = (sb, bb) => scaleSchedule(sb, bb, 10).levels.slice(0, 8).map((l) => l.join('/')).join(' ');
  assert.equal(text(10, 20), '10/20 15/30 25/50 50/100 75/150 100/200 150/300 200/400');
  assert.equal(text(5, 10), '5/10 10/20 15/30 25/50 40/80 50/100 75/150 100/200');
  assert.equal(text(100, 200), '100/200 150/300 250/500 500/1000 750/1500 1000/2000 1500/3000 2000/4000');
  for (const [sb, bb] of [[1, 2], [5, 10], [20, 40], [25, 50], [50, 100], [300, 600]]) {
    for (const [small, large] of scaleSchedule(sb, bb, 10).levels) {
      assert.equal(large, small * 2);
      assert.match(String(small), /^(1|15|2|25|3|4|5|75)0*$/, `${small} is a natural blind`);
    }
  }
  assert.equal(gameOptions({ ...DEFAULT_SETUP, rise: 0 }, 's').schedule, null);
});

test('a set-up that cannot be dealt says why', () => {
  assert.equal(checkSetup(DEFAULT_SETUP), null);
  assert.match(checkSetup({ ...DEFAULT_SETUP, sb: 0 }), /whole numbers/);
  assert.match(checkSetup({ ...DEFAULT_SETUP, sb: 30, bb: 20 }), /at least the small blind/);
  assert.match(checkSetup({ ...DEFAULT_SETUP, stack: 150 }), /at least 200 chips/);
  assert.match(checkSetup({ ...DEFAULT_SETUP, stack: 12.5 }), /whole number/);
  assert.match(checkSetup({ ...DEFAULT_SETUP, stack: 5000000 }), /million/);
});

test('the top line knows how many hands are left before the blinds go up', () => {
  const s = scaleSchedule(10, 20, 10);
  assert.equal(handsToRise(null, 5), null);
  assert.equal(handsToRise(s, 1), 10);
  assert.equal(handsToRise(s, 8), 3);
  assert.equal(handsToRise(s, 10), 1);
  assert.equal(handsToRise(s, 11), 10);
  assert.equal(handsToRise(s, (s.levels.length - 1) * 10 + 1), null, 'nothing above the last level');
});

test('a hand counts as played when the hero put chips in by choice', () => {
  assert.equal(playedHand(record(1, -20, [[0, 'r', 60], [1, 'f'], [2, 'f']])), false, 'a blind folded is not played');
  assert.equal(playedHand(record(2, 0, [[0, 'c'], [1, 'x'], [1, 'x'], [1, 'f']])), false, 'nor is a free look');
  assert.equal(playedHand(record(3, -60, [[0, 'r', 60], [1, 'c'], [1, 'f']])), true);
  assert.equal(playedHand(record(4, 40, [[1, 'r', 60], [0, 'f']])), true);
  assert.equal(playedHand(record(5, 30, [[0, 'x'], [1, 'b', 30], [0, 'f']])), true);
  assert.equal(playedHand(record(6, -60, [[0, 'c'], [2, 'r', 60], [1, 'f']])), false, "someone else's call is not the hero's");
});

test('the list of hands: cards, result, the biggest win and the biggest loss', () => {
  const records = [
    record(1, -20, [[1, 'f']], 'Td9d'),
    record(2, 340, [[1, 'r', 60]]),
    record(3, -120, [[1, 'c']]),
    { hand: 4, players: [{ id: 'opp1' }, { id: 'opp2' }], holes: ['2c2d', '3c3d'], net: [10, -10], actions: [] }, // played out without the hero
    record(5, 500, [[1, 'c']]),
    record(6, -900, [[1, 'c']]),
  ];
  const lines = handLines(records);
  assert.deepEqual(lines.map((l) => l.n), [1, 2, 3, 5, 6]);
  assert.deepEqual(lines[0], { n: 1, cards: ['Td', '9d'], net: -20, played: false, best: false, worst: false });
  assert.deepEqual(lines.filter((l) => l.best).map((l) => l.n), [5]);
  assert.deepEqual(lines.filter((l) => l.worst).map((l) => l.n), [6]);
  assert.deepEqual(lines.filter((l) => l.played).map((l) => l.n), [2, 3, 5, 6]);
  assert.deepEqual(heroCards(records[1]), ['As', 'Kd']);
  assert.equal(heroCards(records[3]), null);
  assert.equal(heroNet(records[2]), -120);
  assert.deepEqual(chipLine(records, 1500), [1500, 1480, 1820, 1700, 2200, 1300]);
  assert.deepEqual(handLines([record(1, 0, [])]).map((l) => [l.best, l.worst]), [[false, false]], 'no win and no loss: nothing marked');
});

test('how a game finished, in words, and the totals over the games played', () => {
  assert.equal(finishWords({ place: 1, players: 6 }), 'You won');
  assert.equal(finishWords({ place: 2, players: 6 }), 'You finished 2nd of 6');
  assert.equal(finishWords({ abandoned: true, hands: 14 }), 'Abandoned after 14 hands');
  assert.equal(finishWords({ abandoned: true, hands: 1 }), 'Abandoned after 1 hand');
  assert.deepEqual([{ place: 1, players: 4 }, { place: 3, players: 5 }, { abandoned: true }].map(finishShort), ['Won', '3rd of 5', 'Abandoned']);
  assert.equal(chipsShort({ place: 1, stack: 1500, chips: 7500, ended: 9000 }), '9,000 chips');
  assert.equal(chipsShort({ place: 2, stack: 1500, chips: -1500, ended: 0 }), 'ended with 0');
  assert.equal(chipsShort({ place: 3, stack: 1500, chips: -1500 }), 'ended with 0', 'a game filed before the end was kept');
  assert.equal(chipsShort({ abandoned: true, stack: 1500, chips: 0, ended: 1240 }), 'had 1,240 of 1,500');
  assert.equal(chipsShort({ abandoned: true, stack: 1500, chips: 0 }), '');
  assert.deepEqual(totals([]), { games: 0, wins: 0, average: null });
  assert.deepEqual(totals([{ place: 1 }, { place: 4 }, { abandoned: true, place: null }, { place: 1 }]), { games: 3, wins: 2, average: 2 });
});

test('what happens at the table is said in plain words', () => {
  const names = { opp1: 'Ben' };
  assert.equal(sayEvent({ type: 'action', id: 'opp1', action: 'raise', to: 1500, paid: 1480 }, names), 'Ben raises to 1,500.');
  assert.equal(sayEvent({ type: 'action', id: 'opp1', action: 'call', to: 720, paid: 700, allIn: true }, names), 'Ben calls 700, all-in.');
  assert.equal(sayEvent({ type: 'action', id: HERO, action: 'fold' }, names), 'You fold.');
  assert.equal(sayEvent({ type: 'action', id: HERO, action: 'bet', to: 40, paid: 40 }, names), 'You bet 40.');
  assert.equal(sayEvent({ type: 'action', id: 'opp1', action: 'check' }, names), 'Ben checks.');
  assert.equal(sayEvent({ type: 'street', street: 'flop' }, names), 'The flop.');

  assert.equal(chipWords({ did: 'fold', bet: 0 }), 'Fold');
  assert.equal(chipWords({ did: 'check', bet: 0 }), 'Check');
  assert.equal(chipWords({ did: null, bet: 0 }), null);
  assert.equal(chipWords({ did: 'bb', bet: 20 }), 'BB 20');
  assert.equal(chipWords({ did: 'call', bet: 50 }), 'Call 50');
  assert.equal(chipWords({ did: 'raise', bet: 1500 }), 'Raise to 1,500');
  assert.equal(chipWords({ did: 'raise', bet: 720, allIn: true }), 'All-in 720');

  const end = {
    net: { hero: -120, opp1: 340 }, made: { opp1: 'Pair of nines' }, out: [{ id: 'opp2', place: 5 }],
    pots: [{ amount: 300, winners: [{ id: 'opp1', amount: 300 }] }, { amount: 40, winners: [{ id: 'opp1', amount: 40 }] }],
  };
  assert.deepEqual(endWords(end, { opp1: 'Ben', opp2: 'Cal' }, 6), {
    headline: 'You lost 120',
    lines: ['Ben takes the pot of 340 with a pair of nines.', 'Cal is out, in 5th place of 6.'],
  });
  const won = endWords({ net: { hero: 340 }, made: {}, out: [{ id: HERO, place: 3 }], pots: [{ amount: 340, winners: [{ id: HERO, amount: 340 }] }] }, {}, 6);
  assert.equal(won.headline, 'You won 340');
  assert.deepEqual(won.lines, ['You take the pot of 340.', 'You are out, in 3rd place.']);
  // a pot shared is said once, with what each gets
  const split = endWords({ net: { hero: 0, opp1: 0 }, made: { opp1: 'Pair of twos', hero: 'Pair of twos' }, out: [], pots: [{ amount: 90, winners: [{ id: HERO, amount: 45 }, { id: 'opp1', amount: 45 }] }] }, { opp1: 'Ana' }, 6);
  assert.deepEqual(split, { headline: 'You got your chips back', lines: ['You and Ana split the pot of 90: 45 each, both with a pair of twos.'] });
  const odd = endWords({ net: { hero: -100 }, made: { opp1: 'Straight, ten high', opp2: 'Straight, ten high' }, heroMade: 'Two pair, kings and fours', out: [],
    pots: [{ amount: 91, winners: [{ id: 'opp1', amount: 46 }, { id: 'opp2', amount: 45 }] }] }, { opp1: 'Ana', opp2: 'Ben' }, 6);
  assert.deepEqual(odd.lines, ['Ana and Ben split the pot of 91: Ana 46, Ben 45, both with a straight, ten high.', 'You had two pair, kings and fours.']);
  const sides = endWords({ net: { hero: 100 }, made: { hero: 'Flush, ace high', opp2: 'Pair of sevens, Ace kicker' }, out: [],
    pots: [{ amount: 300, winners: [{ id: HERO, amount: 300 }] }, { amount: 400, winners: [{ id: 'opp2', amount: 400 }] }] }, { opp2: 'Ben' }, 6);
  assert.deepEqual(sides.lines, ['You take the main pot of 300 with a flush, ace high.', 'Ben takes a side pot of 400 with a pair of sevens, ace kicker.']);
  const nothing = { net: { hero: 0 }, made: {}, out: [], pots: [] };
  assert.equal(endWords(nothing, {}, 6, true).headline, 'You folded', 'a fold that cost nothing');
  assert.equal(endWords(nothing, {}, 6).headline, 'You got your chips back', 'a split pot');
  assert.equal(endWords({ ...nothing, net: { hero: -20 } }, {}, 6, true).headline, 'You lost 20', 'a blind folded is a loss');
  assert.equal(endWords({ ...nothing, net: {} }, {}, 6).headline, 'Hand over');
});

test('which events are shown in one go', () => {
  const action = { type: 'action' };
  assert.equal(together(action, 'action'), false, 'each action is seen by itself');
  assert.equal(together(action, 'street'), false);
  assert.equal(together(action, 'handEnd'), true, 'the last fold and the result');
  assert.equal(together({ type: 'deal' }, 'post'), true);
  assert.equal(together({ type: 'post' }, 'post'), true);
  assert.equal(together(action, 'needHero'), true);
  assert.equal(together({ type: 'showdown' }, 'handEnd'), true);
  assert.equal(together({ type: 'handEnd' }, 'deal'), false, 'the next hand waits to be asked for');
  assert.equal(together({ type: 'handEnd' }, 'gameEnd'), false);
  assert.equal(together(action, null), false);
});

// ---- Where games are kept

/** A stand-in for the browser's storage that takes `room` characters and then refuses, as a full one does. */
function fakeStorage(room = Infinity) {
  const kept = new Map();
  const size = () => [...kept].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    kept,
    getItem: (k) => (kept.has(k) ? kept.get(k) : null),
    removeItem: (k) => { kept.delete(k); },
    setItem(k, v) {
      const before = kept.get(k);
      kept.set(k, String(v));
      if (size() > room) {
        if (before === undefined) kept.delete(k); else kept.set(k, before);
        throw new Error('QuotaExceededError');
      }
    },
  };
}
const line = (k, more = {}) => ({ id: `g${k}`, date: k, players: 6, preset: 'home', stack: 1500, hands: 10 + k, place: (k % 6) + 1, abandoned: false, chips: -1500, ...more });
const rest = (size = 10) => ({ setup: DEFAULT_SETUP, names: {}, opponents: [], records: [{ hand: 1, players: [], holes: [], net: [], pad: 'x'.repeat(size) }] });
const inProgress = (more = {}) => ({ id: 'a', setup: DEFAULT_SETUP, names: {}, hand: 3, chips: 1240, save: { v: 2 }, ...more });

test('the options and the last set-up are remembered, apart from the app\'s own progress', () => {
  const fake = fakeStorage();
  saved.useStorage(fake);
  assert.deepEqual(saved.options(), { chance: false, cards: false, pace: 'auto', advisor: false });
  assert.equal(saved.lastSetup(), null);
  saved.setOption('chance', true);
  saved.setOption('pace', 'step');
  saved.saveSetup({ ...DEFAULT_SETUP, players: 4 });
  assert.deepEqual(saved.options(), { chance: true, cards: false, pace: 'step', advisor: false });
  assert.equal(saved.lastSetup().players, 4);
  assert.deepEqual([...fake.kept.keys()], ['learn-poker:games:v1']);
  for (const key of fake.kept.keys()) assert.match(key, /^learn-poker:games?:/, 'its own keys');
});

test('the game in progress is kept, read back and cleared', () => {
  saved.useStorage(fakeStorage());
  assert.equal(saved.current(), null);
  assert.equal(saved.saveCurrent(inProgress()), true);
  assert.equal(saved.current().chips, 1240);
  saved.clearCurrent();
  assert.equal(saved.current(), null);
  saved.useStorage({ getItem: () => 'not json{', setItem() {}, removeItem() {} });
  assert.equal(saved.current(), null, 'something unreadable is no game');
  assert.deepEqual(saved.games(), []);
});

test('the last twenty games are kept in full, older ones as a line', () => {
  const fake = fakeStorage();
  saved.useStorage(fake);
  for (let k = 1; k <= 25; k++) saved.fileGame(line(k), rest());
  const lines = saved.games();
  assert.equal(lines.length, 25);
  assert.deepEqual(lines.slice(0, 3).map((g) => g.id), ['g25', 'g24', 'g23'], 'newest first');
  assert.equal(lines.filter((g) => g.full).length, saved.KEEP_FULL);
  assert.ok(lines.slice(0, 20).every((g) => g.full) && lines.slice(20).every((g) => !g.full));
  assert.ok(saved.fullGame('g25').records.length === 1 && saved.fullGame('g6'));
  assert.equal(saved.fullGame('g5'), null, 'the twenty-first has only its line left');
  assert.equal(lines[24].hands, 11, 'and the line still says what happened');
  assert.equal([...fake.kept.keys()].filter((k) => /^learn-poker:game:g/.test(k)).length, 20);
  // the totals still count the games whose hands are gone
  assert.equal(totals(lines).games, 25);
  // filing the same game twice keeps one line
  saved.fileGame(line(25, { hands: 99 }), rest());
  assert.equal(saved.games().filter((g) => g.id === 'g25').length, 1);
  assert.equal(saved.games()[0].hands, 99);
});

test('only so many lines are kept', () => {
  saved.useStorage(fakeStorage());
  for (let k = 1; k <= saved.KEEP_LINES + 5; k++) saved.fileGame(line(k), rest(1));
  assert.equal(saved.games().length, saved.KEEP_LINES);
  assert.equal(saved.games()[0].id, `g${saved.KEEP_LINES + 5}`);
});

test('when the browser is full the oldest games lose their hands, and the newest is still kept', () => {
  const fake = fakeStorage(30000);
  saved.useStorage(fake);
  for (let k = 1; k <= 8; k++) saved.fileGame(line(k), rest(5000)); // about six fit
  const lines = saved.games();
  assert.equal(lines.length, 8, 'every line is still there');
  assert.ok(lines[0].full && saved.fullGame('g8'), 'the newest is kept in full');
  const full = lines.filter((g) => g.full).map((g) => g.id);
  assert.ok(full.length >= 3 && full.length < 8);
  assert.deepEqual(full, lines.slice(0, full.length).map((g) => g.id), 'the ones dropped are the oldest');
  for (const g of lines) assert.equal(!!saved.fullGame(g.id), g.full);
  // the game in progress makes room for itself the same way
  assert.equal(saved.saveCurrent(inProgress({ id: 'now', save: { pad: 'y'.repeat(12000) } })), true);
  assert.ok(saved.current());
  assert.ok(saved.games().filter((g) => g.full).length < full.length);
  // and one game too big for the browser by itself is kept as a line only
  saved.useStorage(fakeStorage(2000));
  saved.fileGame(line(1), rest(5000));
  assert.deepEqual(saved.games().map((g) => [g.id, g.full]), [['g1', false]]);
  assert.equal(saved.fullGame('g1'), null);
});

test('a finished game is filed with its result, its reveal and the hands the hero was dealt', async () => {
  await loadData();
  const game = createGame({ ...gameOptions({ ...DEFAULT_SETUP, players: 4, stack: 400 }, 'file-1') });
  for (let k = 0; k < 200000; k++) {
    const e = game.next();
    if (e.type === 'needHero') { const legal = game.legal(); game.act({ type: (legal.actions.find((a) => a.type === 'check' || a.type === 'call')).type }); }
    if (e.type === 'gameEnd') break;
  }
  assert.ok(game.over);
  // the hero may be out with others still playing: the page lets them finish a few hands at a time
  for (let k = 0; !game.playOutSome(3); k++) assert.ok(k < 100);
  const kept = { id: 'k1', setup: { ...DEFAULT_SETUP, players: 4, stack: 400 }, names: { opp1: 'Ana', opp2: 'Ben', opp3: 'Cal' } };
  const { line: listed, rest: more } = gameToFile(kept, game);
  const summary = game.summary({ reveal: true });
  assert.equal(listed.place, summary.place);
  assert.ok(listed.place >= 1 && listed.place <= 4);
  assert.equal(listed.chips, listed.place === 1 ? 1200 : -400);
  assert.equal(listed.abandoned, false);
  assert.equal(more.opponents.length, 3);
  for (const o of more.opponents) { assert.ok(o.name && o.description && o.place >= 1); }
  assert.deepEqual([listed.place, ...more.opponents.map((o) => o.place)].sort(), [1, 2, 3, 4]);
  assert.ok(more.records.length >= 1 && more.records.every((r) => r.players.some((p) => p.id === HERO)));
  assert.equal(listed.hands, more.records.length);
  assert.equal(chipLine(more.records, 400).at(-1), 400 + listed.chips);
  const dropped = gameToFile(kept, game, { abandoned: true }).line;
  assert.deepEqual([dropped.abandoned, dropped.place, dropped.chips], [true, null, 0]);
  assert.equal(listed.ended, listed.place === 1 ? 1600 : 0);
  assert.equal(listed.peak, Math.max(...chipLine(more.records, 400)));
  assert.equal(dropped.ended, listed.ended);
  // small enough to keep twenty of
  assert.ok(JSON.stringify({ ...listed, ...more }).length < 150000);
});

test('what is read back is checked: a wrong shape is no game, and never an error', () => {
  const put = (key, value) => { const fake = fakeStorage(); fake.setItem(key, JSON.stringify(value)); saved.useStorage(fake); };
  for (const bad of [5, 'text', [], { id: 'a' }, { ...inProgress(), setup: null }, { ...inProgress(), setup: { players: 9 } }, { ...inProgress(), save: 'x' }, { ...inProgress(), names: null }, { ...inProgress(), chips: 'many' }]) {
    put('learn-poker:game:current', bad);
    assert.equal(saved.current(), null);
  }
  put('learn-poker:games:v1', { options: { pace: 'warp', chance: 'yes', cards: true }, setup: { players: 'six' }, games: [line(1), null, 'x', { id: 7 }, line(2, { hands: 'lots' })] });
  assert.deepEqual(saved.options(), { chance: false, cards: true, pace: 'auto', advisor: false });
  assert.equal(saved.lastSetup(), null);
  assert.deepEqual(saved.games().map((g) => g.id), ['g1']);
  for (const bad of [[], { ...line(1), ...rest(), records: 'none' }, { ...line(1), ...rest(), records: [null] }, { ...line(1), ...rest(), opponents: [{}] }, { ...rest() }]) {
    put('learn-poker:game:g1', bad);
    assert.equal(saved.fullGame('g1'), null);
  }
});

test('the games kept in full are held under a size, so they cannot fill the browser', () => {
  const fake = fakeStorage();
  saved.useStorage(fake);
  const big = Math.floor(saved.KEEP_BYTES / 4);
  for (let k = 1; k <= 6; k++) saved.fileGame(line(k), rest(big));
  const lines = saved.games();
  assert.equal(lines.length, 6);
  assert.deepEqual(lines.filter((g) => g.full).map((g) => g.id), ['g6', 'g5', 'g4'], 'the newest that fit');
  const size = [...fake.kept].filter(([k]) => /^learn-poker:game:g/.test(k)).reduce((n, [, v]) => n + v.length, 0);
  assert.ok(size <= saved.KEEP_BYTES);
  // one game over the size by itself is kept as its line
  saved.fileGame(line(7), rest(saved.KEEP_BYTES + 10));
  assert.equal(saved.games()[0].full, false);
  assert.equal(saved.fullGame('g7'), null);
});

test('past games can be deleted without touching the game in progress or the options', () => {
  const fake = fakeStorage();
  saved.useStorage(fake);
  saved.setOption('pace', 'step');
  saved.saveCurrent(inProgress());
  for (let k = 1; k <= 3; k++) saved.fileGame(line(k), rest());
  saved.deleteGames();
  assert.deepEqual(saved.games(), []);
  assert.equal(saved.fullGame('g3'), null);
  assert.deepEqual([...fake.kept.keys()].sort(), ['learn-poker:game:current', 'learn-poker:games:v1']);
  assert.equal(saved.options().pace, 'step');
  assert.ok(saved.current());
});

test('a game in progress that cannot be read any more is filed as abandoned, with a word about it', () => {
  saved.useStorage(fakeStorage());
  const kept = inProgress({ id: 'old', hand: 12, chips: 900, names: { opp1: 'Ana' }, save: { v: 1 } });
  saved.saveCurrent(kept);
  assert.throws(() => restoreGame(kept.save), /version/);
  fileBroken(kept);
  assert.equal(saved.current(), null);
  const [g] = saved.games();
  assert.deepEqual([g.id, g.abandoned, g.place, g.hands, g.ended], ['old', true, null, 12, 900]);
  assert.match(saved.takeNotice(), /could not be opened/);
  assert.equal(saved.takeNotice(), '', 'said once');
  assert.equal(finishShort(g), finishShort({ abandoned: true }));
});

test('where the raise row starts: three big blinds and one per caller, three times a raise, half the pot', () => {
  const size = { min: 40, max: 1500, presets: [{ name: 'min', amount: 40 }, { name: 'half', amount: 75 }, { name: 'pot', amount: 150 }, { name: 'allin', amount: 1500 }] };
  const seat = (did, bet) => ({ did, bet });
  const pre = (players) => ({ street: 0, bb: 20, players });
  assert.equal(usualRaise(pre([seat('sb', 10), seat('bb', 20), seat('fold', 0)]), size), 60);
  assert.equal(usualRaise(pre([seat('sb', 10), seat('bb', 20), seat('call', 20), seat('call', 20)]), size), 100, 'one more for each player who only called');
  assert.equal(usualRaise(pre([seat('sb', 10), seat('bb', 20), seat('raise', 60), seat('call', 60)]), { ...size, min: 100 }), 180, 'three times the raise');
  assert.equal(usualRaise(pre([seat('sb', 10), seat('bb', 20), seat('raise', 600)]), { ...size, min: 1180 }), 1500, 'never more than the chips there are');
  assert.equal(usualRaise(pre([seat('sb', 10), seat('bb', 20)]), { ...size, min: 80 }), 80, 'never less than the least allowed');
  assert.equal(usualRaise({ street: 1, bb: 20, players: [] }, size), 75);
});

test('with a player all-in for less the pot is shown in its parts', () => {
  const view = newView();
  const players = [{ id: 'opp1', seat: 0, stack: 100, pos: 'SB' }, { id: HERO, seat: 1, stack: 500, pos: 'BB' }, { id: 'opp2', seat: 2, stack: 500, pos: 'BTN' }];
  apply(view, { type: 'deal', hand: 1, level: 0, sb: 10, bb: 20, button: 'opp2', players, cards: { [HERO]: ['2c', 'Ah'] } });
  apply(view, { type: 'post', id: 'opp1', blind: 'sb', amount: 10, stack: 90, pot: 10 });
  apply(view, { type: 'post', id: HERO, blind: 'bb', amount: 20, stack: 480, pot: 30 });
  assert.deepEqual(potParts(view), { total: 20, main: null, side: null, hero: null }, 'one pot; the big blind is matched only as far as the small');
  apply(view, { type: 'action', id: 'opp2', action: 'raise', to: 300, paid: 300, stack: 200, pot: 330 });
  apply(view, { type: 'action', id: 'opp1', action: 'call', to: 100, paid: 90, stack: 0, allIn: true, pot: 420 });
  let parts = potParts(view);
  assert.deepEqual([parts.main, parts.side], [220, 0], 'so far nobody has matched the raise beyond the short stack and the blind');
  apply(view, { type: 'action', id: HERO, action: 'call', to: 300, paid: 280, stack: 200, pot: 700 });
  parts = potParts(view);
  assert.deepEqual([parts.total, parts.main, parts.side, parts.hero], [700, 300, 400, null]);
  // the hero all-in for less than the others: what the hero can win
  const two = newView();
  apply(two, { type: 'deal', hand: 1, level: 0, sb: 10, bb: 20, button: 'opp2', players: [players[0], { ...players[1], stack: 150 }, players[2]].map((p) => ({ ...p, stack: p.id === 'opp1' ? 500 : p.stack })), cards: {} });
  apply(two, { type: 'action', id: 'opp2', action: 'raise', to: 400, paid: 400, stack: 100, pot: 400 });
  apply(two, { type: 'action', id: 'opp1', action: 'call', to: 400, paid: 400, stack: 100, pot: 800 });
  apply(two, { type: 'action', id: HERO, action: 'call', to: 150, paid: 150, stack: 0, allIn: true, pot: 950 });
  parts = potParts(two);
  assert.deepEqual([parts.total, parts.hero, parts.main, parts.side], [950, 450, 450, 500]);
});

test('the hero\'s cards are shown high card first, and there are names enough', () => {
  assert.deepEqual(highFirst(['4c', 'Kd']), ['Kd', '4c']);
  assert.deepEqual(highFirst(['As', 'Kd']), ['As', 'Kd']);
  assert.deepEqual(highFirst(['Th', 'Ts']), ['Th', 'Ts']);
  assert.deepEqual(heroCards(record(1, 0, [], '7hAc')), ['Ac', '7h']);
  assert.ok(NAMES.length >= 20 && new Set(NAMES).size === NAMES.length && NAMES.every((n) => n.length <= 4));
});
