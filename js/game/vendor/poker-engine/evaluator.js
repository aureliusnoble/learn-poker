import { CARD_RANKS, cardToString, isCard } from "./cards.js";
export const HAND_CATEGORIES = [
    "high-card",
    "one-pair",
    "two-pair",
    "three-of-a-kind",
    "straight",
    "flush",
    "full-house",
    "four-of-a-kind",
    "straight-flush",
];
const rankValues = Object.fromEntries(CARD_RANKS.map((rank, index) => [rank, index + 2]));
function compareNumbers(left, right) {
    const length = Math.max(left.length, right.length);
    for (let index = 0; index < length; index += 1) {
        const difference = (left[index] ?? 0) - (right[index] ?? 0);
        if (difference !== 0)
            return Math.sign(difference);
    }
    return 0;
}
export function compareHandRanks(left, right) {
    if (left.categoryValue !== right.categoryValue) {
        return Math.sign(left.categoryValue - right.categoryValue);
    }
    return compareNumbers(left.tiebreak, right.tiebreak);
}
function straightHighCard(values) {
    const unique = [...new Set(values)].sort((left, right) => right - left);
    if (unique[0] === 14)
        unique.push(1);
    let run = 1;
    for (let index = 1; index < unique.length; index += 1) {
        if ((unique[index - 1] ?? 0) - (unique[index] ?? 0) === 1) {
            run += 1;
            if (run === 5)
                return unique[index - 4] ?? null;
        }
        else {
            run = 1;
        }
    }
    return null;
}
function orderedCards(cards) {
    return [...cards].sort((left, right) => {
        const rankDifference = rankValues[right.rank] - rankValues[left.rank];
        return rankDifference || left.suit.localeCompare(right.suit);
    });
}
export function evaluateFiveCardHand(cards) {
    if (cards.length !== 5) {
        throw new RangeError(`Five-card evaluation requires exactly 5 cards; received ${cards.length}.`);
    }
    if (!cards.every(isCard)) {
        throw new TypeError("A poker hand contains an invalid card.");
    }
    if (new Set(cards.map(cardToString)).size !== cards.length) {
        throw new TypeError("A poker hand cannot contain duplicate cards.");
    }
    const sorted = orderedCards(cards);
    const values = sorted.map((value) => rankValues[value.rank]);
    const counts = new Map();
    for (const value of values)
        counts.set(value, (counts.get(value) ?? 0) + 1);
    const groups = [...counts.entries()].sort(([leftRank, leftCount], [rightRank, rightCount]) => rightCount - leftCount || rightRank - leftRank);
    const flush = sorted.every((value) => value.suit === sorted[0]?.suit);
    const straightHigh = straightHighCard(values);
    let categoryValue;
    let tiebreak;
    if (flush && straightHigh !== null) {
        categoryValue = 8;
        tiebreak = [straightHigh];
    }
    else if (groups[0]?.[1] === 4) {
        categoryValue = 7;
        tiebreak = [groups[0][0], groups[1]?.[0] ?? 0];
    }
    else if (groups[0]?.[1] === 3 && groups[1]?.[1] === 2) {
        categoryValue = 6;
        tiebreak = [groups[0][0], groups[1][0]];
    }
    else if (flush) {
        categoryValue = 5;
        tiebreak = values;
    }
    else if (straightHigh !== null) {
        categoryValue = 4;
        tiebreak = [straightHigh];
    }
    else if (groups[0]?.[1] === 3) {
        categoryValue = 3;
        tiebreak = [groups[0][0], ...groups.slice(1).map(([rank]) => rank).sort((a, b) => b - a)];
    }
    else if (groups[0]?.[1] === 2 && groups[1]?.[1] === 2) {
        const pairs = [groups[0][0], groups[1][0]].sort((a, b) => b - a);
        categoryValue = 2;
        tiebreak = [...pairs, groups[2]?.[0] ?? 0];
    }
    else if (groups[0]?.[1] === 2) {
        categoryValue = 1;
        tiebreak = [groups[0][0], ...groups.slice(1).map(([rank]) => rank).sort((a, b) => b - a)];
    }
    else {
        categoryValue = 0;
        tiebreak = values;
    }
    return {
        category: HAND_CATEGORIES[categoryValue],
        categoryValue,
        tiebreak,
        cards: sorted.map((value) => ({ ...value })),
    };
}
function combinationsOfFive(cards) {
    const combinations = [];
    for (let first = 0; first < cards.length - 4; first += 1) {
        for (let second = first + 1; second < cards.length - 3; second += 1) {
            for (let third = second + 1; third < cards.length - 2; third += 1) {
                for (let fourth = third + 1; fourth < cards.length - 1; fourth += 1) {
                    for (let fifth = fourth + 1; fifth < cards.length; fifth += 1) {
                        combinations.push([
                            cards[first],
                            cards[second],
                            cards[third],
                            cards[fourth],
                            cards[fifth],
                        ]);
                    }
                }
            }
        }
    }
    return combinations;
}
export function evaluateHand(cards) {
    if (cards.length < 5 || cards.length > 7) {
        throw new RangeError(`Poker hand evaluation requires 5 to 7 cards; received ${cards.length}.`);
    }
    if (!cards.every(isCard)) {
        throw new TypeError("A poker hand contains an invalid card.");
    }
    if (new Set(cards.map(cardToString)).size !== cards.length) {
        throw new TypeError("A poker hand cannot contain duplicate cards.");
    }
    let best = null;
    for (const combination of combinationsOfFive(cards)) {
        const evaluated = evaluateFiveCardHand(combination);
        if (best === null || compareHandRanks(evaluated, best) > 0)
            best = evaluated;
    }
    return best;
}
export function determineWinners(entries, cardsFor) {
    if (entries.length === 0) {
        throw new RangeError("At least one entry is required to determine a winner.");
    }
    let bestRank = null;
    let winners = [];
    for (const entry of entries) {
        const rank = evaluateHand(cardsFor(entry));
        const comparison = bestRank === null ? 1 : compareHandRanks(rank, bestRank);
        if (comparison > 0) {
            bestRank = rank;
            winners = [entry];
        }
        else if (comparison === 0) {
            winners.push(entry);
        }
    }
    return { winners, rank: bestRank };
}
