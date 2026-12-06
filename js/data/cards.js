// Memory cards that more than one chapter uses. Each has one name, and every
// chapter that needs it shows the same card under that name, so the learner
// meets one thing three times, not three things once.
//
// A card is a cheat-sheet section ({ title, rows }, see cheatSheet in
// js/feedback.js) and can be shown as a lesson step (head: title, rows).
// test/r2-content.test.mjs checks both cards against the chapters' own data.

/**
 * The lowest pair worth a value 3-bet, by who raised. Chapter 3 teaches it,
 * chapter 4 calls one pair below it, chapter 6 squeezes by it.
 */
export const LADDER_CARD = {
  title: 'The K-Q-J ladder',
  text: 'Kings against UTG, queens against MP, jacks against the cutoff or button.',
  rows: [
    ['UTG raises', 'Kings or better'],
    ['MP raises', 'Queens or better'],
    ['Cutoff or button raises', 'Jacks or better'],
  ],
};

/**
 * The one rule for position and size. Every chapter that sizes a raise over
 * another player's bet states it in these words.
 */
export const POSITION_RULE = 'Out of position, raise bigger.';

/** Every pre-flop raise size in the app, on one card. Shown on every cheat sheet. */
export const SIZES_CARD = {
  title: 'Every size, on one card',
  rows: [
    ['Open', '3bb'],
    ['Raise over limpers', '3bb, + 1bb for each limper, + 1bb out of position'],
    ['3-bet', '3 × their raise in position · 3.5 × out of position'],
    ['Squeeze', 'Your 3-bet, + 3bb for each caller'],
    ['4-bet', '2.2 × their 3-bet in position · 2.5 × out of position'],
    ['Open into blinds that fold a lot or 3-bet a lot', '2.5bb'],
    [POSITION_RULE.slice(0, -1), 'Over limpers, in a 3-bet and in a 4-bet'],
    ['Where the book gives a range', '4-bets (2 to 2.2 ×, 2.2 to 2.5 ×) and the small open (2bb to 2.5bb): the app takes the top of it.'],
  ],
};
