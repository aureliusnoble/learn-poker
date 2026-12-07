// The table as someone watching sees it, built from the events alone. The
// game keeps one of these up to date as its events are taken (session.js), and
// a page replaying a recorded hand can build its own the same way:
//   let table = newView(); for (const e of replay(record)) apply(table, e);
// Nothing here knows a card that an event has not shown.
import { HERO } from './hand.js';

/** An empty table. `players` is [{ id, seat, stack }] when known, as at the start of a game. */
export function newView(players = []) {
  return {
    hand: 0, level: 0, sb: 0, bb: 0, blindsUp: false, button: null,
    street: null, // 0 before the flop .. 3 river; null between hands
    board: [], pot: 0,
    players: players.map((p) => seat(p.id, p.seat, p.stack)),
    heroToAct: false, legal: null,
    result: null, // the last handEnd event, until the next deal
    over: null, // the gameEnd event
  };
}

const seat = (id, at, stack) => ({
  id, seat: at, hero: id === HERO, stack,
  bet: 0, // chips in front of the player on this street
  paid: 0, // chips put in over the whole hand
  mucked: false, // threw the hand away at the showdown without showing it
  did: null, // the player's last action on this street: 'sb', 'bb', 'fold', 'check', 'call', 'bet' or 'raise'
  inHand: false, folded: false, allIn: false, pos: null,
  cards: null, // the hero's own, and any shown at a showdown
  out: null, // finishing place, once out of the game
});

/** Changes `view` by one event, and returns it. */
export function apply(view, e) {
  const player = (id) => view.players.find((p) => p.id === id);
  if (e.type === 'deal') {
    Object.assign(view, { hand: e.hand, level: e.level, sb: e.sb, bb: e.bb, blindsUp: e.blindsUp, button: e.button, street: 0, board: [], pot: 0, result: null, heroToAct: false, legal: null });
    for (const p of view.players) Object.assign(p, { bet: 0, paid: 0, mucked: false, did: null, inHand: false, folded: false, allIn: false, pos: null, cards: null });
    for (const d of e.players) {
      let p = player(d.id);
      if (!p) view.players.push(p = seat(d.id, d.seat, d.stack));
      Object.assign(p, { stack: d.stack, pos: d.pos, inHand: true, cards: e.cards[d.id] || null });
    }
    view.players.sort((a, b) => a.seat - b.seat);
  } else if (e.type === 'post') {
    Object.assign(player(e.id), { stack: e.stack, bet: e.amount, paid: e.amount, did: e.blind, allIn: e.allIn });
    view.pot = e.pot;
  } else if (e.type === 'needHero') {
    view.heroToAct = true;
    view.legal = e.legal;
  } else if (e.type === 'action') {
    const p = player(e.id);
    p.paid += e.paid;
    p.stack = e.stack;
    p.allIn = e.allIn;
    p.did = e.action;
    if (e.action === 'fold') p.folded = true;
    else if (e.action !== 'check') p.bet = e.to;
    view.pot = e.pot;
    if (p.hero) { view.heroToAct = false; view.legal = null; }
  } else if (e.type === 'street') {
    for (const p of view.players) { p.bet = 0; if (!p.folded) p.did = null; }
    Object.assign(view, { street: view.street + 1, board: e.board, pot: e.pot });
  } else if (e.type === 'showdown') {
    for (const s of e.shows) { if (s.cards) player(s.id).cards = s.cards; else player(s.id).mucked = true; }
  } else if (e.type === 'handEnd') {
    for (const p of view.players) {
      if (e.stacks[p.id] !== undefined) p.stack = e.stacks[p.id];
      // the last bets stay in front of the players: a call that ended the hand is still seen
    }
    for (const o of e.out) player(o.id).out = o.place;
    Object.assign(view, { street: null, pot: 0, result: e });
  } else if (e.type === 'gameEnd') {
    view.over = e;
  }
  return view;
}

/**
 * The pot as the players can win it, while chips are going in:
 *   { total, main, side, hero }
 * With a player all-in for less than others have put in, `main` is the part
 * everyone still in can win and `side` the rest; both are null when there is
 * one pot. `hero` is what the hero can win once all-in, else null.
 */
export function potParts(view) {
  const live = view.players.filter((p) => p.inHand && !p.folded);
  const upTo = (cap) => view.players.reduce((sum, p) => sum + Math.min(p.paid || 0, cap), 0);
  // chips nobody has matched go back to their owner: they are in no pot
  const paid = view.players.map((p) => p.paid || 0).sort((a, b) => b - a);
  const total = upTo(paid[1] || 0);
  const most = Math.max(0, ...live.map((p) => p.paid));
  const short = live.filter((p) => p.allIn && p.paid < most).map((p) => p.paid);
  const me = live.find((p) => p.hero && p.allIn);
  const parts = { total, main: null, side: null, hero: me ? upTo(me.paid) : null };
  if (short.length) {
    parts.main = upTo(Math.min(...short));
    parts.side = total - parts.main;
  }
  return parts;
}
