// Which five cards make a hand: for ringing the winning hand at a showdown.
// Cards are the app's two characters ('Kc'), as the table's view has them.
import { scoreHand } from './vendor/holdem-core/index.js';
import { cardNumber } from './cards.js';

/**
 * The five cards that make the best hand from two hole cards and the board
 * (five to seven cards in all): { five, score }. Where several fives are the
 * same hand (a card in the hand equal to one on the board, a board that plays
 * by itself), the one using the most shared cards is chosen, so "the board
 * plays" rings the board. `five` keeps the order the cards were given in:
 * board first when the board is given first.
 */
export function bestFive(hole, board) {
  const cards = [...board, ...hole];
  if (cards.length < 5) return null;
  const onBoard = new Set(board);
  let best = null;
  const pick = [];
  const choose = (from) => {
    if (pick.length === 5) {
      const score = scoreHand(pick.map(cardNumber));
      const shared = pick.filter((c) => onBoard.has(c)).length;
      if (!best || score > best.score || (score === best.score && shared > best.shared)) best = { five: [...pick], score, shared };
      return;
    }
    for (let k = from; k <= cards.length - (5 - pick.length); k++) {
      pick.push(cards[k]);
      choose(k + 1);
      pick.pop();
    }
  };
  choose(0);
  return { five: best.five, score: best.score };
}

/**
 * The cards to ring at the end of a hand, from the table's view (view.js):
 * the five that make the winning hand, board and hole cards together. [] when
 * the hand was won without a showdown, or before the board was complete.
 *
 * With a split pot every winner's five are ringed: the shared cards they use
 * are the same or of the same ranks, and each winner's own cards that play.
 * With side pots it is the main pot's winner whose hand is ringed: the main
 * pot goes to the best hand at the table, and the words under the table say
 * who took a side pot and with what.
 */
export function winningCards(view) {
  const end = view && view.result;
  if (!end || !Array.isArray(end.board) || end.board.length !== 5) return [];
  const main = (end.pots || []).find((p) => p.winners.length);
  if (!main) return [];
  const ringed = new Set();
  for (const w of main.winners) {
    const p = view.players.find((x) => x.id === w.id);
    // only a hand that was shown: a pot taken unseen rings nothing
    if (!p || !p.cards || !end.made || !end.made[w.id]) return [];
    for (const c of bestFive(p.cards, end.board).five) ringed.add(c);
  }
  return [...ringed];
}
