// One hand of no-limit hold'em, played a step at a time. No page is drawn here
// and nothing is decided here: whoever drives the hand (session.js for a live
// game, replay() below for a recorded one) asks who is to act and supplies the
// action. The hand answers with events, and at the end with a record.
//
// The rules (betting order, minimum raises, side pots, payouts) are the poker
// engine's. Alongside it runs the opponent engine's tracker (opp/tracker.js),
// which describes each decision the way the opponents' tables are keyed. This
// is the app's version of the prototype's game.js (research/opp), cut into
// steps so the hand can stop and wait for the hero.
//
// EVENTS, in the order a hand produces them (chips are whole numbers, cards
// are two characters such as 'Kc'):
//   deal      { hand, level, sb, bb, blindsUp, button, players: [{ id, seat, stack, pos }], cards: { id: [c, c] } }
//             players are in order of the blinds: small blind, big blind, ...,
//             button (heads-up: big blind, then small blind who has the button).
//             `cards` holds the hero's two only, unless the hand is replayed revealed.
//   post      { id, blind: 'sb' | 'bb', amount, stack, pot, allIn }
//   needHero  { id, legal }                    the hero is to act; legal as Hand.legal()
//   action    { id, action: 'fold' | 'check' | 'call' | 'bet' | 'raise', to, paid, stack, pot, allIn, street }
//             `to` is the player's total on this street after the action,
//             `paid` the chips added by it; street 0 = before the flop .. 3 = river.
//   street    { street: 'flop' | 'turn' | 'river', cards, board, pot }
//   showdown  { early, shows: [{ id, cards: [c, c] | null }] }   null = thrown away unseen
//             early: the betting ended all-in before the river, so the hands
//             are turned up first and the rest of the board follows.
//   handEnd   { hand, board, pots: [{ amount, eligible: [id], winners: [{ id, amount }] }], returned: { id, amount } | null,
//               made: { id: 'Two Pair, Aces and Fives' }, net: { id: chips }, stacks: { id: chips }, out: [{ id, place }] }
//             `returned` is the part of a last bet nobody called. `made` names
//             the hand of everyone who showed. `out` is filled in by the game.
import { createTable, transition, getLegalActions } from './vendor/poker-engine/index.js';
import { scoreHand, describeScore, rankName } from './vendor/holdem-core/index.js';
import { HandTracker } from './opp/tracker.js';
import { boardStrength } from './opp/strength.js';
import { cardsText, pack, unpack, toEngine, fromEngine } from './cards.js';

/** The hero's id, in every game. Opponents are 'opp1', 'opp2', ... */
export const HERO = 'hero';
/** Seats at the table. Fewer players leave seats empty. */
export const SEATS = 6;

const FOLD = 0, CALL = 1, RAISE = 2; // the opponent engine's three actions
const STREETS = ['preflop', 'flop', 'turn', 'river'];
const CODES = { fold: 'f', check: 'x', call: 'c', bet: 'b', raise: 'r' };
const POSITIONS = { HSB: 'SB', HBB: 'BB' }; // heads-up the tracker has its own names for the blinds

/** The engine answers { ok, ... }; anything not ok here is a bug, never a player's mistake. */
export function must(result) {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result;
}

/** A table between hands: players { id, seat, stack } seated, the button on `button` (a seat) or not yet placed. */
export function makeTable({ sb, bb, players, button = null }) {
  let table = createTable({ smallBlind: sb, bigBlind: bb, maxSeats: SEATS, minBuyIn: 1 });
  for (const p of players) table = must(transition(table, { type: 'seat-player', playerId: p.id, stack: p.stack, seat: p.seat })).state;
  return { ...table, buttonSeat: button };
}

/** The seat the button was on last hand, given where it is to be now: the engine moves it on by one. */
function seatBefore(seat, seats) {
  const sorted = [...seats].sort((a, b) => a - b);
  return sorted[(sorted.indexOf(seat) + sorted.length - 1) % sorted.length];
}

// The first card that differs between two hands of the same name, as the words
// that follow the name: "ace kicker" (pairs, two pair, three and four of a kind)
// or "then jack" (flushes and high cards). Scores are holdem-core's: the kind
// of hand above bit 20, then up to five card ranks of four bits each.
function decider(mine, theirs) {
  const kind = mine >> 20 & 15;
  for (let k = 0; k < 5; k++) {
    const a = mine >> (16 - 4 * k) & 15, b = theirs >> (16 - 4 * k) & 15;
    if (a !== b) return kind === 0 || kind === 5 ? `then ${rankName(a)}` : `${rankName(a)} kicker`;
  }
  return '';
}

const blankBook = () => ({ pfN: 0, vp: 0, pfr: 0, lp: 0, rf: 0, rff: 0, fb: 0, ff: 0, pa: 0, pagg: 0, runF: 0, runC: 0 });

export class Hand {
  /**
   * Deals. `table` is the engine's table between hands, `deck` 52 card numbers
   * (top first), `book` what the table has seen each player do so far in this
   * game (id -> counts, added to as the hand goes), `showCards` true to put
   * everyone's cards in the deal event. `info` is { hand, level, sb, bb, blindsUp, unit }.
   */
  constructor({ table, deck, info, book = {}, showCards = false }) {
    this.info = info;
    this.deck = deck;
    this.events = []; // produced and not yet taken: see take()
    this.record = null; // set when the hand is over
    this.actions = [];

    const before = {};
    for (const s of table.seats) if (s) before[s.playerId] = s.stack;
    const started = must(transition(table, { type: 'start-hand', deck: deck.map(toEngine) }));
    this.table = started.state;
    const dealt = this.table.hand;

    // Players in the order of the blinds, which is how the tracker counts them.
    const seats = dealt.players.map((p) => p.seat).sort((a, b) => a - b);
    const n = seats.length;
    const first = seats.indexOf(n === 2 ? dealt.bigBlindSeat : dealt.smallBlindSeat);
    const bySeat = {};
    for (const p of dealt.players) bySeat[p.seat] = p;
    const order = seats.map((_, k) => bySeat[seats[(first + k) % n]]);
    this.n = n;
    this.ids = order.map((p) => p.playerId);
    this.seats = order.map((p) => p.seat);
    this.stacks = this.ids.map((id) => before[id]);
    this.holes = order.map((p) => p.holeCards.map(fromEngine));
    this.button = bySeat[dealt.buttonSeat].playerId;
    this.index = {};
    this.ids.forEach((id, i) => { this.index[id] = i; });

    this.tr = new HandTracker(n, info.bb, this.stacks, info.sb, info.bb);
    this.tr.book = this.ids.map((id) => book[id] || (book[id] = blankBook()));
    this.entered = new Array(n).fill(false); // put chips in by choice before the flop
    this.raised = new Array(n).fill(false); // raised before the flop
    this.limped = new Array(n).fill(false); // called the big blind with no raise yet
    this.strengthNow = null;

    const cards = {};
    this.ids.forEach((id, i) => { if (showCards || id === HERO) cards[id] = cardsText(this.holes[i]); });
    this.emit({
      type: 'deal', hand: info.hand, level: info.level, sb: info.sb, bb: info.bb, blindsUp: !!info.blindsUp, button: this.button,
      players: this.ids.map((id, i) => ({ id, seat: this.seats[i], stack: this.stacks[i], pos: POSITIONS[this.tr.pos[i]] || this.tr.pos[i] })),
      cards,
    });
    this.absorb(started.events);
  }

  emit(event) { this.events.push(event); }

  /** The events produced since the last call. */
  take() { return this.events.splice(0); }

  get over() { return this.table.hand.stage === 'complete'; }

  /** Who is to act: an index into ids, or -1 when the hand is over. */
  get actor() {
    if (this.over) return -1;
    const seat = this.table.hand.currentActorSeat;
    return this.seats.indexOf(seat);
  }

  /** Every hand's strength on this board, for the opponents' decisions. Worked out once per street. */
  strength() {
    if (this.tr.street > 0 && !this.strengthNow) this.strengthNow = boardStrength(this.tr.board);
    return this.strengthNow;
  }

  // What the engine allows the player to act.
  allowed() {
    const list = getLegalActions(this.table, this.ids[this.actor]);
    const call = list.find((l) => l.kind === 'call');
    let raise = list.find((l) => l.kind === 'raise-to' || l.kind === 'bet-to') || null;
    // Over an all-in bet smaller than the big blind the engine lets a raise be to the big blind.
    // The usual rule: a raise adds at least the big blind (or the last full bet or raise) to the bet faced.
    const bet = this.table.hand.currentBet;
    const bb = this.table.config.bigBlind;
    if (raise && raise.kind === 'raise-to' && bet > 0 && bet < bb) {
      raise = { ...raise, minAmount: Math.min(raise.maxAmount, Math.max(raise.minAmount, bet + bb)) };
    }
    return { canCheck: list.some((l) => l.kind === 'check'), call: call ? call.amount : 0, raise };
  }

  /** The same, in the shape the opponent engine's decide() takes. */
  botLegal() {
    const { raise } = this.allowed();
    return { canRaise: !!raise, minTo: raise ? raise.minAmount : 0, maxTo: raise ? raise.maxAmount : 0, unit: this.info.unit };
  }

  /**
   * The legal actions of the player to act, for a person:
   *   { toCall, pot, actions: [{ type: 'fold' } | { type: 'check' } | { type: 'call', amount, allIn }
   *                            | { type: 'bet' | 'raise', min, max, presets: [{ name, amount }] }] }
   * A call's amount is the chips to add. A bet or raise is named by its
   * total on this street ("raise to"); `max` is all-in. Presets are 'min',
   * 'half' (half the pot), 'pot' and 'allin', each already inside min..max.
   * Fold is not offered when checking is free.
   */
  legal() {
    const i = this.actor;
    const { canCheck, call, raise } = this.allowed();
    const tr = this.tr;
    const pot = tr.pot();
    const actions = [];
    if (canCheck) actions.push({ type: 'check' });
    else actions.push({ type: 'fold' }, { type: 'call', amount: call, allIn: call >= tr.st[i] });
    if (raise) {
      const min = raise.minAmount, max = raise.maxAmount, unit = this.info.unit;
      // A pot-sized raise: call first, then raise by what is then in the middle.
      const afterCall = pot + call;
      const fit = (to) => Math.min(max, Math.max(min, Math.round(to / unit) * unit));
      actions.push({
        type: raise.kind === 'bet-to' ? 'bet' : 'raise', min, max,
        presets: [
          { name: 'min', amount: min },
          { name: 'half', amount: fit(tr.cur + afterCall / 2) },
          { name: 'pot', amount: fit(tr.cur + afterCall) },
          { name: 'allin', amount: max },
        ],
      });
    }
    return { toCall: canCheck ? 0 : call, pot, actions };
  }

  /** Plays a person's action, { type, amount }, for the player to act. Throws if it is not one of legal(). */
  play({ type, amount }) {
    const offered = this.legal().actions.find((a) => a.type === type);
    if (!offered) throw new Error(`Not a legal action here: ${type}`);
    if (type === 'bet' || type === 'raise') {
      if (!Number.isInteger(amount) || amount < offered.min || amount > offered.max) {
        throw new Error(`A ${type} here is from ${offered.min} to ${offered.max}, not ${amount}`);
      }
      return this.apply(RAISE, amount);
    }
    return this.apply(type === 'fold' ? FOLD : CALL, 0);
  }

  /**
   * Plays an action in the opponent engine's terms for the player to act:
   * 0 fold, 1 check or call, 2 bet or raise to `to` (the total on this street).
   */
  apply(choice, to = 0) {
    const i = this.actor;
    const tr = this.tr;
    const { canCheck, raise } = this.allowed();
    if (choice === FOLD && canCheck) choice = CALL; // nobody folds for free
    if (choice === RAISE && !raise) throw new Error('No bet or raise is allowed here');
    if (choice === RAISE && (to < raise.minAmount || to > raise.maxAmount)) throw new Error(`A bet or raise here is from ${raise.minAmount} to ${raise.maxAmount}, not ${to}`);

    // What the table saw, for the opponents who keep track (opp/policy.js adaptShifts).
    const spot = tr.info(i);
    if (tr.street === 0) {
      if (choice === RAISE || (choice === CALL && spot.facing)) this.entered[i] = true;
      if (tr.R > 0 && spot.facing) { tr.book[i].rf++; if (choice === FOLD) tr.book[i].rff++; }
      if (choice === RAISE) this.raised[i] = true;
      else if (choice === CALL && spot.facing && tr.R === 0) this.limped[i] = true;
    } else {
      const seen = tr.book[i];
      seen.pa++;
      if (choice === RAISE) seen.pagg++;
      if (spot.facing) {
        seen.fb++;
        if (choice === FOLD) { seen.ff++; seen.runF++; seen.runC = 0; } else { seen.runC++; seen.runF = 0; }
      }
    }

    const word = choice === FOLD ? 'fold' : choice === CALL ? (canCheck ? 'check' : 'call') : raise.kind === 'bet-to' ? 'bet' : 'raise';
    const street = tr.street;
    const had = tr.st[i];
    tr.apply(i, choice, to);
    const engineAction = choice === RAISE ? { kind: raise.kind, amount: to } : { kind: word };
    const result = must(transition(this.table, { type: 'act', playerId: this.ids[i], action: engineAction }));
    this.table = result.state;

    this.actions.push(choice === RAISE ? [i, CODES[word], to] : [i, CODES[word]]);
    this.emit({
      type: 'action', id: this.ids[i], action: word, to: word === 'fold' || word === 'check' ? 0 : tr.com[i],
      paid: had - tr.st[i], stack: tr.st[i], pot: tr.pot(), allIn: word !== 'fold' && tr.st[i] <= 0, street,
    });
    this.absorb(result.events);
  }

  // Turns what the engine reported into events, and closes the hand when it is over.
  absorb(engineEvents) {
    const tr = this.tr;
    const boards = [];
    const awards = [];
    let returned = null;
    for (const e of engineEvents) {
      if (e.type === 'forced-bet-posted') {
        const i = this.index[e.playerId];
        this.emit({ type: 'post', id: e.playerId, blind: e.kind === 'small-blind' ? 'sb' : 'bb', amount: e.amount, stack: tr.st[i], pot: this.postedSoFar(e), allIn: tr.st[i] <= 0 });
      } else if (e.type === 'street-dealt') boards.push(e.cards.map(fromEngine));
      else if (e.type === 'uncalled-bet-returned') returned = { id: e.playerId, amount: e.amount };
      else if (e.type === 'pot-awarded') awards.push(e);
    }
    const over = this.over;
    const live = [];
    for (let i = 0; i < this.n; i++) if (!tr.folded[i]) live.push(i);
    // Over with cards still to come and more than one player in: the betting ended all-in.
    const early = over && live.length > 1 && tr.street < 3;
    let shown = [];
    if (early) {
      shown = live;
      this.emit({ type: 'showdown', early: true, shows: live.map((i) => ({ id: this.ids[i], cards: cardsText(this.holes[i]) })) });
    }
    for (const cards of boards) {
      tr.nextStreet(cards);
      this.strengthNow = null;
      this.emit({ type: 'street', street: STREETS[tr.street], cards: cardsText(cards), board: cardsText(tr.board), pot: tr.pot() });
    }
    if (!over) {
      if (this.ids[this.actor] === HERO) this.emit({ type: 'needHero', id: HERO, legal: this.legal() });
      return;
    }
    if (live.length > 1 && !early) {
      shown = this.whoShows(awards);
      const order = tr.orderPost.filter((i) => !tr.folded[i]);
      this.emit({ type: 'showdown', early: false, shows: order.map((i) => ({ id: this.ids[i], cards: shown.includes(i) ? cardsText(this.holes[i]) : null })) });
    }
    this.finish(shown, awards, returned, early);
  }

  // The pot as it stood after one of the blinds went in (the tracker posts both at once).
  postedSoFar(e) {
    this.posted = (this.posted || 0) + e.amount;
    return this.posted;
  }

  // At a showdown on the river the last player to bet or raise shows first
  // (or, with no bet, the first to act); each player after that shows only a
  // hand that beats or ties the best shown so far. Anyone who wins chips shows.
  whoShows(awards) {
    const tr = this.tr;
    const order = tr.orderPost.filter((i) => !tr.folded[i]);
    const first = tr.agg !== null && !tr.folded[tr.agg] ? order.indexOf(tr.agg) : 0;
    const shown = [];
    let best = -1;
    for (let k = 0; k < order.length; k++) {
      const i = order[(first + k) % order.length];
      const score = scoreHand([...tr.board, ...this.holes[i]]);
      if (score >= best) { shown.push(i); best = score; }
    }
    for (const a of awards) for (const w of a.awards) { const i = this.index[w.playerId]; if (!shown.includes(i)) shown.push(i); }
    return shown.sort((a, b) => a - b);
  }

  finish(shown, awards, returned, early) {
    const { tr, info, ids } = this;
    // The engine makes a pot at every level of chips put in, and can list two
    // pots with the same players in them: one pot to anyone watching.
    const pots = [];
    for (const a of awards) {
      const eligible = this.table.hand.pots[a.potIndex].eligiblePlayerIds.map((id) => this.index[id]).sort((x, y) => x - y);
      let pot = pots.find((p) => p.eligible.join() === eligible.join());
      if (!pot) pots.push(pot = { amount: 0, eligible, winners: [] });
      pot.amount += a.amount;
      for (const w of a.awards) {
        const i = this.index[w.playerId];
        const winner = pot.winners.find((x) => x.i === i);
        if (winner) winner.amount += w.amount; else pot.winners.push({ i, amount: w.amount });
      }
    }
    // The engine split each of its pots by itself, so two odd ones could give the
    // same player two odd chips. One pot is split once: equal shares, and any
    // chips left over go one each to the winners nearest the button's left.
    const fromButton = (i) => (this.seats[i] - this.seats[ids.indexOf(this.button)] - 1 + 2 * SEATS) % SEATS;
    const moved = {};
    for (const pot of pots) {
      const order = [...pot.winners].sort((x, y) => fromButton(x.i) - fromButton(y.i));
      const share = Math.floor(pot.amount / order.length);
      let left = pot.amount - share * order.length;
      for (const w of order) {
        const fair = share + (left-- > 0 ? 1 : 0);
        if (fair !== w.amount) moved[ids[w.i]] = (moved[ids[w.i]] || 0) + fair - w.amount;
        w.amount = fair;
      }
      pot.winners = order;
    }
    if (Object.keys(moved).length) {
      this.table = { ...this.table, seats: this.table.seats.map((s) => (s && moved[s.playerId] ? { ...s, stack: s.stack + moved[s.playerId] } : s)) };
    }
    const after = {};
    for (const s of this.table.seats) if (s) after[s.playerId] = s.stack;
    const net = ids.map((id, i) => after[id] - this.stacks[i]);

    // What the table has now seen of each player, and the hand as plain data.
    for (let i = 0; i < this.n; i++) {
      const seen = tr.book[i];
      seen.pfN++;
      if (this.entered[i]) seen.vp++;
      if (this.raised[i]) seen.pfr++;
      if (this.limped[i] && !this.raised[i]) seen.lp++;
    }
    this.record = {
      hand: info.hand, level: info.level, sb: info.sb, bb: info.bb, unit: info.unit, blindsUp: !!info.blindsUp,
      button: this.seats[ids.indexOf(this.button)],
      players: ids.map((id, i) => ({ id, seat: this.seats[i], stack: this.stacks[i] })),
      deck: pack(this.deck),
      holes: this.holes.map(pack),
      board: pack(tr.board),
      actions: this.actions,
      early,
      shown,
      pots: pots.map((p) => ({ amount: p.amount, eligible: p.eligible, winners: p.winners.map((w) => [w.i, w.amount]) })),
      returned: returned ? [this.index[returned.id], returned.amount] : null,
      net,
      out: [],
    };

    const made = {};
    let heroMade = null;
    if (tr.board.length === 5) {
      // The hero knows the hero's own hand whether or not it was turned up.
      const me = this.index[HERO];
      const known = me !== undefined && !tr.folded[me] && !shown.includes(me) ? [...shown, me] : shown;
      const score = {};
      for (const i of known) score[i] = scoreHand([...tr.board, ...this.holes[i]]);
      // Two hands of the same name and one of them better: say the card that decides it.
      const name = (i) => {
        const rival = known.find((j) => j !== i && score[j] !== score[i] && describeScore(score[j]) === describeScore(score[i]));
        return rival === undefined ? describeScore(score[i]) : `${describeScore(score[i])}, ${decider(score[i], score[rival])}`;
      };
      for (const i of shown) made[ids[i]] = name(i);
      if (me !== undefined && !tr.folded[me] && tr.folded.filter((f) => !f).length > 1) heroMade = name(me);
    }
    const byId = (values) => Object.fromEntries(ids.map((id, i) => [id, values[i]]));
    this.end = {
      type: 'handEnd', hand: info.hand, board: cardsText(tr.board),
      pots: pots.map((p) => ({ amount: p.amount, eligible: p.eligible.map((i) => ids[i]), winners: p.winners.map((w) => ({ id: ids[w.i], amount: w.amount })) })),
      returned, made, heroMade, net: byId(net), stacks: byId(ids.map((id) => after[id])), out: [],
    };
    this.emit(this.end);
  }

  /** Who went out in this hand and where they finished, [{ id, place }]: the game says, the hand keeps it. */
  setOut(out) {
    this.record.out = out.map((o) => [this.index[o.id], o.place]);
    this.end.out = out;
  }

  /** What each player won or lost, for the mood of the opponents: [{ netBB, stackBefore, bb, vpip }] by index. */
  results() {
    return this.ids.map((_, i) => ({ netBB: this.record.net[i] / this.info.bb, stackBefore: this.stacks[i], bb: this.info.bb, vpip: this.entered[i] }));
  }
}

/**
 * The events of a recorded hand, the same as when it was played. With
 * `reveal` the deal shows everyone's cards; without, only the hero's.
 */
export function replay(record, { reveal = false } = {}) {
  const seats = record.players.map((p) => p.seat);
  const table = makeTable({ sb: record.sb, bb: record.bb, players: record.players, button: seatBefore(record.button, seats) });
  const info = { hand: record.hand, level: record.level, sb: record.sb, bb: record.bb, unit: record.unit, blindsUp: record.blindsUp };
  const hand = new Hand({ table, deck: unpack(record.deck), info, showCards: reveal });
  for (const [i, code, to] of record.actions) {
    if (hand.actor !== i) throw new Error(`Hand ${record.hand} does not replay: it is not player ${i}'s turn`);
    hand.apply(code === 'f' ? FOLD : code === 'x' || code === 'c' ? CALL : RAISE, to || 0);
  }
  if (!hand.over) throw new Error(`Hand ${record.hand} does not replay: the record stops before the hand does`);
  hand.setOut(record.out.map(([i, place]) => ({ id: record.players[i].id, place })));
  return hand.take();
}
