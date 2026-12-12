// A game against the computer's opponents: one table, equal stacks, no
// re-buy, played until the hero is out or has everyone's chips. No page is
// drawn here; a page drives the game through the few calls below, and the
// tests drive it the same way.
//
//   await loadData();                          once: the opponents' tables (1.9 MB)
//   const game = createGame({ seed, players: 6, preset: 'home' });
//   game.next()                                the next event (see hand.js for the list), or
//   game.run()                                 every event up to the hero's turn or the end
//   game.legal()                               what the hero may do now
//   game.act({ type: 'raise', amount: 60 })    the hero's action; then next() again
//   game.view() / game.view({ reveal: true })  the table as the hero sees it / with everything shown
//   game.heroEquity() / game.trueEquity()      the hero's win chance: against random hands / against the real ones
//   game.save() -> restoreGame(saved)          plain data for storage, and back, mid-hand included
//   game.events()                              the events of the hand on the table so far, a reload included
//   game.history, game.summary()               every hand played, and the game in short
//   replay(record)                             a recorded hand's events again
//
// HOW A GAME STAYS THE SAME GAME. One seeded generator (rng.js) deals the
// cards and makes every opponent's choice, so a seed and the hero's actions
// fix the whole game. Events are produced lazily: an opponent decides only
// when its event is asked for, in the same order however the page steps. A
// saved game is the state at the start of the current hand, the hero's
// actions in it and how many of its events have been taken; restoring plays
// the hand forward again to the same point.
//
// The opponents (opp/) are the prototype's, unchanged: who they are is drawn
// from the preset and kept from the hero until the game is over; their mood
// moves with their results, and the competent ones remember what every
// player, the hero included, has been seen to do.
import { Hand, HERO, SEATS, makeTable, must, replay } from './hand.js';
import { transition } from './vendor/poker-engine/index.js';
import { newView, apply } from './view.js';
import { makeRng, freshSeed } from './rng.js';
import { cardNumber, cardsText, pack, unpack } from './cards.js';
import { againstRandom, againstHands } from './equity.js';
import { decide, newHandState } from './opp/policy.js';
import { drawProfile, newPlayerState, moodAfterHand, PRESETS as MIXES } from './opp/profile.js';
import { preflopBase } from './opp/strength.js';
import { describe } from './opp/describe.js';

export { HERO, SEATS, replay };
export { newView, apply as applyEvent } from './view.js';
export { DEFAULT_SCHEDULE } from './schedule.js';

/** The tables to choose from: who tends to sit there. */
export const PRESETS = Object.keys(MIXES);

/** The kinds of player an opponent is drawn from, in words. */
const REGIONS = {
  LP: 'loose-passive', LA: 'loose-aggressive', TP: 'tight-passive',
  MID: 'in between', TAG: 'tight-aggressive', NIT: 'very tight',
};

const PLAY_OUT_LIMIT = 80; // hands the opponents may take to finish among themselves, unseen
const PLAY_OUT_DOUBLES = 4; // in those hands the blinds double every so many, whatever the game's schedule
// The shape of game.save(). 2: the hand in progress is kept as its deck and the actions taken, not as the hero's actions alone.
const SAVE_VERSION = 2;

// ---- The opponents' tables

let data = null;
let loading = null;

/**
 * Loads the opponents' tables, once. Resolves to the data, which createGame
 * and restoreGame then use without being handed it.
 */
export function loadData() {
  if (!loading) {
    loading = Promise.all([
      import('./opp/data/tables.js'), import('./opp/data/alloc.js'), import('./opp/data/preflop169.js'),
      import('./opp/data/sizes.js'), import('./opp/data/texture.js'), import('./opp/data/calib.js'),
      import('./opp/data/comp.js'),
    ]).then(([tables, alloc, preflop, sizes, texture, calib, comp]) => {
      // put together as the prototype's run.mjs does
      const all = { ...tables.default, sizes: sizes.default, tex: texture.default, calib: calib.default, comp: comp.default, compCfg: alloc.default.comp || null };
      data = { tables: all, alloc: alloc.default, base: preflopBase(preflop.default, alloc.default.blend) };
      return data;
    });
    // a load that failed is tried again by the next call
    loading.catch(() => { loading = null; });
  }
  return loading;
}

// ---- Plain data in and out

// An opponent's state between hands, without what a new hand works out again.
const PER_HAND = ['prof', 'rng', 'wc', 'w', 'wStreet', 'hand', 'vpre', 'vraise', 'vraiseU'];
const copy = (value) => JSON.parse(JSON.stringify(value));
function between(ps) {
  const kept = {};
  for (const key of Object.keys(ps)) {
    if (PER_HAND.includes(key)) continue;
    if (ArrayBuffer.isView(ps[key])) throw new Error(`Opponent state "${key}" is a typed array: say in session.js how to save it`);
    kept[key] = ps[key];
  }
  return copy(kept);
}

function settings(options) {
  const schedule = options.schedule
    ? { everyHands: options.schedule.everyHands, levels: options.schedule.levels.map(([sb, bb]) => [sb, bb]) }
    : null;
  const [sb, bb] = schedule ? schedule.levels[0] : [options.sb ?? 10, options.bb ?? 20];
  const blinds = schedule ? schedule.levels.flat() : [sb, bb];
  const cfg = {
    seed: options.seed ?? freshSeed(),
    players: options.players ?? 6,
    startStack: options.startStack ?? 1500,
    sb, bb, schedule,
    preset: options.preset ?? 'home',
    heroSeat: options.heroSeat ?? null,
    playOut: !!options.playOut,
    // opponents bet in multiples of this
    unit: options.unit ?? (blinds.every((x) => x % 5 === 0) ? 5 : 1),
  };
  if (!Number.isInteger(cfg.players) || cfg.players < 2 || cfg.players > SEATS) throw new Error(`A game has 2 to ${SEATS} players`);
  if (!MIXES[cfg.preset]) throw new Error(`Unknown preset "${cfg.preset}": one of ${PRESETS.join(', ')}`);
  if (cfg.heroSeat !== null && !(cfg.heroSeat >= 0 && cfg.heroSeat < cfg.players)) throw new Error('The hero sits in seat 0 to players - 1');
  if (blinds.some((x) => !Number.isInteger(x) || x <= 0) || !Number.isInteger(cfg.startStack) || cfg.startStack <= 0) throw new Error('Chips are whole numbers above zero');
  if (schedule && !(schedule.everyHands >= 1)) throw new Error('A blind schedule rises every so many hands');
  return cfg;
}

// ---- The game

class Game {
  constructor(cfg, engineData) {
    if (!engineData) throw new Error('The opponents are not loaded: await loadData() first');
    this.cfg = cfg;
    this.data = engineData;
    this.history = []; // a record per hand played (see hand.js)
    this.queue = []; // events produced and not yet taken
    this.hand = null;
    this.waiting = null; // the needHero event, while the hero is to act
    this.ended = null; // the gameEnd event
    this.playedOut = false;
    this.cursor = 0; // events taken since the hand's start
    this.seen = null; // the hand being shown: the last one the hero was dealt into
    this.unseen = 0; // hands the opponents have played among themselves after the hero went out
    this.equityCache = {};
    this.log = []; // the events taken since the last deal: the hand on the table, as far as it has been shown
  }

  // A new game: who sits where, and the opponents drawn from the preset.
  setUp() {
    const { cfg, data: { tables, alloc } } = this;
    this.rng = makeRng(cfg.seed);
    const heroSeat = cfg.heroSeat ?? this.rng.int(cfg.players);
    this.seatOf = {};
    this.profiles = {};
    let k = 0;
    for (let s = 0; s < cfg.players; s++) {
      if (s === heroSeat) { this.seatOf[HERO] = s; continue; }
      const id = `opp${++k}`;
      this.seatOf[id] = s;
      this.profiles[id] = drawProfile(tables, alloc, this.rng, { preset: cfg.preset });
    }
    this.bots = {};
    for (const id of Object.keys(this.profiles)) this.bots[id] = newPlayerState(this.profiles[id], this.rng);
    this.alive = Object.keys(this.seatOf).sort((a, b) => this.seatOf[a] - this.seatOf[b]);
    this.places = {};
    this.book = {};
    this.level = 0;
    const players = this.alive.map((id) => ({ id, seat: this.seatOf[id], stack: cfg.startStack }));
    // the button starts on a random seat: the first deal moves it on by one
    this.table = makeTable({ sb: cfg.sb, bb: cfg.bb, players, button: this.rng.int(cfg.players) });
    this.shown = newView(players);
    this.snap = this.snapshot();
    return this;
  }

  // ---- Saving

  // Everything a hand starts from, as plain data.
  snapshot() {
    const stacks = {};
    for (const s of this.table.seats) if (s) stacks[s.playerId] = s.stack;
    const bots = {};
    for (const id of Object.keys(this.bots)) bots[id] = between(this.bots[id]);
    return copy({
      rng: this.rng.state(), hands: this.history.length, level: this.level, button: this.table.buttonSeat,
      stacks, alive: this.alive, places: this.places, book: this.book, bots, shown: this.shown,
    });
  }

  /**
   * The game as plain data (JSON.stringify it to store it). Small enough to
   * write after every event: under a kilobyte for each hand played, plus who
   * the opponents are. It holds every hidden card, so it is for storage only.
   */
  save() {
    // The hand in progress: its deck and every action so far, the opponents' too,
    // so that it comes back as it was played even if the opponents would now
    // decide otherwise (their tables change with an update of the app).
    const hand = this.seen;
    const live = hand ? { deck: pack(hand.deck), actions: hand.actions, rng: this.rngBefore || this.rng.state() } : null;
    return copy({
      v: SAVE_VERSION, cfg: this.cfg, seats: this.seatOf, profiles: this.profiles, snap: this.snap,
      history: this.history.slice(0, this.snap.hands), live, cursor: this.cursor, playedOut: this.playedOut,
    });
  }

  toJSON() { return this.save(); }

  // Back to the start of the saved hand, then forward to where the game was.
  load(saved) {
    const snap = copy(saved.snap);
    this.seatOf = saved.seats;
    this.profiles = saved.profiles;
    this.history = saved.history.slice(0, snap.hands);
    this.rng = makeRng(snap.rng);
    this.bots = {};
    for (const id of Object.keys(this.profiles)) this.bots[id] = { ...snap.bots[id], prof: this.profiles[id], rng: this.rng, vpre: null, wc: null, w: null };
    Object.assign(this, { alive: snap.alive, places: snap.places, book: snap.book, level: snap.level, shown: snap.shown });
    const [sb, bb] = this.blindsAt(snap.level);
    this.table = makeTable({ sb, bb, players: this.alive.map((id) => ({ id, seat: this.seatOf[id], stack: snap.stacks[id] })), button: snap.button });
    this.snap = copy(saved.snap);

    if (saved.live) {
      this.cursor = 0;
      this.equityCache = {};
      this.deal({ deck: unpack(saved.live.deck) });
      this.seen = this.hand;
      this.afterMove();
      for (const [i, code, to] of saved.live.actions) {
        const hand = this.seen;
        if (hand.over || hand.actor !== i) throw new Error('The saved hand does not play back: it is not that player\'s turn');
        // An opponent thinks the spot through as it did, which leaves its picture of the hand as it was.
        // What it would do now is not used: the action played is the one that was saved.
        if (this.bots[hand.ids[i]]) {
          try { decide(this.data.tables, this.bots[hand.ids[i]], hand.tr, i, hand.holes[i], hand.strength(), hand.botLegal(), this.rng); } catch { /* it plays on without that picture */ }
        }
        hand.apply(code === 'f' ? 0 : code === 'b' || code === 'r' ? 2 : 1, to || 0);
        this.afterMove();
      }
      this.rng.set(saved.live.rng);
    }
    while (this.cursor < saved.cursor) {
      if (!this.queue.length) throw new Error('The saved game does not play back to where it was');
      this.next();
    }
    // the hero is waited for only when nothing has happened since being asked
    const hand = this.seen;
    if (this.waiting && (this.queue.length || !hand || hand.over || hand.ids[hand.actor] !== HERO)) this.waiting = null;
    if (saved.playedOut && !this.playedOut) this.playOut();
    return this;
  }

  // ---- Playing

  blindsAt(level) {
    const { schedule, sb, bb } = this.cfg;
    return schedule ? schedule.levels[level] : [sb, bb];
  }

  // Deals the next hand: shuffled, or from `deck` when a saved hand is put back; at `blinds` when the schedule is not followed.
  deal({ deck: given = null, blinds = null } = {}) {
    const { cfg, rng } = this;
    const level = blinds ? this.level
      : cfg.schedule ? Math.min(cfg.schedule.levels.length - 1, Math.floor(this.history.length / cfg.schedule.everyHands)) : 0;
    const [sb, bb] = blinds || this.blindsAt(level);
    const blindsUp = level !== this.level;
    this.level = level;
    if (this.table.config.smallBlind !== sb || this.table.config.bigBlind !== bb) {
      this.table = must(transition(this.table, { type: 'set-forced-bets', smallBlind: sb, bigBlind: bb })).state;
    }
    // A deck that is given was shuffled once already: the shuffle is done again on the side,
    // so that the generator moves on as it did then.
    const shuffled = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) {
      const j = rng.int(i + 1);
      const t = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = t;
    }
    const deck = given || shuffled;
    const info = { hand: this.history.length + 1, level, sb, bb, blindsUp, unit: cfg.unit };
    this.hand = new Hand({ table: this.table, deck, info, book: this.book });
    for (const id of this.hand.ids) if (this.bots[id]) newHandState(this.bots[id], this.data.base);
  }

  // The opponent to act decides and acts.
  botMove() {
    const hand = this.hand;
    const i = hand.actor;
    const choice = decide(this.data.tables, this.bots[hand.ids[i]], hand.tr, i, hand.holes[i], hand.strength(), hand.botLegal(), this.rng);
    hand.apply(choice.action, choice.to);
  }

  // After the last action of a hand: moods, the record, and who is out.
  closeHand() {
    const hand = this.hand;
    this.table = hand.table;
    hand.results().forEach((result, i) => {
      const ps = this.bots[hand.ids[i]];
      if (ps) moodAfterHand(ps, this.data.alloc.mood, result);
    });
    // Out together: the one who started the hand with more chips finishes higher.
    const stackNow = (id) => this.table.seats[this.seatOf[id]].stack;
    const started = (id) => hand.stacks[hand.index[id]];
    const gone = this.alive.filter((id) => stackNow(id) <= 0).sort((a, b) => started(a) - started(b));
    const out = [];
    for (const id of gone) {
      this.places[id] = this.alive.length;
      out.push({ id, place: this.alive.length });
      this.alive = this.alive.filter((x) => x !== id);
      this.table = must(transition(this.table, { type: 'leave-player', playerId: id })).state;
    }
    if (this.alive.length === 1) this.places[this.alive[0]] = 1;
    hand.setOut(out);
    this.history.push(hand.record);
  }

  get heroOut() { return this.places[HERO] > 1; }

  // Produces more events: deals a hand, or has one opponent act.
  step() {
    if (!this.hand || this.hand.over) {
      this.snap = this.snapshot();
      this.cursor = 0;
      this.equityCache = {};
      this.deal();
      this.seen = this.hand;
    } else {
      this.botMove();
    }
    this.afterMove();
  }

  afterMove() {
    const hand = this.hand;
    if (hand.over) {
      this.closeHand();
      this.queue.push(...hand.take());
      if (this.places[HERO]) {
        const hands = this.history.length;
        this.ended = { type: 'gameEnd', place: this.places[HERO], hands, places: copy(this.places), winner: this.places[HERO] === 1 ? HERO : this.winner() };
        if (this.heroOut && this.cfg.playOut) this.finishWithoutHero();
        this.queue.push(this.ended);
      }
    } else {
      this.queue.push(...hand.take());
    }
  }

  winner() {
    const id = Object.keys(this.places).find((x) => this.places[x] === 1);
    return id || null;
  }

  // The opponents play on among themselves, unseen, until one has all the chips.
  finishWithoutHero() {
    while (!this.playOutSome(PLAY_OUT_LIMIT)) { /* all of it */ }
  }

  /**
   * After the hero is out: up to `hands` more hands among the opponents, unseen
   * (no events; the hands are added to history). True once every place is
   * known. For a page that must not stand still: call it in slices until true.
   * In these hands the blinds double every few, whatever the game's schedule,
   * so they are few; if a limit is still reached, those left are placed by chips.
   */
  playOutSome(hands = 5) {
    if (!this.ended) throw new Error('The game is not over');
    if (this.playedOut) return true;
    if (!this.rngBefore) this.rngBefore = this.rng.state();
    const [sb, bb] = this.blindsAt(this.level);
    for (let k = 0; k < hands && this.alive.length > 1 && this.unseen < PLAY_OUT_LIMIT; k++) {
      const times = 2 ** Math.floor(this.unseen / PLAY_OUT_DOUBLES);
      this.unseen++;
      this.deal({ blinds: [sb * times, bb * times] });
      while (!this.hand.over) this.botMove();
      this.closeHand();
    }
    if (this.alive.length > 1 && this.unseen < PLAY_OUT_LIMIT) return false;
    const left = [...this.alive].sort((a, b) => this.table.seats[this.seatOf[b]].stack - this.table.seats[this.seatOf[a]].stack);
    if (left.length > 1) left.forEach((id, k) => { this.places[id] = k + 1; });
    this.playedOut = true;
    this.ended.places = copy(this.places);
    this.ended.winner = this.winner();
    return true;
  }

  /**
   * The next event. While the hero is to act it is the same needHero event
   * again, and once the game is over the same gameEnd.
   */
  next() {
    if (!this.queue.length) {
      if (this.waiting) return this.waiting;
      if (this.ended) return this.ended;
      while (!this.queue.length) this.step();
    }
    const event = this.queue.shift();
    this.cursor++;
    apply(this.shown, event);
    if (event.type === 'deal') this.log = [];
    if (event.type !== 'gameEnd') this.log.push(event);
    if (event.type === 'needHero') this.waiting = event;
    return event;
  }

  /**
   * Every event from here to the next stop, as a list: the hero's turn or the
   * end of the game, and with until = 'hand' also the end of a hand.
   */
  run(until = 'hero') {
    const events = [];
    for (;;) {
      const event = this.next();
      events.push(event);
      if (event.type === 'needHero' || event.type === 'gameEnd' || (until === 'hand' && event.type === 'handEnd')) return events;
    }
  }

  /**
   * The kind of the event next() would return, when it is already known
   * without an opponent having to decide: 'action', 'street', 'handEnd' ...
   * or null. For a page that shows some events together.
   */
  peek() { return this.queue.length ? this.queue[0].type : null; }

  /** Who the table is waiting for, as far as the events taken show: an id, or null between hands. */
  toAct() {
    if (this.waiting) return HERO;
    if (this.queue.length) return this.queue[0].type === 'action' || this.queue[0].type === 'needHero' ? this.queue[0].id : null;
    const hand = this.hand;
    return hand && !hand.over && !this.ended ? hand.ids[hand.actor] : null;
  }

  /**
   * The events of the hand on the table, from its deal, as far as they have
   * been taken: what a page that came back after a reload missed. A copy.
   */
  events() { return copy(this.log); }

  /** The hero's legal actions (see Hand.legal in hand.js), or null when it is not the hero's turn. */
  legal() { return this.waiting ? copy(this.waiting.legal) : null; }

  /**
   * The hero acts: { type: 'fold' | 'check' | 'call' } or { type: 'bet' | 'raise', amount },
   * the amount being the hero's total on this street. Throws, changing
   * nothing, when it is not the hero's turn or the action is not one of legal().
   */
  act(action) {
    if (!this.waiting) throw new Error('It is not the hero\'s turn: take events with next() until needHero');
    this.hand.play(action);
    this.waiting = null;
    this.afterMove();
  }

  /**
   * After the hero is out: lets the opponents finish among themselves at once
   * (no events; the hands are added to history) and returns the summary, now
   * with every place. A game made with playOut: true has done this already.
   */
  playOut() {
    if (!this.ended) throw new Error('The game is not over');
    if (!this.playedOut) this.finishWithoutHero();
    return this.summary();
  }

  /** True once the gameEnd event has been taken. */
  get over() { return !!this.shown.over; }

  // ---- Looking

  /**
   * The table now, as far as the events taken so far have shown it (see
   * view.js for the shape). Plain data, a fresh copy. With reveal: true every
   * player in the hand has cards, and every opponent a `profile`: the kind of
   * player it is, in words, and its mood.
   */
  view({ reveal = false } = {}) {
    const view = copy(this.shown);
    if (!reveal) return view;
    const hand = this.hand && this.hand.info.hand === view.hand ? this.hand : null;
    for (const p of view.players) {
      if (hand && p.inHand) p.cards = cardsText(hand.holes[hand.index[p.id]]);
      if (this.profiles[p.id]) p.profile = this.reveal(p.id);
    }
    return view;
  }

  // Who an opponent is.
  reveal(id) {
    const prof = this.profiles[id];
    const { alloc, tables } = this.data;
    return {
      region: prof.region, kind: REGIONS[prof.region] || prof.region, description: describe(prof, alloc, tables),
      competent: !!prof.competent, hothead: !!prof.hot, bluffer: !!prof.heavy,
      mood: this.bots[id] ? { loose: this.bots[id].mood.loose, aggr: this.bots[id].mood.aggr } : null,
    };
  }

  // The hero's cards, the board and who is still in, as far as the events taken have shown.
  spot() {
    const hand = this.hand;
    const view = this.shown;
    if (!hand || hand.info.hand !== view.hand) return null;
    const hero = view.players.find((p) => p.hero);
    if (!hero || !hero.inHand || hero.folded) return null;
    const others = view.players.filter((p) => !p.hero && p.inHand && !p.folded).map((p) => p.id);
    if (!others.length) return null;
    return { hand, board: view.board.map(cardNumber), others, key: `${view.hand}:${view.board.length}:${others.join('+')}` };
  }

  /**
   * The hero's chance of winning a showdown from here, knowing only what the
   * hero knows: against as many random hands as there are opponents still
   * in. { equity, win, tie, opponents, trials }, each chance 0..1; null when
   * the hero is not in a hand. Sampled from a generator of its own, so asking
   * changes nothing in the game, and asking twice gives the same answer.
   */
  heroEquity() {
    const spot = this.spot();
    if (!spot) return null;
    const key = `random:${spot.board.length}:${spot.others.length}`;
    if (!this.equityCache[key]) {
      const cards = spot.hand.holes[spot.hand.index[HERO]];
      this.equityCache[key] = againstRandom(cards, spot.board, spot.others.length, `${this.cfg.seed}:equity:${spot.key}`);
    }
    return { ...this.equityCache[key] };
  }

  /**
   * The truth, for the review after the hand: each remaining player's share of
   * the pot given the cards everyone really holds, { id: 0..1 }; null when the
   * hero is not in a hand. Exact from the flop on.
   */
  trueEquity() {
    const spot = this.spot();
    if (!spot) return null;
    const key = `true:${spot.key}`;
    if (!this.equityCache[key]) {
      const ids = [HERO, ...spot.others];
      const shares = againstHands(ids.map((id) => spot.hand.holes[spot.hand.index[id]]), spot.board, `${this.cfg.seed}:true:${spot.key}`);
      this.equityCache[key] = Object.fromEntries(ids.map((id, k) => [id, shares[k]]));
    }
    return { ...this.equityCache[key] };
  }

  /**
   * The game in short: { seed, over, hands, place, winner, heroNet, heroChips, places, opponents }.
   * `heroNet` is the hero's result in chips, hand by hand. `opponents` is
   * [{ id, seat, stack, place }], and once the game is over (or with
   * reveal: true) each also says who it was: region, kind, description.
   */
  summary({ reveal = this.over } = {}) {
    const heroNet = [];
    for (const record of this.history) {
      const i = record.players.findIndex((p) => p.id === HERO);
      if (i >= 0) heroNet.push(record.net[i]);
    }
    const stackOf = (id) => { const s = this.table.seats[this.seatOf[id]]; return s && s.playerId === id ? s.stack : 0; };
    return {
      seed: this.cfg.seed, over: this.over, hands: heroNet.length, handsInAll: this.history.length,
      place: this.places[HERO] || null, winner: this.winner(),
      heroNet, heroChips: this.cfg.startStack + heroNet.reduce((a, b) => a + b, 0),
      places: copy(this.places),
      opponents: Object.keys(this.profiles).map((id) => ({
        id, seat: this.seatOf[id], stack: stackOf(id), place: this.places[id] || null, ...(reveal ? this.reveal(id) : {}),
      })),
    };
  }
}

/**
 * A new game. Options, all optional:
 *   seed        a number or string; the same seed and the same hero actions give the same game
 *   players     4 to 6, the hero included (default 6)
 *   startStack  chips each (default 1500)
 *   sb, bb      the blinds when there is no schedule (default 10 and 20)
 *   schedule    null, or { everyHands, levels: [[sb, bb], ...] }: the blinds start at the first
 *               level and move up one every `everyHands` hands (DEFAULT_SCHEDULE is one)
 *   preset      'home' (default), 'callers', 'mix', 'tough' or 'random': who the opponents are drawn from
 *   heroSeat    0 .. players - 1; left out, a random seat
 *   playOut     true to have the opponents finish among themselves once the hero is out,
 *               before the gameEnd event, so that it carries every place
 */
export function createGame(options = {}) {
  return new Game(settings(options), data).setUp();
}

/** A game from game.save(), exactly where it was. */
export function restoreGame(saved) {
  const plain = typeof saved === 'string' ? JSON.parse(saved) : copy(saved);
  if (plain.v !== SAVE_VERSION) throw new Error(`A saved game of version ${plain.v} cannot be read`);
  return new Game(plain.cfg, data).load(plain);
}

/**
 * Win chances for a review, away from any game. Cards as text ('Kc').
 * winChance: one hand against `opponents` random hands, as game.heroEquity().
 * trueChances: { id: [c, c] } all known, each one's share of the pot as { id: 0..1 }.
 */
export function winChance(cards, board, opponents, seed = 1) {
  return againstRandom(cards.map(cardNumber), board.map(cardNumber), opponents, seed);
}
export function trueChances(hands, board, seed = 1) {
  const ids = Object.keys(hands);
  const shares = againstHands(ids.map((id) => hands[id].map(cardNumber)), board.map(cardNumber), seed);
  return Object.fromEntries(ids.map((id, k) => [id, shares[k]]));
}
