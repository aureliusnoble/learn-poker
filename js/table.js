// The table: turns a short description of a pre-flop spot into the full state
// of a poker table, and draws it. Every lesson and drill that asks "what do you
// do here?" uses this.
//
// FOR CALLERS (round 3):
//   readSpot(spot)                 the state: pot, toCall, level, villain, limpers, callers, ...
//   tableView(spot, info, opts)    the picture. Every chip says its action in words ("Raise 3bb",
//                                  "3-bet 9bb", "Call", "Limp", "SB 0.5"). `view.settled` is a
//                                  promise kept when the dealing animation has finished.
//   actionLine(spot, info?, opts?) the ONE line under the table, as a node: the story in order,
//                                  e.g. "CO raises to 3bb. BTN calls. You are in the big blind,
//                                  out of position against CO." Stacks are added only when they
//                                  are not 100bb. Do not build facts text for a table spot: pass
//                                  this as the frame's `facts`.
//   actionText(spot, info?, opts?) the same line as a plain string (tests, labels).
//   spotLine(spot, info, opts)     the old name: now returns actionLine(...).
//
// ROUND 4, THE PLAY-OUT. tableView(spot, info, { playout: true, startAt }) does not deal the
// action out by itself: the caller steps it (drill.js, frame.watch). The view then has
//   view.at, view.last     the frame on the table and the last one (the learner's decision)
//   view.step()            shows the next action and returns it ({ seat, kind }); null when none is left
//   view.finish()          goes straight to the decision
//   view.turn()            the seat to act next (the hero at the last frame)
// and the seat to act carries data-turn, the chip just placed is animated, and a fold says
// "Fold" on the felt until the next action. storySoFar(spot, info, at) is the action line
// as far as frame `at`: the clauses told so far, then whose turn it is.
//
// AFTER THE FLOP (the maths chapter, and every post-flop chapter after it). A spot that
// gives a `board` is drawn with the shared cards in the middle, the pot under them, his
// bet in front of him and your two cards where they always are:
//   board:   ['5c', 'Kc', '8h']               the shared cards, rank then suit ([] for none)
//   hero:    { cards: ['Ac', 'Tc'] }          your two cards (left out: no cards are shown)
//   pot:     50                               what is in the middle before he bets (chips)
//   bet:     10                               his bet;  allIn: true when it is all he has
//   callers: 1                                players who called the bet in front of you
//   lines:   ['He has a pair of kings.']      sentences added to the line under the table
//   story:   [...]                            the whole line, when the usual one will not do
//   read:    { text, tag? }                   what is known about him, listed as a read
// readSpot, tableView, actionLine and readsList all take such a spot; nothing is played
// out, so the picture is there at once. Amounts are plain chip counts.
// Post-flop basics (chapter 24) added the fields below, each drawn only when given; a spot
// without them is drawn as before. For "you check, then he bets", give the whole line as `story`.
//   pre:     'You are in the cutoff, ...'    sentence(s) put first in the line
//   checked: true                             he has checked: "He checks." and a "Check" chip
//   stacks:  { you: 90, him: 140 }            each stack on its plaque, and in the line
//   myBet:   15                               your own bet: "You bet 15." and a chip by you
//   acts:    { you: '3-bet', him: 'called' }  each player's last action before the flop, on
//                                             his plaque: "You · 3-bet", "Him · called"
//   raised:  true                             his bet is a raise of yours: "Raise 45" on his chip
//   gap:     true                             a small gap before the turn and river cards
//   mark:    ['Qs', 'Jd']                     the cards the spot is about: once the answer is
//                                             shown (reveal) they are ringed and the others dim
//   bare:    true                             the shared cards alone, large: no felt, no seats,
//                                             no pot and no line under them
//   behind:  true                             with `stacks` and a pot: the smaller stack drawn as
//                                             pots behind, under the line (potsBehind)
// Continuation betting (chapter 25) added one more:
//   villains: 2 | 3                           that many opponents are left, not one: each is a
//                                             seat on the rim named "Caller", and a check is
//                                             said of them all ("They both check.")
//
// A spot:
//   players: 4 | 5 | 6                        seats at the table (default 6)
//   hero:    { seat, hand, stack? }           stacks default to 100bb
//   action:  [[seat, 'raise', toBb] | [seat, 'call'] ...]   in the order it happened
//   reads:   { seat: playerType }             see PLAYER_TYPES
//   notes:   { seat: 'Folds to 3-bets often' } a specific read, shown under the table
//   stacks:  { seat: bb }
//   dealt:   true when the cards are out and nobody has acted yet
// Seats that are not listed and sit between two actions have folded.
import { h } from './dom.js';
import { handCards, cardRow, bars } from './components.js';
import { describeHand, OPEN_SIZE_BB } from './ranges.js';
import { OPPONENTS } from './opponents.js';
import { SEATS_AT } from './players.js';

export const TABLE_SEATS = ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'];
// With fewer players the earliest seats disappear. A seat is named by how far
// it sits from the button, so its range stays the same at any table size.
// Three players is the button and the blinds; heads-up the button posts the small blind.
export const SEATS_BY_COUNT = SEATS_AT;
export const seatsAt = (spot) => SEATS_BY_COUNT[spot.players || 6];
export const tablesWith = (seat) => [6, 5, 4].filter((n) => SEATS_BY_COUNT[n].includes(seat));

export const SEAT_NAMES = {
  UTG: 'Under the gun', MP: 'Middle position', CO: 'Cutoff', BTN: 'Button', SB: 'Small blind', BB: 'Big blind',
};
const BLINDS = { SB: 0.5, BB: 1 };
// Heads-up the button posts the small blind. It keeps its name: the SB chart is for a seat that acts first after the flop.
const HEADS_UP = { BTN: 0.5, BB: 1 };
// A seat after "You are": "under the gun", "in middle position", "on the button".
const AT_SEAT = { UTG: 'under the gun', MP: 'in middle position', CO: 'in the cutoff', BTN: 'on the button', SB: 'in the small blind', BB: 'in the big blind' };

// After the flop the blinds act first and the button last. Acting later is "having position".
const POSTFLOP = ['SB', 'BB', 'UTG', 'MP', 'CO', 'BTN'];
export const hasPosition = (seat, on) => POSTFLOP.indexOf(seat) > POSTFLOP.indexOf(on);

// The one opponent model (opponents.js) defines each type once: its tag, its
// fixed phrase, the sentence printed here, and what the chapter engines read.
export const PLAYER_TYPES = OPPONENTS;

/** A seat with its article: 'a UTG', 'an MP'. */
export const aSeat = (seat, capital = false) => `${capital ? 'A' : 'a'}${seat === 'MP' || seat === 'SB' ? 'n' : ''} ${seat}`;

export const bb = (n) => `${Number.isInteger(n) ? n : Number(n.toFixed(2))}bb`;
const RAISE_NAME = ['', '', 'Raise', '3-bet', '4-bet', '5-bet'];

/**
 * Plays a spot out. Returns one frame per action (frame 0 is the blinds posted)
 * plus what the hero now faces.
 */
export function readSpot(spot) {
  if (isBoardSpot(spot)) return readBoard(spot);
  const order = seatsAt(spot);
  const n = order.length;
  const hero = spot.hero.seat;
  const heroAt = order.indexOf(hero);
  if (heroAt < 0) throw new Error(`${hero} is not a seat at a ${n}-handed table`);
  const stackOf = (seat) => (seat === hero ? spot.hero.stack : (spot.stacks || {})[seat]) || 100;

  const seats = {};
  // `chip` is what the seat's chip says: the blind it posted, then its latest action.
  const blind = n === 2 ? HEADS_UP : BLINDS;
  for (const seat of order) seats[seat] = { seat, status: 'waiting', label: '', put: blind[seat] || 0, chip: blind[seat] ? `${seat} ${blind[seat]}` : '' };
  const snapshot = (step) => ({
    step,
    pot: order.reduce((sum, s) => sum + seats[s].put, 0),
    seats: Object.fromEntries(order.map((s) => [s, { ...seats[s] }])),
  });

  const frames = [snapshot(null)];
  let level = 1; // the blinds are the first bet
  let high = 1; // the bet to match
  let last = -1; // seat index of the last actor
  let aggressor = null;
  const limpers = []; // seats that called before anyone raised
  let callers = []; // seats that have called the current raise

  const fold = (seat) => {
    seats[seat].status = 'folded';
    seats[seat].label = 'Fold';
    // `auto`: a fold the spot does not list (see foldBetween).
    frames.push(snapshot({ seat, kind: 'fold', auto: true }));
  };
  // Everyone still in between two actors, other than the hero, has folded.
  const foldBetween = (from, to) => {
    for (let i = (from + 1) % n; i !== to; i = (i + 1) % n) {
      const seat = order[i];
      if (seat !== hero && seats[seat].status !== 'folded') fold(seat);
    }
  };

  for (const [seat, kind, to] of spot.action || []) {
    const at = order.indexOf(seat);
    if (at < 0) throw new Error(`${seat} is not a seat at a ${n}-handed table`);
    foldBetween(last, at);
    if (kind === 'raise') {
      level += 1;
      high = to;
      aggressor = seat;
      callers = [];
      seats[seat].put = to;
      seats[seat].status = 'raised';
      seats[seat].label = RAISE_NAME[level] || 'Raise';
      // A raise of the whole stack is said as that.
      seats[seat].allIn = to >= stackOf(seat);
      seats[seat].chip = `${seats[seat].allIn ? 'All-in' : seats[seat].label} ${bb(to)}`;

    } else if (kind === 'call' || kind === 'limp') {
      // A call before anyone has raised is a limp.
      if (level === 1) limpers.push(seat); else callers.push(seat);
      seats[seat].put = high;
      seats[seat].status = 'called';
      seats[seat].label = level === 1 ? 'Limp' : 'Call';
      seats[seat].chip = seats[seat].label;
    } else {
      seats[seat].status = 'folded';
      seats[seat].label = 'Fold';
    }
    frames.push(snapshot({ seat, kind }));
    last = at;
  }
  // `dealt: true` is a hand where nobody has acted yet, wherever the hero sits.
  // When the hero was the last to act, the others have not answered yet.
  if (!spot.dealt && last !== heroAt) foldBetween(last, heroAt);

  // Whoever has not acted yet and sits after the hero is still to come.
  const stop = aggressor ? order.indexOf(aggressor) : 0;
  let behind = 0;
  for (let i = (heroAt + 1) % n; i !== stop; i = (i + 1) % n) {
    if (seats[order[i]].status === 'waiting') {
      seats[order[i]].status = 'toact';
      behind += 1;
    }
  }
  seats[hero].status = 'hero';
  frames[frames.length - 1] = snapshot(frames[frames.length - 1].step);

  const final = frames[frames.length - 1];
  return {
    order,
    frames,
    pot: final.pot,
    high,
    toCall: high - seats[hero].put,
    level, // 1: nobody has raised, 2: facing an open, 3: facing a 3-bet, 4: facing a 4-bet
    villain: aggressor,
    limpers,
    callers,
    // Position is measured against the raiser, or against every limper when nobody has raised.
    inPosition: aggressor === hero ? null : aggressor ? hasPosition(hero, aggressor)
      : limpers.length ? limpers.every((seat) => hasPosition(hero, seat)) : null,
    behind,
    stackOf,
    // The most that can be won or lost: the smaller of your stack and theirs.
    // With limpers and no raise, it is measured against the shortest limper.
    effective: Math.min(stackOf(hero), ...(aggressor && aggressor !== hero ? [stackOf(aggressor)] : limpers.map(stackOf))),
  };
}

/** The wording on an answer button, given what the hero faces. */
export function optionLabel(id, info) {
  switch (id) {
    case 'fold': return 'Fold';
    case 'call': return `Call ${bb(info.toCall)}`;
    case 'raise': return `Raise ${bb(OPEN_SIZE_BB)}`;
    case 'open': return 'Raise';
    case '3bet': return info.callers.length ? 'Squeeze' : '3-bet';
    case '4bet': return '4-bet';
    case 'jam': return 'All-in';
    case 'iso': return 'Raise';
    case 'limp': return `Limp ${bb(info.toCall)}`;
    case 'check': return 'Check';
    case 'pass': return info.level >= 3 ? "Don't 4-bet" : "Don't 3-bet";
    default: return id;
  }
}

/** The same choice as a phrase, for "Wrong. The play is to ..." */
export function optionPhrase(id, info) {
  switch (id) {
    case 'fold': return 'fold';
    case 'call': return `call ${bb(info.toCall)}`;
    case 'raise': return `raise to ${bb(OPEN_SIZE_BB)}`;
    case 'open': return 'raise';
    case '3bet': return info.callers.length ? 'squeeze' : '3-bet';
    case '4bet': return '4-bet';
    case 'jam': return 'go all-in';
    case 'iso': return 'raise';
    case 'limp': return 'limp behind';
    case 'check': return 'check';
    case 'pass': return info.level >= 3 ? 'not 4-bet' : 'not 3-bet';
    default: return id;
  }
}

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- The picture
//
// You always sit at the bottom and the others run clockwise from you, which is
// the way the action moves. Each table size has its own fixed map, so the
// players who are there are spaced evenly: no table has a hole in it.
//
// A place is { side, seat: [left %, top %], chip: [left %, top %, anchor] }.
// `side` is the edge of the table the seat is on (b: you, l, t, r). A chip sits
// on the felt in front of its seat. Its anchor says which edge of the chip the
// point fixes (l, c or r), so a long label grows towards the middle of the
// table and never back over its owner. `tall` holds what changes when the
// table is tall enough (352px: see the container query in app.css) to give you
// a row of your own above your cards; on a short table your chip sits beside
// them instead. scratchpad/y_gallery.cjs draws 233 spots at several sizes and
// checks that nothing on the felt overlaps: run it after changing a number here.
const HERO = { side: 'b', seat: [50, 100], chip: [66.5, 85.5, 'l'], tall: { chip: [50, 71, 'c'] } };
const LAYOUT = {
  6: {
    pot: [50, 50],
    tall: { pot: [50, 47.5] },
    places: [
      HERO,
      { side: 'l', seat: [12.5, 68], chip: [26, 58.5, 'l'], tall: { seat: [12.5, 64], chip: [25, 57, 'l'] } },
      { side: 'l', seat: [12.5, 29], chip: [26, 41, 'l'], tall: { seat: [12.5, 28], chip: [25, 38.5, 'l'] } },
      { side: 't', seat: [50, 11.5], chip: [50, 31, 'c'], tall: { seat: [50, 8.5], chip: [50, 24, 'c'] } },
      { side: 'r', seat: [87.5, 29], chip: [74, 41, 'r'], tall: { seat: [87.5, 28], chip: [75, 38.5, 'r'] } },
      { side: 'r', seat: [87.5, 68], chip: [74, 58.5, 'r'], tall: { seat: [87.5, 64], chip: [75, 57, 'r'] } },
    ],
  },
  5: {
    pot: [50, 41.5],
    tall: { pot: [50, 37] },
    places: [
      HERO,
      { side: 'l', seat: [12.5, 62], chip: [26, 52, 'l'], tall: { seat: [12.5, 56], chip: [25, 49, 'l'] } },
      { side: 't', seat: [29, 11.5], chip: [29, 31, 'c'], tall: { seat: [29, 8.5], chip: [29, 24, 'c'] } },
      { side: 't', seat: [71, 11.5], chip: [71, 31, 'c'], tall: { seat: [71, 8.5], chip: [71, 24, 'c'] } },
      { side: 'r', seat: [87.5, 62], chip: [74, 52, 'r'], tall: { seat: [87.5, 56], chip: [75, 49, 'r'] } },
    ],
  },
  4: {
    pot: [50, 44],
    tall: { pot: [50, 40] },
    places: [
      HERO,
      { side: 'l', seat: [12.5, 44], chip: [26, 56, 'l'], tall: { seat: [12.5, 42], chip: [25, 53, 'l'] } },
      { side: 't', seat: [50, 11.5], chip: [50, 31, 'c'], tall: { seat: [50, 8.5], chip: [50, 24, 'c'] } },
      { side: 'r', seat: [87.5, 44], chip: [74, 56, 'r'], tall: { seat: [87.5, 42], chip: [75, 53, 'r'] } },
    ],
  },
  3: {
    pot: [50, 41.5],
    tall: { pot: [50, 37] },
    places: [
      HERO,
      { side: 't', seat: [29, 11.5], chip: [29, 31, 'c'], tall: { seat: [29, 8.5], chip: [29, 24, 'c'] } },
      { side: 't', seat: [71, 11.5], chip: [71, 31, 'c'], tall: { seat: [71, 8.5], chip: [71, 24, 'c'] } },
    ],
  },
  2: {
    pot: [50, 44],
    tall: { pot: [50, 40] },
    places: [
      HERO,
      { side: 't', seat: [50, 11.5], chip: [50, 31, 'c'], tall: { seat: [50, 8.5], chip: [50, 24, 'c'] } },
    ],
  },
};
/** The layout for a table of n players: { pot, places }. Exported for the tests. */
export const layoutOf = (n) => LAYOUT[n] || LAYOUT[6];
/** Which place a seat takes, counted clockwise from the hero, at a table of `players`. */
export const placeOf = (seat, hero, players = 6) => {
  const order = SEATS_BY_COUNT[players];
  return (order.indexOf(seat) - order.indexOf(hero) + order.length) % order.length;
};
const ANCHOR = { l: '0%', c: '-50%', r: '-100%' };
// The short position goes in --x / --y, the tall one in --xt / --yt: the style sheet picks.
const place = (el, at, tall = at) => {
  el.style.setProperty('--x', `${at[0]}%`);
  el.style.setProperty('--y', `${at[1]}%`);
  el.style.setProperty('--xt', `${tall[0]}%`);
  el.style.setProperty('--yt', `${tall[1]}%`);
  if (at[2]) {
    el.style.setProperty('--axs', ANCHOR[at[2]]);
    el.style.setProperty('--axt', ANCHOR[tall[2] || at[2]]);
  }
};

/**
 * Draws the table and plays the action out seat by seat.
 * hideSeats: leave the position names off until reveal() is called.
 * startAt: the frame to begin from, so a hand can pick up where an earlier view left off.
 * focus: seats to ring, to point at them.
 * plain: leave the stacks off, for when they do not matter.
 * Returns { el, finish(), reveal(), settled }. `settled` is a promise kept once
 * the action has been dealt out (at once when nothing moves); it is also on
 * the element as `el.settled`, so the frame can hold the question back until then.
 */
export function tableView(spot, info, { suits, animate = true, hideSeats = false, startAt = 0, focus = [], plain = false, playout = false } = {}) {
  if (isBoardSpot(spot)) return boardView(spot, info);
  const hero = spot.hero.seat;
  const order = info.order;
  const n = order.length;
  const reads = spot.reads || {};
  const map = layoutOf(n);

  const pot = h('p', { class: 'tpot' }, h('span', null, 'Pot'), h('b'));
  place(pot, map.pot, (map.tall && map.tall.pot) || map.pot);
  const el = h('div', { class: `ptable ptable--${n}${hideSeats ? ' ptable--anon' : ''}${plain ? ' ptable--plain' : ''}` },
    h('div', { class: 'ptable__felt', 'aria-hidden': 'true' }), pot);
  const parts = {};

  order.forEach((seat) => {
    const at = map.places[placeOf(seat, hero, n)];
    const tall = at.tall || {};
    const type = PLAYER_TYPES[reads[seat]] || PLAYER_TYPES.unknown;
    const stack = h('span', { class: 'tseat__stack' });
    const isHero = seat === hero;
    const node = h('div', { class: `tseat tseat--${at.side}${isHero ? ' tseat--hero' : ''}${focus.includes(seat) ? ' tseat--focus' : ''}` },
      isHero
        ? (spot.hero.hand ? handCards(spot.hero.hand, suits) : null)
        : h('span', { class: 'tseat__backs', 'aria-hidden': 'true' }, h('i'), h('i')),
      // Who: the seat, its stack when stacks matter, and the read. What they did is on their chip.
      h('div', { class: 'tseat__plaque' },
        seat === 'BTN' ? h('span', { class: 'tdealer', title: 'Dealer button' }, 'D') : null,
        h('span', { class: 'tseat__pos' }, isHero ? h('em', null, 'You') : null, h('b', null, seat), stack),
        !isHero && type.tag ? h('span', { class: 'tseat__type' }, type.tag) : null));
    place(node, at.seat, tall.seat || at.seat);
    const bet = h('div', { class: 'tbet' });
    place(bet, at.chip, tall.chip || at.chip);
    el.append(node, bet);
    parts[seat] = { node, bet, stack };
  });

  // `live` is true while the hand is being played out: the seat that has just
  // acted is shown acting (its chip arrives, a fold is said), and the seat to
  // act next is marked.
  const show = (frame, live = false) => {
    pot.lastChild.textContent = bb(frame.pot);
    const actor = live && frame.step ? frame.step.seat : null;
    for (const seat of order) {
      const s = frame.seats[seat];
      const { node, bet, stack } = parts[seat];
      node.dataset.status = s.status;
      // The stack each player started the hand with: the chips already bet sit in front of them.
      stack.textContent = s.status === 'folded' ? '' : bb(info.stackOf(seat));
      // One chip a seat: its blind, then its latest action in words. A blind stays in the pot after its owner folds.
      const kind = /bet|Raise/.test(s.label) ? 'raised' : s.label === 'Call' || s.label === 'Limp' ? 'called' : 'blind';
      // The fold just made is said on the felt, where the seat's chip would be, until the next action.
      const folding = seat === actor && frame.step.kind === 'fold';
      const text = folding ? 'Fold' : s.chip || bb(s.put);
      const was = bet.hidden ? '' : bet.textContent;
      bet.dataset.status = folding ? 'fold' : s.status === 'folded' ? 'folded' : kind;
      bet.hidden = !s.put && !folding;
      bet.textContent = text;
      if (seat === actor && !bet.hidden && text !== was) arrive(bet);
    }
  };
  // A chip that has just been placed grows into its place (not when motion is unwelcome).
  const arrive = (bet) => {
    if (still() || typeof bet.animate !== 'function') return;
    bet.animate([{ opacity: 0, scale: '0.6' }, { opacity: 1, scale: '1' }], { duration: 180, easing: 'ease-out' });
  };
  const mark = (seat) => {
    for (const s of order) {
      if (s === seat) parts[s].node.dataset.turn = 'true'; else delete parts[s].node.dataset.turn;
    }
  };

  el.setAttribute('role', 'img');
  const label = () => el.setAttribute('aria-label',
    `${n} players. ${el.classList.contains('ptable--anon')
      ? `Find your seat from the dealer button${spot.hero.hand ? `. You hold ${describeHand(spot.hero.hand)}` : ''}.`
      : `${spot.hero.hand ? `You hold ${describeHand(spot.hero.hand)}. ` : ''}${actionText(spot, info)}`}`);
  label();

  let timer = null;
  let settle = null;
  const settled = new Promise((resolve) => { settle = resolve; });
  const lastFrame = info.frames.length - 1;
  let at = Math.max(0, Math.min(startAt, lastFrame));
  const finish = () => {
    clearTimeout(timer);
    at = lastFrame;
    show(info.frames[lastFrame]);
    mark(null);
    el.classList.remove('ptable--playout');
    settle();
  };
  const tick = () => {
    show(info.frames[at]);
    if (at >= lastFrame) return settle();
    at += 1;
    const kind = info.frames[at].step ? info.frames[at].step.kind : 'fold';
    timer = setTimeout(tick, kind === 'fold' ? 80 : 340);
    return null;
  };

  const reveal = () => {
    el.classList.remove('ptable--anon');
    label();
  };
  // On the element too, so the frame can hold the question back while the action is dealt.
  el.settled = settled;
  if (playout && animate) {
    // Played out by the caller, one action at a time (frame.watch in drill.js).
    // The cards and the blinds are there from the start; with motion they are dealt in.
    const turn = () => (at < lastFrame ? info.frames[at + 1].step.seat : hero);
    el.classList.add('ptable--playout');
    if (!still() && at === 0) el.classList.add('ptable--dealt');
    el.moving = false;
    show(info.frames[at]);
    mark(turn());
    return {
      el,
      finish,
      settled,
      reveal,
      last: lastFrame,
      get at() { return at; },
      turn,
      step() {
        if (at >= lastFrame) return null;
        el.classList.remove('ptable--dealt');
        at += 1;
        show(info.frames[at], true);
        mark(turn());
        return info.frames[at].step;
      },
    };
  }
  const moving = animate && !still() && at < lastFrame;
  el.moving = moving;
  settled.then(() => { el.moving = false; });
  if (moving) tick(); else finish();
  el.addEventListener('click', finish);
  return { el, finish, settled, reveal };
}

// ---- The action line

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
const RAISE_VERB = ['', '', 'raise', '3-bet', '4-bet', '5-bet'];
const list = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** The actions as sentences, in order: { out, acted } (`acted`: you have put chips in by choice). */
function tell(action, hero, info, seatWithAct) {
  const out = [];
  let level = 1;
  let acted = false; // has the hero put chips in by choice
  let group = null; // seats that called or limped one after another
  const flush = () => {
    if (!group) return;
    const verb = group.word + (group.seats.length === 1 ? 's' : '');
    out.push(`${group.seats.length > 3 ? `${COUNT[group.seats.length]} players` : list(group.seats)} ${verb}.`);
    group = null;
  };
  // Your seat is said once: with the first thing you do, or at the end when you have not acted.
  const mine = () => {
    const where = acted || !seatWithAct ? '' : ` ${AT_SEAT[hero]}`;
    acted = true;
    return where;
  };
  for (const [seat, kind, to] of action) {
    const you = seat === hero;
    if (kind === 'raise') {
      flush();
      level += 1;
      const verb = RAISE_VERB[level] || 'raise';
      const allIn = to >= info.stackOf(seat);
      if (you) out.push(allIn ? `You go all-in for ${bb(to)}${mine()}.` : `You ${verb} to ${bb(to)}${mine()}.`);
      else out.push(allIn ? `${seat} goes all-in for ${bb(to)}.` : `${seat} ${verb}s to ${bb(to)}.`);
    } else if (kind === 'call' || kind === 'limp') {
      const word = level === 1 ? 'limp' : 'call';
      if (you) {
        flush();
        out.push(`You ${word}${mine()}.`);
      } else if (group && group.word === word) group.seats.push(seat);
      else {
        flush();
        group = { word, seats: [seat] };
      }
    }
  }
  flush();

  return { out, acted };
}

/**
 * The story of the hand as sentences, in the order it happened, ending with
 * where you are: ['CO raises to 3bb.', 'BTN calls.', 'You are in the big blind,
 * out of position against CO.']. Folds are on the table and are not told.
 *   hideSeat   the seats are not named yet (a "find your seat" question): no line
 */
export function actionStory(spot, info = readSpot(spot), { hideSeat = false, seatWithAct = true } = {}) {
  if (isBoardSpot(spot)) return boardStory(spot, info);
  if (hideSeat) return [];
  const hero = spot.hero.seat;
  const { out, acted } = tell(spot.action || [], hero, info, seatWithAct);

  // Position is always against someone: the raiser, or the limpers when nobody has raised.
  const who = info.villain || (info.limpers.length === 1 ? info.limpers[0] : 'the limpers');
  const position = info.inPosition == null ? '' : `${info.inPosition ? 'in' : 'out of'} position against ${who}`;
  if (!acted) {
    const at = info.order.indexOf(hero);
    if (out.length || spot.dealt) out.push(`You are ${AT_SEAT[hero]}${position ? `, ${position}` : ''}.`);
    else if (at === 0) out.push(`You are ${AT_SEAT[hero]}, first to act.`);
    else if (at === 1) out.push(`${info.order[0]} folds.`, `You are ${AT_SEAT[hero]}.`);
    else out.push(`Everyone folds to you ${AT_SEAT[hero]}.`);
  } else if (position) out.push(`You are ${position}.`);

  // Stacks are said only when they are not the usual 100bb (within 10bb), and whose they are.
  const deep = info.effective;
  if (Math.abs(deep - 100) >= 10 && !out.some((s) => s.includes(`all-in for ${bb(deep)}`))) {
    const others = info.villain && info.villain !== hero ? [info.villain] : info.limpers;
    const short = others.filter((seat) => info.stackOf(seat) === deep);
    if (info.stackOf(hero) !== deep) out.push(`${list(short)} ${short.length === 1 ? 'has' : 'have'} ${bb(deep)}.`);
    else if (others.length && short.length !== others.length) out.push(`You have ${bb(deep)}.`);
    else out.push(others.length ? `Stacks ${bb(deep)}.` : `You have ${bb(deep)}.`);
  }
  // A long story (a 4-bet pot) drops your seat from the telling: it is on your plaque.
  if (seatWithAct && acted && out.join(' ').length > LINE_MAX) return actionStory(spot, info, { hideSeat, seatWithAct: false });
  return out;
}
/** About what two lines hold on a 360px phone. */
const LINE_MAX = 92;

/**
 * The story as far as frame `at` of a hand being played out: what has been
 * done so far, then whose turn it is ("CO raises to 3bb. BTN to act."). At the
 * last frame it is the whole story (actionStory).
 */
export function storySoFar(spot, info = readSpot(spot), at = info.frames.length - 1) {
  const full = actionStory(spot, info);
  if (at >= info.frames.length - 1 || isBoardSpot(spot)) return full;
  const hero = spot.hero.seat;
  // The actions the spot lists that have happened by this frame (the folds between them are not told).
  const done = info.frames.slice(1, at + 1).filter((f) => !f.step.auto).length;
  // Said the way the whole story will say it: with your seat, unless the story is too long for that.
  const withSeat = full.some((s) => s.startsWith('You ') && s.includes(AT_SEAT[hero]));
  const { out } = tell((spot.action || []).slice(0, done), hero, info, withSeat);
  const next = info.frames[at + 1].step.seat;
  return [...out, next === hero ? 'You to act.' : `${next} to act.`];
}

/** The action line as plain text. */
export const actionText = (spot, info = readSpot(spot), opts = {}) => actionStory(spot, info, opts).join(' ');

/**
 * The one line under the table: what happened, in order, then where you are.
 * It takes the place of the old facts line and fits two lines on a small phone.
 */
export function actionLine(spot, info = readSpot(spot), opts = {}) {
  if (isBoardSpot(spot) && spot.bare) return null;
  const line = storyLine(actionStory(spot, info, opts));
  return isBoardSpot(spot) && spot.behind && spot.stacks && spot.pot ? h('div', { class: 'behind' }, line, potsBehind(spot)) : line;
}

/**
 * The smaller stack as pots behind: one block is one pot, with a mark at two
 * pots and at seven. Counting blocks takes the place of a division. The scale
 * is fixed at ten pots, so the marks never move; a deeper stack is a full bar.
 */
export function potsBehind(spot) {
  const stack = Math.min(spot.stacks.you, spot.stacks.him);
  const pots = stack / spot.pot;
  return bars([{ label: 'Pots behind', value: pots }], {
    max: 10, unit: 1, marks: [{ at: 2, label: '2' }, { at: 7, label: '7' }],
    label: `The smaller stack is ${stack}: ${Number(pots.toFixed(1))} pots of ${spot.pot} behind.`,
  });
}

/** A story (a list of sentences) as the line under the table. */
export function storyLine(story) {
  // Each sentence is its own span, and a short one does not break across lines.
  return h('p', { class: `factline actionline${story.join(' ').length > 86 ? ' actionline--long' : ''}` },
    story.flatMap((s, i) => [i ? ' ' : null, h('span', { class: s.length <= 28 ? 'actionline__s actionline__s--short' : 'actionline__s' }, s)]));
}

/** The old name for the line under the table. `depth` and `lead` no longer do anything. */
export const spotLine = (spot, info, opts = {}) => actionLine(spot, info, opts);

/**
 * What is known about the players in this spot, in words. The short name on the
 * seat ("LAG") is spelled out here, so the letters are never left unexplained.
 * A note written for the spot takes the place of the general description.
 */
export function readsList(spot) {
  if (isBoardSpot(spot)) {
    const read = spot.read;
    if (!read || !read.text) return null;
    return h('ul', { class: 'reads' }, h('li', null,
      h('span', { class: 'tag' }, HIM),
      h('span', null, read.text.replace(/\.$/, ''), read.tag ? h('span', { class: 'reads__type' }, ` (${read.tag})`) : null, '.')));
  }
  const rows = [];
  for (const seat of seatsAt(spot)) {
    const type = PLAYER_TYPES[(spot.reads || {})[seat]];
    const note = (spot.notes || {})[seat];
    if (seat === spot.hero.seat || (!note && (!type || !type.tag))) continue;
    const tag = type && type.tag ? type.tag : '';
    rows.push(h('li', null,
      h('span', { class: 'tag' }, seat),
      // The behaviour first, then the book's tag in brackets (r2 content).
      h('span', null, (note || type.text).replace(/\.$/, ''), tag ? h('span', { class: 'reads__type' }, ` (${tag})`) : null, '.')));
  }
  return rows.length ? h('ul', { class: 'reads' }, rows) : null;
}

// ---- After the flop
//
// The shared cards in the middle, the pot under them, his bet in front of him,
// your cards where they always are. One opponent sits opposite you; a player
// who called in front of you sits on the left. Nothing is played out: the
// picture is the decision.

/** True for a spot after the flop: one that gives a board (see the top of this file). */
export const isBoardSpot = (spot) => !!spot && Array.isArray(spot.board);

const HIM = 'Him';
const CALLER = 'Caller';
const STREETS = { 3: 'flop', 4: 'turn', 5: 'river' };
const SUIT_WORD = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
const cardWords = (cards) => cards.map((c) => `${c[0]} of ${SUIT_WORD[c[1]]}`).join(', ');

/** Which street a board is: 'flop' | 'turn' | 'river', or null with no cards out. */
export const streetOf = (spot) => STREETS[(spot.board || []).length] || null;

/**
 * What you face after the flop: { pot, bet, toCall, inFront, total, price, street, allIn }.
 * `total` is the pot after you call: the pot, his bet, the calls in front and
 * your own call. `price` is your call as a share of it (0 to 1).
 */
function readBoard(spot) {
  const bet = spot.bet || 0;
  const inFront = spot.callers || 0;
  const pot = spot.pot == null ? null : spot.pot;
  const total = pot == null ? null : pot + bet * (inFront + 2);
  return {
    postflop: true,
    street: streetOf(spot),
    order: [],
    frames: [{ step: null, pot: pot || 0, seats: {} }],
    pot,
    bet,
    allIn: !!spot.allIn,
    inFront,
    toCall: bet,
    total,
    price: bet && total ? bet / total : null,
    level: 0,
    villain: null,
    limpers: [],
    callers: [],
    inPosition: null,
    behind: 0,
    stackOf: () => 100,
    effective: 100,
  };
}

/** The line under a post-flop table: the street, the pot, his bet, then anything the spot adds. */
function boardStory(spot, info) {
  if (Array.isArray(spot.story)) return spot.story;
  const out = [].concat(spot.pre || []);
  if (info.street) out.push(`The ${info.street}.`);
  if (info.pot != null) out.push(`Pot ${info.pot}.`);
  if (spot.stacks) out.push(`You have ${spot.stacks.you}, he has ${spot.stacks.him}.`);
  if (spot.myBet) out.push(`You bet ${spot.myBet}.`);
  if (spot.checked) out.push(spot.villains > 1 ? (spot.villains === 2 ? 'They both check.' : `All ${COUNT[spot.villains].toLowerCase()} check.`) : 'He checks.');
  if (info.bet) out.push(info.allIn ? `He goes all-in for ${info.bet}.` : spot.raised ? `He raises to ${info.bet}.` : `He bets ${info.bet}.`);
  if (info.inFront) out.push(info.inFront === 1 ? 'Another player calls.' : `${COUNT[info.inFront]} more players call.`);
  return [...out, ...(spot.lines || [])];
}

// Where things sit: [left %, top %] on a short table, then on a tall one.
// With cards out, he sits on the rim with no card backs (nothing of his is to be read), and his
// bet has a row of its own under him. A call in front of you is a second chip on that row: a
// seat beside the board would cover its first card.
const BOARD_AT = {
  him: [[50, 11.5], [50, 8.5]],
  himRim: [[50, 12], [50, 11]],
  // Two or three opponents along the rim (`villains`).
  rim: { 2: [28, 72], 3: [17, 50, 83] },
  bet: [[50, 25.5, 'c'], [50, 22.5, 'c']],
  betRow: [[50, 20], [50, 20.5]],
  board: [[50, 40.5], [50, 40.5]],
  pot: [[50, 59.5], [50, 58]],
  // With no cards out the pot has the middle to itself.
  potAlone: [[50, 46], [50, 44]],
  caller: [[12.5, 44], [12.5, 42]],
  call: [[24, 67, 'l'], [25, 53, 'l']],
};

function boardView(spot, info) {
  const mine = (spot.hero && spot.hero.cards) || [];
  const board = spot.board || [];
  const stacks = spot.stacks || null;
  const mark = spot.mark && spot.mark.length ? spot.mark : null;
  const done = (el) => {
    const settled = Promise.resolve();
    el.settled = settled;
    el.moving = false;
    // The cards the spot is about are ringed only once the answer is shown.
    return { el, finish() {}, reveal() { if (mark) el.classList.add('is-marked'); }, settled };
  };
  if (spot.bare) {
    // Only the board matters: the cards alone, large. A turn or river card stands apart.
    return done(h('div', { class: 'bareboard' },
      cardRow(board, { cls: `bareboard__cards${board.length > 3 ? ' bareboard__cards--turn' : ''}`, label: `The ${info.street}: ${cardWords(board)}`, mark })));
  }
  const el = h('div', { class: `ptable ptable--board${stacks ? '' : ' ptable--plain'}${board.length ? '' : ' ptable--nocards'}` },
    h('div', { class: 'ptable__felt', 'aria-hidden': 'true' }));
  const put = (node, [at, tall]) => { place(node, at, tall); el.append(node); return node; };
  const stackOf = (you) => (stacks ? h('span', { class: 'tseat__stack' }, String(you ? stacks.you : stacks.him)) : null);
  // His or your last action before the flop, when the spot gives them: "You · 3-bet".
  const actOf = (you) => (spot.acts && (you ? spot.acts.you : spot.acts.him) ? h('span', { class: 'tseat__act' }, `· ${you ? spot.acts.you : spot.acts.him}`) : null);
  const seat = (side, name, { cards = null, backs = true, you = false, act = true } = {}) => h('div', { class: `tseat tseat--${side}${you ? ' tseat--hero' : ''}`, dataset: { status: you ? 'hero' : 'waiting' } },
    cards || (backs ? h('span', { class: 'tseat__backs', 'aria-hidden': 'true' }, h('i'), h('i')) : null),
    h('div', { class: 'tseat__plaque' }, h('span', { class: 'tseat__pos' }, you ? h('em', null, name) : h('b', null, name), act ? actOf(you) : null, stackOf(you))));
  const chip = (text, status) => h('div', { class: 'tbet', dataset: { status } }, text);

  if (info.pot != null) {
    put(h('p', { class: 'tpot' }, h('span', null, 'Pot'), h('b', null, String(info.pot))), board.length ? BOARD_AT.pot : BOARD_AT.potAlone);
  }
  if (board.length) {
    put(cardRow(board, { cls: `tboard${spot.gap && board.length > 3 ? ' tboard--gap' : ''}`, label: `The ${info.street}: ${cardWords(board)}`, mark }), BOARD_AT.board);
  }
  const bet = info.bet ? chip(`${info.allIn ? 'All-in' : spot.raised ? 'Raise' : 'Bet'} ${info.bet}`, 'raised') : spot.checked ? chip('Check', 'check') : null;
  const calls = info.inFront ? chip(`${info.inFront > 1 ? `${info.inFront} call` : 'Call'} ${info.bet}`, 'called') : null;
  const crowd = board.length && BOARD_AT.rim[spot.villains] ? BOARD_AT.rim[spot.villains] : null;
  if (crowd) {
    // Several opponents: a seat each along the rim, and one chip for what they all did.
    for (const x of crowd) put(seat('t', CALLER, { backs: false, act: false }), [[x, BOARD_AT.himRim[0][1]], [x, BOARD_AT.himRim[1][1]]]);
    if (spot.checked) put(h('div', { class: 'tbets' }, chip(crowd.length === 2 ? 'Both check' : 'All check', 'check')), BOARD_AT.betRow);
  } else if (board.length) {
    put(seat('t', HIM, { backs: false }), BOARD_AT.himRim);
    if (bet) put(h('div', { class: 'tbets' }, bet, calls), BOARD_AT.betRow);
  } else {
    put(seat('t', HIM), BOARD_AT.him);
    if (bet) put(bet, BOARD_AT.bet);
    if (calls) {
      put(seat('l', info.inFront === 1 ? 'Caller' : `${info.inFront} callers`), BOARD_AT.caller);
      put(calls, BOARD_AT.call);
    }
  }
  put(seat('b', 'You', { you: true, backs: false, cards: mine.length ? cardRow(mine, { cls: 'cards', label: `You hold ${cardWords(mine)}`, mark }) : null }), [HERO.seat, HERO.seat]);
  if (spot.myBet) put(chip(`Bet ${spot.myBet}`, 'raised'), [HERO.chip, HERO.tall.chip]);

  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', [
    board.length ? `The ${info.street}: ${cardWords(board)}.` : null,
    mine.length ? `You hold ${cardWords(mine)}.` : null,
    spot.acts ? `Before the flop you ${spot.acts.you} and ${crowd ? `${COUNT[crowd.length].toLowerCase()} players` : 'he'} ${spot.acts.him}.` : null,
    boardStory(spot, info).join(' '),
  ].filter(Boolean).join(' '));
  return done(el);
}
