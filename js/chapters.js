// The chapters, in the order they are best learned. The home page and each
// chapter page are drawn from this list. `log` is the exercise id a drill's
// answers are kept under (see store.js), so its recent score can be shown.
// Drills are listed in the order to work through them. One marked `extra` is
// memory work on the side: it does not count towards finishing the chapter.
import { lessonsFor } from './data/lessons.js';

const facts = (id, text) => ({ route: `facts-${id}`, log: `${id}/facts`, title: 'Quick facts', text, extra: true });
const sizes = (id, text) => ({ route: `sizes-${id}`, log: `${id}/sizes`, title: 'Size the raise', text, extra: true });

const DEFS = [
  {
    id: 'table',
    title: 'The table',
    blurb: 'Seats, blinds and position: the words every other chapter uses.',
    drills: [
      { route: 'seats', log: 'table/seats', title: 'Find your seat', text: 'Read your position from the dealer button' },
    ],
  },
  {
    id: 'open',
    title: 'Opening ranges',
    blurb: 'Everyone folds to you. Which hands do you raise?',
    sheet: { route: 'open-learn', text: 'The rule, every range as a chart, and the lowest hand in each row' },
    drills: [
      { route: 'open-drill', log: 'open/drill', title: 'Raise or fold', text: 'A hand and a seat: raise or fold' },
      { route: 'open-edges', log: 'open/edges', title: 'Lowest hand', text: 'Name the lowest hand a seat opens in a row' },
      { route: 'open-layers', log: 'open/layers', title: 'One seat later', text: 'Paint the hands the next seat adds' },
      { route: 'open-paint', log: 'open/paint', title: 'Paint the range', text: "Fill in a seat's whole chart from memory" },
      facts('open', 'The rules and numbers of this chapter, by heart'),
    ],
    progress: 'open-progress',
  },
  {
    id: 'threebet',
    title: '3-betting',
    blurb: 'Re-raising a raise, and what to do when someone re-raises you.',
    sheet: { route: 'tb-learn', text: 'Sizes, value ranges by raiser, bluffs and 4-bets' },
    drills: [
      { route: 'tb-spots', log: 'threebet/spots', title: 'Play the spot', text: 'Decide what to do against each kind of opponent, then size it' },
      { route: 'tb-charts', log: 'threebet/charts', title: 'Which 3-bet?', text: 'A hand, a raiser and a read: value, bluff or no 3-bet' },
      sizes('threebet', '3-bets and 4-bets, in and out of position'),
      facts('threebet', 'Sizes, value ranges and bluffs, by heart'),
    ],
    progress: 'tb-progress',
  },
  {
    id: 'coldcall',
    title: 'Calling a raise',
    blurb: 'When to call instead of folding or 3-betting, and when a small pair is worth it.',
    sheet: { route: 'call-learn', text: 'The three charts, the five checks and the set-mining rule' },
    tools: [{ route: 'call-tool', title: 'Set-mining calculator', text: 'Change the call and the stacks, see what the rule says' }],
    drills: [
      { route: 'call-drill', log: 'coldcall/drill', title: 'Call, 3-bet or fold', text: 'Memorise the three calling charts' },
      { route: 'call-spots', log: 'coldcall/spots', title: 'Read the table', text: 'Hands where the other players change the answer' },
      { route: 'call-sets', log: 'coldcall/sets', title: 'Set-mining practice', text: 'Is there 15 times the call to win? Sums, then whole hands' },
      facts('coldcall', 'The charts and the set-mining numbers, by heart'),
    ],
    progress: 'call-progress',
  },
  {
    id: 'limp',
    title: 'Limpers',
    blurb: 'Someone just calls the big blind. Raise them, limp behind, or fold.',
    sheet: { route: 'limp-learn', text: 'The size formula, the play for every hand, what the table changes' },
    drills: [
      { route: 'limp-drill', log: 'limp/drill', title: 'Limpers in front', text: 'Raise, limp behind or fold, then size it' },
      { route: 'limp-spots', log: 'limp/spots', title: 'Tricky spots', text: 'Reads, crowds, short stacks and raisers behind' },
      sizes('limp', 'Raises over one, two and three limpers'),
      facts('limp', 'The raising and limping rules, by heart'),
    ],
    progress: 'limp-progress',
  },
  {
    id: 'squeeze',
    title: 'A raise and a caller',
    blurb: 'One player raises, another calls, and it is your turn. Re-raise them both (a squeeze), call as well (an over-call), or fold.',
    sheet: { route: 'sq-learn', text: 'Squeeze sizes, which hands squeeze against each raiser, which hands over-call' },
    tools: [{ route: 'sq-tool', title: 'Squeeze sizes', text: 'Set the raise, the callers and your position, see the sum' }],
    drills: [
      { route: 'sq-drill', log: 'squeeze/drill', title: 'Squeeze, over-call or fold', text: 'Pick the play. If it is a squeeze, pick the size.' },
      { route: 'sq-spots', log: 'squeeze/spots', title: 'Read the table', text: 'Written hands, four of them from the book, where the other players change the answer' },
      facts('squeeze', 'Squeeze sizes and ranges, by heart'),
    ],
    progress: 'sq-progress',
  },
  {
    id: 'blinds',
    title: 'The blinds',
    blurb: 'Stealing them from late position, and defending your own.',
    sheet: { route: 'bl-learn', text: 'What to do against each kind of blind, every chart, the sums' },
    drills: [
      { route: 'bl-sums', log: 'blinds/sums', title: 'The sums', text: 'How often a steal must work, and the price of a call' },
      { route: 'bl-steal', log: 'blinds/steal', title: 'Steal the blinds', text: 'Raise or fold, then how big: the blinds decide' },
      { route: 'bl-defend', log: 'blinds/defend', title: 'Defend your blind', text: 'Fold, call or 3-bet from the small and big blind' },
      { route: 'bl-spots', log: 'blinds/spots', title: 'Hands and reasons', text: 'Whole hands at the table, and why each rule holds' },
      facts('blinds', 'The steal and defence numbers, by heart'),
    ],
    progress: 'bl-progress',
  },
];

export const CHAPTERS = DEFS.map((c, i) => ({
  ...c,
  number: i + 1,
  route: `ch-${c.id}`,
  lessons: lessonsFor(c.id).map((l) => ({ ...l, route: `learn-${l.id}` })),
}));

export const chapterOf = (id) => CHAPTERS.find((c) => c.id === id);

/**
 * Where to go after a round of the drill kept under `log`: the next drill in
 * its chapter, or the next chapter after the last one, then where to look
 * things up when something was missed.
 */
export function nextSteps(log, { missed = false } = {}) {
  const chapter = CHAPTERS.find((c) => c.drills.some((d) => d.log === log));
  if (!chapter) return [];
  const later = chapter.drills[chapter.drills.findIndex((d) => d.log === log) + 1];
  const after = CHAPTERS[chapter.number]; // numbers start at 1, so this is the one after
  const steps = [];
  if (later) steps.push({ route: later.route, title: `Next drill: ${later.title}`, text: later.text });
  else if (after) steps.push({ route: after.route, title: `Next chapter: ${after.title}`, text: after.blurb });
  else steps.push({ route: 'play', title: 'Pre-flop simulator', text: 'Every chapter at one table' });
  if (missed && chapter.sheet) steps.push({ route: chapter.sheet.route, title: 'Cheat sheet', text: 'Look up what you missed' });
  return steps;
}
