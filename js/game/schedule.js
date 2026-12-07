// The blind schedule a game uses unless it is given another: read by the game
// (session.js) and by the set-up, which scales it to the blinds chosen (results.js).

/** Blinds that end a six-player game of 1,500 chips in about 60 hands. */
export const DEFAULT_SCHEDULE = {
  everyHands: 10,
  levels: [[10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [400, 800], [500, 1000], [750, 1500], [1000, 2000], [1500, 3000], [2000, 4000]],
};
