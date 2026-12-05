// Pre-flop opening ranges: the "conservative range" from each chart, as written in the notes.
//
// Shorthand:
//   '66+'   that pair and every higher pair
//   'ATs+'  suited, kicker T or better (ATs, AJs, AQs, AKs)
//   'AJo+'  the same, offsuit
//   no '+'  that exact hand only
//
// This file is the single source of truth. Edit a range here and every chart,
// drill and explanation in the app follows.

/** Every open is a raise to this many big blinds. (The blinds chapter adds one exception.) */
export const OPEN_SIZE_BB = 3;

export const POSITIONS = [
  {
    id: 'UTG',
    name: 'Under the gun',
    pairs: ['66+'],
    // JTs is shaded on the chart but missing from the handwritten list.
    // It stays in because the 9.8% in the notes only adds up with it.
    suited: ['ATs+', 'KJs+', 'JTs'],
    offsuit: ['AJo+', 'KQo'],
  },
  {
    id: 'MP',
    name: 'Middle position',
    pairs: ['55+'],
    suited: ['A9s+', 'KTs+', 'QTs+', 'JTs', 'T9s'],
    offsuit: ['ATo+', 'KQo'],
  },
  {
    id: 'CO',
    name: 'Cutoff',
    pairs: ['22+'],
    suited: ['A2s+', 'K9s+', 'QTs+', 'J9s+', 'T8s+', '97s+', '86s+', '76s'],
    offsuit: ['A9o+', 'KTo+', 'QJo'],
  },
  {
    id: 'BTN',
    name: 'Button',
    pairs: ['22+'],
    suited: ['A2s+', 'K7s+', 'Q8s+', 'J8s+', 'T8s+', '97s+', '86s+', '75s+', '65s', '54s'],
    offsuit: ['A2o+', 'K9o+', 'QTo+', 'JTo', 'T9o', '98o'],
  },
  // The small blind opens the same range as the cutoff.
  { id: 'SB', name: 'Small blind', sameAs: 'CO' },
];

// How much of the deck each seat opens, in plain words. The exact figures are
// worked out from the ranges; these are the versions worth remembering.
export const SHARE_WORDS = { UTG: 'about 1 hand in 10', MP: 'about 1 hand in 8', CO: 'about 1 hand in 5', BTN: 'about 1 hand in 3', SB: 'about 1 hand in 5' };

// Ways to remember the ranges. They describe the ranges above, so keep them in
// step if a range changes (test/open.test.mjs checks the hands they name).
// A hook with `rows` is shown when a hand in one of those rows is missed;
// `seats` narrows it to those seats, and `connectors` to hands whose two cards
// are one rank apart.
export const HOOKS = [
  { text: 'Learn one lowest hand per row, not a list of hands. Every stronger hand in the row is a raise too.' },
  { text: 'Each seat opens every hand the seat before it opens, so you only learn what gets added.' },
  { rows: ['pairs'], text: 'Pairs: 66 and up under the gun, 55 and up in middle position, every pair from the cutoff on.' },
  { rows: ['Ks'], text: 'Suited kings: KJ, KT, K9 for the first three seats, then a jump to K7 on the button.' },
  { rows: ['Ao'], seats: ['UTG'], text: 'Offsuit has to be stronger than suited. Under the gun you open AT suited but not AT offsuit.' },
  { rows: ['Ao'], text: 'Offsuit aces: AJ, AT, A9 for the first three seats, then any ace on the button.' },
  { rows: ['As'], text: 'Suited aces: AT under the gun, A9 in middle position, any suited ace from the cutoff on.' },
  { rows: ['Qs', 'Js'], seats: ['UTG'], text: 'The odd one under the gun: JT suited is in, but QJ suited and QT suited are not.' },
  { rows: ['Js', 'Ts', '9s', '8s', '7s', '6s', '5s', '4s'], connectors: true, text: 'Suited cards one rank apart, like 76 suited: down to JT under the gun, T9 in middle position, 76 in the cutoff, 54 on the button.' },
  { text: "The small blind uses the cutoff's hands." },
];

// Quick-fire facts. `a` is the answer, `wrong` the other choices.
export const FACTS = [
  { id: 'size', q: 'How big is your opening raise?', a: '3bb', wrong: ['2bb', '4bb', '5bb'], why: 'Raise to 3 big blinds every time, whatever you hold. Chapter 7 adds one exception.' },
  { id: 'limp', q: 'Everyone before you has folded, and your hand is not good enough to open. What do you do?', a: 'Fold', wrong: ['Call 1bb', 'Raise to 2bb', 'Call, then fold to a raise'], why: 'Raise or fold, never just call. A raise can win the blinds straight away. A call cannot.' },
  { id: 'sb', q: "Which seat uses the cutoff's opening hands?", a: 'Small blind', wrong: ['Button', 'Middle position', 'Big blind'], why: "The small blind uses the cutoff's hands." },
  { id: 'pair-utg', q: 'What is the lowest pair you open under the gun?', a: '66', wrong: ['22', '55', '88'], why: 'Pairs: 66 and up under the gun.' },
  { id: 'pair-mp', q: 'What is the lowest pair you open in middle position?', a: '55', wrong: ['22', '66', '77'], why: 'Pairs: 55 and up in middle position.' },
  { id: 'pair-co', q: 'From which seat do you start opening every pair?', a: 'Cutoff', wrong: ['Under the gun', 'Middle position', 'Only the button'], why: 'Every pair (22+) from the cutoff on.' },
  { id: 'king-utg', q: 'What is the lowest suited king you open under the gun?', a: 'KJ suited', wrong: ['KT suited', 'K9 suited', 'KQ suited'], why: 'Suited kings: KJ, KT, K9 for the first three seats, then a jump to K7 on the button.' },
  { id: 'king-co', q: 'What is the lowest suited king you open in the cutoff?', a: 'K9 suited', wrong: ['KJ suited', 'KT suited', 'K7 suited'], why: 'Suited kings: KJ, KT, K9 for the first three seats, then a jump to K7 on the button.' },
  { id: 'king-btn', q: 'What is the lowest suited king you open on the button?', a: 'K7 suited', wrong: ['K9 suited', 'K8 suited', 'K5 suited'], why: 'Suited kings: KJ, KT, K9 for the first three seats, then a jump to K7 on the button.' },
  { id: 'ace-btn', q: 'Where do you open any ace, suited or not?', a: 'Button', wrong: ['Cutoff', 'Middle position', 'Everywhere'], why: 'Any offsuit ace (A2o+) opens only on the button.' },
  { id: 'offsuit', q: 'What is the lowest offsuit ace you open under the gun?', a: 'AJ offsuit', wrong: ['AT offsuit', 'A9 offsuit', 'AQ offsuit'], why: 'Offsuit has to be stronger than suited: under the gun you open AT suited but not AT offsuit.' },
  { id: 'plus', q: 'What does K9s+ mean?', a: 'K9 suited and every better suited king', wrong: ['K9 suited and every better hand', 'K9, suited or offsuit, and better', 'Any suited hand with a nine or better'], why: 's is suited, o is offsuit, and + means that hand and every stronger one in its row.' },
  { id: 'share-utg', q: 'About how many hands do you open under the gun?', a: '1 in 10', wrong: ['1 in 5', '1 in 3', '1 in 20'], why: 'Under the gun you open about 1 hand in 10. It grows to about 1 in 3 on the button.' },
  { id: 'share-btn', q: 'About how many hands do you open on the button?', a: '1 in 3', wrong: ['1 in 10', '1 in 5', '1 in 2'], why: 'On the button you open about 1 hand in 3: only the two blinds are left to act.' },
  { id: 'five', q: 'At a five-player table, which seat is missing?', a: 'Under the gun', wrong: ['Cutoff', 'Button', 'Middle position'], why: 'Seats are named from the button backwards, so the earliest one goes first.' },
  { id: 'four', q: 'At a four-player table, who acts first before the flop?', a: 'Cutoff', wrong: ['Button', 'Small blind', 'Big blind'], why: 'Four players leaves the cutoff, the button and the two blinds.' },
];
