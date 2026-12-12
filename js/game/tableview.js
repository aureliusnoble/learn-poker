// The picture of the table for a game: live play and the review of a hand
// draw the same one. It is drawn from a view (view.js) and nothing else, so it
// can show only what the events have shown, plus what the caller chooses to
// add: opponents' cards, win percentages, who took the pot.
//
// It keeps the look of the lesson table (js/table.js: the felt, the plaques,
// the chips that say what a seat did) and its class names where they fit, but
// has its own map of places: there are five shared cards in the middle here,
// so each seat's chip sits with its seat instead of out on the felt.
import { h } from '../dom.js';
import { cardRow } from '../components.js';
import { chips, chipWords, highFirst } from './results.js';
import { potParts } from './view.js';

// Where the opponents sit, clockwise from the hero, by how many there are.
const PLACES = {
  1: ['top'],
  2: ['lup', 'rup'],
  3: ['lup', 'top', 'rup'],
  4: ['llow', 'lup', 'rup', 'rlow'],
  5: ['llow', 'lup', 'top', 'rup', 'rlow'],
};

const SUIT_WORD = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
const cardWords = (cards) => cards.map((c) => `${c[0]} of ${SUIT_WORD[c[1]]}`).join(', ');
const backs = () => h('span', { class: 'tseat__backs', 'aria-hidden': 'true' }, h('i'), h('i'));

/** The opponents clockwise from the hero. Players who went out before this hand are left off unless `gone` is true. */
export function seating(view, seats, gone = false) {
  const hero = view.players.find((p) => p.hero);
  const at = hero ? hero.seat : 0;
  return view.players
    .filter((p) => !p.hero && (gone || p.inHand || !p.out))
    .sort((a, b) => ((a.seat - at + seats) % seats) - ((b.seat - at + seats) % seats));
}

/**
 * Draws the table. Options:
 *   names    { id: 'Ana' }
 *   players  how many started the game: the map of places stays the same as players go out
 *   cards    { id: [c, c] } to show face up besides what the view shows (the review, "show their cards")
 *   chance   { id: 'text' } a win percentage beside a seat; chanceNote, the caption under the hero's
 *   toAct    the id of the seat to mark as acting
 *   won      { id: chips } who took the pot, at the end of a hand
 *   acted    the id of the seat whose action was just shown: its chip pops in
 *   mark     the cards that make the winning hand (winning.js): they are ringed and every other card is dimmed
 */
export function drawTable(view, { names = {}, players = 6, cards = {}, chance = {}, chanceNote = '', toAct = null, won = {}, acted = null, mark = [] } = {}) {
  const places = PLACES[Math.max(1, Math.min(5, players - 1))];
  const hero = view.players.find((p) => p.hero);
  // With players gone the ones left keep their own places.
  const everyone = seating(view, players, true);
  const placeOf = (p) => places[everyone.indexOf(p)] || 'top';
  const others = seating(view, players);

  const ring = mark.length ? mark : null;
  // With side pots the ring is the main pot's hand. Whoever took only a side pot won too: their cards are not dimmed.
  const mainPot = ring && view.result ? (view.result.pots || []).find((p) => p.winners.length) : null;
  const sideOnly = (id) => !!(mainPot && won[id] && !mainPot.winners.some((w) => w.id === id));
  const el = h('div', { class: `ptable gtable gtable--${players}${ring ? ' is-marked' : ''}` }, h('div', { class: 'ptable__felt', 'aria-hidden': 'true' }));
  if (view.pot > 0) {
    // With someone all-in for less, the pot is two: what all can win, and the rest. Once the hero is all-in, what the hero can win.
    const parts = potParts(view);
    const row = (label, amount) => h('span', { class: 'tpot__row' }, h('span', null, label), h('b', null, chips(amount)));
    if (view.result) el.append(h('p', { class: 'tpot' }, h('span', null, 'Pot'), h('b', null, chips(view.pot))));
    else if (parts.hero !== null && parts.hero < view.pot) el.append(h('p', { class: 'tpot tpot--parts' }, row('You can win', parts.hero), parts.total > parts.hero ? row('Side pot', parts.total - parts.hero) : null));
    else if (parts.main !== null && parts.side > 0) el.append(h('p', { class: 'tpot tpot--parts' }, row('Main pot', parts.main), row('Side pot', parts.side)));
    else el.append(h('p', { class: 'tpot' }, h('span', null, 'Pot'), h('b', null, chips(view.pot))));
  }
  // The ringed cards are said as well as shown.
  const played = (list) => (ring && list.some((c) => ring.includes(c)) ? `. In the winning hand: ${cardWords(list.filter((c) => ring.includes(c)))}` : '');
  if (view.board.length) el.append(cardRow(view.board, { cls: 'tboard', label: `The board: ${cardWords(view.board)}${played(view.board)}`, mark: ring }));

  const tags = (p) => {
    if (!p.inHand) return null;
    const list = [];
    if (p.id === view.button) list.push(h('span', { class: 'tdealer', title: 'Dealer button' }, 'D'));
    if (p.pos === 'SB' || p.pos === 'BB') list.push(h('span', { class: 'gseat__blind' }, p.pos));
    return list;
  };
  const status = (p) => (p.out && !p.inHand ? 'out' : !p.inHand ? 'away' : p.folded ? 'folded' : 'in');
  const chip = (p) => {
    const text = won[p.id] ? `Wins ${chips(won[p.id])}` : chipWords(p);
    if (!text || (view.result && !won[p.id] && p.did !== 'fold' && p.did !== 'check' && p.did !== 'call' && p.did !== 'bet' && p.did !== 'raise')) return h('div', { class: 'tbet', hidden: true });
    const kind = won[p.id] ? 'won' : p.did === 'fold' ? 'fold' : p.did === 'check' ? 'check' : p.did === 'bet' || p.did === 'raise' ? 'raised' : p.did === 'call' ? 'called' : 'blind';
    return h('div', { class: `tbet${acted === p.id && !won[p.id] ? ' tbet--new' : ''}`, dataset: { status: kind } }, text);
  };
  const faceUp = (p) => p.cards || (p.inHand && cards[p.id]) || null;
  const plaque = (p, name) => h('div', { class: 'tseat__plaque' },
    h('span', { class: 'tseat__pos' }, name, tags(p)),
    h('span', { class: 'tseat__stack' }, p.out ? 'Out' : p.allIn && p.stack === 0 && !view.result ? 'All-in' : chips(p.stack),
      !p.hero && chance[p.id] ? h('b', { class: 'gseat__pct' }, chance[p.id]) : null));
  const seat = (p, place, name) => {
    const up = faceUp(p);
    const shown = up && (p.hero || !p.folded || !!cards[p.id]);
    const hand = shown
      ? cardRow(p.hero ? highFirst(up) : up, { cls: sideOnly(p.id) ? 'cards cards--side' : 'cards', label: `${p.hero ? 'You hold' : `${names[p.id] || p.id} holds`} ${cardWords(up)}${played(up)}`, mark: ring })
      : p.mucked ? h('span', { class: 'gseat__mucked' }, 'Mucked')
        : p.inHand && !p.folded ? backs() : h('span', { class: 'gseat__nocards', 'aria-hidden': 'true' });
    const pct = p.hero && chance[p.id]
      ? h('span', { class: 'gseat__chance' }, h('b', null, chance[p.id]), p.hero && chanceNote ? h('small', null, chanceNote) : null)
      : null;
    const node = h('div', { class: `tseat gseat gseat--${place}${p.hero ? ' tseat--hero' : ''}${shown && !p.hero ? ' gseat--open' : ''}`, dataset: { status: status(p), seat: p.id } },
      p.hero ? [chip(p), hand, plaque(p, h('em', null, name)), pct] : [hand, plaque(p, h('b', null, name)), chip(p)]);
    if (toAct === p.id) node.dataset.turn = 'true';
    if (won[p.id]) node.dataset.won = 'true';
    return node;
  };

  for (const p of others) el.append(seat(p, placeOf(p), names[p.id] || p.id));
  if (hero) el.append(seat(hero, 'hero', 'You'));

  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', `The table: hand ${view.hand}, pot ${chips(view.pot)}`);
  return el;
}
