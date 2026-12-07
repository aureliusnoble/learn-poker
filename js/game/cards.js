// Cards at the edges of the game module. Inside, a card is holdem-core's whole
// number 0..51 (rank * 4 + suit, rank 0 = deuce); everything handed to the
// page or saved is the app's usual two characters, rank then suit: 'Kc', 'Th'.
export const RANKS = '23456789TJQKA';
export const SUITS = 'cdhs';

export const cardText = (c) => RANKS[c >> 2] + SUITS[c & 3];
export const cardNumber = (text) => RANKS.indexOf(text[0]) * 4 + SUITS.indexOf(text[1]);
export const cardsText = (cards) => cards.map(cardText);

/** A run of cards as one string ('AsKd7h') and back: how hands are stored in a hand record. */
export const pack = (cards) => cards.map(cardText).join('');
export const unpack = (text) => (text.match(/../g) || []).map(cardNumber);

// The poker engine's own card shape.
export const toEngine = (c) => ({ rank: RANKS[c >> 2], suit: SUITS[c & 3] });
export const fromEngine = (card) => RANKS.indexOf(card.rank) * 4 + SUITS.indexOf(card.suit);
