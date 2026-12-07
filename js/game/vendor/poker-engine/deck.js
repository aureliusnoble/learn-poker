const randomInt = (n) => Math.floor(Math.random() * n); // changed for the browser: was an import of randomInt from Node crypto
import { createDeck } from "./cards.js";
export function createShuffledDeck() {
    const deck = createDeck();
    for (let index = deck.length - 1; index > 0; index -= 1) {
        const other = randomInt(index + 1);
        [deck[index], deck[other]] = [deck[other], deck[index]];
    }
    return deck;
}
