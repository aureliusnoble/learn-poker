// The one model of an opponent. Every kind of player is defined here once:
// the tag on the seat, the fixed phrase for the behaviour that decides a hand,
// the sentence printed under the table, and the facts the chapter engines read.
// The table draws from it and every engine asks it, so a "Nit" is the same
// player on every screen.
//
//   tag      the book's name, printed on the seat
//   phrase   the behaviour in the app's fixed words: 'folds a lot', 'calls a lot',
//            'raises a lot', 'opens few hands', 'opens many hands', 'no read'
//   text     the read as a sentence under the table
//   opens    'few' | 'many': how wide they open (a raiser's range)
//   calls    true when they call a lot once they are in a pot
//   steal    what a blind does to a steal: 'folds' | 'calls' | '3bets'
//   limper   what a limper does to a raise: 'folds' | 'calls'
//   threeBets  'few' | 'many': what their 3-bets hold
//   behind   'raises-limpers' | '3bets': what to fear when they are still to act
export const OPPONENTS = {
  unknown: { tag: '', phrase: 'no read', text: 'No read.' },
  tag: { tag: 'TAG', phrase: 'opens few hands', text: 'Opens few hands, and bets them hard.', opens: 'few' },
  lag: { tag: 'LAG', phrase: 'opens many hands', text: 'Opens many hands and raises a lot.', opens: 'many' },
  nit: { tag: 'Nit', phrase: 'opens few hands', text: 'Opens few hands: only the strongest.', opens: 'few', steal: 'folds', threeBets: 'few' },
  passive: { tag: 'Passive', phrase: 'calls a lot', text: 'Calls a lot: plays many hands and rarely raises.', calls: true },
  rec: { tag: 'Rec', phrase: 'calls a lot', text: 'Calls a lot: plays for fun and hates to fold.', opens: 'many', calls: true },
  maniac: { tag: 'Maniac', phrase: 'raises a lot', text: 'Raises a lot: bets and bluffs with weak hands.', opens: 'many' },
  aggro3b: { tag: '3-bettor', phrase: 'raises a lot', text: 'Raises a lot: 3-bets often, bluffs included.', steal: '3bets', threeBets: 'many', behind: '3bets' },
  weaktight: { tag: 'Weak-tight', phrase: 'folds a lot', text: 'Folds a lot: limps, then gives up unless the flop helps.', steal: 'folds', limper: 'folds', tightCaller: true },
  station: { tag: 'Station', phrase: 'calls a lot', text: 'Calls a lot: limps almost anything and rarely folds.', calls: true, steal: 'calls', limper: 'calls' },
  isoraiser: { tag: 'Raiser', phrase: 'raises a lot', text: 'Raises a lot: raises limpers often.', behind: 'raises-limpers' },
};

const of = (type) => OPPONENTS[type] || OPPONENTS.unknown;

/** The ids of every type for which `test(type)` holds, as a Set: for engines that keep a list. */
export const typesWhere = (test) => new Set(Object.keys(OPPONENTS).filter((id) => test(OPPONENTS[id])));

export const opensMany = (type) => of(type).opens === 'many';
export const opensFew = (type) => of(type).opens === 'few';
export const callsALot = (type) => !!of(type).calls;
/** A caller who opens few hands and may be calling with a big one. */
export const tightCaller = (type) => !!of(type).tightCaller;
/** What a blind of this type does to a steal: 'folds' | 'calls' | '3bets' | null. */
export const againstSteal = (type) => of(type).steal || null;
/** Still to act and likely to re-raise: '3bets' | 'raises-limpers' | null. */
export const behindThreat = (type) => of(type).behind || null;

// A limper who plays this share of hands or less folds a lot; this share or more calls a lot.
export const LIMPER_TIGHT_TO = 20;
export const LIMPER_LOOSE_FROM = 35;

/**
 * The kind of limper: 'weaktight' (folds a lot), 'station' (calls a lot) or
 * null. From the type on the seat, or from [hands played %, raised %].
 */
export function limperType(type, stats = null) {
  const kind = of(type).limper;
  if (kind) return kind === 'folds' ? 'weaktight' : 'station';
  if (!stats) return null;
  return stats[0] <= LIMPER_TIGHT_TO ? 'weaktight' : stats[0] >= LIMPER_LOOSE_FROM ? 'station' : null;
}

/** The fixed phrase for a type, with the book's tag in brackets: 'calls a lot (Station)'. */
export const describeType = (type) => {
  const t = of(type);
  return t.tag ? `${t.phrase} (${t.tag})` : t.phrase;
};
