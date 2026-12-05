// Walkthroughs for the chapter "Opening ranges". See js/walkthrough.js for what a step may carry.
//
// Two lessons. "Your first raise" is played at the table and prepares for the
// drill Raise or fold. "Reading the chart" teaches the chart, its rows and the
// short way of writing a range, which the other drills are built on.
// The charts are lit from the ranges themselves; test/open.test.mjs checks
// every hand the words name against the same ranges.
//
// A chart fills most of a phone screen, so a step that shows one keeps to a
// few lines, and its answers are short enough to sit side by side.
import { POSITIONS } from '../preflop-ranges.js';
import { additions } from '../../ranges.js';

const seat = Object.fromEntries(POSITIONS.map((p) => [p.id, p]));
const range = (id) => [...seat[id].pairs, ...seat[id].suited, ...seat[id].offsuit];
const MP_ADDS = additions('UTG', 'MP');

const at = (hero, hand, players = 6) => ({ players, hero: { seat: hero, hand } });
const raised = (hero, hand) => ({ ...at(hero, hand), action: [[hero, 'raise', 3]] });
const RAISE = 'Raise to 3bb';

export default [
  {
    id: 'open-first',
    chapter: 'open',
    title: 'Your first raise',
    blurb: 'Everyone folds to you. Raise or fold?',
    practice: { route: 'open-drill', label: 'Raise or fold' },
    steps: [
      {
        spot: { ...at('CO', 'K9s'), dealt: true },
        head: 'You are dealt king-nine suited',
        text: 'You are in the cutoff, one seat before the button. Two players act before you: under the gun, then middle position. Watch what they do.',
        callout: { kind: 'term', title: 'Suited', text: 'Both your cards are of the same suit. Two cards of different suits are **offsuit**.' },
      },
      {
        spot: at('CO', 'K9s'),
        head: 'Everyone before you folds',
        text: 'Both players fold. Nobody has raised yet, so you can be the first. Being the first to raise is called **opening**.',
        callout: {
          kind: 'rule',
          title: 'Raise or fold',
          text: 'When nobody has raised before you, never just call the big blind. A raise can win the blinds straight away. A call cannot. If the hand is not good enough to open, fold it.',
        },
      },
      {
        head: 'Your turn',
        text: 'You have not been told which hands to open yet. Take a guess.',
        ask: {
          q: 'What do you do with king-nine suited?',
          options: [
            { id: 'fold', label: 'Fold', why: 'That is too careful. Only three players are left to act, and this hand is good enough.' },
            { id: 'call', label: 'Call 1bb', why: 'Never just call when nobody has raised. A call cannot win the blinds straight away.' },
            { id: 'raise', label: 'Raise' },
          ],
          correct: 'raise',
          why: 'In the cutoff you open king-nine suited, and every stronger suited king.',
        },
        after: raised('CO', 'K9s'),
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: raised('CO', 'K9s'),
        head: 'One size, every time',
        text: 'You raise to 3bb: three times the big blind. The pot is now 4.5bb, and the three players left must pay to play, or fold. Your size never changes, so it tells them nothing about your cards.',
        callout: { kind: 'rule', title: 'One size', text: 'Raise to 3 big blinds every time, whatever you hold. Chapter 7 adds one exception.' },
      },
      {
        spot: at('UTG', 'K9s'),
        head: 'The same hand under the gun',
        text: 'A new hand, the same cards, a new seat. Under the gun you act first, and five players act after you. (The picture has turned: you always sit at the bottom.)',
        ask: {
          q: 'Do you raise or fold king-nine suited?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'raise', label: RAISE, why: 'With five players still to act, king-nine suited is not strong enough.' },
          ],
          correct: 'fold',
          why: 'The more players left to act, the more likely one of them holds a better hand. So you open fewer hands from the early seats: under the gun, king-jack suited or better.',
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
        base: 'Under the gun',
        whatIf: [
          {
            label: 'Middle position',
            head: 'King-nine suited in middle position',
            spot: at('MP', 'K9s'),
            text: 'One player fewer is left to act, so you open one more suited king: king-ten. King-nine suited still folds.',
            play: 'Fold',
            expect: { by: 'open', play: 'fold' },
          },
          {
            label: 'Cutoff',
            head: 'King-nine suited in the cutoff',
            spot: at('CO', 'K9s'),
            text: 'Three players are left to act. In the cutoff you open king-nine suited or better. This is the hand you raised at the start.',
            play: RAISE,
            expect: { by: 'open', play: 'raise' },
          },
          {
            label: 'Button',
            head: 'King-nine suited on the button',
            spot: at('BTN', 'K9s'),
            text: 'Only the two blinds are left to act. On the button you open suited kings all the way down to king-seven, so king-nine is a clear raise.',
            play: RAISE,
            expect: { by: 'open', play: 'raise' },
          },
        ],
      },
      {
        table: false,
        head: 'Remember one hand for each seat',
        text: [
          'You have now seen king-nine suited in four seats. You do not need a list of suited kings for each one.',
          'Remember the **lowest hand** you open from the seat. Every stronger suited king is a raise too.',
        ],
        rows: [['Under the gun', 'KJ suited'], ['Middle position', 'KT suited'], ['Cutoff', 'K9 suited'], ['Button', 'K7 suited']],
        callout: { kind: 'tip', text: 'Suited kings: KJ, KT, K9 for the first three seats, then a jump to K7 on the button.' },
      },
      {
        spot: at('UTG', 'ATo'),
        head: 'Offsuit has to be stronger',
        text: 'Suited cards make a flush (five cards of one suit) much more often, so an offsuit hand has to be stronger to be worth opening. Under the gun the lowest offsuit ace you open is ace-jack.',
        ask: {
          q: 'Do you raise or fold ace-ten offsuit?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'raise', label: RAISE, why: 'Ace-ten offsuit is weaker than ace-jack offsuit, the lowest offsuit ace you open here.' },
          ],
          correct: 'fold',
          why: 'Ace-ten offsuit is one below the lowest offsuit ace you open under the gun, so it folds.',
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
        callout: { kind: 'tip', text: 'Offsuit aces: AJ, AT, A9 for the first three seats, then any ace on the button.' },
        base: 'Ace-ten offsuit',
        whatIf: [
          {
            label: 'Make it suited',
            head: 'Ace-ten suited under the gun',
            spot: at('UTG', 'ATs'),
            text: 'The same two ranks, now in one suit. Under the gun the lowest suited ace you open is ace-ten, so this one is a raise.',
            play: RAISE,
            expect: { by: 'open', play: 'raise' },
          },
        ],
      },
      {
        spot: at('UTG', '55'),
        head: 'Pocket pairs',
        text: 'Two cards of the same rank are a **pocket pair**. Under the gun the lowest pair you open is sixes, so pocket fives fold.',
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
        base: 'Pocket fives',
        whatIf: [
          {
            label: 'Pocket sixes',
            head: 'Pocket sixes under the gun',
            spot: at('UTG', '66'),
            text: 'Sixes are the lowest pair you open under the gun. Raise them, and every higher pair.',
            play: RAISE,
            expect: { by: 'open', play: 'raise' },
          },
          {
            label: 'Middle position',
            head: 'Pocket fives in middle position',
            spot: at('MP', '55'),
            text: 'Pairs follow the kings: one seat later, you go one lower. In middle position the lowest pair you open is fives.',
            play: RAISE,
            expect: { by: 'open', play: 'raise' },
          },
          {
            label: 'Cutoff',
            head: 'Pocket fives in the cutoff',
            spot: at('CO', '55'),
            text: 'From the cutoff on you open every pocket pair, all the way down to twos.',
            play: RAISE,
            expect: { by: 'open', play: 'raise' },
          },
        ],
      },
      {
        spot: at('SB', 'K9s'),
        head: "The small blind uses the cutoff's hands",
        text: 'Only the big blind is left to act. But after the flop you will be out of position, which is a handicap. So you open fewer hands than the button: the hands you open in the cutoff. Raise to 3bb in total. Your half blind counts towards it.',
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
        base: 'King-nine suited',
        whatIf: [
          {
            label: 'King-eight suited',
            head: 'King-eight suited in the small blind',
            spot: at('SB', 'K8s'),
            text: "The button would open king-eight suited. The small blind uses the cutoff's hands, and in the cutoff the lowest suited king you open is king-nine. So this one folds.",
            play: 'Fold',
            expect: { by: 'open', play: 'fold' },
          },
        ],
      },
      {
        spot: at('MP', 'K9s', 5),
        head: 'A smaller table',
        text: 'Five players this time. There is no under-the-gun seat, so middle position acts first. Four players act after you, the same as in middle position at a table of six.',
        ask: {
          q: 'Do you raise or fold king-nine suited?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'raise', label: RAISE, why: 'Acting first does not change the seat. You are still in middle position.' },
          ],
          correct: 'fold',
          why: "In middle position you open king-ten suited or better, at any table size. The seat's name tells you how many players are left to act, and that is what counts.",
        },
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
        callout: {
          kind: 'tip',
          title: 'the whole lesson',
          text: "Raise or fold, never just call. Always 3bb. The later your seat, the more hands you open. Offsuit has to be stronger than suited. The small blind uses the cutoff's hands. Remember the lowest hand for each seat.",
        },
      },
    ],
  },
  {
    id: 'open-chart',
    chapter: 'open',
    title: 'Reading the chart',
    blurb: 'One square for every hand, one lowest hand per row.',
    practice: { route: 'open-edges', label: 'Lowest hand' },
    steps: [
      {
        spot: at('BTN', 'K7s'),
        head: 'Too much for a list',
        text: 'There are 169 different starting hands, and five seats to open them from. Nobody learns that as a list. You learn it as a picture: the chart. First, one hand from memory.',
        ask: {
          q: 'On the button, do you raise or fold king-seven suited?',
          options: [
            { id: 'fold', label: 'Fold', why: 'On the button only the two blinds are left to act, so this is where you open the most hands.' },
            { id: 'raise', label: RAISE },
          ],
          correct: 'raise',
          why: 'Suited kings: KJ, KT, K9 for the first three seats, then a jump to K7 on the button. King-seven suited is the lowest one you open here.',
        },
        after: raised('BTN', 'K7s'),
        play: RAISE,
        expect: { by: 'open', play: 'raise' },
      },
      {
        chart: { lit: ['22+'] },
        head: 'One square for every hand',
        text: 'This is the chart. Each of the 169 starting hands has a square, named by its two cards with the higher card first. T is a ten. Lit: the pocket pairs, down the diagonal from AA to 22.',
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
          why: 'K9s is a king and a nine of the same suit. The same two cards in different suits are K9o, in the grey line below the diagonal.',
        },
      },
      {
        chart: { lit: ['K2s+'], also: ['K2o+'] },
        head: 'A row is one kind of hand',
        text: 'A line of squares like these is a **row**. Lit: the suited kings, a row that runs across the chart. In grey: the offsuit kings, a row that runs down it. The pairs on the diagonal are a row too.',
      },
      {
        chart: { lit: ['K9s+'], also: ['K2s+'], focus: 'K9s' },
        head: 'One lowest hand per row',
        text: 'Lit: the suited kings you open in the cutoff. King-nine suited, ringed, is the lowest hand. A row never has a gap in it, so the lowest hand tells you the whole row.',
      },
      {
        table: false,
        head: 'The short way to write it',
        text: 'King-nine suited and every stronger suited king is written **K9s+**. The plus means: this hand and every stronger one in its row. With no plus, it is that one hand only.',
        ask: {
          q: 'On the button you open K7s+. Which of these do you fold?',
          options: [
            { id: 'k8', label: 'K8 suited', why: 'K8 suited is stronger than K7 suited, so K7s+ includes it.' },
            { id: 'k6', label: 'K6 suited' },
            { id: 'kq', label: 'KQ suited', why: 'KQ suited is the strongest suited king, so K7s+ includes it.' },
          ],
          correct: 'k6',
          why: 'K7s+ is K7s, K8s, K9s, KTs, KJs and KQs. King-six suited is one below the lowest, so it folds.',
        },
        rows: [['K9s+', 'K9 suited or better'], ['AJo+', 'AJ offsuit or better'], ['66+', 'Sixes or better'], ['JTs', 'JT suited only']],
      },
      {
        chart: { lit: range('UTG') },
        head: 'A whole seat on one chart',
        text: 'All the hands you open from a seat are your **range** for it. This is your range under the gun: about 1 hand in 10.',
        ask: {
          q: 'Which is the lowest suited ace in it?',
          options: [
            { id: 'aj', label: 'AJ suited', why: 'Look one square further along the top row: ATs is lit too.' },
            { id: 'at', label: 'AT suited' },
            { id: 'a9', label: 'A9 suited', why: 'A9s is not lit. It is one below the lowest.' },
          ],
          correct: 'at',
          why: 'In the top row AKs, AQs, AJs and ATs are lit, so the lowest is AT suited. Written short: ATs+.',
        },
        rows: [['Pairs', '66+'], ['Suited aces', 'ATs+'], ['Offsuit aces', 'AJo+'], ['Suited kings', 'KJs+'], ['Single hands', 'KQo, JTs']],
      },
      {
        chart: { lit: MP_ADDS, also: range('UTG') },
        head: 'Each seat adds a few hands',
        text: `A later seat opens every hand the seat before it opens, and adds some. In grey: under the gun. Lit: the ${MP_ADDS.length} hands middle position adds. So you only learn what gets added.`,
      },
      {
        chart: { lit: ['JTs-54s'], also: range('BTN') },
        head: 'A pattern worth knowing',
        text: 'In grey: your range on the button, about 1 hand in 3. Lit: suited cards one rank apart. You open them lower seat by seat: down to JT under the gun, T9 in middle position, 76 in the cutoff, 54 on the button.',
      },
      {
        chart: { lit: range('CO') },
        head: 'Your turn',
        text: 'Your range in the cutoff, and in the small blind: about 1 hand in 5. Find the offsuit kings, the row that runs down from KK.',
        ask: {
          q: 'Which is the lowest offsuit king in it?',
          options: [
            { id: 'kq', label: 'KQ offsuit', why: 'Look further down the row: more than one offsuit king is lit.' },
            { id: 'kt', label: 'KT offsuit' },
            { id: 'k9', label: 'K9 offsuit', why: 'K9o is not lit. It is one below the lowest.' },
          ],
          correct: 'kt',
          why: 'KQo, KJo and KTo are lit, so the lowest is KT offsuit. Written short: KTo+.',
        },
        callout: {
          kind: 'tip',
          title: 'the whole lesson',
          text: 'Pairs on the diagonal, suited hands above it, offsuit hands below. One lowest hand per row. K9s+ means K9 suited and every stronger suited king.',
        },
      },
    ],
  },
];
