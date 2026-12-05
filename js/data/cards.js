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

/** Where this app's 3-bet sizes differ from the book's, said once at first use. */
export const SIZE_DEPARTURE = 'The book prints these two the other way round: 3 times in position, 3.5 times out of position. This app uses the bigger raise in position, on its owner\'s choice.';

/** Every pre-flop raise size in the app, on one card. Shown on every cheat sheet. */
export const SIZES_CARD = {
  title: 'Every size, on one card',
  rows: [
    ['Open', '3bb'],
    ['Raise over limpers', '3bb, + 1bb for each limper, + 1bb out of position'],
    ['3-bet', '3.5 × their raise in position · 3 × out of position'],
    ['Squeeze', 'Your 3-bet, + 3bb for each caller'],
    ['4-bet', '2.2 × their 3-bet in position · 2.5 × out of position'],
    ['Open into blinds that fold a lot or 3-bet a lot', '2.5bb'],
    ['Not as the book prints it', '3-bets: the book prints 3 × in position and 3.5 × out. 4-bets and the small open: the book gives a range (2 to 2.2 ×, 2.2 to 2.5 ×, 2bb to 2.5bb) and the app takes the top of it.'],
  ],
};
