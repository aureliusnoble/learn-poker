// Win percentages. Two questions, kept apart:
//   againstRandom  what the hero can know: this hand, this board, so many
//                  opponents holding any two cards.
//   againstHands   the truth for the review afterwards: the cards everyone
//                  actually holds.
// Both draw from their own seeded generator, made fresh from `seed` on every
// call, so asking never disturbs the game and the same question always gets
// the same answer. Cards are holdem-core numbers.
import { scoreHand, calculateEquity, createSeededRandom } from './vendor/holdem-core/index.js';

/** Deals tried per answer: about 0.9 points of sampling error, and about 10 ms on a phone. */
const TRIALS = 3000;

/**
 * The hero's chance against `opponents` random hands, by dealing them and the
 * rest of the board `trials` times. Returns { equity, win, tie, opponents, trials }:
 * `win` is winning outright, `tie` splitting, `equity` the share of the pot on
 * average (a win, plus a tie's share).
 */
export function againstRandom(hero, board, opponents, seed, trials = TRIALS) {
  const random = createSeededRandom(seed);
  const deck = [];
  for (let c = 0; c < 52; c++) if (!hero.includes(c) && !board.includes(c)) deck.push(c);
  const need = 2 * opponents + 5 - board.length;
  const seven = new Array(7);
  let equity = 0, win = 0, tie = 0;
  for (let t = 0; t < trials; t++) {
    // the first `need` cards of a shuffle: two per opponent, then the board still to come
    for (let i = 0; i < need; i++) {
      const j = i + random.int(deck.length - i);
      const x = deck[i]; deck[i] = deck[j]; deck[j] = x;
    }
    let from = 2 * opponents;
    for (let b = 0; b < 5; b++) seven[b] = b < board.length ? board[b] : deck[from++];
    seven[5] = hero[0]; seven[6] = hero[1];
    const mine = scoreHand(seven);
    let best = -1, same = 0;
    for (let o = 0; o < opponents; o++) {
      seven[5] = deck[2 * o]; seven[6] = deck[2 * o + 1];
      const theirs = scoreHand(seven);
      if (theirs > best) { best = theirs; same = 1; } else if (theirs === best) same++;
    }
    if (mine > best) { equity += 1; win++; } else if (mine === best) { equity += 1 / (same + 1); tie++; }
  }
  return { equity: equity / trials, win: win / trials, tie: tie / trials, opponents, trials };
}

/**
 * Each hand's share of the pot when all the cards are known: one number per
 * hand, in the order given. Exact from the flop on; before the flop, sampled.
 */
export function againstHands(hands, board, seed, trials = TRIALS) {
  if (hands.length < 2) return hands.map(() => 1);
  const result = calculateEquity(hands, { board, exactLimit: 20000, iterations: trials, random: createSeededRandom(seed) });
  return result.players.map((p) => p.equity);
}
