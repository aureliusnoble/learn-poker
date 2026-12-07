import { assertCompleteDeck, cardToString } from "./cards.js";
import { PokerEngineInvariantError } from "./errors.js";
import { compareHandRanks, evaluateHand } from "./evaluator.js";
const NO_ANTE = { mode: "none", amount: 0 };
function isSafeChipAmount(value, allowZero = true) {
    return Number.isSafeInteger(value) && (allowZero ? value >= 0 : value > 0);
}
function validateAnte(ante) {
    if (ante.mode === "none") {
        if (ante.amount !== 0)
            throw new TypeError("A disabled ante must have an amount of zero.");
        return;
    }
    if (ante.mode !== "uniform" && ante.mode !== "big-blind") {
        throw new TypeError(`Unsupported ante mode "${String(ante.mode)}".`);
    }
    if (!isSafeChipAmount(ante.amount, false)) {
        throw new TypeError("The ante must be a positive safe integer.");
    }
}
function resolveConfig(config) {
    if (!isSafeChipAmount(config.smallBlind, false) || !isSafeChipAmount(config.bigBlind, false)) {
        throw new TypeError("Blinds must be positive safe integers.");
    }
    if (config.smallBlind >= config.bigBlind) {
        throw new TypeError("The small blind must be less than the big blind.");
    }
    const maxSeats = config.maxSeats ?? 10;
    if (!Number.isInteger(maxSeats) || maxSeats < 2 || maxSeats > 10) {
        throw new TypeError("maxSeats must be an integer from 2 through 10.");
    }
    const minBuyIn = config.minBuyIn ?? config.bigBlind;
    if (!isSafeChipAmount(minBuyIn, false)) {
        throw new TypeError("minBuyIn must be a positive safe integer.");
    }
    const maxBuyIn = config.maxBuyIn ?? null;
    if (maxBuyIn !== null && (!isSafeChipAmount(maxBuyIn, false) || maxBuyIn < minBuyIn)) {
        throw new TypeError("maxBuyIn must be a safe integer greater than or equal to minBuyIn.");
    }
    const ante = config.ante ?? NO_ANTE;
    validateAnte(ante);
    return {
        smallBlind: config.smallBlind,
        bigBlind: config.bigBlind,
        ante: structuredClone(ante),
        maxSeats,
        minBuyIn,
        maxBuyIn,
    };
}
export function createTable(config) {
    const resolved = resolveConfig(config);
    return {
        schemaVersion: 1,
        config: resolved,
        seats: Array.from({ length: resolved.maxSeats }, () => null),
        buttonSeat: null,
        handNumber: 0,
        hand: null,
    };
}
function failure(state, code, message, details) {
    return {
        ok: false,
        state,
        error: details === undefined ? { code, message } : { code, message, details },
    };
}
function success(state, events) {
    assertTableState(state);
    return { ok: true, state, events };
}
function activeHand(state) {
    return state.hand !== null && state.hand.stage !== "complete";
}
function seatForPlayer(state, playerId) {
    return state.seats.findIndex((seat) => seat?.playerId === playerId);
}
function handPlayerById(hand, playerId) {
    return hand.players.find((player) => player.playerId === playerId);
}
function handPlayerBySeat(hand, seat) {
    return hand.players.find((player) => player.seat === seat);
}
function nextSeat(startExclusive, candidates, maxSeats) {
    const candidateSet = new Set(candidates);
    for (let offset = 1; offset <= maxSeats; offset += 1) {
        const seat = (startExclusive + offset) % maxSeats;
        if (candidateSet.has(seat))
            return seat;
    }
    return null;
}
function seatsClockwiseAfter(startExclusive, candidates, maxSeats) {
    const candidateSet = new Set(candidates);
    const ordered = [];
    for (let offset = 1; offset <= maxSeats; offset += 1) {
        const seat = (startExclusive + offset) % maxSeats;
        if (candidateSet.has(seat))
            ordered.push(seat);
    }
    return ordered;
}
function decisionPlayers(hand) {
    return hand.players.filter((player) => !player.folded && !player.allIn);
}
function soleDecisionPlayerMustRespond(hand) {
    const players = decisionPlayers(hand);
    return players.length === 1 && (players[0]?.committedStreet ?? 0) < hand.currentBet;
}
function needsAction(hand, player) {
    return (!player.folded &&
        !player.allIn &&
        (player.committedStreet < hand.currentBet || player.lastActedBet !== hand.currentBet));
}
function findNextActor(state, hand, afterSeat) {
    const candidates = hand.players.filter((player) => needsAction(hand, player)).map((player) => player.seat);
    return nextSeat(afterSeat, candidates, state.config.maxSeats);
}
function playerCanRaise(hand, player) {
    return (player.lastActedBet === null ||
        hand.currentBet - player.lastActedBet >= hand.lastFullRaiseSize);
}
function hasRespondingOpponent(hand, playerId) {
    return hand.players.some((player) => player.playerId !== playerId && !player.folded && !player.allIn);
}
export function getLegalActions(state, playerId) {
    const hand = state.hand;
    if (hand === null || hand.stage === "complete" || hand.currentActorSeat === null)
        return [];
    const player = hand.players.find((candidate) => candidate.playerId === playerId);
    if (player === undefined || player.seat !== hand.currentActorSeat || player.folded || player.allIn) {
        return [];
    }
    const actions = [{ kind: "fold" }];
    const amountToCall = Math.max(0, hand.currentBet - player.committedStreet);
    const maxAmount = player.committedStreet + (state.seats[player.seat]?.stack ?? 0);
    const opponentCanRespond = hasRespondingOpponent(hand, player.playerId);
    if (amountToCall === 0) {
        actions.push({ kind: "check" });
    }
    else {
        actions.push({ kind: "call", amount: Math.min(amountToCall, maxAmount - player.committedStreet) });
    }
    if (!opponentCanRespond || maxAmount <= hand.currentBet)
        return actions;
    if (hand.currentBet === 0) {
        actions.push({
            kind: "bet-to",
            minAmount: Math.min(state.config.bigBlind, maxAmount),
            maxAmount,
        });
    }
    else if (playerCanRaise(hand, player)) {
        const fullRaiseTo = hand.currentBet < state.config.bigBlind
            ? state.config.bigBlind
            : hand.currentBet + hand.lastFullRaiseSize;
        actions.push({
            kind: "raise-to",
            minAmount: Math.min(fullRaiseTo, maxAmount),
            maxAmount,
        });
    }
    return actions;
}
function derivePots(players) {
    const levels = [...new Set(players.map((player) => player.committedHand).filter((amount) => amount > 0))]
        .sort((left, right) => left - right);
    const pots = [];
    const refunds = [];
    let previousLevel = 0;
    for (const level of levels) {
        const contributors = players.filter((player) => player.committedHand >= level);
        const amount = (level - previousLevel) * contributors.length;
        previousLevel = level;
        if (amount === 0)
            continue;
        if (contributors.length === 1) {
            refunds.push({ playerId: contributors[0].playerId, amount });
            continue;
        }
        pots.push({
            amount,
            eligiblePlayerIds: contributors
                .filter((player) => !player.folded)
                .map((player) => player.playerId),
            winnerPlayerIds: [],
            awards: [],
        });
    }
    return { pots, refunds };
}
function refreshPots(hand) {
    hand.pots = derivePots(hand.players).pots;
}
function draw(hand) {
    const value = hand.deck.shift();
    if (value === undefined) {
        throw new PokerEngineInvariantError("The deck ran out of cards.");
    }
    return value;
}
function postForcedBet(state, hand, player, requestedAmount, kind, countsTowardStreet, events) {
    const seat = state.seats[player.seat];
    if (seat === null || seat === undefined) {
        throw new PokerEngineInvariantError("A hand participant has no table seat.");
    }
    const amount = Math.min(requestedAmount, seat.stack);
    seat.stack -= amount;
    player.committedHand += amount;
    if (countsTowardStreet)
        player.committedStreet += amount;
    player.allIn = seat.stack === 0;
    events.push({
        eventVersion: 1,
        type: "forced-bet-posted",
        handNumber: hand.handNumber,
        playerId: player.playerId,
        kind,
        amount,
        requestedAmount,
    });
}
function dealNextStreet(hand, bigBlind, events) {
    const nextStreet = hand.stage === "preflop"
        ? "flop"
        : hand.stage === "flop"
            ? "turn"
            : hand.stage === "turn"
                ? "river"
                : null;
    if (nextStreet === null) {
        throw new PokerEngineInvariantError(`Cannot deal a street after "${hand.stage}".`);
    }
    hand.burnCards.push(draw(hand));
    const count = nextStreet === "flop" ? 3 : 1;
    const cards = Array.from({ length: count }, () => draw(hand));
    hand.communityCards.push(...cards);
    hand.stage = nextStreet;
    hand.currentBet = 0;
    hand.lastFullRaiseSize = bigBlind;
    for (const player of hand.players) {
        player.committedStreet = 0;
        player.lastActedBet = null;
    }
    events.push({
        eventVersion: 1,
        type: "street-dealt",
        handNumber: hand.handNumber,
        street: nextStreet,
        cards: structuredClone(cards),
    });
}
function incrementSeatStack(state, playerId, amount) {
    const seatIndex = seatForPlayer(state, playerId);
    const seat = state.seats[seatIndex];
    if (seat === null || seat === undefined) {
        throw new PokerEngineInvariantError(`Unable to award chips to missing player "${playerId}".`);
    }
    seat.stack += amount;
}
function settleHand(state, reason, events) {
    const hand = state.hand;
    if (hand === null)
        throw new PokerEngineInvariantError("Cannot settle a missing hand.");
    const remaining = hand.players.filter((player) => !player.folded);
    if (reason === "fold" && remaining.length !== 1) {
        throw new PokerEngineInvariantError("A fold settlement requires exactly one remaining player.");
    }
    if (reason === "showdown" && hand.communityCards.length !== 5) {
        throw new PokerEngineInvariantError("A showdown requires a complete five-card board.");
    }
    if (reason === "showdown") {
        for (const player of remaining) {
            player.handRank = evaluateHand([...player.holeCards, ...hand.communityCards]);
            const rank = player.handRank;
            if (rank === null)
                throw new PokerEngineInvariantError("A showdown player has no hand rank.");
            events.push({
                eventVersion: 1,
                type: "cards-revealed",
                handNumber: hand.handNumber,
                playerId: player.playerId,
                cards: structuredClone(player.holeCards),
                rank: structuredClone(rank),
            });
        }
    }
    const derived = derivePots(hand.players);
    for (const refund of derived.refunds) {
        incrementSeatStack(state, refund.playerId, refund.amount);
        events.push({
            eventVersion: 1,
            type: "uncalled-bet-returned",
            handNumber: hand.handNumber,
            playerId: refund.playerId,
            amount: refund.amount,
        });
    }
    const completedPots = [];
    derived.pots.forEach((pot, potIndex) => {
        const eligible = hand.players.filter((player) => pot.eligiblePlayerIds.includes(player.playerId));
        if (eligible.length === 0) {
            throw new PokerEngineInvariantError(`Pot ${potIndex} has no eligible players.`);
        }
        let winners;
        if (reason === "fold") {
            winners = [remaining[0]];
        }
        else {
            let best = eligible[0].handRank;
            if (best === null)
                throw new PokerEngineInvariantError("A showdown player has no hand rank.");
            winners = [eligible[0]];
            for (const player of eligible.slice(1)) {
                if (player.handRank === null) {
                    throw new PokerEngineInvariantError("A showdown player has no hand rank.");
                }
                const comparison = compareHandRanks(player.handRank, best);
                if (comparison > 0) {
                    best = player.handRank;
                    winners = [player];
                }
                else if (comparison === 0) {
                    winners.push(player);
                }
            }
        }
        const orderedWinnerSeats = seatsClockwiseAfter(hand.buttonSeat, winners.map((player) => player.seat), state.config.maxSeats);
        const orderedWinners = orderedWinnerSeats.map((seat) => winners.find((player) => player.seat === seat));
        const baseAward = Math.floor(pot.amount / orderedWinners.length);
        let oddChips = pot.amount % orderedWinners.length;
        const awards = orderedWinners.map((winner) => {
            const award = baseAward + (oddChips > 0 ? 1 : 0);
            if (oddChips > 0)
                oddChips -= 1;
            incrementSeatStack(state, winner.playerId, award);
            return { playerId: winner.playerId, amount: award };
        });
        const completedPot = {
            amount: pot.amount,
            eligiblePlayerIds: [...pot.eligiblePlayerIds],
            winnerPlayerIds: orderedWinners.map((winner) => winner.playerId),
            awards: structuredClone(awards),
        };
        completedPots.push(completedPot);
        events.push({
            eventVersion: 1,
            type: "pot-awarded",
            handNumber: hand.handNumber,
            potIndex,
            amount: pot.amount,
            awards: structuredClone(awards),
        });
    });
    hand.pots = completedPots;
    hand.stage = "complete";
    hand.completionReason = reason;
    hand.currentActorSeat = null;
    hand.currentBet = 0;
    hand.lastFullRaiseSize = 0;
    events.push({
        eventVersion: 1,
        type: "hand-completed",
        handNumber: hand.handNumber,
        reason,
    });
    for (let seatIndex = 0; seatIndex < state.seats.length; seatIndex += 1) {
        const seat = state.seats[seatIndex];
        if (seat?.status === "leaving") {
            events.push({
                eventVersion: 1,
                type: "player-left",
                playerId: seat.playerId,
                stack: seat.stack,
            });
            state.seats[seatIndex] = null;
        }
    }
}
function runOutBoard(state, events) {
    const hand = state.hand;
    if (hand === null)
        throw new PokerEngineInvariantError("Cannot run out a missing hand.");
    while (hand.stage !== "river")
        dealNextStreet(hand, state.config.bigBlind, events);
    settleHand(state, "showdown", events);
}
function advanceHand(state, afterSeat, events) {
    const hand = state.hand;
    if (hand === null || hand.stage === "complete") {
        throw new PokerEngineInvariantError("Cannot advance an inactive hand.");
    }
    refreshPots(hand);
    const remaining = hand.players.filter((player) => !player.folded);
    if (remaining.length === 1) {
        settleHand(state, "fold", events);
        return;
    }
    if (decisionPlayers(hand).length === 0) {
        runOutBoard(state, events);
        return;
    }
    if (decisionPlayers(hand).length === 1 && !soleDecisionPlayerMustRespond(hand)) {
        runOutBoard(state, events);
        return;
    }
    const nextActor = findNextActor(state, hand, afterSeat);
    if (nextActor !== null) {
        hand.currentActorSeat = nextActor;
        return;
    }
    if (hand.stage === "river") {
        settleHand(state, "showdown", events);
        return;
    }
    dealNextStreet(hand, state.config.bigBlind, events);
    refreshPots(hand);
    if (decisionPlayers(hand).length <= 1) {
        runOutBoard(state, events);
        return;
    }
    const firstActor = findNextActor(state, hand, hand.buttonSeat);
    if (firstActor === null) {
        throw new PokerEngineInvariantError("A new betting street has no available actor.");
    }
    hand.currentActorSeat = firstActor;
}
function startHand(original, deck) {
    if (activeHand(original)) {
        return failure(original, "HAND_IN_PROGRESS", "A hand is already in progress.");
    }
    try {
        assertCompleteDeck(deck);
    }
    catch (error) {
        return failure(original, "INVALID_DECK", error instanceof Error ? error.message : "Invalid deck.");
    }
    const state = structuredClone(original);
    const eligibleSeats = state.seats
        .map((seat, index) => ({ seat, index }))
        .filter(({ seat }) => seat !== null && seat.status === "active" && seat.stack > 0)
        .map(({ index }) => index);
    if (eligibleSeats.length < 2) {
        return failure(original, "NOT_ENOUGH_PLAYERS", "At least two active players with chips are required.");
    }
    const buttonSeat = state.buttonSeat === null
        ? eligibleSeats[0]
        : nextSeat(state.buttonSeat, eligibleSeats, state.config.maxSeats);
    const smallBlindSeat = eligibleSeats.length === 2
        ? buttonSeat
        : nextSeat(buttonSeat, eligibleSeats, state.config.maxSeats);
    const bigBlindSeat = nextSeat(smallBlindSeat, eligibleSeats, state.config.maxSeats);
    const dealOrder = seatsClockwiseAfter(buttonSeat, eligibleSeats, state.config.maxSeats);
    const workingDeck = structuredClone(deck);
    const holeCards = new Map();
    for (const seat of eligibleSeats)
        holeCards.set(seat, []);
    for (let round = 0; round < 2; round += 1) {
        for (const seat of dealOrder) {
            const value = workingDeck.shift();
            if (value === undefined)
                throw new PokerEngineInvariantError("A complete deck ran out while dealing.");
            holeCards.get(seat).push(value);
        }
    }
    const handNumber = state.handNumber + 1;
    const players = eligibleSeats.map((seat) => {
        const tableSeat = state.seats[seat];
        const cards = holeCards.get(seat);
        return {
            playerId: tableSeat.playerId,
            seat,
            holeCards: cards,
            folded: false,
            allIn: false,
            committedStreet: 0,
            committedHand: 0,
            lastActedBet: null,
            handRank: null,
        };
    });
    const hand = {
        handNumber,
        stage: "preflop",
        completionReason: null,
        buttonSeat,
        smallBlindSeat,
        bigBlindSeat,
        currentActorSeat: null,
        currentBet: state.config.bigBlind,
        lastFullRaiseSize: state.config.bigBlind,
        communityCards: [],
        burnCards: [],
        deck: workingDeck,
        players,
        pots: [],
    };
    state.handNumber = handNumber;
    state.buttonSeat = buttonSeat;
    state.hand = hand;
    const events = [
        {
            eventVersion: 1,
            type: "hand-started",
            handNumber,
            buttonSeat,
            participantPlayerIds: dealOrder.map((seat) => state.seats[seat].playerId),
        },
    ];
    if (state.config.ante.mode === "uniform") {
        for (const seat of dealOrder) {
            postForcedBet(state, hand, handPlayerBySeat(hand, seat), state.config.ante.amount, "ante", false, events);
        }
    }
    else if (state.config.ante.mode === "big-blind") {
        postForcedBet(state, hand, handPlayerBySeat(hand, bigBlindSeat), state.config.ante.amount, "big-blind-ante", false, events);
    }
    postForcedBet(state, hand, handPlayerBySeat(hand, smallBlindSeat), state.config.smallBlind, "small-blind", true, events);
    postForcedBet(state, hand, handPlayerBySeat(hand, bigBlindSeat), state.config.bigBlind, "big-blind", true, events);
    for (const seat of dealOrder) {
        const player = handPlayerBySeat(hand, seat);
        events.push({
            eventVersion: 1,
            type: "hole-cards-dealt",
            handNumber,
            playerId: player.playerId,
            cards: structuredClone(player.holeCards),
        });
    }
    refreshPots(hand);
    if (decisionPlayers(hand).length === 0 ||
        (decisionPlayers(hand).length === 1 && !soleDecisionPlayerMustRespond(hand))) {
        runOutBoard(state, events);
    }
    else {
        const firstActor = findNextActor(state, hand, bigBlindSeat);
        if (firstActor === null) {
            throw new PokerEngineInvariantError("The preflop betting round has no available actor.");
        }
        hand.currentActorSeat = firstActor;
    }
    return success(state, events);
}
function actionMatchesLegal(action, legal) {
    const match = legal.find((candidate) => candidate.kind === action.kind);
    if (match === undefined)
        return false;
    if (action.kind !== "bet-to" && action.kind !== "raise-to")
        return true;
    if (!isSafeChipAmount(action.amount, false))
        return false;
    const ranged = match;
    return action.amount >= ranged.minAmount && action.amount <= ranged.maxAmount;
}
function applyAction(original, playerId, action) {
    const originalHand = original.hand;
    if (originalHand === null || originalHand.stage === "complete") {
        return failure(original, "HAND_NOT_IN_PROGRESS", "There is no active hand.");
    }
    const player = originalHand.players.find((candidate) => candidate.playerId === playerId);
    if (player === undefined) {
        return failure(original, "PLAYER_NOT_FOUND", `Player "${playerId}" is not in the current hand.`);
    }
    if (player.seat !== originalHand.currentActorSeat) {
        return failure(original, "OUT_OF_TURN", `It is not player "${playerId}"'s turn.`);
    }
    const legal = getLegalActions(original, playerId);
    if (!actionMatchesLegal(action, legal)) {
        return failure(original, "ILLEGAL_ACTION", `Action "${action.kind}" is not legal.`, {
            legalActions: legal,
        });
    }
    const state = structuredClone(original);
    const hand = state.hand;
    const actingPlayer = handPlayerById(hand, playerId);
    const seat = state.seats[actingPlayer.seat];
    let paid = 0;
    switch (action.kind) {
        case "fold":
            actingPlayer.folded = true;
            break;
        case "check":
            actingPlayer.lastActedBet = hand.currentBet;
            break;
        case "call": {
            paid = Math.min(hand.currentBet - actingPlayer.committedStreet, seat.stack);
            seat.stack -= paid;
            actingPlayer.committedStreet += paid;
            actingPlayer.committedHand += paid;
            actingPlayer.allIn = seat.stack === 0;
            actingPlayer.lastActedBet = hand.currentBet;
            break;
        }
        case "bet-to":
        case "raise-to": {
            paid = action.amount - actingPlayer.committedStreet;
            const previousBet = hand.currentBet;
            seat.stack -= paid;
            actingPlayer.committedStreet = action.amount;
            actingPlayer.committedHand += paid;
            actingPlayer.allIn = seat.stack === 0;
            actingPlayer.lastActedBet = action.amount;
            hand.currentBet = action.amount;
            const raiseSize = action.amount - previousBet;
            if (raiseSize >= (previousBet === 0 ? state.config.bigBlind : hand.lastFullRaiseSize)) {
                hand.lastFullRaiseSize = raiseSize;
            }
            break;
        }
    }
    const events = [
        {
            eventVersion: 1,
            type: "player-acted",
            handNumber: hand.handNumber,
            playerId,
            action,
            paid,
            currentBet: hand.currentBet,
        },
    ];
    advanceHand(state, actingPlayer.seat, events);
    return success(state, events);
}
function leavePlayer(original, playerId) {
    const seatIndex = seatForPlayer(original, playerId);
    if (seatIndex < 0) {
        return failure(original, "PLAYER_NOT_FOUND", `Player "${playerId}" is not seated.`);
    }
    const state = structuredClone(original);
    const seat = state.seats[seatIndex];
    const hand = state.hand;
    const participant = hand !== null && hand.stage !== "complete" ? handPlayerById(hand, playerId) : undefined;
    if (participant === undefined) {
        state.seats[seatIndex] = null;
        return success(state, [
            {
                eventVersion: 1,
                type: "player-left",
                playerId,
                stack: seat.stack,
            },
        ]);
    }
    seat.status = "leaving";
    const events = [
        {
            eventVersion: 1,
            type: "player-leave-pending",
            playerId,
            stack: seat.stack,
        },
    ];
    if (!participant.folded) {
        participant.folded = true;
        events.push({
            eventVersion: 1,
            type: "player-acted",
            handNumber: hand.handNumber,
            playerId,
            action: { kind: "fold" },
            paid: 0,
            currentBet: hand.currentBet,
        });
    }
    const currentActor = hand.currentActorSeat;
    const remaining = hand.players.filter((player) => !player.folded);
    if (remaining.length === 1) {
        settleHand(state, "fold", events);
    }
    else if (decisionPlayers(hand).length === 0 ||
        (decisionPlayers(hand).length === 1 && !soleDecisionPlayerMustRespond(hand))) {
        runOutBoard(state, events);
    }
    else if (currentActor === seatIndex || handPlayerBySeat(hand, currentActor ?? -1)?.folded) {
        advanceHand(state, seatIndex, events);
    }
    else {
        refreshPots(hand);
    }
    return success(state, events);
}
function seatPlayer(original, command) {
    if (command.playerId.trim().length === 0) {
        return failure(original, "INVALID_PLAYER_ID", "playerId cannot be empty.");
    }
    if (seatForPlayer(original, command.playerId) >= 0) {
        return failure(original, "DUPLICATE_PLAYER", `Player "${command.playerId}" is already seated.`);
    }
    if (!isSafeChipAmount(command.stack, false)) {
        return failure(original, "INVALID_CHIP_AMOUNT", "The buy-in must be a positive safe integer.");
    }
    if (command.stack < original.config.minBuyIn ||
        (original.config.maxBuyIn !== null && command.stack > original.config.maxBuyIn)) {
        return failure(original, "BUY_IN_OUT_OF_RANGE", "The buy-in is outside the table limits.", {
            minBuyIn: original.config.minBuyIn,
            maxBuyIn: original.config.maxBuyIn,
        });
    }
    let targetSeat = command.seat;
    if (targetSeat === undefined)
        targetSeat = original.seats.findIndex((seat) => seat === null);
    if (!Number.isInteger(targetSeat) || targetSeat < 0 || targetSeat >= original.config.maxSeats) {
        return failure(original, "INVALID_SEAT", `Seat ${targetSeat} is outside the table.`);
    }
    if (original.seats[targetSeat] !== null) {
        return failure(original, "SEAT_OCCUPIED", `Seat ${targetSeat} is already occupied.`);
    }
    const state = structuredClone(original);
    state.seats[targetSeat] = {
        playerId: command.playerId,
        stack: command.stack,
        status: "active",
    };
    return success(state, [
        {
            eventVersion: 1,
            type: "player-seated",
            playerId: command.playerId,
            seat: targetSeat,
            stack: command.stack,
        },
    ]);
}
export function transition(state, command) {
    assertTableState(state);
    switch (command.type) {
        case "seat-player":
            return seatPlayer(state, command);
        case "leave-player":
            return leavePlayer(state, command.playerId);
        case "set-sitting-out": {
            const seatIndex = seatForPlayer(state, command.playerId);
            if (seatIndex < 0) {
                return failure(state, "PLAYER_NOT_FOUND", `Player "${command.playerId}" is not seated.`);
            }
            const existing = state.seats[seatIndex];
            if (existing.status === "leaving") {
                return failure(state, "ILLEGAL_ACTION", "A leaving player cannot change sitting-out status.");
            }
            const next = structuredClone(state);
            next.seats[seatIndex].status = command.sittingOut
                ? "sitting-out"
                : "active";
            return success(next, [
                {
                    eventVersion: 1,
                    type: "player-sitting-out-changed",
                    playerId: command.playerId,
                    sittingOut: command.sittingOut,
                },
            ]);
        }
        case "add-chips": {
            if (activeHand(state)) {
                return failure(state, "HAND_IN_PROGRESS", "Chips can only be added between hands.");
            }
            const seatIndex = seatForPlayer(state, command.playerId);
            if (seatIndex < 0) {
                return failure(state, "PLAYER_NOT_FOUND", `Player "${command.playerId}" is not seated.`);
            }
            if (!isSafeChipAmount(command.amount, false)) {
                return failure(state, "INVALID_CHIP_AMOUNT", "The chip amount must be a positive safe integer.");
            }
            const seat = state.seats[seatIndex];
            const stack = seat.stack + command.amount;
            if (!Number.isSafeInteger(stack) || (state.config.maxBuyIn !== null && stack > state.config.maxBuyIn)) {
                return failure(state, "BUY_IN_OUT_OF_RANGE", "The resulting stack exceeds the table limit.");
            }
            const next = structuredClone(state);
            next.seats[seatIndex].stack = stack;
            return success(next, [
                {
                    eventVersion: 1,
                    type: "chips-added",
                    playerId: command.playerId,
                    amount: command.amount,
                    stack,
                },
            ]);
        }
        case "set-forced-bets": {
            if (activeHand(state)) {
                return failure(state, "HAND_IN_PROGRESS", "Forced bets can only change between hands.");
            }
            try {
                resolveConfig({
                    smallBlind: command.smallBlind,
                    bigBlind: command.bigBlind,
                    ante: command.ante ?? NO_ANTE,
                    maxSeats: state.config.maxSeats,
                    minBuyIn: state.config.minBuyIn,
                    ...(state.config.maxBuyIn === null ? {} : { maxBuyIn: state.config.maxBuyIn }),
                });
            }
            catch (error) {
                return failure(state, "INVALID_CHIP_AMOUNT", error instanceof Error ? error.message : "Invalid forced bets.");
            }
            const next = structuredClone(state);
            next.config.smallBlind = command.smallBlind;
            next.config.bigBlind = command.bigBlind;
            next.config.ante = structuredClone(command.ante ?? NO_ANTE);
            return success(next, [
                {
                    eventVersion: 1,
                    type: "forced-bets-changed",
                    smallBlind: command.smallBlind,
                    bigBlind: command.bigBlind,
                    ante: structuredClone(command.ante ?? NO_ANTE),
                },
            ]);
        }
        case "start-hand":
            return startHand(state, command.deck);
        case "act":
            return applyAction(state, command.playerId, command.action);
        default:
            return failure(state, "INVALID_COMMAND", "The command type is not supported.");
    }
}
export function replayCommands(config, commands) {
    let state = createTable(config);
    const events = [];
    for (let index = 0; index < commands.length; index += 1) {
        const result = transition(state, commands[index]);
        if (!result.ok) {
            return {
                ok: false,
                state,
                commandIndex: index,
                error: result.error,
            };
        }
        state = result.state;
        events.push(...result.events);
    }
    return { ok: true, state, events };
}
export function assertTableState(state) {
    if (state.schemaVersion !== 1) {
        throw new PokerEngineInvariantError(`Unsupported state schema version "${String(state.schemaVersion)}".`);
    }
    if (state.seats.length !== state.config.maxSeats) {
        throw new PokerEngineInvariantError("The seat array length does not match maxSeats.");
    }
    const playerIds = state.seats.flatMap((seat) => (seat === null ? [] : [seat.playerId]));
    if (new Set(playerIds).size !== playerIds.length) {
        throw new PokerEngineInvariantError("A player is seated more than once.");
    }
    for (const seat of state.seats) {
        if (seat !== null && !isSafeChipAmount(seat.stack)) {
            throw new PokerEngineInvariantError(`Player "${seat.playerId}" has an invalid stack.`);
        }
    }
    const hand = state.hand;
    if (hand === null)
        return;
    const handPlayerIds = hand.players.map((player) => player.playerId);
    if (new Set(handPlayerIds).size !== handPlayerIds.length) {
        throw new PokerEngineInvariantError("A player appears more than once in the hand.");
    }
    for (const player of hand.players) {
        if (!isSafeChipAmount(player.committedHand) ||
            !isSafeChipAmount(player.committedStreet) ||
            player.committedStreet > player.committedHand) {
            throw new PokerEngineInvariantError(`Player "${player.playerId}" has invalid commitments.`);
        }
    }
    const cards = [
        ...hand.deck,
        ...hand.burnCards,
        ...hand.communityCards,
        ...hand.players.flatMap((player) => player.holeCards),
    ];
    if (cards.length !== 52 || new Set(cards.map(cardToString)).size !== 52) {
        throw new PokerEngineInvariantError("The active hand does not contain exactly 52 unique cards.");
    }
    if (hand.stage === "complete") {
        if (hand.currentActorSeat !== null || hand.completionReason === null) {
            throw new PokerEngineInvariantError("A completed hand has invalid completion state.");
        }
    }
    else {
        if (hand.currentActorSeat === null) {
            throw new PokerEngineInvariantError("An active hand has no current actor.");
        }
        const actor = hand.players.find((player) => player.seat === hand.currentActorSeat);
        if (actor === undefined || !needsAction(hand, actor)) {
            throw new PokerEngineInvariantError("The current actor does not need action.");
        }
    }
}
