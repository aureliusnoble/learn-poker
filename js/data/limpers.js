// Raising limpers and limping behind (chapters 19 and 20 of the source book).
// Charts are transcribed exactly from the book's shaded grids. Lessons are the
// core points in short form, not the book's text. Spots marked source: 'book'
// are its practice hands; 'derived' ones follow directly from a rule it states.
//
// Every screen of the chapter reads its ranges and numbers from this file, so
// the lessons, the drills, the cheat sheet and the facts cannot disagree.

import { SIZES_CARD } from './cards.js';

/** Hands to raise when someone has limped in front of you. */
export const ISO = {
  default: ['88+', 'AJs+', 'KJs+', 'QJs', 'AJo+', 'KJo+'],
  // Shaded "optional / over-limp" on the same chart: raise them or limp behind.
  optional: ['77-22', 'ATs-A2s', 'KTs', 'K9s', 'QTs', 'Q9s', 'JTs', 'J9s', 'T9s', '98s', '87s', 'QJo', 'ATo', 'KTo', 'QTo', 'JTo'],
  // The optional raises the book names as the stronger ones.
  strongerOptional: ['77', 'ATs', 'KTs', 'QTs', 'JTs', 'T9s'],
  // The optional raises left once those six are taken out (the tests hold the three lists together).
  otherOptional: ['66-22', 'A9s-A2s', 'K9s', 'Q9s', 'J9s', '98s', '87s', 'QJo', 'ATo', 'KTo', 'QTo', 'JTo'],
  // The book's "higher equity" hands: raise these bigger, and against a crowd.
  strong: ['JJ+', 'AQs+', 'AQo+'],
};

/** The potential range for limping behind other limpers. */
export const OVER_LIMP = ['77-22', 'A9s-A2s', 'K9s', 'Q9s', 'J9s+', 'T8s+', '97s+', '86s+', '76s', '65s', '54s'];

/** The limping hands that are on no raising chart, not even as optional raises. */
export const LIMP_ONLY = ['T8s', '97s', '86s', '76s', '65s', '54s'];

/**
 * Against a limper with this many big blinds or fewer, raise only hands you
 * would call an all-in with. The rest limp behind or fold.
 */
export const SHORT_STACK = { max: 30, raise: ['99+', 'AJs+', 'AJo+'], text: '99+ and AJ+' };

/** Default isolation raise: 3bb, plus 1bb per limper, plus 1bb out of position. */
export const ISO_SIZE = { base: 3, perLimper: 1, outOfPosition: 1 };

/** Example ranges for the two kinds of limper. Illustration only: nothing is scored against them. */
export const LIMPER_PROFILES = [
  {
    id: 'tight',
    kind: 'weaktight',
    name: 'Folds a lot',
    title: 'A limper who folds a lot',
    // Hands played / hands raised, in per cent.
    stats: ['15/6', '13/5', '11/4'],
    blurb: 'Raises the very best hands and limps the decent ones. Folds to raises and bets unless the flop helps.',
    raise: ['88+', 'AJs+', 'AQo+'],
    limp: ['77-22', 'KQs', 'KJs', 'QJs', 'KQo', 'AJo', 'KJo', 'QJo'],
  },
  {
    id: 'loose',
    kind: 'station',
    name: 'Calls a lot',
    title: 'A limper who calls a lot',
    stats: ['50/8', '42/6', '36/4'],
    blurb: 'Limps a huge range full of junk to see a cheap flop, and hates to fold.',
    raise: ['88+', 'AJs+', 'KQs', 'AJo+', 'KQo'],
    limp: ['77-22', 'ATs-A2s', 'KJs-K2s', 'QJs-Q2s', 'JTs-J4s', 'T9s-T6s', '98s-96s', '87s', '86s', '76s', '65s',
      'ATo-A2o', 'KJo-K6o', 'QJo-Q7o', 'JTo-J7o', 'T9o-T7o', '98o'],
  },
];

/** If each limper folds 65% of the time, how often they all fold. */
export const FOLD_EXAMPLE = { each: 65, all: [[2, 42.25], [3, 27.46], [4, 17.86]] };

/** JJ+ and AQ+ against one, two and three callers with a typical limp-calling range. */
export const EQUITY_EXAMPLE = { range: 'JJ+, AQ+', equity: [[1, 68.62], [2, 52.41], [3, 42.03]] };

/**
 * Where the book leaves a line undrawn and the app has to draw one to mark by.
 * Shown wherever that line decides the answer.
 */
export const APP_LINE = 'The book says to raise "your better hands" and fold the rest. This app draws that line at the six stronger optional raises.';

export const LESSONS = [
  {
    id: 'terms',
    title: 'Three terms',
    points: [
      'Open-limp: being the first player in by calling the big blind instead of raising. Do not do this.',
      'Limp behind: calling the big blind after someone else already has.',
      'Isolation raise: raising after a limp, to play the limper one-on-one or win the pot right there.',
    ],
  },
  {
    id: 'why',
    title: 'Why raise limpers',
    points: [
      'In the low-stakes games the book is about, only weak players open-limp, and most of your profit comes from weak players.',
      'A raise gets you one-on-one against them more often, keeps other players out of the pot, lets you profit from their mistakes after the flop, and sometimes wins the pot at once.',
    ],
  },
  {
    id: 'types',
    title: 'Two kinds of limper',
    points: [
      'Folds a lot (the book says weak-tight): plays few hands, raises the very best and limps the decent ones. After the flop they continue when they hit and fold when they miss.',
      'Calls a lot (the book says weak-loose, or a calling station): limps a huge range full of junk to see cheap flops, and hates to fold.',
      'Both raise few hands. Tell them apart by the share of hands they play: 15/6 (plays 15% of hands, raises 6%) folds a lot, 50/8 calls a lot.',
    ],
  },
  {
    id: 'range',
    title: 'What to raise',
    points: [
      'The default is a strong range: 88+, AJs+, KJs+, QJs, AJo+, KJo+. Most limpers call a lot, so you need hands that win at showdown.',
      'The book shades 29 more hands as optional raises: raise them or limp behind. Add them against limpers who fold a lot, to the raise or to a bet on the flop. The stronger ones are 77, ATs, KTs, QTs, JTs and T9s.',
      'Before adding hands, look behind you: players left to act who call a lot mean stick to the default.',
      'And look at the stacks: deep stacks suit the speculative hands, shallow stacks suit hands that make a strong top pair.',
    ],
  },
  {
    id: 'size',
    title: 'How big',
    points: [
      '3bb, plus 1bb for every limper, plus 1bb if you are out of position. Out of position, raise bigger.',
      'If several limpers keep calling, add 1bb at a time until only one calls or they all fold.',
      'With JJ+ and AQ+, raise as much as will still get called. They keep their edge in a crowd: 69% against one caller, 52% against two, 42% against three. You only know what gets called once you have watched the limper, so with no read the formula stands.',
      'Against a stack of 30bb or less, raise only hands you would call an all-in with: 99+ and AJ+. Raise those the normal size and call if the short stack goes all-in.',
      'The book adds that if you do raise a weaker hand such as KTs or 66 against a short stack, 2.5bb to 3bb is enough. This app keeps to the simpler rule and marks those hands as limps.',
    ],
  },
  {
    id: 'position',
    title: 'Position and numbers',
    points: [
      'Out of position, raise a stronger range. In position you can add hands, most of all against limpers who fold a lot.',
      'The more limpers, the stronger the hand you need. If each folds 65% of the time, two both fold 42% of the time, three 27%, four 18%.',
      'Against several limpers, raise big cards and strong pairs, and think about limping behind with the speculative hands.',
    ],
  },
  {
    id: 'overlimp',
    title: 'Limping behind',
    points: [
      'Never be the first to limp. Limping behind others can be right.',
      'Do not limp when a player who raises limpers a lot is still to act. Raise your better hands yourself and fold the rest.',
      'Reasons to limp behind: a weak hand that can make something big, several limpers already in so nobody is folding, or shallow stacks with players left to act who rarely raise.',
      'The hands: suited aces A9s-A2s, pairs 77-22, and suited connectors and one-gap hands down to 54s.',
      'Against a limper with 30bb or less, the hands you would not call an all-in with limp behind or fold. Fold most of them if a raiser is still to act.',
    ],
  },
];

const list = (tokens) => tokens.join(', ');

// The cheat sheet. The first two blocks sit above the chart, the rest below it.
export const CHEAT = [
  {
    title: 'How big',
    rows: [
      ['The formula', '3bb + 1bb for each limper + 1bb out of position'],
      ['In position', '1 limper 4bb · 2 limpers 5bb · 3 limpers 6bb'],
      ['From the blinds', '1 limper 5bb · 2 limpers 6bb · 3 limpers 7bb'],
      ['A limper you have seen call that', 'Add 1bb at a time. With JJ+ and AQ+, raise the most you have seen them call'],
    ],
  },
  {
    title: 'Which hands',
    rows: [
      ['Raise', list(ISO.default)],
      ['Optional raises', `${list(ISO.optional)}. Limp behind by default. Raise them against a limper who folds a lot`],
      ['The six stronger optional raises', `${list(ISO.strongerOptional)}. Always raise them against a limper who folds a lot`],
      ['Limp behind only', list(LIMP_ONLY)],
      ['Everything else', 'Fold. And never be the first to limp'],
    ],
  },
  {
    title: 'What the table changes',
    rows: [
      ['Limper folds a lot (15/6)', 'Plays about 15% of hands and raises 6%. Raise the six stronger optional raises as well as the default range'],
      ['Limper calls a lot (50/8)', 'Plays about 50% and raises 8%. Raise the default range only, and limp behind with every optional raise'],
      ['Two or more limpers', 'JJ+ and AQ+ always raise. Optional and limping hands limp behind. Two limpers both fold 42% of the time, three 27%'],
      ['You are in a blind', 'Out of position: JJ+ and AQ+ always raise. Otherwise limp for 0.5bb in the small blind and check in the big blind'],
      ['Limper has 30bb or less', `Raise only ${SHORT_STACK.text}, at the normal size. Limp behind with your other playable hands, or fold`],
      ['A raiser still to act', 'Never limp. Raise the default range and the six stronger optional raises. Fold the rest'],
    ],
  },
  SIZES_CARD,
];

export const TRICKS = [
  'Size: start at 3, add 1 for each limper, add 1 more out of position.',
  'The default raise is 88 and up, plus any two cards jack or better (QJ only when suited).',
  'The six stronger optional raises: sevens, and five suited hands with a ten in them (ATs, KTs, QTs, JTs, T9s).',
  'Limper folds a lot: raise more hands. Limper calls a lot: the default range only, and 1bb bigger each time they call.',
  'More limpers, stronger hand. Two players both fold less than half the time.',
  'Never limp first, and never limp with a raiser behind you.',
  'Limp behind with hands that can make something big: small pairs, suited aces, suited connectors.',
];

export const FACTS = [
  { id: 'iso', q: 'What is an isolation raise?', a: 'A raise after a limp, to play the limper one-on-one', wrong: ['Any raise from the button', 'A raise that goes all-in', 'A re-raise of a 3-bet'], why: 'You raise the limper to be alone against a weak player, or to win the pot at once.' },
  { id: 'size-1ip', seats: ['CO'], q: 'One limper, you are in position. How big is the raise?', a: '4bb', wrong: ['3bb', '5bb', '6bb'], why: '3bb plus 1bb for the limper.' },
  { id: 'size-1oop', q: 'One limper, you are out of position. How big is the raise?', a: '5bb', wrong: ['3bb', '4bb', '7bb'], why: '3bb, plus 1bb for the limper, plus 1bb out of position.' },
  { id: 'size-3ip', seats: ['UTG'], q: 'Three limpers, you are in position. How big is the raise?', a: '6bb', wrong: ['4bb', '5bb', '9bb'], why: '3bb plus 1bb for each of the three limpers.' },
  { id: 'size-2oop', seats: ['CO'], q: 'Two limpers, you are out of position. How big is the raise?', a: '6bb', wrong: ['4bb', '5bb', '8bb'], why: '3bb, plus 2bb for the limpers, plus 1bb out of position.' },
  { id: 'pair', q: 'The lowest pair in the default range for raising a limper?', a: '88', wrong: ['22', '66', 'JJ'], why: '88+ raises by default. 77 is one of the six stronger optional raises, and 66-22 limp behind.' },
  { id: 'six', q: 'Which six optional raises always raise a limper who folds a lot?', a: '77, ATs, KTs, QTs, JTs, T9s', wrong: ['66, 55, 44, 33, 22, A9s', 'QJo, ATo, KTo, QTo, JTo, K9s', 'T8s, 97s, 86s, 76s, 65s, 54s'], why: 'Sevens, and five suited hands with a ten in them.' },
  { id: 'optional', q: 'You hold an optional raise and have no read on the limper. The default play?', a: 'Limp behind', wrong: ['Raise to 6bb', 'Fold', 'Go all-in'], why: 'Optional raises raise against limpers who fold a lot. Against anyone else, limping behind is the default.' },
  { id: 'more', q: 'More limpers in the pot means you raise...', a: 'Stronger hands only', wrong: ['More hands', 'The same hands', 'Smaller'], why: 'They rarely all fold, so you will usually be playing a crowd. Only JJ+ and AQ+ are certain raises.' },
  { id: 'both', q: 'Two limpers each fold 65% of the time. How often do both fold?', a: 'About 42%', wrong: ['About 65%', 'About 27%', 'About 80%'], why: '0.65 × 0.65 = 42%. With three limpers it is 27%.' },
  { id: 'behind', q: 'A player who raises limpers is still to act. What happens to the hands you would limp behind with?', a: 'Raise the six stronger optional raises, fold the rest', wrong: ['Limp behind as usual', 'Raise all of them', 'Limp, then call the raise'], why: 'Do not limp into a raise. Raise 77, ATs, KTs, QTs, JTs and T9s yourself and let the rest go.' },
  { id: 'tight', q: 'Which numbers are a limper who folds a lot?', a: 'Plays 15%, raises 6%', wrong: ['Plays 50%, raises 8%', 'Plays 24%, raises 21%', 'Plays 80%, raises 60%'], why: 'Few hands played, and few of those raised.' },
  { id: 'loose', q: 'Which numbers are a limper who calls a lot?', a: 'Plays 50%, raises 8%', wrong: ['Plays 15%, raises 6%', 'Plays 24%, raises 21%', 'Plays 12%, raises 11%'], why: 'A huge range of hands, almost all of them limped.' },
  { id: 'station', q: 'Against a limper who calls a lot, raise hands that...', a: 'Win at showdown', wrong: ['Need them to fold', 'Are suited and small', 'You would usually fold'], why: 'They will not fold, so the hand has to be good: the default range and nothing more.' },
  { id: 'sticky', q: 'A limper calls your 4bb raise every time. Next time you raise to...', a: '5bb', wrong: ['3bb', '4bb', '8bb'], why: 'Add 1bb at a time until they fold or you find the most they pay.' },
  { id: 'big', q: 'You hold KK and have seen this limper call 7bb. How big do you raise?', a: '7bb', wrong: ['3bb', '4bb', '5bb'], why: 'With JJ+ and AQ+, raise the most you have seen them call.' },
  { id: 'short', q: 'The limper has 30bb or less and you hold KTs. The default play?', a: 'Limp behind', wrong: ['Raise to 4bb', 'Raise to 6bb', 'Go all-in'], why: `Against 30bb or less, raise only ${SHORT_STACK.text}. With your other playable hands limp behind, or fold.` },
  { id: 'short-raise', q: 'The limper has only 25bb. Which hands still raise?', a: SHORT_STACK.text, wrong: ['The whole default range', 'Any suited connector', 'Nothing at all'], why: 'A short stack can go all-in over your raise, so raise only hands you are glad to call that with.' },
  { id: 'first', q: 'Being the first player to limp is...', a: 'Something to avoid', wrong: ['The default from early seats', 'Right with small pairs', 'Right on the button'], why: 'Raise or fold when nobody has entered the pot. Limping is only for behind other limpers.' },
  { id: 'bb', q: 'A player limps. You are in the big blind with a weak hand. Your play?', a: 'Check', wrong: ['Fold', 'Call 1bb', 'Raise to 5bb'], why: 'Your 1bb is already in, so the flop is free.' },
  { id: 'sb', seats: ['SB'], q: 'From the small blind, limping behind costs...', a: '0.5bb', wrong: ['1bb', 'Nothing', '1.5bb'], why: 'You have posted 0.5bb already. Adding the other half is called completing.' },
];

const SHORT_LEAD = (seat, stack) => `${seat} started the hand with only ${stack}bb and can go all-in over a raise.`;

// Actions run in table order. Seats not listed before the hero have folded.
// `stats: { seat: [played, raised] }` is a read given as numbers only: the
// seat carries no tag, and the learner has to work out the kind of limper.
// `wrong: { optionId: text }` says what is wrong with one answer in particular.
export const SPOTS = [
  {
    id: 'iso-book-1',
    source: 'book',
    lesson: 'range',
    title: 'A limper who calls a lot',
    hero: { seat: 'BTN', hand: 'AJo' },
    reads: { UTG: 'station' },
    action: [['UTG', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['iso'],
    why: 'A limper who calls a lot does not fold, so raise the hands that win at showdown: the default range. AJ offsuit is in it. Start at the formula size, and add 1bb next time if they call it.',
  },
  {
    id: 'iso-derived-1b',
    source: 'derived',
    lesson: 'overlimp',
    title: 'A limper who plays 42% of hands, a small suited hand',
    hero: { seat: 'BTN', hand: '65s' },
    stats: { UTG: [42, 6] },
    notes: { UTG: 'Plays 42% of hands, raises 6%' },
    action: [['UTG', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['limp'],
    why: 'A player who plays 42% of hands calls a lot and does not fold, and 65 suited does not win at showdown without help. Limp behind and try to make something big.',
  },
  {
    id: 'iso-book-2',
    source: 'book',
    lesson: 'range',
    title: 'A limper who folds a lot',
    hero: { seat: 'CO', hand: 'KTs' },
    stats: { MP: [12, 6] },
    notes: { MP: 'Plays 12% of hands, raises 6%, folds to 72% of flop bets' },
    action: [['MP', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['iso'],
    why: 'A player who plays 12% of hands folds a lot, and this one folds to most flop bets. Against a limper who folds a lot, add the six stronger optional raises to your raises: 77, ATs, KTs, QTs, JTs, T9s. You have no read on the three players behind, so do not add much more than that.',
  },
  {
    id: 'iso-derived-junk',
    source: 'derived',
    lesson: 'range',
    title: 'The same limper, a weak hand',
    hero: { seat: 'CO', hand: 'K8o' },
    stats: { MP: [12, 6] },
    notes: { MP: 'Plays 12% of hands, raises 6%, folds to 72% of flop bets' },
    action: [['MP', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['fold'],
    why: 'K8 offsuit is not in the default range and is not an optional raise. Even against a limper who folds a lot, the book keeps the raising range conservative. The weakest offsuit king that plays is KT offsuit.',
  },
  {
    id: 'iso-station-ats',
    source: 'derived',
    lesson: 'range',
    title: 'A limper who calls a lot, an optional raise',
    hero: { seat: 'CO', hand: 'ATs' },
    reads: { MP: 'station' },
    action: [['MP', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['limp'],
    why: 'AT suited is one of the six stronger optional raises, and they raise only against a limper who folds a lot. This one calls a lot and does not fold, so raise only the default range. Limp behind.',
  },
  {
    id: 'iso-book-overlimp',
    source: 'book',
    lesson: 'overlimp',
    title: 'Two limpers who call a lot',
    hero: { seat: 'BTN', hand: 'J9s', stack: 98 },
    stacks: { UTG: 80, MP: 48, BB: 170 },
    reads: { UTG: 'passive', MP: 'passive', BB: 'passive' },
    notes: { UTG: 'Calls a lot', MP: 'Calls a lot', BB: 'Calls a lot' },
    action: [['UTG', 'limp'], ['MP', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['limp'],
    why: 'Two limpers who call a lot are in, and the big blind calls a lot too. Two limpers rarely both fold, and J9 suited can make a straight or a flush. In position, limp behind.',
    note: 'The shortest limper has 48bb. The short-stack rule starts at 30bb or less, so it does not apply here.',
  },
  {
    id: 'iso-derived-short',
    source: 'derived',
    lesson: 'overlimp',
    title: 'A short stack limps',
    hero: { seat: 'BTN', hand: '76s' },
    stacks: { MP: 24 },
    notes: { MP: 'Started the hand with 24bb' },
    action: [['MP', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['limp', 'fold'],
    leaks: { iso: 'wild' },
    why: `${SHORT_LEAD('MP', 24)} Against 30bb or less, raise only hands you are glad to call that with: ${SHORT_STACK.text}. With 76 suited, limping behind is the default and folding is fine too. The mistake is to raise.`,
  },
  {
    id: 'iso-short-kts',
    source: 'derived',
    lesson: 'size',
    title: 'A short stack, and a hand you like',
    hero: { seat: 'BTN', hand: 'KTs' },
    stacks: { MP: 28 },
    notes: { MP: 'Started the hand with 28bb' },
    action: [['MP', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['limp', 'fold'],
    leaks: { iso: 'wild' },
    why: `${SHORT_LEAD('MP', 28)} KT suited is one of the six stronger optional raises, but it is not a hand to call an all-in with. Against 30bb or less, raise only ${SHORT_STACK.text}. Limping behind is the default and folding is fine too. The mistake is to raise.`,
  },
  {
    id: 'iso-short-aqs',
    source: 'derived',
    lesson: 'size',
    title: 'A short stack, and a strong hand',
    hero: { seat: 'BTN', hand: 'AQs' },
    stacks: { MP: 28 },
    notes: { MP: 'Started the hand with 28bb' },
    action: [['MP', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['iso'],
    why: `${SHORT_LEAD('MP', 28)} AQ suited is a hand you are glad to call that with (${SHORT_STACK.text}), so raise the normal size and call if they go all-in.`,
  },
  {
    id: 'iso-derived-raiser',
    source: 'derived',
    lesson: 'overlimp',
    title: 'A raiser behind you',
    hero: { seat: 'CO', hand: '76s' },
    reads: { BTN: 'isoraiser' },
    action: [['UTG', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['fold'],
    leaks: { limp: 'limpraise', iso: 'wild' },
    why: 'The button raises limpers often. Limp, and you will face that raise with a weak hand. With a raiser behind, raise the six stronger optional raises yourself and fold your other limping hands. 76 suited is not one of them: fold.',
    note: APP_LINE,
  },
  {
    id: 'iso-raiser-jts',
    source: 'derived',
    lesson: 'overlimp',
    title: 'A raiser behind you, a stronger hand',
    hero: { seat: 'CO', hand: 'JTs' },
    reads: { BTN: 'isoraiser' },
    action: [['UTG', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['iso'],
    leaks: { limp: 'limpraise', fold: 'tight' },
    why: 'The button raises limpers often, so limping is out. JT suited is one of the six stronger optional raises (77, ATs, KTs, QTs, JTs, T9s): raise it yourself.',
    note: APP_LINE,
  },
  {
    id: 'iso-derived-crowd-pair',
    source: 'derived',
    lesson: 'overlimp',
    title: 'Two limpers and a small pair',
    hero: { seat: 'BTN', hand: '44' },
    action: [['UTG', 'limp'], ['MP', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['limp'],
    why: 'With two limpers in, there is little chance both fold to a raise. A small pair plays well against several players: limp behind and try to make three of a kind.',
  },
  {
    id: 'iso-derived-crowd-t9s',
    source: 'derived',
    lesson: 'overlimp',
    title: 'Three limpers and a suited connector',
    hero: { seat: 'BTN', hand: 'T9s' },
    action: [['UTG', 'limp'], ['MP', 'limp'], ['CO', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['limp'],
    why: 'Three players almost never all fold: about one time in four if each folds 65% of the time. T9 suited is one of the six stronger optional raises, but they raise only against one limper who folds a lot. In position, limp behind with a hand that can make a straight or a flush.',
  },
  {
    id: 'iso-derived-crowd-aq',
    source: 'derived',
    lesson: 'position',
    title: 'Three limpers, out of position',
    hero: { seat: 'SB', hand: 'AQo' },
    action: [['MP', 'limp'], ['CO', 'limp'], ['BTN', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['iso'],
    why: 'Against several limpers, raise JJ+ and AQ+: they are still well ahead when called. AQ offsuit is one of them, even out of position.',
  },
  {
    id: 'iso-derived-oop-87s',
    source: 'derived',
    lesson: 'position',
    title: 'Small blind, a limping hand',
    hero: { seat: 'SB', hand: '87s' },
    reads: { BTN: 'station' },
    action: [['BTN', 'limp']],
    options: ['fold', 'limp', 'iso'],
    correct: ['limp'],
    why: 'Out of position you raise a stronger range, and this limper does not fold. 87 suited is not a raise here, but for 0.5bb more it is worth limping behind to see a flop.',
  },
  {
    id: 'iso-derived-bb',
    source: 'derived',
    lesson: 'size',
    title: 'In the big blind',
    hero: { seat: 'BB', hand: 'JJ' },
    action: [['CO', 'limp']],
    options: ['check', 'iso'],
    correct: ['iso'],
    why: 'JJ+ and AQ+ raise from any seat. From the big blind you are out of position, so the raise is 1bb bigger.',
  },
  {
    id: 'iso-size-sticky',
    source: 'derived',
    lesson: 'size',
    title: 'Limpers who keep calling',
    question: 'On the button, two limpers call your 5bb raise every time. What do you change?',
    options: [
      { id: 'more', label: 'Raise to 6bb, and 7bb if they still call' },
      { id: 'same', label: 'Keep raising to 5bb' },
      { id: 'less', label: 'Raise to 4bb' },
      { id: 'limp', label: 'Stop raising and limp behind' },
    ],
    correct: ['more'],
    leaks: { same: 'size', less: 'size', limp: 'passive' },
    rule: 'Limpers who keep calling: add 1bb at a time until only one calls or they all fold.',
    wrong: {
      same: 'They have shown that 5bb does not thin the field. Charge more.',
      less: 'A smaller raise is even easier to call.',
      limp: 'Your raising hands are still ahead of theirs. Charge them more, not less.',
    },
    why: 'Keep adding 1bb until only one of them calls or they both fold. Winning several blinds before the flop is a fine result.',
  },
  {
    id: 'iso-size-big',
    source: 'derived',
    lesson: 'size',
    title: 'A big hand against a caller',
    question: 'You hold QQ. You have seen this limper call raises of up to 6bb. How big do you raise?',
    hero: { seat: 'BTN', hand: 'QQ' },
    reads: { UTG: 'station' },
    notes: { UTG: 'Calls a lot: has called raises of up to 6bb' },
    action: [['UTG', 'limp']],
    options: [
      { id: 'four', label: '4bb' },
      { id: 'five', label: '5bb' },
      { id: 'six', label: '6bb' },
      { id: 'eight', label: '8bb' },
    ],
    correct: ['six'],
    leaks: { four: 'size', five: 'size', eight: 'size' },
    rule: 'With JJ+ and AQ+, raise the most you have seen the limper call.',
    wrong: {
      four: '4bb is the size with no read on the limper. You know this one pays more.',
      five: 'Adding 1bb at a time is for your other raising hands. With JJ+ and AQ+, go straight to the most they call.',
      eight: 'You have not seen them call that much. If they fold, QQ wins only the 2.5bb in the pot.',
    },
    why: 'With JJ+ and AQ+ you want the call and a big pot, so raise the most you have seen them call.',
  },
  {
    id: 'iso-fold-prob',
    source: 'derived',
    lesson: 'position',
    title: 'Will they all fold?',
    question: 'Three limpers each fold to a raise 65% of the time. How often do all three fold?',
    options: [
      { id: 'a', label: 'About 27%' },
      { id: 'b', label: 'About 42%' },
      { id: 'c', label: 'About 65%' },
      { id: 'd', label: 'About 35%' },
    ],
    correct: ['a'],
    wrong: {
      b: 'That is two limpers: 0.65 × 0.65.',
      c: 'That is one limper. Each extra limper multiplies it by 0.65 again.',
      d: 'That is how often one limper calls, not how often all three fold.',
    },
    why: '0.65 × 0.65 × 0.65 = 27%. Several limpers rarely all fold, which is why you need a stronger hand to raise them.',
  },
];
