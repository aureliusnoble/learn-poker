// The table simulator: turns a short description of a pre-flop spot into the
// full state of a poker table, and draws it. Every tutorial that asks "what do
// you do here?" uses this.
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
import { handCards } from './components.js';
import { describeHand, OPEN_SIZE_BB } from './ranges.js';

export const TABLE_SEATS = ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'];
// With fewer players the earliest seats disappear. A seat is named by how far
// it sits from the button, so its range stays the same at any table size.
export const SEATS_BY_COUNT = {
  6: ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'],
  5: ['MP', 'CO', 'BTN', 'SB', 'BB'],
  4: ['CO', 'BTN', 'SB', 'BB'],
};
export const seatsAt = (spot) => SEATS_BY_COUNT[spot.players || 6];
export const tablesWith = (seat) => [6, 5, 4].filter((n) => SEATS_BY_COUNT[n].includes(seat));

export const SEAT_NAMES = {
  UTG: 'Under the gun', MP: 'Middle position', CO: 'Cutoff', BTN: 'Button', SB: 'Small blind', BB: 'Big blind',
};
const BLINDS = { SB: 0.5, BB: 1 };
// A seat after "You are": "under the gun", "in middle position", "on the button".
const AT_SEAT = { UTG: 'under the gun', MP: 'in middle position', CO: 'in the cutoff', BTN: 'on the button', SB: 'in the small blind', BB: 'in the big blind' };

// After the flop the blinds act first and the button last. Acting later is "having position".
const POSTFLOP = ['SB', 'BB', 'UTG', 'MP', 'CO', 'BTN'];
export const hasPosition = (seat, on) => POSTFLOP.indexOf(seat) > POSTFLOP.indexOf(on);

export const PLAYER_TYPES = {
  // r2 content: each text opens with the behaviour that decides the hand, in the
  // app's fixed words (opens few / many hands, folds / calls / raises a lot, no
  // read). The book's tag follows in brackets where the read is printed.
  unknown: { tag: '', text: 'No read.' },
  tag: { tag: 'TAG', text: 'Opens few hands, and bets them hard.' },
  lag: { tag: 'LAG', text: 'Opens many hands and raises a lot.' },
  nit: { tag: 'Nit', text: 'Opens few hands: only the strongest.' },
  passive: { tag: 'Passive', text: 'Calls a lot: plays many hands and rarely raises.' },
  rec: { tag: 'Rec', text: 'Calls a lot: plays for fun and hates to fold.' },
  maniac: { tag: 'Maniac', text: 'Raises a lot: bets and bluffs with weak hands.' },
  aggro3b: { tag: '3-bettor', text: 'Raises a lot: 3-bets often, bluffs included.' },
  weaktight: { tag: 'Weak-tight', text: 'Folds a lot: limps, then gives up unless the flop helps.' },
  station: { tag: 'Station', text: 'Calls a lot: limps almost anything and rarely folds.' },
  isoraiser: { tag: 'Raiser', text: 'Raises a lot: raises limpers often.' },
};

/** A seat with its article: 'a UTG', 'an MP'. */
export const aSeat = (seat, capital = false) => `${capital ? 'A' : 'a'}${seat === 'MP' || seat === 'SB' ? 'n' : ''} ${seat}`;

export const bb = (n) => `${Number.isInteger(n) ? n : Number(n.toFixed(2))}bb`;
const RAISE_NAME = ['', '', 'Raise', '3-bet', '4-bet', '5-bet'];

/**
 * Plays a spot out. Returns one frame per action (frame 0 is the blinds posted)
 * plus what the hero now faces.
 */
export function readSpot(spot) {
  const order = seatsAt(spot);
  const n = order.length;
  const hero = spot.hero.seat;
  const heroAt = order.indexOf(hero);
  if (heroAt < 0) throw new Error(`${hero} is not a seat at a ${n}-handed table`);
  const stackOf = (seat) => (seat === hero ? spot.hero.stack : (spot.stacks || {})[seat]) || 100;

  const seats = {};
  for (const seat of order) seats[seat] = { seat, status: 'waiting', label: '', put: BLINDS[seat] || 0 };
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
    frames.push(snapshot({ seat, kind: 'fold' }));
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
      seats[seat].order = level - 1; // the first raise is 1, the re-raise 2

    } else if (kind === 'call' || kind === 'limp') {
      // A call before anyone has raised is a limp.
      if (level === 1) limpers.push(seat); else callers.push(seat);
      seats[seat].put = high;
      seats[seat].status = 'called';
      seats[seat].label = level === 1 ? 'Limp' : 'Call';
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

// The table has six fixed places. You always sit at the bottom, and the other
// seats run clockwise from you, which is the way the action moves. With four or
// five players the earliest seats are simply not there: nobody else moves.
// Each is [left %, top %] of the table box; a chip sits in front of its seat.
const SEAT_AT = [[50, 100], [12.5, 68], [12.5, 29], [50, 11.5], [87.5, 29], [87.5, 68]];
const CHIP_AT = [[50, 60.5], [30, 55], [30, 37], [50, 32], [70, 37], [70, 55]];
/** Which of the six places a seat takes, counted clockwise from the hero. */
export const placeOf = (seat, hero) => (TABLE_SEATS.indexOf(seat) - TABLE_SEATS.indexOf(hero) + 6) % 6;
const place = (el, [x, y]) => {
  el.style.left = `${x}%`;
  el.style.top = `${y}%`;
};

/**
 * Draws the table and plays the action out seat by seat.
 * hideSeats: leave the position names off until reveal() is called.
 * startAt: the frame to begin from, so a hand can pick up where an earlier view left off.
 * focus: seats to ring, to point at them.
 * plain: leave the stacks off, for when they do not matter.
 * Returns { el, finish(), reveal() }.
 */
export function tableView(spot, info, { suits, animate = true, hideSeats = false, startAt = 0, focus = [], plain = false } = {}) {
  const hero = spot.hero.seat;
  const order = info.order;
  const n = order.length;
  const reads = spot.reads || {};

  const pot = h('p', { class: 'tpot' }, h('span', null, 'Pot'), h('b'));
  const el = h('div', { class: `ptable ptable--${n}${hideSeats ? ' ptable--anon' : ''}${plain ? ' ptable--plain' : ''}` },
    h('div', { class: 'ptable__felt', 'aria-hidden': 'true' }), pot);
  const parts = {};

  order.forEach((seat) => {
    const k = placeOf(seat, hero);
    const type = PLAYER_TYPES[reads[seat]] || PLAYER_TYPES.unknown;
    const stack = h('span', { class: 'tseat__stack' });
    const did = h('span', { class: 'tseat__did' });
    const isHero = seat === hero;
    const node = h('div', { class: `tseat tseat--at${k}${isHero ? ' tseat--hero' : ''}${focus.includes(seat) ? ' tseat--focus' : ''}` },
      isHero
        ? (spot.hero.hand ? handCards(spot.hero.hand, suits) : null)
        : h('span', { class: 'tseat__backs', 'aria-hidden': 'true' }, h('i'), h('i')),
      h('div', { class: 'tseat__plaque' },
        seat === 'BTN' ? h('span', { class: 'tdealer', title: 'Dealer button' }, 'D') : null,
        h('span', { class: 'tseat__pos' }, isHero ? h('em', null, 'You') : null, h('b', null, seat)),
        did,
        stack,
        !isHero && type.tag ? h('span', { class: 'tseat__type' }, type.tag) : null));
    place(node, SEAT_AT[k]);
    // The chip: what this seat has put in, with a number on a raise to say which raise it was.
    const bet = h('div', { class: 'tbet' }, h('span', { class: 'tbet__n' }), h('span', { class: 'tbet__amt' }));
    place(bet, CHIP_AT[k]);
    el.append(node, bet);
    parts[seat] = { node, bet, stack, did };
  });

  const show = (frame) => {
    pot.lastChild.textContent = bb(frame.pot);
    for (const seat of order) {
      const s = frame.seats[seat];
      const { node, bet, stack, did } = parts[seat];
      node.dataset.status = s.status;
      // The stack each player started the hand with: the chips already bet sit in front of them.
      stack.textContent = s.status === 'folded' ? '' : bb(info.stackOf(seat));
      // What the seat did, in a word. A folded seat says nothing: its pill goes quiet.
      did.textContent = s.label && s.label !== 'Fold' ? s.label : '';
      did.hidden = !did.textContent;
      // The hero's own bet is drawn like anyone else's. A blind stays in the pot after its owner folds.
      const kind = /bet|Raise/.test(s.label) ? 'raised' : s.label === 'Call' || s.label === 'Limp' ? 'called' : 'blind';
      bet.dataset.status = s.status === 'folded' ? 'folded' : kind;
      bet.hidden = !s.put;
      bet.firstChild.textContent = kind === 'raised' && s.order ? String(s.order) : '';
      bet.firstChild.hidden = !bet.firstChild.textContent;
      bet.lastChild.textContent = bb(s.put);
    }
  };

  // A sentence for screen readers, since the picture carries the story.
  const story = info.frames
    .filter((f) => f.step && f.step.kind !== 'fold')
    .map((f) => {
      const s = f.seats[f.step.seat];
      const verb = s.label === 'Limp' ? 'limps for' : s.label === 'Call' ? 'calls' : `${s.label.toLowerCase()}s to`;
      return `${f.step.seat === hero ? 'You' : f.step.seat} ${verb} ${bb(s.put)}`;
    })
    .join(', ');
  el.setAttribute('role', 'img');
  const label = () => el.setAttribute('aria-label',
    `${n} players. ${el.classList.contains('ptable--anon') ? 'Find your seat from the dealer button' : `You are ${AT_SEAT[hero]}`}`
    + `${spot.hero.hand ? ` with ${describeHand(spot.hero.hand)}` : ''}. ${story || (info.level === 1 ? 'Nobody has raised' : '')}.`);
  label();

  let timer = null;
  const lastFrame = info.frames.length - 1;
  let at = Math.max(0, Math.min(startAt, lastFrame));
  const finish = () => {
    clearTimeout(timer);
    at = lastFrame;
    show(info.frames[lastFrame]);
  };
  const tick = () => {
    show(info.frames[at]);
    if (at >= lastFrame) return;
    at += 1;
    const kind = info.frames[at].step ? info.frames[at].step.kind : 'fold';
    timer = setTimeout(tick, kind === 'fold' ? 80 : 340);
  };

  if (animate && !still() && at < lastFrame) tick(); else finish();
  el.addEventListener('click', finish);
  return {
    el,
    finish,
    reveal: () => {
      el.classList.remove('ptable--anon');
      label();
    },
  };
}

/** What the hero faces, as [label, value] pairs. The pot is on the table, so it is not repeated here. */
function factItems(info, { depth = false } = {}) {
  const items = [];
  if ((info.level > 1 || info.limpers.length) && info.toCall > 0) items.push(['To call', bb(info.toCall)]);
  // Position is always against someone: the raiser, or the limpers when nobody has raised.
  if (info.inPosition != null) {
    const who = info.villain || (info.limpers.length === 1 ? info.limpers[0] : 'the limpers');
    items.push([`Against ${who}`, info.inPosition ? 'in position' : 'out of position']);
  }
  if (depth) items.push(['Effective stack', bb(info.effective)]);
  return items;
}

/** Price, position and stack depth as a short list. */
export function spotFacts(info, opts = {}) {
  return h('dl', { class: 'facts' }, factItems(info, opts).map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))));
}

/**
 * The one line of facts under the table: the hand, the seat, then what the
 * hero faces. hideSeat leaves the seat (and what follows from it) out.
 */
export function spotLine(spot, info, { depth = false, hideSeat = false, lead = null } = {}) {
  const parts = [];
  if (spot.hero.hand) parts.push(h('strong', null, describeHand(spot.hero.hand)));
  if (!hideSeat) {
    parts.push(spot.hero.hand || lead ? SEAT_NAMES[spot.hero.seat] : `You are ${AT_SEAT[spot.hero.seat]}`);
    for (const [k, v] of factItems(info, { depth })) {
      // "To call 3bb", "Stacks 40bb", "In position". Who it is against is the raiser, ringed on the table.
      parts.push(k === 'To call' ? `To call ${v}` : k === 'Effective stack' ? `Stacks ${v}` : `${v[0].toUpperCase()}${v.slice(1)}`);
    }
  }
  return h('p', { class: 'factline' }, parts.flatMap((p, i) => (i ? [h('span', { class: 'factline__dot', 'aria-hidden': 'true' }, ' · '), p] : [p])));
}

/**
 * What is known about the players in this spot, in words. The short name on the
 * seat ("LAG") is spelled out here, so the letters are never left unexplained.
 * A note written for the spot takes the place of the general description.
 */
export function readsList(spot) {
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
