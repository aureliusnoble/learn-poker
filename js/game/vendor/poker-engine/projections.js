function viewerPlayerId(viewer) {
    return viewer.kind === "player" ? viewer.playerId : null;
}
export function projectTable(state, viewer) {
    if (state.hand === null)
        return structuredClone(state);
    const viewerId = viewerPlayerId(viewer);
    const revealShowdown = state.hand.stage === "complete" && state.hand.completionReason === "showdown";
    const players = state.hand.players.map((player) => ({
        ...player,
        holeCards: player.playerId === viewerId || (revealShowdown && !player.folded)
            ? structuredClone(player.holeCards)
            : null,
    }));
    const hand = {
        handNumber: state.hand.handNumber,
        stage: state.hand.stage,
        completionReason: state.hand.completionReason,
        buttonSeat: state.hand.buttonSeat,
        smallBlindSeat: state.hand.smallBlindSeat,
        bigBlindSeat: state.hand.bigBlindSeat,
        currentActorSeat: state.hand.currentActorSeat,
        currentBet: state.hand.currentBet,
        lastFullRaiseSize: state.hand.lastFullRaiseSize,
        communityCards: structuredClone(state.hand.communityCards),
        players,
        pots: structuredClone(state.hand.pots),
    };
    return {
        schemaVersion: state.schemaVersion,
        config: structuredClone(state.config),
        seats: structuredClone(state.seats),
        buttonSeat: state.buttonSeat,
        handNumber: state.handNumber,
        hand,
    };
}
export function projectEvents(events, viewer) {
    const viewerId = viewerPlayerId(viewer);
    return events
        .filter((event) => event.type !== "hole-cards-dealt" || event.playerId === viewerId)
        .map((event) => structuredClone(event));
}
