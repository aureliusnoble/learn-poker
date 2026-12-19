// Walkthroughs for the chapter "Opening ranges". See js/walkthrough.js for what a step may carry.
//
// The chapter is staged seat by seat. Each lesson is followed on the chapter's
// path by the drills for that seat only (see `path` in js/chapters.js):
//   open-first   under the gun at the table      -> Raise or fold, UTG
//   open-chart   the same seat on the chart      -> Lowest hand, UTG
//   open-mp      middle position adds 7 hands    -> both drills, MP
//   open-co      the cutoff                      -> both drills, CO
//   open-btn     the button                      -> both drills, BTN
//   open-sb      the small blind                 -> Raise or fold, SB
// What is carried from seat to seat is one code per seat: the lowest pair,
// suited ace, offsuit ace and suited king (SEAT_CODES in ../preflop-ranges.js).
// The charts are lit from the ranges themselves; test/open.test.mjs checks
// every hand the words name against the same ranges.
//
// A step holds one heading, about 30 words and at most one callout. A question
// step carries nothing else: the answer, one sentence of reason, the play.
import { POSITIONS, SEAT_CODES } from '../preflop-ranges.js';
import { additions } from '../../ranges.js';

const seat = Object.fromEntries(POSITIONS.map((p) => [p.id, p]));
const range = (id) => [...seat[id].pairs, ...seat[id].suited, ...seat[id].offsuit];
const MP_ADDS = additions('UTG', 'MP');
const CO_ADDS = additions('MP', 'CO');
const BTN_ADDS = additions('CO', 'BTN');

const at = (hero, hand, players = 6) => ({ players, hero: { seat: hero, hand } });
const raised = (hero, hand) => ({ ...at(hero, hand), action: [[hero, 'raise', 3]] });
const RAISE = 'Raise to 3bb';
const FOLD = { id: 'fold', label: 'Fold' };
const OPEN = { id: 'raise', label: RAISE };
// Raise or fold, with what is wrong with the wrong one.
const either = (right, why) => (right === 'raise' ? [{ ...FOLD, why }, OPEN] : [FOLD, { ...OPEN, why }]);

const CODE_ROWS = [
  ['Under the gun', SEAT_CODES.UTG],
  ['Middle position', SEAT_CODES.MP],
  ['Cutoff', SEAT_CODES.CO],
  ['Button', SEAT_CODES.BTN],
];

export default [
  {
    id: 'open-first',
    chapter: 'open',
    title: 'Your first raise',
    blurb: 'Under the gun: raise or fold, and the four hands to remember.',
    // A line under the lesson where its seat or its pot cannot happen at your table (js/players.js).
    notes: { 5: 'Empty seat: read for the method.', 4: 'Empty seat: read for the method.', 3: 'Empty seat: read for the method.' },
    practice: { route: 'open-drill', label: 'Raise or fold', params: { filter: 'UTG' } },
    steps: [
      {
        spot: { ...at('UTG', 'AJo'), dealt: true },
        head: 'You are under the gun',
        text: 'You act first, and five players act after you. You hold ace-jack offsuit.',
        callout: { kind: 'term', title: 'Suited, offsuit', text: 'Two cards of the same suit are **suited**. Two cards of different suits are **offsuit**.' },
      },
      {
        spot: at('UTG', 'AJo'),
        head: 'Nobody has raised yet',
        text: 'So you can be the first. Being the first to raise is called **opening**.',
        callout: {
          kind: 'rule',
          title: 'Raise or fold',
          text: 'When nobody has raised before you, never just call the big blind. A raise can win the blinds straight away. A call cannot.',
        },
      },
      {
        head: 'Your turn',
        text: 'You have not been told which hands to open yet. Take a guess.',
        ask: {
          q: 'What do you do with ace-jack offsuit?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Too careful. Ace-jack offsuit is good enough to open from any seat.' },
            { id: 'call', label: 'Call 1bb', why: 'Never just call when nobody has raised. A call cannot win the blinds straight away.' },
            { id: 'raise', label: 'Raise' },
          ],
          correct: 'raise',
          why: 'Under the gun you open ace-jack offsuit, and every stronger offsuit ace.',
        },
        after: raised('UTG', 'AJo'),
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: raised('UTG', 'AJo'),
        head: 'One size, every time',
        text: 'You raise to 3bb: three times the big blind. The size never changes, so it tells the others nothing about your cards.',
        callout: { kind: 'rule', title: 'One size', text: 'Raise to 3bb every time, whatever you hold. Later chapters make it smaller against some opponents, never for your cards.' },
      },
      {
        spot: at('UTG', 'ATo'),
        head: 'One rank lower',
        text: 'A new hand: ace-ten offsuit. With five players still to act, one of them often holds something better.',
        ask: {
          q: 'Do you raise or fold ace-ten offsuit?',
          options: either('fold', 'Ace-jack is the lowest offsuit ace you open here. Ace-ten is one below it.'),
          correct: 'fold',
          why: 'Ace-jack is the lowest offsuit ace you open under the gun, so ace-ten offsuit folds.',
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
      },
      {
        spot: at('UTG', 'ATs'),
        head: 'The same cards, suited',
        text: 'Suited cards make a flush (five cards of one suit) more often. So a suited hand can be a little weaker than an offsuit one.',
        ask: {
          q: 'Do you raise or fold ace-ten suited?',
          options: either('raise', 'Suited aces go one rank lower than offsuit aces.'),
          correct: 'raise',
          why: 'Under the gun the lowest suited ace you open is ace-ten: one rank below the lowest offsuit ace.',
        },
        after: raised('UTG', 'ATs'),
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: at('UTG', 'KTs'),
        head: 'Suited kings',
        text: 'Ace-ten suited is a raise. Now the ace is a king.',
        ask: {
          q: 'Do you raise or fold king-ten suited?',
          options: either('fold', 'A king is weaker than an ace, so the suited kings stop one rank higher.'),
          correct: 'fold',
          why: 'A king is weaker than an ace. The lowest suited king you open under the gun is king-jack.',
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
      },
      {
        spot: at('UTG', '66'),
        head: 'Pocket pairs',
        text: 'Two cards of the same rank are a **pocket pair**. Not every pair is worth a raise with five players behind you.',
        ask: {
          q: 'Take a guess. Which is the lowest pair you open under the gun?',
          options: [
            { id: '22', label: 'Twos', why: 'Too low. Small pairs wait for a later seat.' },
            { id: '66', label: 'Sixes' },
            { id: 'TT', label: 'Tens', why: 'Too high. You open a few pairs below tens as well.' },
          ],
          correct: '66',
          why: 'Under the gun you open sixes and every higher pair. Fives and below fold.',
        },
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        table: false,
        head: 'Four hands to remember',
        text: 'You do not learn a list of hands. You learn the **lowest hand** of each kind. Every stronger hand of that kind is a raise too.',
        rows: [['Pairs', 'Sixes'], ['Suited aces', 'AT suited'], ['Offsuit aces', 'AJ offsuit'], ['Suited kings', 'KJ suited']],
      },
      {
        table: false,
        head: 'Say it as a code',
        text: `Pairs, suited aces, offsuit aces, suited kings: ${SEAT_CODES.UTG}. T is a ten, J is a jack.`,
        callout: { kind: 'tip', text: `Under the gun: ${SEAT_CODES.UTG}. Two single hands complete the seat: king-queen offsuit and jack-ten suited.` },
      },
      {
        spot: at('UTG', 'A9s'),
        head: 'Your turn',
        ask: {
          q: `The code is ${SEAT_CODES.UTG}. Do you raise or fold ace-nine suited?`,
          options: either('fold', 'The second place in the code is the suited aces: they start at the ten.'),
          correct: 'fold',
          why: 'Suited aces start at the ten. Ace-nine suited is one below the lowest, so it folds.',
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
      },
    ],
  },
  {
    id: 'open-chart',
    chapter: 'open',
    title: 'Reading the chart',
    blurb: 'One square for every hand, one lowest hand per row.',
    // A line under the lesson where its seat or its pot cannot happen at your table (js/players.js).
    notes: { 3: 'Empty seat: read for the method.' },
    practice: { route: 'open-edges', label: 'Lowest hand', params: { filter: 'UTG' } },
    steps: [
      {
        chart: { lit: ['22+'] },
        head: 'One square for every hand',
        text: 'This is the chart. Each of the 169 starting hands has a square, named by its two cards with the higher card first. Lit: the pocket pairs, down the diagonal.',
      },
      {
        chart: { lit: ['K2s+'], also: ['K2o+'], focus: 'K9s' },
        head: 'Suited above, offsuit below',
        text: 'A final **s** means suited, a final **o** means offsuit. Suited hands sit above the diagonal, offsuit hands below it.',
        ask: {
          q: 'Which hand is the ringed square, K9s?',
          options: [
            { id: 'offsuit', label: 'K9 offsuit', why: 'An offsuit hand ends in o and sits below the diagonal.' },
            { id: 'suited', label: 'K9 suited' },
            { id: 'pair', label: 'Pocket nines', why: 'A pair shows the same rank twice, like 99, and sits on the diagonal.' },
          ],
          correct: 'suited',
          why: 'K9s is a king and a nine of the same suit. The same cards in two suits are K9o, below the diagonal.',
        },
      },
      {
        chart: { lit: ['K2s+'], also: ['K2o+'] },
        head: 'A row is one kind of hand',
        text: 'A line of squares is a **row**. Lit: the suited kings, running across. In grey: the offsuit kings, running down. The pairs on the diagonal are a row too.',
      },
      {
        chart: { lit: range('UTG') },
        head: 'Under the gun on the chart',
        text: 'All the hands you open from a seat are your **range** for it. This is your range under the gun: 20 hands, about 1 hand in 10.',
      },
      {
        chart: { lit: range('UTG'), focus: 'ATs' },
        head: 'Find the lowest hand',
        text: 'The suited aces are the top row. A row never has a gap in it.',
        ask: {
          q: 'Which is the lowest suited ace that is lit?',
          options: [
            { id: 'aj', label: 'AJ suited', why: 'Look one square further along the top row: ATs is lit too.' },
            { id: 'at', label: 'AT suited' },
            { id: 'a9', label: 'A9 suited', why: 'A9s is not lit. It is one below the lowest.' },
          ],
          correct: 'at',
          why: `AKs, AQs, AJs and ATs are lit, so the lowest is AT suited: the T in ${SEAT_CODES.UTG}.`,
        },
      },
      {
        table: false,
        head: 'The short way to write it',
        text: 'Ace-ten suited and every stronger suited ace is written **ATs+**. The plus means: this hand and every stronger one in its row.',
        rows: [['66+', 'Sixes or better'], ['ATs+', 'AT suited or better'], ['AJo+', 'AJ offsuit or better'], ['KJs+', 'KJ suited or better']],
      },
      {
        chart: { lit: ['KJs+'], also: ['K2s+'] },
        head: 'Read a plus',
        ask: {
          q: 'Under the gun you open KJs+. Which of these do you fold?',
          options: [
            { id: 'kq', label: 'KQ suited', why: 'KQ suited is stronger than KJ suited, so KJs+ includes it.' },
            { id: 'kj', label: 'KJ suited', why: 'KJ suited is the lowest hand itself. The plus starts from it.' },
            { id: 'kt', label: 'KT suited' },
          ],
          correct: 'kt',
          why: 'KJs+ is KJs and KQs. King-ten suited is one below the lowest, so it folds.',
        },
      },
      {
        chart: { lit: ['KQo', 'JTs'], also: range('UTG') },
        head: 'Two single hands',
        text: 'With no plus, it is that one hand only. Under the gun you open two of those: KQo and JTs.',
        callout: { kind: 'watch', text: 'Jack-ten suited is in, but queen-jack suited and queen-ten suited are not.' },
      },
      {
        chart: { lit: range('UTG') },
        head: 'Your turn',
        text: 'The offsuit kings run down from KK.',
        ask: {
          q: 'How many offsuit kings do you open under the gun?',
          options: [
            { id: '0', label: 'None', why: 'Look just below KK: one square is lit.' },
            { id: '1', label: 'One: KQo' },
            { id: '2', label: 'Two: KQo, KJo', why: 'KJo is not lit. King-queen offsuit is a single hand, with no plus.' },
          ],
          correct: '1',
          why: 'KQo is the only offsuit king you open under the gun. King-jack offsuit folds.',
        },
      },
    ],
  },
  {
    id: 'open-mp',
    chapter: 'open',
    title: `Middle position adds ${MP_ADDS.length}`,
    blurb: 'One seat later, each lowest hand drops one rank.',
    // A line under the lesson where its seat or its pot cannot happen at your table (js/players.js).
    notes: { 4: 'Empty seat: read for the method.', 3: 'Empty seat: read for the method.' },
    practice: { route: 'open-drill', label: 'Raise or fold', params: { filter: 'MP' } },
    steps: [
      {
        spot: { ...at('MP', 'KTs'), dealt: true },
        head: 'One seat later',
        text: 'You are in middle position. Under the gun acts before you. If they fold, four players are left to act, not five.',
        ask: {
          q: 'With one player fewer behind you, do you open more hands or fewer?',
          options: [
            { id: 'more', label: 'More hands' },
            { id: 'fewer', label: 'Fewer hands', why: 'Fewer players behind you means fewer chances that one of them holds a better hand.' },
          ],
          correct: 'more',
          why: 'The fewer players left to act, the less likely one of them holds a better hand. Each later seat opens more.',
        },
      },
      {
        spot: at('MP', 'KTs'),
        head: 'The hand that folded',
        text: 'Under the gun, king-ten suited folded: the lowest suited king was king-jack.',
        ask: {
          q: 'Do you raise or fold king-ten suited in middle position?',
          options: either('raise', 'One seat later the lowest suited king drops one rank, to king-ten.'),
          correct: 'raise',
          why: 'In middle position the lowest suited king drops one rank, from king-jack to king-ten.',
        },
        after: raised('MP', 'KTs'),
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        table: false,
        head: 'Everything drops one rank',
        text: 'The other three lowest hands do the same. From under the gun to middle position, each drops exactly one rank.',
        ask: {
          q: `Under the gun the code is ${SEAT_CODES.UTG}. What is it in middle position?`,
          options: [
            { id: 'a', label: '6-9-T-T', why: 'The pairs drop one rank as well: from sixes to fives.' },
            { id: 'b', label: SEAT_CODES.MP },
            { id: 'c', label: '5-9-J-T', why: 'The offsuit aces drop one rank as well: from the jack to the ten.' },
          ],
          correct: 'b',
          why: 'One off each: pairs from fives, suited aces from the nine, offsuit aces and suited kings from the ten.',
        },
      },
      {
        table: false,
        head: 'The code for middle position',
        text: `${SEAT_CODES.MP}. You only learn what changes from the seat before.`,
        rows: [['Pairs', '66, now 55'], ['Suited aces', 'AT, now A9 suited'], ['Offsuit aces', 'AJ, now AT offsuit'], ['Suited kings', 'KJ, now KT suited']],
      },
      {
        chart: { lit: MP_ADDS, also: range('UTG') },
        head: `The ${MP_ADDS.length} hands it adds`,
        text: `In grey: under the gun. Lit: the ${MP_ADDS.length} hands middle position adds. Four come from the code. The other three are queen-jack suited, queen-ten suited and ten-nine suited.`,
      },
      {
        spot: at('MP', 'A9o'),
        head: 'Suited or offsuit?',
        ask: {
          q: `The code is ${SEAT_CODES.MP}. Do you raise or fold ace-nine offsuit?`,
          options: either('fold', 'The nine in the code is the suited ace. Offsuit aces start at the ten.'),
          correct: 'fold',
          why: 'The nine is for suited aces. Offsuit aces start at the ten, so ace-nine offsuit folds.',
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
      },
      {
        spot: at('MP', 'K9s', 5),
        head: 'A smaller table',
        text: 'Five players this time. There is no under-the-gun seat, so middle position acts first. Four players still act after you.',
        ask: {
          q: 'Do you raise or fold king-nine suited?',
          options: either('fold', 'Acting first does not change the seat. You are still in middle position.'),
          correct: 'fold',
          why: "The seat's name tells you how many players are left to act. In middle position suited kings stop at king-ten.",
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
      },
    ],
  },
  {
    id: 'open-co',
    chapter: 'open',
    title: 'The cutoff',
    blurb: 'Every pair and every suited ace. Kings and offsuit aces drop one more.',
    // A line under the lesson where its seat or its pot cannot happen at your table (js/players.js).
    notes: { 3: 'The small blind uses this chart.' },
    practice: { route: 'open-drill', label: 'Raise or fold', params: { filter: 'CO' } },
    steps: [
      {
        spot: { ...at('CO', '22'), dealt: true },
        head: 'Three players left',
        text: 'You are in the cutoff, one seat before the button. If the two players before you fold, only the button and the two blinds are left.',
        ask: {
          q: 'In middle position the lowest pair you open is fives. Take a guess: which is it in the cutoff?',
          options: [
            { id: '44', label: 'Fours', why: 'Lower. Here the pairs stop dropping one rank at a time.' },
            { id: '33', label: 'Threes', why: 'Lower still.' },
            { id: '22', label: 'Twos' },
          ],
          correct: '22',
          why: 'From the cutoff on you open every pocket pair, all the way down to twos.',
        },
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: at('CO', 'A2s'),
        head: 'Suited aces do the same',
        text: 'Two rows go all the way down at once. In the cutoff you open every pair and every suited ace, down to ace-two suited.',
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: at('CO', 'K9s'),
        head: 'Kings drop one more',
        text: 'The suited kings went from king-jack to king-ten. In the cutoff they drop one more rank.',
        ask: {
          q: 'Do you raise or fold king-nine suited?',
          options: either('raise', 'One more rank from king-ten is king-nine, so it is the lowest suited king you open.'),
          correct: 'raise',
          why: 'Suited kings: king-jack under the gun, king-ten in middle position, king-nine in the cutoff.',
        },
        after: raised('CO', 'K9s'),
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: at('CO', 'A8o'),
        head: 'Offsuit aces drop one more',
        text: 'The offsuit aces went from ace-jack to ace-ten. They drop one more rank as well.',
        ask: {
          q: 'Do you raise or fold ace-eight offsuit?',
          options: either('fold', 'One more rank from ace-ten is ace-nine. Ace-eight is one below that.'),
          correct: 'fold',
          why: 'The lowest offsuit ace in the cutoff is ace-nine. Ace-eight offsuit is one below it.',
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
      },
      {
        table: false,
        head: 'The code for the cutoff',
        text: `Write 2 for "all the way down". Every pair, every suited ace, offsuit aces from the nine, suited kings from the nine: ${SEAT_CODES.CO}.`,
        rows: CODE_ROWS.slice(0, 3),
      },
      {
        chart: { lit: CO_ADDS, also: range('MP') },
        head: 'What the cutoff adds',
        text: `In grey: middle position. Lit: the ${CO_ADDS.length} hands the cutoff adds. Most come from the code. The rest are suited connectors and a few offsuit hands.`,
      },
      {
        table: false,
        head: 'The other rows',
        text: 'The lowest hand of each other row you open in the cutoff. Suited connectors are suited cards one rank apart.',
        rows: [
          ['Suited queens', 'QT suited'],
          ['Suited jacks', 'J9 suited'],
          ['Suited tens', 'T8 suited'],
          ['Suited connectors', 'Down to 76 suited'],
          ['Offsuit kings', 'KT offsuit'],
          ['One more', 'QJ offsuit'],
        ],
      },
      {
        spot: at('CO', 'K9o'),
        head: 'Your turn',
        text: 'King-nine suited is a raise in the cutoff.',
        ask: {
          q: 'Do you raise or fold king-nine offsuit?',
          options: either('fold', 'Offsuit has to be stronger than suited. The offsuit kings stop at king-ten.'),
          correct: 'fold',
          why: 'Offsuit has to be stronger than suited. The lowest offsuit king you open in the cutoff is king-ten.',
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
      },
    ],
  },
  {
    id: 'open-btn',
    chapter: 'open',
    title: 'The button',
    blurb: 'Any ace, and the kings jump to king-seven.',
    practice: { route: 'open-drill', label: 'Raise or fold', params: { filter: 'BTN' } },
    steps: [
      {
        spot: at('BTN', 'A5o'),
        head: 'Only the blinds are left',
        text: 'On the button only the two blinds act after you. This is where you open the most hands: about 1 hand in 3.',
        ask: {
          q: 'The cutoff opens offsuit aces down to ace-nine. Do you raise or fold ace-five offsuit on the button?',
          options: either('raise', 'With only two players left to act, any ace is good enough.'),
          correct: 'raise',
          why: 'On the button you open any ace, suited or offsuit.',
        },
        after: raised('BTN', 'A5o'),
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: at('BTN', 'K7s'),
        head: 'The kings jump',
        text: 'The suited kings dropped one rank a seat: king-jack, king-ten, king-nine.',
        ask: {
          q: 'Take a guess. Which is the lowest suited king you open on the button?',
          options: [
            { id: 'k8', label: 'K8 suited', why: 'That would be one more rank. On the button the kings drop two.' },
            { id: 'k7', label: 'K7 suited' },
            { id: 'k2', label: 'K2 suited', why: 'Not all the way down. Only pairs and aces go that far.' },
          ],
          correct: 'k7',
          why: 'On the button the suited kings jump two ranks, from king-nine to king-seven.',
        },
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        table: false,
        head: 'The code for the button',
        text: `Every pair, every suited ace, every offsuit ace, suited kings from the seven: ${SEAT_CODES.BTN}.`,
        rows: CODE_ROWS,
      },
      {
        chart: { lit: BTN_ADDS, also: range('CO') },
        head: 'What the button adds',
        text: `In grey: the cutoff. Lit: the ${BTN_ADDS.length} hands the button adds: the small offsuit aces, lower suited kings, queens and jacks, and suited connectors down to five-four.`,
      },
      {
        table: false,
        head: 'The other rows',
        text: 'The lowest hand of each other row you open on the button.',
        rows: [
          ['Suited queens', 'Q8 suited'],
          ['Suited jacks', 'J8 suited'],
          ['Suited connectors', 'Down to 54 suited'],
          ['Offsuit kings', 'K9 offsuit'],
          ['Offsuit queens', 'QT offsuit'],
          ['Three more', 'JTo, T9o, 98o'],
        ],
      },
      {
        spot: at('BTN', 'Q8o'),
        head: 'Your turn',
        text: 'Queen-eight suited is a raise on the button.',
        ask: {
          q: 'Do you raise or fold queen-eight offsuit?',
          options: either('fold', 'Offsuit has to be stronger than suited. The offsuit queens stop at queen-ten.'),
          correct: 'fold',
          why: 'Offsuit has to be stronger than suited. The lowest offsuit queen you open on the button is queen-ten.',
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
      },
    ],
  },
  {
    id: 'open-sb',
    chapter: 'open',
    title: 'The small blind',
    blurb: "No new chart: the small blind uses the cutoff's hands.",
    practice: { route: 'open-drill', label: 'Raise or fold', params: { filter: 'SB' } },
    steps: [
      {
        spot: { ...at('SB', 'K9s'), dealt: true },
        head: 'One player left, but out of position',
        text: 'Everyone folds to you in the small blind. Only the big blind is left to act. But after the flop you act first: you are out of position.',
        ask: {
          q: 'Do you open more hands than the button, or fewer?',
          options: [
            { id: 'more', label: 'More hands', why: 'Only one player is left, but acting first on every later round is a handicap.' },
            { id: 'fewer', label: 'Fewer hands' },
          ],
          correct: 'fewer',
          why: 'Acting first after the flop is a handicap, so you open fewer hands than the button.',
        },
      },
      {
        spot: at('SB', 'K9s'),
        head: "The cutoff's hands",
        text: `There is no new chart to learn. In the small blind you open exactly the hands you open in the cutoff: ${SEAT_CODES.CO}.`,
        callout: { kind: 'rule', title: 'The size', text: 'Raise to 3bb in total. Your half blind counts towards it.' },
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: at('SB', 'K8s'),
        head: 'Not the button',
        text: 'The button would open king-eight suited.',
        ask: {
          q: 'Do you raise or fold king-eight suited in the small blind?',
          options: either('fold', "The small blind uses the cutoff's hands, not the button's."),
          correct: 'fold',
          why: "The small blind uses the cutoff's hands, and the cutoff's lowest suited king is king-nine.",
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
      },
      {
        table: false,
        head: 'All five seats',
        text: 'Pairs, suited aces, offsuit aces, suited kings: one code per seat. The small blind shares the cutoff\'s.',
        rows: [CODE_ROWS[0], CODE_ROWS[1], ['Cutoff, small blind', SEAT_CODES.CO], CODE_ROWS[3]],
      },
      {
        spot: at('SB', 'A8o'),
        head: 'Your turn',
        ask: {
          q: 'Do you raise or fold ace-eight offsuit in the small blind?',
          options: either('fold', `The cutoff's code is ${SEAT_CODES.CO}: offsuit aces start at the nine.`),
          correct: 'fold',
          why: `The cutoff's code is ${SEAT_CODES.CO}: offsuit aces from the nine. Ace-eight offsuit folds.`,
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
      },
    ],
  },
];
