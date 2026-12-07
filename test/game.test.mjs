// The game against the computer's opponents (js/game): chips are never made or
// lost, the blinds rise, players go out and the game ends, the same seed gives
// the same game, a game saved mid-hand carries on as if it had not stopped, a
// recorded hand replays to the events it was played with, the hero is shown
// nothing hidden, the win percentages are right, and every action offered to
// the hero is one the engine accepts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadData, createGame, restoreGame, replay, newView, applyEvent, winChance, trueChances, HERO, PRESETS, DEFAULT_SCHEDULE,
} from '../js/game/session.js';
import { makeRng } from '../js/game/rng.js';
import { Hand, makeTable } from '../js/game/hand.js';

await loadData();

// ---- Heroes. Each is (legal, random) -> an action for game.act.

const offered = (legal, type) => legal.actions.find((a) => a.type === type);
const sizing = (legal) => offered(legal, 'bet') || offered(legal, 'raise');
const passive = (legal) => offered(legal, 'check') || offered(legal, 'call');
const fold = (legal) => offered(legal, 'check') || offered(legal, 'fold');

const HEROES = {
  // anything legal, any legal amount
  random(legal, random) {
    const a = legal.actions[random.int(legal.actions.length)];
    if (a.type !== 'bet' && a.type !== 'raise') return { type: a.type };
    const how = random.int(3);
    if (how === 0) return { type: a.type, amount: a.presets[random.int(a.presets.length)].amount };
    if (how === 1) return { type: a.type, amount: a.min + random.int(Math.min(a.max - a.min, 400) + 1) };
    return { type: a.type, amount: a.min + random.int(a.max - a.min + 1) };
  },
  caller: (legal) => ({ type: passive(legal).type }),
  folder: (legal) => ({ type: fold(legal).type }),
  shover(legal) {
    const size = sizing(legal);
    return size ? { type: size.type, amount: size.max } : { type: passive(legal).type };
  },
  // raises the minimum whenever it can: long hands, many streets, many small raises
  pest(legal, random) {
    const size = sizing(legal);
    if (size && random.int(3)) return { type: size.type, amount: size.min };
    return { type: passive(legal).type };
  },
};

const QUICK = { everyHands: 4, levels: [[10, 20], [20, 40], [40, 80], [80, 160], [150, 300], [300, 600], [500, 1000]] };

/** Plays a whole game. Returns { game, events, hands: the events of each hand }. `each` sees every event as it is taken. */
function playGame(options, heroName, each = () => {}) {
  const game = createGame(options);
  const random = makeRng(`hero:${options.seed}:${heroName}`);
  const events = [];
  for (let guard = 0; guard < 200000; guard++) {
    const event = game.next();
    events.push(event);
    each(event, game);
    if (event.type === 'needHero') game.act(HEROES[heroName](game.legal(), random));
    if (event.type === 'gameEnd') return { game, events, hands: byHand(events) };
  }
  throw new Error('The game did not end');
}

function byHand(events) {
  const hands = [];
  for (const e of events) {
    if (e.type === 'deal') hands.push([]);
    if (e.type !== 'gameEnd') hands[hands.length - 1].push(e);
  }
  return hands;
}

const sum = (list) => list.reduce((a, b) => a + b, 0);
const plain = (x) => JSON.parse(JSON.stringify(x));

// ---- Chips

// Everything that must add up in one hand's events.
function checkHand(events, total, playersLeft) {
  const deal = events[0];
  const end = events[events.length - 1];
  assert.equal(deal.type, 'deal');
  assert.equal(end.type, 'handEnd');
  const paid = sum(events.filter((e) => e.type === 'post' || e.type === 'action').map((e) => (e.type === 'post' ? e.amount : e.paid)));
  const pots = sum(end.pots.map((p) => p.amount));
  assert.equal(pots + (end.returned ? end.returned.amount : 0), paid, 'the pots and the uncalled bet are what was put in');
  assert.equal(sum(Object.values(end.net)), 0, 'what is won is what is lost');
  for (const pot of end.pots) {
    assert.equal(sum(pot.winners.map((w) => w.amount)), pot.amount);
    for (const w of pot.winners) assert.ok(pot.eligible.includes(w.id), 'a pot goes to someone who can win it');
  }
  for (const p of deal.players) assert.equal(end.stacks[p.id], p.stack + end.net[p.id]);
  // the running numbers in the events agree with the engine's final ones
  const stack = Object.fromEntries(deal.players.map((p) => [p.id, p.stack]));
  let pot = 0;
  for (const e of events) {
    if (e.type !== 'post' && e.type !== 'action') continue;
    const put = e.type === 'post' ? e.amount : e.paid;
    stack[e.id] -= put;
    pot += put;
    assert.equal(e.stack, stack[e.id]);
    assert.equal(e.pot, pot);
    assert.equal(e.allIn, e.action !== 'fold' && stack[e.id] === 0);
  }
  if (playersLeft !== undefined) assert.equal(sum(Object.values(end.stacks)) + playersLeft, total);
}

test('chips are conserved in every hand, whoever the hero is and however many play', () => {
  let games = 0, hands = 0, sidePots = 0, early = 0, returned = 0, split = 0, allInPosts = 0;
  for (const heroName of Object.keys(HEROES)) {
    for (const players of [4, 5, 6]) {
      for (let seed = 1; seed <= (heroName === 'random' ? 12 : 4); seed++) {
        const options = { seed: `${heroName}-${players}-${seed}`, players, startStack: 1500, schedule: QUICK, preset: PRESETS[seed % PRESETS.length], playOut: seed % 2 === 0 };
        const total = players * 1500;
        const { game, hands: played } = playGame(options, heroName, (event, g) => {
          if (event.type !== 'handEnd') return;
          const view = g.view();
          assert.equal(sum(view.players.map((p) => p.stack)), total, 'the stacks on the table are all the chips');
        });
        for (const events of played) {
          checkHand(events);
          const end = events[events.length - 1];
          hands++;
          if (end.pots.length > 1) sidePots++;
          if (end.returned) returned++;
          if (end.pots.some((p) => p.winners.length > 1)) split++;
          if (events.some((e) => e.type === 'showdown' && e.early)) early++;
          if (events.some((e) => e.type === 'post' && e.allIn)) allInPosts++;
        }
        // the records say the same, the hands the hero did not see included
        for (const record of game.history) {
          assert.equal(sum(record.net), 0);
          assert.equal(sum(record.players.map((p) => p.stack)) <= total, true);
        }
        assert.equal(game.summary().heroChips, game.places[HERO] === 1 ? total : 0);
        games++;
      }
    }
  }
  // the awkward cases all came up
  assert.ok(games >= 84 && hands > 1000, `${games} games, ${hands} hands`);
  assert.ok(sidePots > 20, `side pots: ${sidePots}`);
  assert.ok(early > 50, `all-in before the river: ${early}`);
  assert.ok(returned > 100, `uncalled bets returned: ${returned}`);
  assert.ok(split > 0, `split pots: ${split}`);
  assert.ok(allInPosts > 0, `blinds that put a player all-in: ${allInPosts}`);
});

test('a side pot goes only to those who paid into it, and an all-in before the river turns the hands up first', () => {
  let seen = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { hands } = playGame({ seed: `side-${seed}`, players: 6, schedule: QUICK, preset: 'callers' }, 'shover');
    for (const events of hands) {
      const end = events[events.length - 1];
      const types = events.map((e) => e.type);
      const show = events.find((e) => e.type === 'showdown');
      if (show && show.early) {
        assert.ok(show.shows.every((s) => s.cards), 'everyone still in shows');
        const streetsAfter = types.slice(types.indexOf('showdown')).filter((t) => t === 'street').length;
        assert.ok(streetsAfter >= 1, 'the rest of the board comes after the hands');
        assert.equal(end.board.length, 5);
      }
      if (end.pots.length < 2) continue;
      seen++;
      // what each player put in over the hand
      const put = {};
      for (const e of events) if (e.type === 'post' || e.type === 'action') put[e.id] = (put[e.id] || 0) + (e.type === 'post' ? e.amount : e.paid);
      if (end.returned) put[end.returned.id] -= end.returned.amount;
      // the pots are layers: each is paid into equally by its eligible players, plus dead money from those who folded
      const main = end.pots.reduce((a, b) => (a.eligible.length >= b.eligible.length ? a : b));
      const shortest = Math.min(...main.eligible.map((id) => put[id]));
      const mainSize = sum(Object.values(put).map((x) => Math.min(x, shortest)));
      assert.equal(main.amount, mainSize, 'the main pot is the shortest stack matched by everyone');
      for (const pot of end.pots) {
        for (const w of pot.winners) assert.ok(pot.eligible.includes(w.id));
        // nobody wins a pot from which a better shown hand is not excluded: the winners all showed
        if (show) for (const w of pot.winners) assert.ok(show.shows.find((s) => s.id === w.id).cards, 'a winner shows');
      }
    }
  }
  assert.ok(seen >= 10, `hands with side pots: ${seen}`);
});

// ---- The shape of a game

test('the blinds rise on schedule', () => {
  const schedule = { everyHands: 3, levels: [[5, 10], [10, 20], [25, 50], [50, 100], [100, 200]] };
  const { hands, game } = playGame({ seed: 'blinds', players: 6, startStack: 1000, schedule, playOut: true }, 'folder');
  assert.ok(hands.length > 9);
  hands.forEach((events, k) => {
    const deal = events[0];
    const level = Math.min(schedule.levels.length - 1, Math.floor(k / 3));
    assert.equal(deal.hand, k + 1);
    assert.deepEqual([deal.level, deal.sb, deal.bb], [level, ...schedule.levels[level]]);
    assert.equal(deal.blindsUp, k > 0 && k % 3 === 0 && k / 3 < schedule.levels.length);
    const posts = events.filter((e) => e.type === 'post');
    assert.deepEqual(posts.map((p) => p.blind), ['sb', 'bb']);
    for (const p of posts) assert.ok(p.amount === (p.blind === 'sb' ? deal.sb : deal.bb) || p.allIn, 'a blind is paid in full unless it is all the player has');
  });
  // the hands played after the hero went out start from the blinds the hero left at and only go up
  const seen = hands.length;
  game.history.slice(0, seen).forEach((record, k) => assert.equal(record.bb, schedule.levels[Math.min(4, Math.floor(k / 3))][1]));
  game.history.slice(seen).forEach((record, k) => assert.equal(record.bb, game.history[seen - 1].bb * 2 ** Math.floor(k / 4), `unseen hand ${k + 1}`));
  // no schedule: the blinds asked for, and they stay
  const flat = playGame({ seed: 'flat', players: 4, startStack: 200, sb: 1, bb: 2 }, 'shover');
  for (const events of flat.hands) assert.deepEqual([events[0].sb, events[0].bb, events[0].blindsUp], [1, 2, false]);
});

test('players go out one by one, the table shrinks to heads-up, and the game ends', () => {
  let heroWins = 0, headsUp = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const players = 4 + (seed % 3);
    const heroName = ['shover', 'caller', 'random'][seed % 3];
    const { game, events, hands } = playGame({ seed: `out-${seed}`, players, schedule: QUICK, playOut: true }, heroName);
    const end = events[events.length - 1];
    const summary = game.summary();
    // every place 1..n is taken once
    assert.deepEqual(Object.values(end.places).sort(), Array.from({ length: players }, (_, k) => k + 1));
    assert.equal(Object.keys(end.places).length, players);
    assert.equal(end.place, end.places[HERO]);
    assert.equal(end.places[end.winner], 1);
    assert.equal(summary.place, end.place);
    assert.equal(end.hands, hands.length);
    assert.equal(summary.heroNet.length, hands.length);
    if (end.place === 1) heroWins++;
    // nobody is dealt in after going out, and the places come in order
    const gone = new Set();
    let left = players;
    for (const hand of hands) {
      const deal = hand[0];
      assert.equal(deal.players.length, left);
      for (const p of deal.players) assert.ok(!gone.has(p.id) && p.stack > 0);
      const ids = deal.players.map((p) => p.id);
      assert.equal(ids[ids.length - 1], deal.button, 'the button acts last after the flop');
      if (left === 2) {
        headsUp++;
        assert.deepEqual(deal.players.map((p) => p.pos), ['BB', 'SB']);
        const firstAct = hand.find((e) => e.type === 'action' || e.type === 'needHero');
        if (firstAct && !hand.find((e) => e.type === 'post' && e.allIn)) assert.equal(firstAct.id, deal.button, 'heads-up the button is the small blind and acts first');
      }
      const handEnd = hand[hand.length - 1];
      for (const o of handEnd.out) {
        assert.equal(handEnd.stacks[o.id], 0);
        assert.equal(o.place, left - handEnd.out.filter((x) => x.place > o.place).length);
        gone.add(o.id);
      }
      left -= handEnd.out.length;
    }
    // the game is over: asking again gives the same end, and the hero cannot act
    assert.equal(game.over, true);
    assert.deepEqual(game.next(), end);
    assert.equal(game.legal(), null);
    assert.throws(() => game.act({ type: 'fold' }));
    // once over, the opponents are revealed, in plain words
    for (const o of summary.opponents) {
      assert.ok(o.place >= 1 && o.kind && o.description.length > 10, JSON.stringify(o));
    }
  }
  assert.ok(heroWins >= 1 && heroWins < 30, `the hero won ${heroWins} of 30`);
  assert.ok(headsUp > 20, `heads-up hands seen by the hero: ${headsUp}`);
});

test('without playOut the game stops when the hero goes out, and playOut() then finishes it', () => {
  let checked = 0;
  for (let seed = 1; seed <= 8 && checked < 3; seed++) {
    const options = { seed: `stop-${seed}`, players: 6, schedule: QUICK };
    const { game, events } = playGame(options, 'shover');
    const end = events[events.length - 1];
    if (end.place === 1 || end.place === 2) continue;
    checked++;
    assert.equal(end.winner, null);
    assert.ok(Object.keys(end.places).length < 6);
    const handsSeen = game.history.length;
    const summary = game.playOut();
    assert.deepEqual(Object.values(summary.places).sort(), [1, 2, 3, 4, 5, 6]);
    assert.ok(game.history.length > handsSeen);
    assert.equal(summary.hands, handsSeen);
    assert.ok(game.history.slice(handsSeen).every((r) => !r.players.some((p) => p.id === HERO)));
    // the same as a game asked to play out from the start
    const other = playGame({ ...options, playOut: true }, 'shover');
    assert.deepEqual(other.game.summary().places, summary.places);
    assert.deepEqual(plain(other.game.history), plain(game.history));
    // and a played-out game saves and comes back played out
    assert.deepEqual(restoreGame(JSON.stringify(game)).summary(), game.summary());
  }
  assert.equal(checked, 3);
});

test('the options are checked, and the hero sits where asked', () => {
  for (let seat = 0; seat < 5; seat++) {
    const game = createGame({ seed: 3, players: 5, heroSeat: seat });
    assert.equal(game.view().players.find((p) => p.hero).seat, seat);
    assert.deepEqual(game.view().players.map((p) => p.stack), [1500, 1500, 1500, 1500, 1500]);
  }
  const seats = new Set();
  for (let seed = 0; seed < 40; seed++) seats.add(createGame({ seed, players: 6 }).view().players.find((p) => p.hero).seat);
  assert.equal(seats.size, 6, 'left out, the seat is drawn');
  assert.throws(() => createGame({ players: 7 }));
  assert.throws(() => createGame({ preset: 'sharks' }));
  assert.throws(() => createGame({ heroSeat: 6 }));
  assert.throws(() => createGame({ startStack: 0 }));
  // every preset makes a table
  for (const preset of PRESETS) assert.equal(createGame({ seed: 1, preset }).summary({ reveal: true }).opponents.length, 5);
  assert.deepEqual(createGame({ seed: 5, schedule: DEFAULT_SCHEDULE }).run().find((e) => e.type === 'deal').bb, 20);
});

// ---- The same game again

test('the same seed and the same hero give the same game, however it is stepped', () => {
  for (const [seed, heroName] of [['d1', 'random'], ['d2', 'pest'], ['d3', 'caller']]) {
    const options = { seed, players: 6, schedule: QUICK, playOut: true };
    const a = playGame(options, heroName);
    const b = playGame(options, heroName);
    assert.deepEqual(b.events, a.events);
    assert.deepEqual(plain(b.game.history), plain(a.game.history));
    assert.deepEqual(b.game.summary(), a.game.summary());
    // run() in place of next(), and looking between events: no difference
    const game = createGame(options);
    const random = makeRng(`hero:${seed}:${heroName}`);
    const events = [];
    while (!game.over || events[events.length - 1].type !== 'gameEnd') {
      events.push(...game.run(events.length % 2 ? 'hand' : 'hero'));
      game.view(); game.view({ reveal: true }); game.heroEquity(); game.trueEquity(); game.save(); game.summary();
      if (events[events.length - 1].type === 'needHero') game.act(HEROES[heroName](game.legal(), random));
    }
    assert.deepEqual(events, a.events);
  }
  const one = playGame({ seed: 'x1', players: 5 }, 'caller');
  const two = playGame({ seed: 'x2', players: 5 }, 'caller');
  assert.notDeepEqual(one.game.history[0].deck, two.game.history[0].deck);
});

test('a game saved at any point and restored carries on exactly as the one that never stopped', () => {
  let restores = 0;
  for (const [seed, heroName, players] of [['s1', 'random', 6], ['s2', 'pest', 5], ['s3', 'caller', 4], ['s4', 'shover', 6]]) {
    const options = { seed, players, schedule: QUICK, playOut: seed !== 's2' };
    const whole = playGame(options, heroName);
    // the same game, but thrown away and brought back from its saved text again and again
    const when = makeRng(`when:${seed}`);
    const random = makeRng(`hero:${seed}:${heroName}`);
    let game = createGame(options);
    const events = [];
    const maybeRestore = () => {
      if (when.int(3)) return;
      const text = JSON.stringify(game.save());
      const back = restoreGame(text);
      assert.equal(JSON.stringify(back.save()), text, 'saving what was restored gives the same text');
      assert.deepEqual(back.view({ reveal: true }), game.view({ reveal: true }));
      assert.deepEqual(back.legal(), game.legal());
      assert.deepEqual(back.heroEquity(), game.heroEquity());
      game = back;
      restores++;
    };
    for (;;) {
      maybeRestore();
      const event = game.next();
      events.push(event);
      if (event.type === 'needHero') {
        maybeRestore(); // while the hero is thinking
        game.act(HEROES[heroName](game.legal(), random));
      }
      if (event.type === 'gameEnd') break;
    }
    maybeRestore();
    assert.deepEqual(events, whole.events);
    assert.deepEqual(plain(game.history), plain(whole.game.history));
    assert.deepEqual(game.summary(), whole.game.summary());
  }
  assert.ok(restores > 150, `restored ${restores} times`);
  assert.throws(() => restoreGame({ v: 99 }));
});

test('a recorded hand replays to the events it was played with', () => {
  let replayed = 0;
  for (const [seed, heroName, players] of [['r1', 'random', 6], ['r2', 'pest', 5], ['r3', 'shover', 4], ['r4', 'caller', 6], ['r5', 'folder', 6]]) {
    const { game, hands } = playGame({ seed, players, schedule: QUICK, playOut: true }, heroName);
    const records = JSON.parse(JSON.stringify(game.history)); // as read back from storage
    hands.forEach((events, k) => {
      assert.deepEqual(replay(records[k]), events);
      replayed++;
    });
    for (const record of records) {
      // revealed, the replay deals everyone's cards face up and is otherwise the same
      const open = replay(record, { reveal: true });
      const closed = replay(record);
      assert.deepEqual(Object.keys(open[0].cards).sort(), record.players.map((p) => p.id).sort());
      assert.deepEqual(open.slice(1), closed.slice(1));
      // the record on its own says what happened
      assert.equal(record.holes.length, record.players.length);
      assert.equal(new Set(record.deck.match(/../g)).size, 52);
      record.holes.forEach((hole) => assert.ok(record.deck.includes(hole.slice(0, 2)) && hole.length === 4));
      const end = closed[closed.length - 1];
      assert.deepEqual(record.net, record.players.map((p) => end.net[p.id]));
      assert.equal(record.board, end.board.join(''));
      // and the table can be rebuilt from the events
      const table = newView();
      for (const e of closed) applyEvent(table, e);
      for (const p of record.players) assert.equal(table.players.find((x) => x.id === p.id).stack, end.stacks[p.id]);
    }
    assert.ok(records.length > hands.length || game.places[HERO] <= 2, 'the hands played after the hero went out are recorded too');
  }
  assert.ok(replayed > 40, `${replayed} hands replayed`);   // a guard on the sample size: how long these seeded games last depends on the opponents
});

// ---- What the hero may see

const HIDDEN_KEYS = ['profile', 'region', 'kind', 'description', 'competent', 'hothead', 'bluffer', 'mood', 'deck', 'holes'];
function keysOf(value, into = new Set()) {
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) { if (!Array.isArray(value)) into.add(k); keysOf(v, into); }
  }
  return into;
}

test('the hidden view and the events show no card and no fact about an opponent before the game does', () => {
  let looks = 0, mucked = 0;
  for (const [seed, heroName] of [['h1', 'random'], ['h2', 'caller'], ['h3', 'pest']]) {
    let shown = {};
    const { game } = playGame({ seed, players: 6, schedule: QUICK }, heroName, (event, g) => {
      if (event.type === 'deal') {
        shown = {};
        assert.deepEqual(Object.keys(event.cards), event.players.some((p) => p.id === HERO) ? [HERO] : []);
      }
      if (event.type === 'showdown') {
        for (const s of event.shows) { if (s.cards) shown[s.id] = s.cards; else if (s.id !== HERO) mucked++; }
      }
      const hiddenKeys = [...keysOf(event)].filter((k) => HIDDEN_KEYS.includes(k));
      assert.deepEqual(hiddenKeys, [], `${event.type} event`);

      const view = g.view();
      const open = g.view({ reveal: true });
      looks++;
      assert.deepEqual([...keysOf(view)].filter((k) => HIDDEN_KEYS.includes(k)), []);
      const text = JSON.stringify(view);
      for (const p of open.players) {
        const mine = view.players.find((x) => x.id === p.id);
        if (p.hero) { assert.deepEqual(mine.cards, p.cards); continue; }
        assert.ok(p.profile.description && p.profile.region, 'revealed, an opponent is described');
        if (!p.inHand) continue;
        assert.equal(p.cards.length, 2, 'revealed, an opponent in the hand has cards');
        if (shown[p.id]) { assert.deepEqual(mine.cards, p.cards); continue; }
        assert.equal(mine.cards, null);
        // neither card appears anywhere in what the hero is given, unless it is on the board
        // or in the hero's hand by another route (it cannot be: a card is dealt once)
        for (const card of p.cards) assert.ok(!text.includes(`"${card}"`), `${card} of ${p.id} is in the hidden view`);
      }
      if (!g.over) assert.ok(g.summary().opponents.every((o) => !o.description && !o.region));
    });
    assert.ok(game.summary().opponents.every((o) => o.description));
  }
  assert.ok(looks > 500 && mucked > 0, `${looks} looks, ${mucked} hands thrown away unseen`);
});

// ---- Win percentages

test('win percentages: aces against one random hand is about 85%', () => {
  const near = (x, y, tolerance) => assert.ok(Math.abs(x - y) <= tolerance, `${x} is not within ${tolerance} of ${y}`);
  near(winChance(['As', 'Ah'], [], 1).equity, 0.852, 0.02);
  near(winChance(['As', 'Ah'], [], 5).equity, 0.493, 0.025);
  near(winChance(['7c', '2d'], [], 1).equity, 0.346, 0.025);
  near(winChance(['Ah', 'Kh'], ['Qh', 'Jh', 'Th'], 3).equity, 1, 0);
  near(winChance(['2c', '3d'], ['Ah', 'Kh', 'Qh', 'Jh', 'Th'], 2).tie, 1, 0); // the board plays
  near(winChance(['2c', '3d'], ['Ah', 'Kh', 'Qh', 'Jh', 'Th'], 2).equity, 1 / 3, 1e-9);
  assert.deepEqual(winChance(['Ks', 'Qs'], ['2d', '7h'].concat('Kd'), 2, 'a'), winChance(['Ks', 'Qs'], ['2d', '7h', 'Kd'], 2, 'a'));

  const pre = trueChances({ hero: ['As', 'Ah'], opp1: ['Kd', 'Kc'] }, []);
  near(pre.hero, 0.82, 0.025);
  near(pre.hero + pre.opp1, 1, 1e-9);
  const flop = trueChances({ hero: ['As', 'Ah'], opp1: ['Kd', 'Kc'], opp2: ['7h', '8h'] }, ['2c', '9h', 'Td']);
  near(flop.hero + flop.opp1 + flop.opp2, 1, 1e-9);
  near(flop.hero, 0.556, 0.002); // exact from the flop on
  assert.deepEqual(trueChances({ hero: ['As', 'Ah'], opp1: ['Kd', 'Kc'] }, ['2c', '9h', 'Td', '3s', '4s']), { hero: 1, opp1: 0 });

  // in a game: asked at every turn, in keeping with the cards, and never disturbing the game
  let asked = 0, slowest = 0;
  for (const seed of ['e1', 'e2', 'e3', 'e4']) {
    const options = { seed, players: 6, schedule: DEFAULT_SCHEDULE, playOut: true };
    const quiet = playGame(options, 'caller');
    const asking = playGame(options, 'caller', (event, g) => {
      if (event.type !== 'needHero') return;
      const view = g.view();
      const started = performance.now();
      const equity = g.heroEquity();
      slowest = Math.max(slowest, performance.now() - started);
      const truth = g.trueEquity();
      asked++;
      const others = view.players.filter((p) => !p.hero && p.inHand && !p.folded);
      assert.equal(equity.opponents, others.length);
      assert.ok(equity.equity > 0 && equity.equity < 1 && equity.win <= equity.equity);
      assert.deepEqual(g.heroEquity(), equity, 'asked twice, the same answer');
      assert.deepEqual(Object.keys(truth).sort(), [HERO, ...others.map((p) => p.id)].sort());
      near(sum(Object.values(truth)), 1, 1e-9);
      assert.deepEqual(equity, winChance(view.players.find((p) => p.hero).cards, view.board, others.length, `${seed}:equity:${view.hand}:${view.board.length}:${others.map((p) => p.id).join('+')}`));
    });
    assert.deepEqual(asking.events, quiet.events);
  }
  assert.ok(asked > 30, `asked ${asked} times`);
  assert.ok(slowest < 100, `slowest answer ${slowest.toFixed(1)} ms`);
  // between hands and when out of the hand there is nothing to say
  const game = createGame({ seed: 'none' });
  assert.equal(game.heroEquity(), null);
  assert.equal(game.trueEquity(), null);
});

// ---- Legal actions

test('every action offered to the hero is accepted, and nothing else is', () => {
  let turns = 0, refused = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const options = { seed: `legal-${seed}`, players: 4 + (seed % 3), startStack: [1500, 300, 5000][seed % 3], schedule: seed % 4 ? QUICK : null, sb: 5, bb: 10 };
    const game = createGame(options);
    const random = makeRng(`fuzz-${seed}`);
    for (let guard = 0; guard < 4000; guard++) {
      const event = game.next();
      if (event.type === 'gameEnd') break;
      if (event.type !== 'needHero') {
        assert.equal(game.legal(), null);
        assert.throws(() => game.act({ type: 'call' }), /not the hero's turn/);
        continue;
      }
      turns++;
      const legal = game.legal();
      assert.deepEqual(legal, event.legal);
      const types = legal.actions.map((a) => a.type);
      const view = game.view();
      const hero = view.players.find((p) => p.hero);
      assert.deepEqual(view.legal, legal);
      assert.equal(view.heroToAct, true);
      // the shape: check alone, or fold and call; perhaps one bet or raise
      assert.ok(types.includes('check') !== (types.includes('fold') && types.includes('call')), types.join());
      assert.equal(legal.pot, view.pot);
      const call = offered(legal, 'call');
      if (call) {
        assert.equal(call.amount, legal.toCall);
        assert.ok(call.amount > 0 && call.amount <= hero.stack);
        assert.equal(call.allIn, call.amount === hero.stack);
      }
      const size = sizing(legal);
      if (size) {
        assert.equal(size.max, hero.stack + hero.bet, 'the most is all-in');
        assert.ok(size.min <= size.max);
        assert.deepEqual(size.presets.map((p) => p.name), ['min', 'half', 'pot', 'allin']);
        for (const p of size.presets) assert.ok(Number.isInteger(p.amount) && p.amount >= size.min && p.amount <= size.max);
        const [, half, pot] = size.presets;
        assert.ok(half.amount <= pot.amount);
        // a pot-sized raise: the call, then as much again as is then in the middle
        const exact = (hero.bet + legal.toCall) + (legal.pot + legal.toCall);
        if (exact >= size.min && exact <= size.max) assert.ok(Math.abs(pot.amount - exact) <= 5, `pot preset ${pot.amount}, by hand ${exact}`);
      }
      // what is not offered is refused, and refusing changes nothing
      const before = JSON.stringify(game.save());
      const wrong = [{ type: 'muck' }, {}];
      for (const type of ['fold', 'check', 'call', 'bet', 'raise']) if (!types.includes(type)) wrong.push({ type, amount: size ? size.min : 100 });
      if (size) wrong.push({ type: size.type, amount: size.min - 1 }, { type: size.type, amount: size.max + 1 }, { type: size.type, amount: size.min + 0.5 }, { type: size.type });
      for (const action of wrong) {
        assert.throws(() => game.act(action), `${JSON.stringify(action)} was accepted`);
        refused++;
      }
      assert.equal(JSON.stringify(game.save()), before);
      assert.deepEqual(game.legal(), legal);
      // what is offered is accepted: the engine throws if it is not
      const action = HEROES.random(legal, random);
      game.act(action);
      const done = game.next();
      assert.equal(done.type, 'action');
      assert.equal(done.id, HERO);
      assert.equal(done.action, action.type);
      if (action.amount !== undefined) assert.equal(done.to, action.amount);
      if (action.type === 'call') assert.equal(done.paid, call.amount);
    }
    assert.ok(game.over, 'the game ended');
  }
  assert.ok(turns > 500 && refused > 3000, `${turns} turns, ${refused} refusals`);
});

// ---- The opponents

test('the opponents keep their mood and their memory of every player, the hero included', () => {
  const { game, hands } = playGame({ seed: 'memory', players: 6, schedule: QUICK }, 'pest');
  // the table's book has a line for the hero like any other player
  const book = game.book[HERO];
  assert.equal(book.pfN, hands.length, 'every hand the hero was dealt is counted');
  assert.ok(book.vp > 0 && book.pfr > 0 && book.vp <= book.pfN, JSON.stringify(book));
  assert.ok(book.pa > 0 && book.pagg > 0 && book.fb >= book.ff, JSON.stringify(book));
  for (const id of Object.keys(game.profiles)) assert.ok(game.book[id].pfN > 0);
  // moods have moved (big pots were won and lost), and they are part of what is revealed
  const moods = game.view({ reveal: true }).players.filter((p) => !p.hero).map((p) => p.profile.mood);
  assert.ok(moods.some((m) => m.loose !== 0 || m.aggr !== 0), JSON.stringify(moods));
  // a competent opponent is one that uses the book
  const drawn = [];
  for (let seed = 0; seed < 20; seed++) drawn.push(...createGame({ seed, preset: 'tough' }).summary({ reveal: true }).opponents);
  assert.ok(drawn.some((o) => o.competent) && drawn.some((o) => !o.competent));
  // the tables differ: callers has no tight-aggressive seats, tough has many
  const regions = (preset) => { const out = []; for (let seed = 0; seed < 30; seed++) out.push(...createGame({ seed, preset }).summary({ reveal: true }).opponents.map((o) => o.region)); return out; };
  assert.ok(!regions('callers').includes('TAG'));
  assert.ok(regions('tough').filter((r) => r === 'TAG').length > 40);
});

// ---- A constructed deal

// A hand with chosen cards: `want` gives each player's two cards and the board.
// Which places in the deck go to whom is the engine's business, so a first deal
// with the cards in counting order finds that out, and the real deck is built from it.
function dealtHand({ players, button, sb, bb, want, script }) {
  const info = { hand: 1, level: 0, sb, bb, unit: 5, blindsUp: false };
  const number = (text) => '23456789TJQKA'.indexOf(text[0]) * 4 + 'cdhs'.indexOf(text[1]);
  const run = (deck) => {
    const hand = new Hand({ table: makeTable({ sb, bb, players, button }), deck, info, showCards: true });
    while (!hand.over) script(hand, hand.ids[hand.actor]);
    return hand;
  };
  const probe = run(Array.from({ length: 52 }, (_, k) => k));
  const deck = new Array(52).fill(null);
  probe.ids.forEach((id, i) => probe.holes[i].forEach((place, k) => { deck[place] = number(want[id][k]); }));
  probe.tr.board.forEach((place, k) => { deck[place] = number(want.board[k]); });
  const used = new Set(deck.filter((c) => c !== null));
  const rest = Array.from({ length: 52 }, (_, k) => k).filter((c) => !used.has(c));
  return run(deck.map((c) => (c === null ? rest.shift() : c)));
}

test('three all-ins of different sizes: each pot goes to the best hand among those who paid into it', () => {
  // a has 100, b 300, c 600 and the hero covers them all. Aces, kings, queens for the hero, eights for c.
  const players = [{ id: 'a', seat: 0, stack: 100 }, { id: 'b', seat: 1, stack: 300 }, { id: 'c', seat: 2, stack: 600 }, { id: HERO, seat: 3, stack: 1000 }];
  const want = { a: ['As', 'Ah'], b: ['Ks', 'Kh'], [HERO]: ['Qs', 'Qh'], c: ['8c', '8d'], board: ['2c', '7d', '9h', 'Js', '3d'] };
  // everyone but the hero pushes all their chips in; the hero calls whatever it costs
  const script = (hand, id) => {
    const legal = hand.legal();
    const sized = legal.actions.find((x) => x.type === 'bet' || x.type === 'raise');
    if (id !== HERO && sized) hand.play({ type: sized.type, amount: sized.max });
    else hand.play({ type: legal.actions.find((x) => x.type === 'check' || x.type === 'call').type });
  };
  for (const button of [0, 1, 2, 3]) {
    const hand = dealtHand({ players, button, sb: 10, bb: 20, want, script });
    const events = hand.take();
    const end = events[events.length - 1];
    assert.equal(end.type, 'handEnd');
    const record = hand.record;
    const pots = end.pots.map((p) => ({ amount: p.amount, eligible: [...p.eligible].sort().join(), winners: p.winners.map((w) => `${w.id}:${w.amount}`).join() }));
    assert.deepEqual(pots, [
      { amount: 400, eligible: 'a,b,c,hero', winners: 'a:400' },
      { amount: 600, eligible: 'b,c,hero', winners: 'b:600' },
      { amount: 600, eligible: 'c,hero', winners: 'hero:600' },
    ], `button on seat ${button}`);
    assert.deepEqual(end.net, { a: 300, b: 300, c: -600, hero: 0 });
    assert.equal(record.net.reduce((x, y) => x + y, 0), 0, 'no chip made or lost');
    // the hero's spare 400 was never at risk
    assert.deepEqual(end.stacks, { a: 400, b: 600, c: 0, hero: 1000 });
    // all-in before the flop: the hands are turned up before the board comes
    const show = events.find((e) => e.type === 'showdown');
    assert.ok(show.early && show.shows.every((x) => x.cards));
    // and the record replays to the same end
    const again = replay(record, { reveal: true });
    assert.deepEqual(again[again.length - 1].pots, end.pots);
  }
});

test('the tough and the all-good tables seat players drawn from the pool of winning regulars', async () => {
  const { tables } = await loadData();
  assert.ok(tables.comp && tables.comp.TAG.length > 100 && tables.comp.MID.length > 10, 'the pool of winning regulars is loaded');
  assert.ok(tables.compCfg, 'and its settings');
  const inPool = (prof) => tables.comp[prof.region].some((row) => row[0] === prof.source.hands && row[1] === prof.source.vpip && row[2] === prof.source.pfr);
  assert.ok(PRESETS.includes('competent') && PRESETS.includes('tough'));
  const all = createGame({ seed: 'comp-1', players: 6, preset: 'competent' });
  const seats = Object.values(all.profiles);
  assert.equal(seats.length, 5);
  for (const prof of seats) {
    assert.ok(prof.competent, 'every seat is a good player');
    assert.ok(['TAG', 'MID'].includes(prof.region));
    assert.ok(inPool(prof), 'drawn from the pool of winning regulars');
  }
  for (const o of all.summary({ reveal: true }).opponents) assert.match(o.description, /strong player who adjusts/);
  let good = 0, seen = 0;
  for (let k = 0; k < 20; k++) {
    for (const prof of Object.values(createGame({ seed: `tough-${k}`, players: 6, preset: 'tough' }).profiles)) {
      seen++;
      if (prof.competent && tables.comp[prof.region] && inPool(prof)) good++;
    }
  }
  assert.ok(good / seen > 0.65 && good / seen < 0.95, `about four in five seats at the tough table are good players: ${good} of ${seen}`);
});

test('what the table has seen of each player is counted as the opponents expect', () => {
  const game = createGame({ seed: 'book-1', players: 6, preset: 'competent', schedule: null });
  const random = makeRng('book-hero');
  for (let k = 0; k < 20000 && game.history.length < 30; k++) {
    const e = game.next();
    if (e.type === 'needHero') game.act(HEROES.caller(game.legal(), random));
    if (e.type === 'gameEnd') break;
  }
  const book = game.save().snap.book;
  const keys = ['pfN', 'vp', 'pfr', 'lp', 'rf', 'rff', 'fb', 'ff', 'pa', 'pagg', 'runF', 'runC'];
  for (const id of Object.keys(book)) assert.deepEqual(Object.keys(book[id]).sort(), [...keys].sort());
  const sum = (key) => Object.values(book).reduce((x, b) => x + b[key], 0);
  for (const b of Object.values(book)) {
    assert.ok(b.vp <= b.pfN && b.pfr <= b.vp && b.lp <= b.vp && b.rff <= b.rf && b.ff <= b.fb && b.pagg <= b.pa && b.fb <= b.pa);
    assert.ok(b.runF === 0 || b.runC === 0, 'a run of folds and a run of calls do not both stand');
  }
  assert.ok(sum('rf') > 0 && sum('fb') > 0 && sum('lp') > 0, 'raises faced, bets faced and limps are all seen');
});

// ---- Saved games and updates of the app

test('a hand saved in progress comes back as it was played, even when the opponents would now decide otherwise', async () => {
  const data = await loadData();
  // what an update of the app does: every fitted frequency of the opponents is different
  const T = data.tables.T;
  const kept = {};
  const perturb = () => { for (const r of Object.keys(T)) for (const k of Object.keys(T[r])) { kept[`${r}/${k}`] = T[r][k]; T[r][k] = [T[r][k][0] * 0.7, T[r][k][1] * 1.3]; } };
  const restore = () => { for (const key of Object.keys(kept)) { const [r, k] = key.split('/'); T[r][k] = kept[key]; } };
  let checked = 0, midHand = 0;
  try {
    for (let seed = 1; seed <= 12; seed++) {
      const game = createGame({ seed: `upd-${seed}`, players: 4 + (seed % 3), schedule: QUICK });
      const random = makeRng(`upd-hero-${seed}`);
      const stopAt = 15 + seed * 9;
      let taken = 0;
      for (;;) {
        const e = game.next();
        taken++;
        if (e.type === 'gameEnd') break;
        if (e.type === 'needHero') {
          if (taken >= stopAt) break;
          game.act(HEROES.random(game.legal(), random));
        }
      }
      const save = JSON.stringify(game.save());
      const view = game.view({ reveal: true });
      const legal = game.legal();
      if (JSON.parse(save).live.actions.some(([i]) => game.seen.ids[i] !== HERO)) midHand++;
      perturb();
      const back = restoreGame(save);
      assert.deepEqual(back.view({ reveal: true }), view, `seed ${seed}: the same table`);
      assert.deepEqual(back.legal(), legal);
      assert.deepEqual(plain(back.history), plain(game.history));
      assert.equal(JSON.stringify(back.save().live.actions), JSON.stringify(JSON.parse(save).live.actions), 'the actions already played are kept as they were');
      // and it plays on to the end
      for (let k = 0; k < 100000; k++) {
        const e = back.next();
        if (e.type === 'needHero') back.act(HEROES.caller(back.legal(), random));
        if (e.type === 'gameEnd') break;
      }
      assert.ok(back.over);
      restore();
      checked++;
    }
  } finally {
    restore();
  }
  assert.equal(checked, 12);
  assert.ok(midHand >= 8, `most saves were taken after opponents had acted in the hand: ${midHand}`);
  // a save of another shape is refused in words, not half-read
  assert.throws(() => restoreGame({ v: 1, cfg: {}, snap: {} }), /version 1/);
  const good = createGame({ seed: 'shape', players: 4 });
  good.run();
  const bad = good.save();
  bad.cursor = 9999;
  assert.throws(() => restoreGame(bad), /does not play back/);
});

// ---- After the hero is out

test('the rest of the game is played out in slices, in few hands, whatever the blinds were', () => {
  for (const [seed, options] of [['po-1', { schedule: null, sb: 10, bb: 20, startStack: 3000 }], ['po-2', { schedule: QUICK }], ['po-3', { schedule: null, sb: 1, bb: 2, startStack: 5000 }]]) {
    const game = createGame({ seed, players: 6, preset: 'callers', ...options });
    const random = makeRng(seed);
    for (;;) {
      const e = game.next();
      if (e.type === 'needHero') game.act(HEROES.shover(game.legal(), random));
      if (e.type === 'gameEnd') break;
    }
    const summary = game.summary();
    if (summary.place === 1) continue;
    const seen = game.history.length;
    assert.ok(Object.keys(summary.places).length < 6, 'the others have not finished yet');
    let slices = 0;
    while (!game.playOutSome(5)) { slices++; assert.ok(game.history.length - seen <= slices * 5); }
    assert.ok(game.history.length - seen <= 80, `at most 80 unseen hands: ${game.history.length - seen}`);
    assert.deepEqual(Object.values(game.summary().places).sort(), [1, 2, 3, 4, 5, 6]);
    assert.equal(game.summary().place, summary.place, 'the hero\'s place is not changed by it');
    assert.equal(game.next().places[game.summary().winner], 1, 'the gameEnd event now carries every place');
    assert.equal(game.playOutSome(5), true);
    const chips = game.summary().opponents.reduce((sum, o) => sum + o.stack, 0);
    assert.equal(chips, 6 * (options.startStack || 1500), 'no chip made or lost in the unseen hands');
    // saved and restored after that, the places are the same
    assert.deepEqual(restoreGame(JSON.stringify(game.save())).summary().places, game.summary().places);
  }
});

// ---- Pots and raises at the edges

test('a pot that is split is split once: an even pot gives equal shares', () => {
  // Blinds 15/30, five players, the board is a royal flush and two players are left: 470 in the middle.
  // The engine makes several pots of it (one for each level of chips put in) and two of them are odd.
  const ranks = '23456789TJQKA', suits = 'cdhs';
  const all = [];
  for (const r of ranks) for (const su of suits) all.push(r + su);
  const top = ['2c', '3c', '4c', '5c', '6c', '7d', '8d', '9d', '2d', '3d', '2h', 'As', 'Ks', 'Qs', '3h', 'Js', '4h', 'Ts'];
  const record = {
    hand: 1, level: 0, sb: 15, bb: 30, unit: 5, blindsUp: false, button: 4,
    players: [0, 1, 2, 3, 4].map((seat) => ({ id: seat === 1 ? HERO : `opp${seat}`, seat, stack: 1500 })),
    deck: [...top, ...all.filter((c) => !top.includes(c))].join(''),
    actions: [[2, 'c'], [3, 'c'], [4, 'c'], [0, 'f'], [1, 'x'], [1, 'b', 45], [2, 'c'], [3, 'c'], [4, 'f'], [1, 'b', 100], [2, 'c'], [3, 'f'], [1, 'x'], [2, 'x']],
    out: [],
  };
  const events = replay(record, { reveal: true });
  const end = events[events.length - 1];
  assert.deepEqual(end.pots, [{ amount: 470, eligible: [HERO, 'opp2'], winners: [{ id: HERO, amount: 235 }, { id: 'opp2', amount: 235 }] }]);
  assert.equal(end.net.hero, end.net.opp2);
  assert.equal(sum(Object.values(end.net)), 0);
  assert.equal(sum(Object.values(end.stacks)), 5 * 1500);
});

test('two shown hands of the same name: the card that decides it is named', () => {
  const players = [{ id: 'a', seat: 0, stack: 500 }, { id: HERO, seat: 1, stack: 500 }, { id: 'c', seat: 2, stack: 500 }];
  const check = (hand) => {
    const legal = hand.legal();
    hand.play({ type: legal.actions.find((x) => x.type === 'check' || x.type === 'call').type });
  };
  const made = (want) => {
    const hand = dealtHand({ players, button: 0, sb: 10, bb: 20, want, script: check });
    const events = hand.take();
    const end = events[events.length - 1];
    return { a: end.made.a, hero: end.heroMade };
  };
  // a pair of sevens each: the ace plays against the king
  assert.deepEqual(made({ a: ['7s', 'Ad'], [HERO]: ['7h', 'Kd'], c: ['2c', '3d'], board: ['7c', '4d', '9h', 'Js', '5s'] }),
    { a: 'Pair of Sevens, Ace kicker', hero: 'Pair of Sevens, King kicker' });
  // a flush each, king-high: the next card down decides
  assert.deepEqual(made({ a: ['Jh', '2s'], [HERO]: ['Th', '2d'], c: ['2c', '3d'], board: ['Kh', '8h', '5h', '3h', '9c'] }),
    { a: 'Flush, King-high, then Jack', hero: 'Flush, King-high, then Ten' });
  // the same hand exactly: nothing to add
  assert.deepEqual(made({ a: ['7s', '2d'], [HERO]: ['7h', '2h'], c: ['3c', '4d'], board: ['7c', 'Ad', '9h', 'Js', 'Ks'] }),
    { a: 'Pair of Sevens', hero: 'Pair of Sevens' });
});

test('a raise over an all-in bet smaller than the big blind adds at least the big blind to it', () => {
  // Blinds 25/50. One player has 60: 50 goes in before the flop, and the last 10 is bet on it.
  const players = [{ id: 'short', seat: 0, stack: 60 }, { id: HERO, seat: 1, stack: 2000 }, { id: 'c', seat: 2, stack: 2000 }, { id: 'd', seat: 3, stack: 2000 }];
  let spots = 0;
  for (const button of [0, 1, 2, 3]) {
    const hand = new Hand({ table: makeTable({ sb: 25, bb: 50, players, button }), deck: Array.from({ length: 52 }, (_, k) => (k * 7) % 52), info: { hand: 1, level: 0, sb: 25, bb: 50, unit: 5, blindsUp: false } });
    let faced = false;
    for (let guard = 0; guard < 40 && !hand.over; guard++) {
      const id = hand.ids[hand.actor];
      const legal = hand.legal();
      const size = legal.actions.find((x) => x.type === 'bet' || x.type === 'raise');
      if (hand.tr.street === 1 && id === 'short' && size && size.type === 'bet') { assert.equal(size.max, 10); hand.play({ type: 'bet', amount: 10 }); continue; }
      if (hand.tr.street === 1 && legal.toCall === 10 && size && !faced) {
        faced = true;
        assert.equal(size.type, 'raise');
        assert.equal(size.min, 60, 'the 10 faced and a big blind on top');
        assert.equal(size.presets.find((x) => x.name === 'min').amount, 60);
        assert.throws(() => hand.play({ type: 'raise', amount: 50 }), /from 60/);
        assert.throws(() => hand.apply(2, 55), /from 60/, 'an opponent is held to it too');
        hand.play({ type: 'raise', amount: 60 });
        continue;
      }
      hand.play({ type: legal.actions.find((x) => x.type === 'check' || x.type === 'call').type });
    }
    // (when the short stack acts last on the flop its bet reopens nothing: nobody may raise)
    if (faced) spots++;
    assert.ok(hand.over);
  }
  assert.ok(spots >= 3, `the spot came up with the button on ${spots} of 4 seats`);
});
