export const CARD_RANKS = [
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "T",
    "J",
    "Q",
    "K",
    "A",
];
export const CARD_SUITS = ["c", "d", "h", "s"];
const rankSet = new Set(CARD_RANKS);
const suitSet = new Set(CARD_SUITS);
export function card(rank, suit) {
    if (!rankSet.has(rank) || !suitSet.has(suit)) {
        throw new TypeError(`Invalid card "${String(rank)}${String(suit)}".`);
    }
    return { rank, suit };
}
export function cardToString(value) {
    return `${value.rank}${value.suit}`;
}
export function parseCard(value) {
    if (value.length !== 2) {
        throw new TypeError(`Invalid card "${value}". Expected a two-character card such as "As".`);
    }
    const rank = value[0];
    const suit = value[1];
    if (!rankSet.has(rank ?? "") || !suitSet.has(suit ?? "")) {
        throw new TypeError(`Invalid card "${value}".`);
    }
    return { rank: rank, suit: suit };
}
export function createDeck() {
    return CARD_SUITS.flatMap((suit) => CARD_RANKS.map((rank) => card(rank, suit)));
}
export function isCard(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const candidate = value;
    return rankSet.has(candidate.rank ?? "") && suitSet.has(candidate.suit ?? "");
}
export function assertCompleteDeck(deck) {
    if (deck.length !== 52) {
        throw new TypeError(`A hand must start with exactly 52 cards; received ${deck.length}.`);
    }
    const seen = new Set();
    for (const value of deck) {
        if (!isCard(value)) {
            throw new TypeError("The supplied deck contains an invalid card.");
        }
        const key = cardToString(value);
        if (seen.has(key)) {
            throw new TypeError(`The supplied deck contains duplicate card "${key}".`);
        }
        seen.add(key);
    }
}
