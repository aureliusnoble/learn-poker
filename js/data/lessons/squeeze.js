// Walkthroughs for the chapter "A raise and a caller". See js/walkthrough.js for what a step may carry.
// Ranges shown in rows and charts are read from the chapter's data, so a lesson
// cannot drift from the cheat sheet or the drills.
import { VALUE_ROWS, OVER_CALL, OVER_CALL_OR_3BET, OVER_CALL_ROWS, MIN_RAISE } from '../squeeze.js';

const raise = (seat, to = 3) => [seat, 'raise', to];
const call = (seat) => [seat, 'call'];
const DRILL = 'Squeeze, over-call or fold';

// The answers to "what do you do?", worded as the drill's buttons are.
const plays = (toCall, why = {}) => [
  { id: 'fold', label: 'Fold', why: why.fold },
  { id: 'call', label: `Call ${toCall}bb`, why: why.call },
  { id: '3bet', label: 'Squeeze', why: why.squeeze },
];

// "QQ, AKo against UTG; ..." for the hands just outside each squeezing range.
const optionalList = VALUE_ROWS.map((r) => `${r.optional} against ${r.seats.join(' or ')}`).join('; ');

export default [
  {
    id: 'sq-squeeze',
    chapter: 'squeeze',
    title: 'Squeezing',
    blurb: 'What a squeeze is, which hands to do it with, and how big to make it.',
    practice: { route: 'sq-drill', label: DRILL, params: { filter: 'squeeze' } },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'AQs' }, action: [raise('BTN'), call('SB')] },
        focus: ['BTN', 'SB'],
        head: 'A raise, then a call',
        text: 'The button raises to 3bb and the small blind calls. You are in the big blind with ace-queen suited, and you have three plays.',
        rows: [
          ['Fold', 'Give up the hand'],
          ['Over-call', 'Call behind the caller'],
          ['Squeeze', 'Re-raise them both'],
        ],
      },
      {
        head: 'Your play',
        ask: {
          q: 'The button has raised and the small blind has called. What do you do with ace-queen suited?',
          options: plays(2, {
            fold: 'Ace-queen suited is far too strong to fold to a button raise.',
            call: 'A call wins less. This hand is strong enough to raise.',
          }),
          correct: '3bet',
          why: 'A squeeze is a 3-bet with a caller in the middle. Without the caller you would 3-bet this hand against a button raise, and the caller does not change that. Someone who only calls usually has a middling hand.',
        },
        after: { players: 6, hero: { seat: 'BB', hand: 'AQs' }, action: [raise('BTN'), call('SB'), raise('BB', 12)] },
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'AQs' }, action: [raise('BTN'), call('SB'), raise('BB', 12)] },
        head: 'Two ways to win',
        text: 'A squeeze wins in two ways. Both players fold, and you take the pot without seeing a flop. Or one of them calls, and you play a big pot with a strong hand.',
        callout: { kind: 'watch', text: 'Squeeze with strong hands only. At small stakes players call re-raises too often for a bluff to work.' },
      },
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'KK' }, action: [raise('UTG'), call('MP')] },
        head: 'How big',
        text: 'A new hand. A squeeze is your 3-bet plus 3bb for every caller. The 3-bet is 3.5 times their raise in position, 3 times out of position. Here: 3 times 3bb is 9bb, plus 3bb for the caller.',
        play: 'Squeeze to 12bb',
        expect: { by: 'squeeze', play: '3bet' },
        base: 'Big blind, one caller',
        whatIf: [
          {
            label: 'You are on the button',
            head: 'In position',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'KK' }, action: [raise('UTG'), call('MP')] },
            text: 'On the button you act after UTG on every later round: you are in position. The 3-bet is 3.5 times 3bb: 10.5bb. Add 3bb for the caller.',
            play: 'Squeeze to 13.5bb',
            expect: { by: 'squeeze', play: '3bet' },
          },
          {
            label: 'A second caller',
            head: 'Two callers',
            spot: { players: 6, hero: { seat: 'BB', hand: 'KK' }, action: [raise('UTG'), call('MP'), call('CO')] },
            text: 'The cutoff calls as well. Each caller adds 3bb. Out of position the 3-bet is still 9bb, and two callers add 6bb.',
            play: 'Squeeze to 15bb',
            expect: { by: 'squeeze', play: '3bet' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'KK' }, action: [raise('UTG'), call('MP'), call('CO')] },
        head: 'Size this one',
        ask: {
          q: 'UTG raises to 3bb. MP and the cutoff both call. You squeeze with kings on the button. How big?',
          options: [
            { id: '10.5', label: '10.5bb', why: 'That is the 3-bet with nothing added for the two callers.' },
            { id: '13.5', label: '13.5bb', why: 'That adds 3bb for one caller. There are two.' },
            { id: '15', label: '15bb', why: 'That starts from 3 times their raise, the size out of position. On the button you are in position.' },
            { id: '16.5', label: '16.5bb' },
          ],
          correct: '16.5',
          why: 'In position the 3-bet is 3.5 times 3bb: 10.5bb. Two callers add 6bb. That makes 16.5bb.',
        },
        after: { players: 6, hero: { seat: 'BTN', hand: 'KK' }, action: [raise('UTG'), call('MP'), call('CO'), raise('BTN', 16.5)] },
      },
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'KK' }, action: [raise('CO', MIN_RAISE.size), call('BTN')] },
        head: 'A very small raise',
        ask: {
          q: 'This time the cutoff raises to only 2bb, and the button calls. You squeeze with kings from the big blind. How big?',
          options: [
            { id: '9', label: '9bb', why: 'That is 3 times their 2bb raise, plus 3bb. Against a raise this small, do not start from their size.' },
            { id: '12', label: '12bb' },
            { id: '13.5', label: '13.5bb', why: 'That starts from 3.5 times, the size in position. From the big blind you are out of position.' },
          ],
          correct: '12',
          why: 'A raise to 2bb is a **min-raise**: the smallest allowed. Size your squeeze as if it had been 3bb: 9bb, plus 3bb for the caller. The bigger squeeze makes them fold more often, and wins more when they call.',
        },
        play: 'Squeeze to 12bb',
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'JJ' }, action: [raise('UTG'), call('BTN')] },
        head: 'Who raised decides',
        ask: {
          q: 'UTG raises to 3bb and the button calls. You have jacks in the big blind. What do you do?',
          options: plays(2, {
            fold: 'Jacks are too strong to fold to one raise.',
            squeeze: 'UTG raises only strong hands, and jacks are not far enough ahead of them.',
          }),
          correct: 'call',
          why: 'UTG is the first seat, and a raise from there means a strong hand. Jacks are not strong enough to squeeze it. They are too strong to fold, so you over-call.',
        },
        play: 'Over-call 2bb',
        expect: { by: 'squeeze', play: 'call' },
        base: 'UTG raised',
        whatIf: [
          {
            label: 'The cutoff raised',
            head: 'A later raiser',
            spot: { players: 6, hero: { seat: 'BB', hand: 'JJ' }, action: [raise('CO'), call('BTN')] },
            text: 'The cutoff raises many more hands than UTG, so more of your hands are ahead. Against a cutoff raise, jacks squeeze. Out of position: 9bb, plus 3bb for the caller.',
            play: 'Squeeze to 12bb',
            expect: { by: 'squeeze', play: '3bet' },
          },
        ],
      },
      {
        table: false,
        head: 'Three squeezing ranges',
        text: 'The earlier the seat a raise comes from, the stronger the hand behind it, and the fewer hands you squeeze. These always squeeze.',
        rows: VALUE_ROWS.map((r) => [r.label, r.hands]),
        callout: { kind: 'term', title: 'Optional hands', text: `The hands just outside each range: ${optionalList}. Sometimes they squeeze. The next step says when.` },
      },
      {
        spot: {
          players: 6,
          hero: { seat: 'BTN', hand: 'QQ' },
          reads: { UTG: 'lag', MP: 'passive' },
          notes: { UTG: 'Raises a lot of hands', MP: 'Calls with weak hands' },
          action: [raise('UTG'), call('MP')],
        },
        head: 'The optional hands',
        text: 'Queens are optional against UTG. Squeeze an optional hand only when the raiser plays a lot of hands and the caller calls with weak ones. That is this table.',
        play: 'Squeeze to 13.5bb',
        expect: { by: 'squeeze', play: '3bet' },
        base: 'Loose raiser, weak caller',
        whatIf: [
          {
            label: 'A tight raiser',
            head: 'A tight raiser',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, reads: { UTG: 'nit' }, action: [raise('UTG'), call('MP')] },
            text: 'A tight player who raises from the first seat has a strong hand. Leave the optional squeeze out. Queens are still too strong to fold, so over-call.',
            play: 'Over-call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
          {
            label: 'A weak-tight caller',
            head: 'A caller who may be strong',
            spot: {
              players: 6,
              hero: { seat: 'BTN', hand: 'QQ' },
              reads: { UTG: 'lag', MP: 'weaktight' },
              notes: { UTG: 'Raises a lot of hands', MP: 'Just calls with big hands too' },
              action: [raise('UTG'), call('MP')],
            },
            text: 'Most callers have a middling hand. A weak-tight player is the exception: they sometimes just call with jacks or better, or with ace-queen. Leave the optional squeeze out and over-call.',
            play: 'Over-call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AQs' }, action: [raise('UTG'), call('CO')] },
        head: 'Your turn',
        ask: {
          q: 'UTG raises to 3bb and the cutoff calls. You have ace-queen suited on the button. What do you do?',
          options: plays(3, {
            fold: 'Ace-queen suited is too strong to fold to one raise and a call.',
            squeeze: 'You squeezed this hand against a button raise. Against UTG the squeezing range is much smaller.',
          }),
          correct: 'call',
          why: `Who raised decides. Against a button raise, ace-queen suited squeezes. Against UTG the squeezing range is only ${VALUE_ROWS[0].hands}, so you over-call. The next lesson is about over-calls.`,
        },
        expect: { by: 'squeeze', play: 'call' },
      },
    ],
  },
  {
    id: 'sq-overcall',
    chapter: 'squeeze',
    title: 'Over-calling',
    blurb: 'Which hands call behind a caller, which never do, and when to fold them anyway.',
    practice: { route: 'sq-drill', label: DRILL, params: { filter: 'overcall' } },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BB', hand: '76s' }, action: [raise('BTN'), call('SB')] },
        head: 'Too weak to squeeze',
        text: 'You are in the big blind with seven-six suited. The button raises to 3bb and the small blind calls.',
        ask: {
          q: 'What do you do?',
          options: plays(2, {
            fold: 'Look at the price. It costs 2bb more to see a flop, and nobody is left to act after you.',
            squeeze: 'Seven-six suited is far too weak to squeeze, and bluffs do not work at small stakes.',
          }),
          correct: 'call',
          why: 'Calling behind a caller is an **over-call**. It costs only 2bb more, you are last to act so nobody can re-raise, and the hand can make a straight or a flush.',
        },
        play: 'Over-call 2bb',
        expect: { by: 'squeeze', play: 'call' },
      },
      {
        chart: { lit: OVER_CALL, also: OVER_CALL_OR_3BET, focus: '76s' },
        head: 'The over-calling range',
        text: 'Few hands over-call. Each is a pair or suited: a hand that can make something big against several players.',
        rows: OVER_CALL_ROWS,
        callout: { kind: 'why', text: 'The list is shorter than for limping behind (chapter 5). Calling a raise costs about three times as much as a limp.' },
      },
      {
        chart: { lit: OVER_CALL_OR_3BET, also: OVER_CALL },
        head: 'Six stronger hands',
        text: 'Six hands sit between the two ranges. Squeeze them when the raiser\'s seat puts them in the squeezing range. When it does not, over-call, as you did with jacks in the last lesson.',
        rows: [['The six', OVER_CALL_OR_3BET.join(', ')]],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: '44' }, action: [raise('UTG'), call('MP')] },
        head: 'Where the pairs stop',
        ask: {
          q: 'UTG raises to 3bb and MP calls. You have a pair of fours on the button. What do you do?',
          options: plays(3, {
            call: 'The pairs that over-call stop at fives. Fours are one below.',
            squeeze: 'Against UTG you squeeze only kings or better and ace-king suited.',
          }),
          correct: 'fold',
          why: 'The pairs that over-call run from tens down to fives. Fold fours, threes and twos. Chapter 4 let a small pair call one raiser to try to hit a set. This chart is tighter.',
        },
        play: 'Fold',
        expect: { by: 'squeeze', play: 'fold' },
        base: 'Fours',
        whatIf: [
          {
            label: 'You hold fives',
            head: 'The smallest pair that calls',
            spot: { players: 6, hero: { seat: 'BTN', hand: '55' }, action: [raise('UTG'), call('MP')] },
            text: 'Fives are on the chart, at the very bottom. Call in position and hope to flop a set.',
            play: 'Over-call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'KQo' }, action: [raise('MP'), call('CO')] },
        head: 'No offsuit hands',
        text: 'King-queen offsuit looks strong. It is not in the squeezing range against MP, and it cannot over-call.',
        callout: { kind: 'rule', text: 'Offsuit hands do not over-call: they rarely make flushes and play badly against several players. The only exceptions are ace-king and ace-queen offsuit.' },
        play: 'Fold',
        expect: { by: 'squeeze', play: 'fold' },
        base: 'King-queen offsuit',
        whatIf: [
          {
            label: 'Ace-queen offsuit',
            head: 'One of the two exceptions',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, action: [raise('MP'), call('CO')] },
            text: `Ace-queen offsuit is not in the squeezing range against MP (${VALUE_ROWS[1].hands}), but it is too strong to fold. It is one of the two offsuit hands that over-call.`,
            play: 'Over-call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: '98s' }, reads: { BB: 'aggro3b' }, notes: { BB: 'Re-raises a lot, bluffs included' }, action: [raise('UTG'), call('MP')] },
        focus: ['BB'],
        head: 'Look behind you',
        text: 'Nine-eight suited is on the chart. But this time the big blind is a player who re-raises a lot, and they act after you.',
        ask: {
          q: 'UTG raises and MP calls. What do you do with nine-eight suited?',
          options: plays(3, {
            call: 'Think about what the big blind does next. They re-raise, and you have to fold: 3bb lost.',
            squeeze: 'Nine-eight suited is far too weak to squeeze.',
          }),
          correct: 'fold',
          why: 'If you call, the big blind sees a raise and two callers: a big pot to steal. They squeeze, you have to fold, and your 3bb is gone. With a player who 3-bets a lot still to act, fold the over-calls.',
        },
        play: 'Fold',
        expect: { by: 'squeeze', play: 'fold' },
        base: 'A 3-bettor behind',
        whatIf: [
          {
            label: 'Passive blinds',
            head: 'Nobody to fear',
            spot: {
              players: 6,
              hero: { seat: 'BTN', hand: '98s' },
              reads: { SB: 'passive', BB: 'passive' },
              notes: { SB: 'Calls, rarely raises', BB: 'Calls, rarely raises' },
              action: [raise('UTG'), call('MP')],
            },
            text: 'Passive players call. They rarely re-raise. Nobody will squeeze you out, and more callers mean a bigger pot when you hit.',
            play: 'Over-call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
          {
            label: 'You hold jacks',
            head: 'A hand that can call a squeeze',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'JJ' }, reads: { BB: 'aggro3b' }, notes: { BB: 'Re-raises a lot, bluffs included' }, action: [raise('UTG'), call('MP')] },
            text: 'You fold an over-call here because you could not carry on against the 3-bet. With jacks or ace-queen suited you can, so they still over-call. Chapter 4 has the same rule. A fold is accepted too.',
            play: 'Over-call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
        ],
      },
      {
        spot: {
          players: 4,
          hero: { seat: 'SB', hand: 'TT' },
          reads: { CO: 'rec' },
          notes: { CO: 'Min-raises with weak hands' },
          action: [raise('CO', MIN_RAISE.size), call('BTN')],
        },
        head: 'When calling is worse',
        text: 'By the chart, tens over-call a cutoff raise. But the more players still to act after you, the fewer hands you over-call. Here the big blind can call cheaply behind you, you would act first after the flop, and the raiser is weak. The book squeezes.',
        play: 'Squeeze to 12bb',
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AJo' }, action: [raise('UTG'), call('MP')] },
        head: 'Your turn',
        ask: {
          q: 'UTG raises to 3bb and MP calls. You have ace-jack offsuit on the button. What do you do?',
          options: plays(3, {
            call: 'Offsuit hands do not over-call. The only exceptions are ace-king and ace-queen offsuit.',
            squeeze: 'Against UTG you squeeze only kings or better and ace-king suited. Ace-jack offsuit is well short of that.',
          }),
          correct: 'fold',
          why: 'Ace-jack offsuit is not in the squeezing range against UTG, and offsuit hands do not over-call. Only ace-king and ace-queen offsuit are strong enough to. So fold.',
        },
        expect: { by: 'squeeze', play: 'fold' },
      },
    ],
  },
];
