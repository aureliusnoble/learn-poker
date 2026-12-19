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

// One code per seat: the lowest pair, suited ace, offsuit ace and suited king
// you open, in that order. T is a ten, and a 2 means the row goes all the way
// down. test/r2-content.test.mjs checks each code against the ranges above.
export const SEAT_CODES = { UTG: '6-T-J-J', MP: '5-9-T-T', CO: '2-2-9-9', BTN: '2-2-2-7', SB: '2-2-9-9' };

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
  { text: 'One code per seat, for pairs, suited aces, offsuit aces and suited kings: 6-T-J-J under the gun, 5-9-T-T in middle position, 2-2-9-9 in the cutoff and the small blind, 2-2-2-7 on the button. A 2 means all the way down.' },
  { text: 'From under the gun to middle position, each of the four drops exactly one rank.' },
  { text: 'Each seat opens every hand the seat before it opens, so you only learn what gets added.' },
  { rows: ['pairs'], text: 'Pairs: 66 and up under the gun, 55 and up in middle position, every pair from the cutoff on.' },
  { rows: ['Ks'], text: 'Suited kings: KJ under the gun, KT in middle position, K9 in the cutoff, then a jump to K7 on the button.' },
  { rows: ['Ao'], seats: ['UTG'], text: 'Offsuit has to be stronger than suited. Under the gun you open AT suited but not AT offsuit.' },
  { rows: ['Ao'], text: 'Offsuit aces: AJ under the gun, AT in middle position, A9 in the cutoff, then any ace on the button.' },
  { rows: ['As'], text: 'Suited aces: AT under the gun, A9 in middle position, any suited ace from the cutoff on.' },
  { rows: ['Qs', 'Js'], seats: ['UTG'], text: 'The odd one under the gun: JT suited is in, but QJ suited and QT suited are not.' },
  { rows: ['Js', 'Ts', '9s', '8s', '7s', '6s', '5s', '4s'], connectors: true, text: 'Suited cards one rank apart, like 76 suited: down to JT under the gun, T9 in middle position, 76 in the cutoff, 54 on the button.' },
  { text: "The small blind uses the cutoff's hands." },
];

// Quick-fire facts. `a` is the answer, `wrong` the other choices.
export const FACTS = [
  { id: 'code-utg', seats: ['UTG'], q: 'Under the gun: the lowest pair, suited ace, offsuit ace and suited king you open, as a code?', a: '6-T-J-J', wrong: ['5-9-T-T', '6-J-T-J', '2-2-9-9'], why: 'Under the gun: 66+, ATs+, AJo+, KJs+. As a code, 6-T-J-J.' },
  { id: 'code-mp', seats: ['MP'], q: 'Middle position: the lowest pair, suited ace, offsuit ace and suited king you open, as a code?', a: '5-9-T-T', wrong: ['6-T-J-J', '5-9-J-T', '2-2-9-9'], why: 'Each of the four drops one rank from under the gun: 55+, A9s+, ATo+, KTs+. As a code, 5-9-T-T.' },
  { id: 'code-co', seats: ['CO', 'SB'], q: 'Cutoff: the lowest pair, suited ace, offsuit ace and suited king you open, as a code?', a: '2-2-9-9', wrong: ['5-9-T-T', '2-2-2-7', '2-9-9-9'], why: 'Every pair, every suited ace, A9o+, K9s+. As a code, 2-2-9-9. The small blind uses the same hands.' },
  { id: 'code-btn', seats: ['BTN'], q: 'Button: the lowest pair, suited ace, offsuit ace and suited king you open, as a code?', a: '2-2-2-7', wrong: ['2-2-9-9', '2-2-2-9', '2-2-7-7'], why: 'Every pair, every ace, K7s+. As a code, 2-2-2-7.' },
  { id: 'drop', seats: ['UTG'], q: 'From under the gun to middle position, how far does each lowest hand drop?', a: 'One rank', wrong: ['Two ranks', 'It does not drop', 'All the way down'], why: '66 to 55, AT suited to A9 suited, AJ offsuit to AT offsuit, KJ suited to KT suited.' },
  { id: 'size', q: 'How big is your opening raise?', a: '3bb', wrong: ['2bb', '4bb', '5bb'], why: 'Raise to 3 big blinds every time, whatever you hold. Later chapters make it smaller against some opponents, never for your cards.' },
  { id: 'limp', q: 'Everyone before you has folded, and your hand is not good enough to open. What do you do?', a: 'Fold', wrong: ['Call 1bb', 'Raise to 2bb', 'Call, then fold to a raise'], why: 'Raise or fold, never just call. A raise can win the blinds straight away. A call cannot.' },
  { id: 'sb', seats: ['SB'], q: "Which seat uses the cutoff's opening hands?", a: 'Small blind', wrong: ['Button', 'Middle position', 'Big blind'], why: "The small blind uses the cutoff's hands." },
  { id: 'pair-utg', seats: ['UTG'], q: 'What is the lowest pair you open under the gun?', a: '66', wrong: ['22', '55', '88'], why: 'Pairs: 66 and up under the gun.' },
  { id: 'pair-mp', seats: ['MP'], q: 'What is the lowest pair you open in middle position?', a: '55', wrong: ['22', '66', '77'], why: 'Pairs: 55 and up in middle position.' },
  { id: 'pair-co', seats: ['CO'], q: 'From which seat do you start opening every pair?', a: 'Cutoff', wrong: ['Under the gun', 'Middle position', 'Only the button'], why: 'Every pair (22+) from the cutoff on.' },
  { id: 'king-utg', seats: ['UTG'], q: 'What is the lowest suited king you open under the gun?', a: 'KJ suited', wrong: ['KT suited', 'K9 suited', 'KQ suited'], why: 'Suited kings: KJ under the gun, KT in middle position, K9 in the cutoff, then a jump to K7 on the button.' },
  { id: 'king-co', seats: ['CO', 'SB'], q: 'What is the lowest suited king you open in the cutoff?', a: 'K9 suited', wrong: ['KJ suited', 'KT suited', 'K7 suited'], why: 'Suited kings: KJ under the gun, KT in middle position, K9 in the cutoff, then a jump to K7 on the button.' },
  { id: 'king-btn', seats: ['BTN'], q: 'What is the lowest suited king you open on the button?', a: 'K7 suited', wrong: ['K9 suited', 'K8 suited', 'K5 suited'], why: 'Suited kings: KJ under the gun, KT in middle position, K9 in the cutoff, then a jump to K7 on the button.' },
  { id: 'ace-btn', seats: ['BTN'], q: 'Where do you open any ace, suited or not?', a: 'Button', wrong: ['Cutoff', 'Middle position', 'Small blind'], why: 'Any offsuit ace (A2o+) opens only on the button.' },
  { id: 'offsuit', seats: ['UTG'], q: 'What is the lowest offsuit ace you open under the gun?', a: 'AJ offsuit', wrong: ['AT offsuit', 'A9 offsuit', 'AQ offsuit'], why: 'Offsuit has to be stronger than suited: under the gun you open AT suited but not AT offsuit.' },
  { id: 'plus', q: 'What does K9s+ mean?', a: 'K9 suited and every better suited king', wrong: ['K9 suited and every better hand', 'K9, suited or offsuit, and better', 'Any suited hand with a nine or better'], why: 's is suited, o is offsuit, and + means that hand and every stronger one in its row.' },
  { id: 'share-utg', seats: ['UTG'], q: 'About how many hands do you open under the gun?', a: '1 in 10', wrong: ['1 in 5', '1 in 3', '1 in 20'], why: 'Under the gun you open about 1 hand in 10. It grows to about 1 in 3 on the button.' },
  { id: 'share-btn', seats: ['BTN'], q: 'About how many hands do you open on the button?', a: '1 in 3', wrong: ['1 in 10', '1 in 5', '1 in 2'], why: 'On the button you open about 1 hand in 3: only the two blinds are left to act.' },
  { id: 'five', q: 'At a five-player table, which seat is missing?', a: 'Under the gun', wrong: ['Cutoff', 'Button', 'Middle position'], why: 'Seats are named from the button backwards, so the earliest one goes first.' },
  { id: 'four', q: 'At a four-player table, who acts first before the flop?', a: 'Cutoff', wrong: ['Button', 'Small blind', 'Big blind'], why: 'Four players leaves the cutoff, the button and the two blinds.' },
];
