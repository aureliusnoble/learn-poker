// Walkthroughs for the chapter "A raise and a caller". See js/walkthrough.js for what a step may carry.
//
// Three lessons, each followed on the chapter's path by its own set of the drill
// "Squeeze, over-call or fold":
//   sq-squeeze   what a squeeze is and which hands make one   -> the set 'hands' (no sizes)
//   sq-size      how big                                       -> the set 'squeeze' (hand, then size)
//   sq-overcall  calling behind a caller                       -> the set 'overcall'
// Ranges shown in rows and charts are read from the chapter's data, so a lesson
// cannot drift from the cheat sheet or the drills. A step holds one idea, and
// a rule is asked before it is told.
import { VALUE_ROWS, OVER_CALL, OVER_CALL_OR_3BET, OVER_CALL_ROWS, MIN_RAISE, OFFSUIT_OVER_CALLS } from '../squeeze.js';
import { LADDER_CARD, POSITION_RULE } from '../cards.js';

const raise = (seat, to = 3) => [seat, 'raise', to];
const call = (seat) => [seat, 'call'];
const at = (seat, hand, action, more = {}) => ({ players: 6, hero: { seat, hand }, action, ...more });
const DRILL = 'Squeeze, over-call or fold';

// The answers to "what do you do?", worded as the drill's buttons are.
const plays = (toCall, why = {}) => [
  { id: 'fold', label: 'Fold', why: why.fold },
  { id: 'call', label: `Call ${toCall}bb`, why: why.call },
  { id: '3bet', label: 'Squeeze', why: why.squeeze },
];
const sizes = (list, why) => list.map((n) => ({ id: String(n), label: `${n}bb`, why: why[n] }));

const MANY_WEAK = { reads: { UTG: 'lag', MP: 'passive' }, notes: { UTG: 'Opens many hands', MP: 'Calls a lot' } };
const FEW = { reads: { UTG: 'nit' }, notes: { UTG: 'Opens few hands' } };
const STRONG_CALLER = { reads: { UTG: 'lag', MP: 'weaktight' }, notes: { UTG: 'Opens many hands', MP: 'Opens few hands: just calls with big hands too' } };
const THREE_BETTOR = { reads: { BB: 'aggro3b' }, notes: { BB: 'Raises a lot: 3-bets often, bluffs included' } };
const QUIET_BLINDS = { reads: { SB: 'passive', BB: 'passive' }, notes: { SB: 'Calls a lot: rarely raises', BB: 'Calls a lot: rarely raises' } };
const MIN_RAISER = { players: 4, reads: { CO: 'rec' }, notes: { CO: 'Calls a lot: min-raises with weak hands' } };

export default [
  {
    id: 'sq-squeeze',
    chapter: 'squeeze',
    title: 'Squeezing',
    blurb: 'What a squeeze is, and which hands to do it with.',
    practice: { route: 'sq-drill', label: DRILL, params: { filter: 'hands' } },
    steps: [
      {
        spot: at('BB', 'AQs', [raise('BTN'), call('SB')]),
        focus: ['BTN', 'SB'],
        head: 'The same hands as your 3-bet',
        text: 'The button raises to 3bb and the small blind calls. Same as chapter 3: the hands that 3-bet a raiser re-raise here too. The caller changes only the names of your plays.',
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
          why: 'Without the caller you would 3-bet this hand against a button raise, and the caller does not change that.',
        },
        after: at('BB', 'AQs', [raise('BTN'), call('SB'), raise('BB', 13.5)]),
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        spot: at('BB', 'AQs', [raise('BTN'), call('SB'), raise('BB', 13.5)]),
        head: 'A 3-bet with a caller in the middle',
        text: 'That re-raise is a **squeeze**. A player who only calls a raise usually has a middling hand: with a big one they would have re-raised.',
      },
      {
        head: 'Two ways to win',
        text: 'Both players fold, and you take the pot without seeing a flop. Or one of them calls, and you play a big pot with a strong hand.',
        callout: { kind: 'watch', text: 'Squeeze with strong hands only. At small stakes players call re-raises too often for a bluff to work.' },
      },
      {
        spot: at('BB', 'JJ', [raise('UTG'), call('BTN')]),
        head: 'Who raised decides',
        text: 'You know the ladder from chapter 3: the lowest pair that 3-bets depends on who raised.',
        ask: {
          q: 'UTG raises to 3bb and the button calls. You have jacks in the big blind. What do you do?',
          options: plays(2, {
            fold: 'Jacks are too strong to fold to one raise.',
            squeeze: 'UTG raises only strong hands, and jacks are not far enough ahead of them.',
          }),
          correct: 'call',
          why: 'Against UTG the ladder starts at kings, so jacks do not squeeze, and they are too strong to fold.',
        },
        play: 'Over-call 2bb',
        expect: { by: 'squeeze', play: 'call' },
      },
      {
        spot: at('BB', 'JJ', [raise('CO'), call('BTN')]),
        head: 'A later raiser',
        ask: {
          q: 'Now the cutoff raises to 3bb and the button calls. You have jacks again. What do you do?',
          options: plays(2, {
            fold: 'Jacks are too strong to fold to one raise.',
            call: 'A call wins less. Against a cutoff raise, jacks are strong enough to raise.',
          }),
          correct: '3bet',
          why: 'The cutoff raises many more hands than UTG, and against the cutoff the ladder starts at jacks.',
        },
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        table: false,
        head: LADDER_CARD.title,
        text: `A squeeze climbs the same ladder as a 3-bet. ${LADDER_CARD.text}`,
        rows: LADDER_CARD.rows,
      },
      {
        table: false,
        head: 'The hands that always squeeze',
        text: 'With the unpaired hands added, that makes three ranges. The earlier the raiser, the fewer hands squeeze.',
        rows: VALUE_ROWS.map((r) => [r.label, r.hands]),
      },
      {
        spot: at('BTN', 'QQ', [raise('MP'), call('CO')]),
        head: 'Try the middle rung',
        ask: {
          q: 'MP raises to 3bb and the cutoff calls. You have queens on the button. What do you do?',
          options: plays(3, {
            fold: 'Queens are far too strong to fold to one raise and a call.',
            call: 'A call wins less. Against an MP raise, queens are strong enough to raise.',
          }),
          correct: '3bet',
          why: 'Against MP the ladder starts at queens, so queens always squeeze.',
        },
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        table: false,
        head: 'The optional squeezes',
        text: 'The hands just outside each range are **optional squeezes**. Against a cutoff or button raise the list is shorter than chapter 3\'s optional 3-bets. The next two hands show when they squeeze.',
        rows: VALUE_ROWS.map((r) => [r.label, r.optional]),
      },
      {
        spot: at('BTN', 'QQ', [raise('UTG'), call('MP')], MANY_WEAK),
        head: 'An optional squeeze',
        ask: {
          q: 'Queens are an optional squeeze against UTG. This UTG opens many hands, and MP calls a lot. What do you do?',
          options: plays(3, {
            fold: 'Queens are far too strong to fold to one raise and a call.',
            call: 'Against these two players queens are far enough ahead to raise.',
          }),
          correct: '3bet',
          why: 'The raiser opens many hands and the caller calls a lot, so queens are well ahead of both: squeeze.',
        },
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        spot: at('BTN', 'QQ', [raise('UTG'), call('MP')], FEW),
        head: 'The same hand, another raiser',
        ask: {
          q: 'Queens again. But this UTG opens few hands. What do you do?',
          options: plays(3, {
            fold: 'Queens are still too strong to fold to one raise.',
            squeeze: 'A player who opens few hands and raises from the first seat has a strong hand.',
          }),
          correct: 'call',
          why: 'Against a raiser who opens few hands, leave the optional squeeze out: queens over-call.',
        },
        play: 'Over-call 3bb',
        expect: { by: 'squeeze', play: 'call' },
      },
      {
        spot: at('BTN', 'QQ', [raise('UTG'), call('MP')], STRONG_CALLER),
        focus: ['MP'],
        head: 'A caller who may be strong',
        text: 'Most callers have a middling hand. A player who opens few hands is the exception: they sometimes just call with jacks or better, or with ace-queen. Over-call.',
        callout: { kind: 'rule', title: 'Optional squeezes', text: 'Squeeze them only when the raiser opens many hands and the caller calls a lot.' },
        play: 'Over-call 3bb',
        expect: { by: 'squeeze', play: 'call' },
      },
      {
        table: false,
        head: 'Squeezing, in short',
        text: 'Same: you squeeze the hands you 3-bet.',
        rows: [
          ['A squeeze', 'A 3-bet after a raise and a call'],
          ['Which hands', `${LADDER_CARD.title}: who raised decides`],
          ['Optional squeezes', 'Only when the raiser opens many hands and the caller calls a lot'],
          ['As a bluff', 'Never at small stakes'],
        ],
      },
      {
        spot: at('BTN', 'AQs', [raise('UTG'), call('CO')]),
        head: 'Your turn',
        ask: {
          q: 'UTG raises to 3bb and the cutoff calls. You have ace-queen suited on the button. What do you do?',
          options: plays(3, {
            fold: 'Ace-queen suited is too strong to fold to one raise and a call.',
            squeeze: 'You squeezed this hand against a button raise. Against UTG the squeezing range is much smaller.',
          }),
          correct: 'call',
          why: `Against UTG the squeezing range is only ${VALUE_ROWS[0].hands}, so ace-queen suited over-calls.`,
        },
        expect: { by: 'squeeze', play: 'call' },
      },
    ],
  },
  {
    id: 'sq-size',
    chapter: 'squeeze',
    title: 'How big is a squeeze',
    blurb: 'Your 3-bet, plus 3bb for each caller.',
    practice: { route: 'sq-drill', label: DRILL, params: { filter: 'squeeze' } },
    steps: [
      {
        spot: at('BB', 'KK', [raise('UTG'), call('MP')]),
        head: 'Start from your 3-bet',
        text: 'Kings squeeze against anyone. Plus: a squeeze is your 3-bet from chapter 3, plus 3bb for each caller. First, the 3-bet.',
        callout: { kind: 'rule', title: POSITION_RULE.slice(0, -1), text: 'In position, 3 × their raise. Out of position, 3.5 ×.' },
      },
      {
        head: 'Add for the caller',
        text: 'From the big blind you are out of position, so a plain 3-bet of UTG\'s 3bb raise is 10.5bb. But MP has called: there is more in the pot, and one more player to move.',
        ask: {
          q: 'UTG raises to 3bb and MP calls. How big is your squeeze from the big blind?',
          options: sizes([10.5, 11.5, 13.5], {
            10.5: 'That is the 3-bet with nothing added for the caller.',
            11.5: 'That adds 1bb, the rule for a limper. A caller of a raise adds 3bb.',
          }),
          correct: '13.5',
          why: 'Add 3bb for the caller: 10.5 + 3 = 13.5bb.',
        },
        after: at('BB', 'KK', [raise('UTG'), call('MP'), raise('BB', 13.5)]),
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        spot: at('BB', 'KK', [raise('UTG'), call('MP'), raise('BB', 13.5)]),
        head: 'One rule for every squeeze',
        text: 'Work out the 3-bet first, then count the callers.',
        callout: { kind: 'rule', title: 'The squeeze size', text: 'Your 3-bet, plus 3bb for each caller. It is 3bb whatever the size of the raise.' },
      },
      {
        spot: at('BTN', 'KK', [raise('UTG'), call('MP')]),
        head: 'In position',
        ask: {
          q: 'Now you are on the button. UTG raises to 3bb and MP calls. How big is your squeeze?',
          options: sizes([12, 13.5, 15], {
            13.5: 'That starts from 3.5 times their raise, the size out of position. On the button you are in position.',
            15: 'That adds 3bb twice. There is only one caller.',
          }),
          correct: '12',
          why: 'In position the 3-bet is 3 × 3bb = 9bb, plus 3bb for the caller: 12bb.',
        },
        after: at('BTN', 'KK', [raise('UTG'), call('MP'), raise('BTN', 12)]),
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        spot: at('BB', 'KK', [raise('UTG'), call('MP'), call('CO')]),
        head: 'Two callers',
        ask: {
          q: 'UTG raises to 3bb. MP and the cutoff both call. You are in the big blind. How big is your squeeze?',
          options: sizes([13.5, 15, 16.5], {
            13.5: 'That adds 3bb for one caller. There are two.',
            15: 'That starts from 3 times, the size in position. From the big blind you are out of position.',
          }),
          correct: '16.5',
          why: 'Out of position the 3-bet is 10.5bb, and two callers add 6bb: 16.5bb.',
        },
        after: at('BB', 'KK', [raise('UTG'), call('MP'), call('CO'), raise('BB', 16.5)]),
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        spot: at('BB', 'KK', [raise('CO', MIN_RAISE.size), call('BTN')]),
        head: 'A very small raise',
        text: `A raise to ${MIN_RAISE.size}bb is a **min-raise**: the smallest allowed.`,
        ask: {
          q: `The cutoff raises to only ${MIN_RAISE.size}bb, and the button calls. You squeeze with kings from the big blind. How big?`,
          options: sizes([10, 12, 13.5], {
            10: 'That is 3.5 times their 2bb raise, plus 3bb. Against a raise this small, do not start from their size.',
            12: 'That starts from 3 times, the size in position. From the big blind you are out of position.',
          }),
          correct: '13.5',
          why: `Against a min-raise, size your squeeze as if it had been ${MIN_RAISE.sizeAs}bb: 10.5bb, plus 3bb for the caller.`,
        },
        play: 'Squeeze to 13.5bb',
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        head: 'Why not start from 2bb',
        text: 'The bigger squeeze makes them fold more often, and wins more when they call.',
        callout: { kind: 'rule', text: `A raise to ${MIN_RAISE.size}bb: size the squeeze as if they had raised to ${MIN_RAISE.sizeAs}bb.` },
      },
      {
        table: false,
        head: 'The size, in short',
        text: 'Plus: your 3-bet, plus 3bb for each caller.',
        rows: [
          ['In position', '3 × their raise, + 3bb for each caller'],
          ['Out of position', '3.5 × their raise, + 3bb for each caller'],
          [`A min-raise (${MIN_RAISE.size}bb)`, `Size it as if they had raised to ${MIN_RAISE.sizeAs}bb`],
        ],
      },
      {
        spot: at('BTN', 'KK', [raise('UTG'), call('MP'), call('CO')]),
        head: 'Your turn',
        ask: {
          q: 'UTG raises to 3bb. MP and the cutoff both call. You squeeze with kings on the button. How big?',
          options: sizes([9, 12, 15, 16.5], {
            9: 'That is the 3-bet with nothing added for the two callers.',
            12: 'That adds 3bb for one caller. There are two.',
            16.5: 'That starts from 3.5 times their raise, the size out of position. On the button you are in position.',
          }),
          correct: '15',
          why: 'In position the 3-bet is 3 × 3bb = 9bb, and two callers add 6bb: 15bb.',
        },
        after: at('BTN', 'KK', [raise('UTG'), call('MP'), call('CO'), raise('BTN', 15)]),
        expect: { by: 'squeeze', play: '3bet' },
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
        spot: at('BB', '76s', [raise('BTN'), call('SB')]),
        head: 'Instead of the calling charts',
        text: 'Chapter 4 has a calling chart for each raiser. Instead, with a caller in front, one list serves against every raiser. It is not the same hands: this lesson shows which.',
      },
      {
        spot: at('BB', '76s', [raise('BTN'), call('SB')]),
        head: 'Too weak to squeeze',
        text: 'You are in the big blind with seven-six suited. The button raises to 3bb and the small blind calls.',
        ask: {
          q: 'What do you do?',
          options: plays(2, {
            fold: 'Look at the price. It costs 2bb more to see a flop, and nobody is left to act after you.',
            squeeze: 'Seven-six suited is far too weak to squeeze, and bluffs do not work at small stakes.',
          }),
          correct: 'call',
          why: 'It costs only 2bb more, nobody is left to re-raise, and the hand can make a straight or a flush.',
        },
        play: 'Over-call 2bb',
        expect: { by: 'squeeze', play: 'call' },
      },
      {
        head: 'Three reasons to call',
        text: 'The price was low, you were last to act, and your hand can make something big. An over-call wants all three.',
        callout: { kind: 'term', title: 'Over-call', text: 'Calling a raise after another player has called it.' },
      },
      {
        chart: { lit: OVER_CALL, also: OVER_CALL_OR_3BET, focus: '76s' },
        head: 'The over-calling range',
        text: 'Few hands over-call. Each is a pair or suited: a hand that can make something big against several players.',
        rows: OVER_CALL_ROWS,
      },
      {
        spot: at('BTN', '44', [raise('UTG'), call('MP')]),
        head: 'Where the pairs stop',
        text: 'Calling a raise costs about three times as much as a limp. So the pairs stop higher than for limping behind: at fives, not twos.',
        ask: {
          q: 'UTG raises to 3bb and MP calls. You have a pair of fours on the button. What do you do?',
          options: plays(3, {
            call: 'With a caller in front the chart stops at fives. The fours that call in chapter 4 are the book\'s own exception.',
            squeeze: 'Against UTG you squeeze only kings or better and ace-king suited.',
          }),
          correct: 'fold',
          why: 'The pairs that over-call run from tens down to fives: fold fours, threes and twos.',
        },
        play: 'Fold',
        expect: { by: 'squeeze', play: 'fold' },
        base: 'Fours',
        whatIf: [
          {
            label: 'You hold fives',
            head: 'The smallest pair that calls',
            spot: at('BTN', '55', [raise('UTG'), call('MP')]),
            text: 'Fives are on the chart, at the very bottom. Call in position and hope to flop a set.',
            play: 'Over-call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
        ],
      },
      {
        spot: at('BTN', 'KQo', [raise('MP'), call('CO')]),
        head: 'A hand that looks strong',
        ask: {
          q: 'MP raises to 3bb and the cutoff calls. You have king-queen offsuit on the button. What do you do?',
          options: plays(3, {
            call: 'King-queen offsuit rarely makes a flush, and it plays badly against several players.',
            squeeze: `Against MP you squeeze only ${VALUE_ROWS[1].hands}.`,
          }),
          correct: 'fold',
          why: 'King-queen offsuit is outside the squeezing range against MP, and offsuit hands do not over-call.',
        },
        play: 'Fold',
        expect: { by: 'squeeze', play: 'fold' },
      },
      {
        head: 'No offsuit hands',
        text: 'Offsuit hands rarely make flushes and play badly against several players. They squeeze or fold.',
        callout: { kind: 'rule', text: `Offsuit hands do not over-call. The only exceptions are ${OFFSUIT_OVER_CALLS.join(' and ')}.` },
        base: 'King-queen offsuit',
        whatIf: [
          {
            label: 'Ace-queen offsuit',
            head: 'One of the two exceptions',
            spot: at('BTN', 'AQo', [raise('MP'), call('CO')]),
            text: `Ace-queen offsuit is not in the squeezing range against MP (${VALUE_ROWS[1].hands}), but it is too strong to fold. It over-calls.`,
            play: 'Over-call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
        ],
      },
      {
        chart: { lit: OVER_CALL_OR_3BET, also: OVER_CALL },
        head: 'Six hands that squeeze or over-call',
        text: 'Six strong hands sit between the two ranges. Squeeze them when the raiser\'s seat puts them in the squeezing range. When it does not, over-call.',
        rows: [['Squeeze or over-call', OVER_CALL_OR_3BET.join(', ')]],
      },
      {
        spot: at('BTN', '98s', [raise('UTG'), call('MP')], THREE_BETTOR),
        focus: ['BB'],
        head: 'Look behind you',
        text: 'Nine-eight suited is on the chart. But the big blind 3-bets a lot, and they act after you.',
        ask: {
          q: 'UTG raises and MP calls. What do you do with nine-eight suited?',
          options: plays(3, {
            call: 'Think about what the big blind does next. They re-raise, and you have to fold: 3bb lost.',
            squeeze: 'Nine-eight suited is far too weak to squeeze.',
          }),
          correct: 'fold',
          why: 'If you call, the big blind sees a big pot to steal: they squeeze, you fold, and your 3bb is gone.',
        },
        play: 'Fold',
        expect: { by: 'squeeze', play: 'fold' },
      },
      {
        head: 'The player behind',
        text: 'Chapter 4 has the same rule for calling a raise.',
        callout: { kind: 'rule', text: 'With a player who 3-bets a lot still to act, fold the over-calls.' },
        base: 'A 3-bettor behind',
        whatIf: [
          {
            label: 'The blinds call a lot',
            head: 'Nobody to fear',
            spot: at('BTN', '98s', [raise('UTG'), call('MP')], QUIET_BLINDS),
            text: 'Players who call a lot rarely re-raise. Nobody will squeeze you out, and more callers mean a bigger pot when you hit.',
            play: 'Over-call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
          {
            label: 'You hold jacks',
            head: 'A hand that can call a squeeze',
            spot: at('BTN', 'JJ', [raise('UTG'), call('MP')], THREE_BETTOR),
            text: 'Jacks and ace-queen suited can carry on against a 3-bet, so they still over-call. A fold is accepted too.',
            play: 'Over-call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
        ],
      },
      {
        spot: at('SB', 'TT', [raise('CO', MIN_RAISE.size), call('BTN')], MIN_RAISER),
        head: 'When calling is worse',
        text: 'By the chart, tens over-call a cutoff raise. But the more players still to act after you, the fewer hands you over-call.',
        ask: {
          q: 'The cutoff min-raises and the button calls. The big blind is still to act. You have tens in the small blind. What does the book do?',
          options: plays(1.5, {
            fold: 'Tens are far too strong to fold to a min-raise.',
            call: 'That is the chart play. But the big blind can call cheaply behind you, and you would act first after the flop against three players.',
          }),
          correct: '3bet',
          why: 'This raiser min-raises weak hands, so the book squeezes: you win the pot now, or play it against one opponent.',
        },
        play: 'Squeeze to 13.5bb',
      },
      {
        table: false,
        head: 'Over-calling, in short',
        text: 'Instead of a calling chart for each raiser: one list, whoever raised.',
        rows: [
          ['Over-call', 'Pairs from tens to fives, and the suited hands on the chart'],
          ['Offsuit hands', `Squeeze or fold. Only ${OFFSUIT_OVER_CALLS.join(' and ')} over-call`],
          ['A player behind who 3-bets a lot', 'Fold the over-calls'],
        ],
      },
      {
        spot: at('BTN', 'AJo', [raise('UTG'), call('MP')]),
        head: 'Your turn',
        ask: {
          q: 'UTG raises to 3bb and MP calls. You have ace-jack offsuit on the button. What do you do?',
          options: plays(3, {
            call: `Offsuit hands do not over-call. The only exceptions are ${OFFSUIT_OVER_CALLS.join(' and ')}.`,
            squeeze: 'Against UTG you squeeze only kings or better and ace-king suited. Ace-jack offsuit is well short of that.',
          }),
          correct: 'fold',
          why: 'Ace-jack offsuit is not in the squeezing range against UTG, and offsuit hands do not over-call.',
        },
        expect: { by: 'squeeze', play: 'fold' },
      },
    ],
  },
];
