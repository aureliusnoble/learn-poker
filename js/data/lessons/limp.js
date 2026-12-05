// Walkthroughs for the chapter "Limpers". See js/walkthrough.js for what a step may carry.
//
// Three lessons, each practised on the matching set of the drill "Limpers in
// front": the raise (which hands, how big), limping behind (which hands, and
// what a crowd or a blind changes), and the players (a tight limper, a calling
// station, a short stack, a raiser behind). Ranges and numbers are read from
// the data file, so a step cannot drift away from the charts.
import { ISO, OVER_LIMP, SHORT_STACK, FOLD_EXAMPLE, EQUITY_EXAMPLE } from '../limpers.js';

const limp = (seat) => [seat, 'limp'];
const list = (tokens) => tokens.join(', ');
const allFold = Object.fromEntries(FOLD_EXAMPLE.all.map(([n, pct]) => [n, Math.round(pct)]));
const vsThree = Math.round(EQUITY_EXAMPLE.equity.find(([n]) => n === 3)[1]);

const PLAYS = [{ id: 'fold', label: 'Fold' }, { id: 'limp', label: 'Limp 1bb' }, { id: 'iso', label: 'Raise' }];
// The three plays, each wrong one with what is wrong with it here.
const plays = (why) => PLAYS.map((o) => (why[o.id] ? { ...o, why: why[o.id] } : o));
const sizes = (why) => [3, 4, 5, 6].map((n) => (why[n] ? { id: String(n), label: `${n}bb`, why: why[n] } : { id: String(n), label: `${n}bb` }));

export default [
  {
    id: 'limp-raise',
    chapter: 'limp',
    title: 'Raising a limper',
    blurb: 'Why, with which hands, and how big.',
    practice: { route: 'limp-drill', label: 'Limpers in front', params: { filter: 'raise' } },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AJo' }, action: [limp('UTG')] },
        head: 'UTG just calls the big blind',
        text: [
          'UTG puts in 1bb, the same as the big blind, and no more. Calling the big blind instead of raising is a **limp**.',
          'In the low-stakes games this book is about, good players raise or fold when they are first in. The first player in who just calls is almost always a weak player.',
        ],
      },
      {
        table: false,
        head: 'Why raise them',
        text: 'Most of your profit comes from weak players. A raise made after a limp is an **isolation raise**: it tries to leave you alone against the limper. It does three things.',
        rows: [
          ['Fewer opponents', 'Players behind you usually fold, leaving you against the limper alone'],
          ['A bigger pot when you are ahead', 'Your hand is usually better than a limper\'s'],
          ['Sometimes wins at once', 'If everyone folds you take the 2.5bb in the pot'],
        ],
      },
      {
        head: 'Your turn',
        text: 'You can fold, raise, or call 1bb yourself. Calling after a limper is **limping behind**: the next lesson is about when that is right.',
        ask: {
          q: 'UTG limps. You have ace-jack offsuit on the button. What do you do?',
          options: plays({
            fold: 'Too tight. Ace-jack offsuit beats most of the hands a limper holds.',
            limp: 'Too passive. Limping behind lets the blinds in cheaply and wins only a small pot with a good hand.',
          }),
          correct: 'iso',
          why: 'Most limpers call a raise with almost anything. So raise hands that are good enough to **win at showdown** (when the cards are turned over at the end), not hands that need everyone to fold.',
        },
        expect: { by: 'limp', play: 'iso' },
      },
      {
        chart: { lit: ISO.default, focus: 'AJo' },
        head: 'The hands to raise',
        text: 'The 18 lit hands are the **default range**: what you raise against a limper you know nothing about. In words: 88 and up, plus any two cards jack or better. Queen-jack only when it is suited.',
        rows: [['Raise by default', list(ISO.default)]],
      },
      {
        head: 'How big',
        ask: {
          q: 'One limper, and you are on the button. How big do you raise?',
          options: sizes({
            3: 'That is a normal opening raise. The limper has put 1bb more in the pot, so charge 1bb more.',
            5: 'That is 1bb too much. You add 1bb for each limper, and there is one.',
            6: 'That is 2bb too much. You add 1bb for each limper, and there is one.',
          }),
          correct: '4',
          why: 'Start at 3bb, your normal opening raise. Add 1bb for the limper: 3 + 1 = 4bb.',
        },
        after: { players: 6, hero: { seat: 'BTN', hand: 'AJo' }, action: [limp('UTG'), ['BTN', 'raise', 4]] },
        callout: { kind: 'rule', text: '3bb, plus 1bb for each limper, plus 1bb if you are out of position.' },
        play: 'Raise to 4bb',
        base: 'One limper',
        whatIf: [
          {
            label: 'Two limpers',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AJo' }, action: [limp('UTG'), limp('MP')] },
            text: 'One more limper, one more big blind: 3 + 1 + 1 = 5bb.',
            play: 'Raise to 5bb',
            expect: { by: 'limp', play: 'iso' },
          },
          {
            label: 'From the small blind',
            spot: { players: 6, hero: { seat: 'SB', hand: 'AJo' }, action: [limp('UTG')] },
            text: 'From the small blind you act first after the flop: you are **out of position**. That costs 1bb more: 3 + 1 + 1 = 5bb. The 0.5bb you posted counts towards it.',
            play: 'Raise to 5bb',
            expect: { by: 'limp', play: 'iso' },
          },
          {
            label: 'Both',
            head: 'Two limpers, from the small blind',
            spot: { players: 6, hero: { seat: 'SB', hand: 'AJo' }, action: [limp('UTG'), limp('MP')] },
            text: 'Both extras at once: 3bb, plus 2bb for the two limpers, plus 1bb for being out of position. 3 + 2 + 1 = 6bb.',
            play: 'Raise to 6bb',
            expect: { by: 'limp', play: 'iso' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'A9o' }, action: [limp('CO')] },
        head: 'Most hands still fold',
        ask: {
          q: 'The cutoff limps. You have ace-nine offsuit on the button. What do you do?',
          options: plays({
            limp: 'Ace-nine offsuit rarely makes a hand that wins a big pot. The next lesson shows which hands are worth a limp.',
            iso: 'Not in the default range. The nine is too low to win at showdown often enough.',
          }),
          correct: 'fold',
          why: 'One high card is not enough. In the default range the offsuit aces stop at ace-jack, and ace-nine offsuit is not a hand to limp behind with either.',
        },
        expect: { by: 'limp', play: 'fold' },
      },
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'TT' }, action: [limp('CO')] },
        head: 'Your turn',
        text: 'The cutoff limps and the rest fold. You hold tens in the big blind. Your 1bb is in already, so you could **check** and see the flop for free. But tens are in the default range: raise.',
        ask: {
          q: 'How big do you raise?',
          options: sizes({
            3: 'That is a plain opening raise, with nothing added for the limper.',
            4: 'That is the size in position. From the big blind you act first after the flop.',
            6: 'That counts two limpers. There is one.',
          }),
          correct: '5',
          why: '3bb, plus 1bb for the limper, plus 1bb for being out of position: 3 + 1 + 1 = 5bb.',
        },
        after: { players: 6, hero: { seat: 'BB', hand: 'TT' }, action: [limp('CO'), ['BB', 'raise', 5]] },
        callout: { kind: 'tip', text: 'Raise 88 or better and any two cards jack or better (queen-jack only suited). Size it 3bb, plus 1bb for each limper, plus 1bb out of position.' },
        expect: { by: 'limp', play: 'iso' },
      },
    ],
  },
  {
    id: 'limp-behind',
    chapter: 'limp',
    title: 'Limping behind',
    blurb: 'When just calling is the better play.',
    practice: { route: 'limp-drill', label: 'Limpers in front', params: { filter: 'limp' } },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: '44' }, action: [limp('UTG'), limp('MP')] },
        head: 'Two limpers, and you hold fours',
        text: [
          'Never be the first to limp: first in, you raise or fold.',
          'Calling 1bb **behind** players who have already limped is different. With the right hand it is the best play.',
        ],
      },
      {
        head: 'What to do with the fours',
        ask: {
          q: 'UTG and MP limp. You have a pair of fours on the button. What do you do?',
          options: plays({
            fold: 'Too tight. For 1bb you see a flop that could give you three of a kind.',
            iso: 'Two limpers rarely both fold, and fours seldom win unless a third four comes.',
          }),
          correct: 'limp',
          why: 'For 1bb you see a flop **in position**: on every later round you act after both limpers. If a four comes you have three of a kind, and players who call too much will pay you.',
        },
        expect: { by: 'limp', play: 'limp' },
      },
      {
        table: false,
        head: 'Why two limpers change things',
        text: 'A raise wins at once only if every limper folds. Say each one folds to a raise 65% of the time.',
        rows: [
          ['One limper', `Folds ${FOLD_EXAMPLE.each}% of the time`],
          ['Two limpers', `Both fold ${allFold[2]}% of the time (0.65 × 0.65)`],
          ['Three limpers', `All fold ${allFold[3]}% of the time`],
          ['Four limpers', `All fold ${allFold[4]}% of the time`],
        ],
        callout: { kind: 'rule', text: 'The more limpers, the stronger the hand you need to raise. Against two or more, only JJ+ and AQ+ are certain raises.' },
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, action: [limp('UTG'), limp('MP'), limp('CO')] },
        head: 'A big hand against a crowd',
        ask: {
          q: 'Three players limp. You have ace-queen offsuit on the button. What do you do?',
          options: plays({
            fold: 'Far too tight. Ace-queen is one of the best hands you can hold here.',
            limp: 'Too passive. Ace-queen is usually ahead of all three limpers: make them pay to see the flop.',
          }),
          correct: 'iso',
          why: `JJ+ and AQ+ stay well ahead when called: against three callers they still win about ${vsThree}% of the time, where an equal share would be 25%. The size is the formula: 3bb plus 1bb for each of the three limpers.`,
        },
        after: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, action: [limp('UTG'), limp('MP'), limp('CO'), ['BTN', 'raise', 6]] },
        play: 'Raise to 6bb',
        expect: { by: 'limp', play: 'iso' },
        base: 'Ace-queen offsuit',
        whatIf: [
          {
            label: 'Ten-nine suited',
            head: 'You hold ten-nine suited',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'T9s' }, action: [limp('UTG'), limp('MP'), limp('CO')] },
            text: 'Ten-nine suited is not strong enough to raise three limpers. But it can make a straight or a flush, and the price is 1bb: limp behind.',
            play: 'Limp 1bb',
            expect: { by: 'limp', play: 'limp' },
          },
        ],
      },
      {
        chart: { lit: OVER_LIMP, also: ISO.default },
        head: 'The hands to limp with',
        text: 'The lit hands are weak now but can make something big: three of a kind, a flush, a straight. (The pale hands are the default raises.)',
        rows: [
          ['Pairs', '77 down to 22'],
          ['Suited aces', 'A9s down to A2s'],
          ['Suited neighbours', 'JTs down to 54s'],
          ['Suited, one apart', 'J9s, T8s, 97s, 86s (not T7s, 96s or 75s)'],
          ['Two more', 'K9s and Q9s'],
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'SB', hand: '76s' }, action: [limp('CO')] },
        head: 'From the blinds',
        text: [
          'In the small blind half the price is paid already: limping behind costs 0.5bb more (players call this completing).',
          'But you will be out of position after the flop, so raise a stronger range: from the blinds only JJ+ and AQ+ are certain raises.',
        ],
        play: 'Limp 0.5bb',
        expect: { by: 'limp', play: 'limp' },
        base: 'Small blind',
        whatIf: [
          {
            label: 'Big blind',
            head: 'From the big blind',
            spot: { players: 6, hero: { seat: 'BB', hand: '76s' }, action: [limp('CO')] },
            text: 'In the big blind your 1bb is in already, so there is nothing to call. You **check** and see the flop for free.',
            play: 'Check',
            expect: { by: 'limp', play: 'check' },
          },
          {
            label: 'You hold queens',
            spot: { players: 6, hero: { seat: 'SB', hand: 'QQ' }, action: [limp('CO')] },
            text: 'Queens raise from any seat. Out of position the raise is 1bb bigger: 3 + 1 + 1 = 5bb.',
            play: 'Raise to 5bb',
            expect: { by: 'limp', play: 'iso' },
          },
        ],
      },
      {
        spot: {
          players: 6,
          hero: { seat: 'BTN', hand: 'J9s' },
          reads: { UTG: 'passive', MP: 'passive', BB: 'passive' },
          notes: { UTG: 'Plays many hands, mostly by calling', MP: 'The same', BB: 'The same' },
          action: [limp('UTG'), limp('MP')],
        },
        head: 'Your turn',
        ask: {
          q: 'Two passive players limp, and the big blind is passive too. You have jack-nine suited on the button. What do you do?',
          options: plays({
            fold: 'Too tight. Jack-nine suited is one of the limping hands, and nobody here is likely to raise.',
            iso: 'Two limpers rarely both fold, and jack-nine suited does not win at showdown without help.',
          }),
          correct: 'limp',
          why: 'Two limpers are in, so a raise will seldom win at once. Jack-nine suited can make a straight or a flush, and you are in position: limp behind for 1bb.',
        },
        callout: { kind: 'tip', text: 'Never limp first. Limp behind with small pairs, suited aces and suited connectors. Against two or more limpers, or from a blind, only JJ+ and AQ+ are certain raises.' },
        expect: { by: 'limp', play: 'limp' },
      },
    ],
  },
  {
    id: 'limp-reads',
    chapter: 'limp',
    title: 'Who limped?',
    blurb: 'Tight or loose, a short stack, a raiser behind: what each changes.',
    practice: { route: 'limp-drill', label: 'Limpers in front', params: { filter: 'reads' } },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KTs' }, action: [limp('MP')] },
        head: 'Not every limper is the same',
        text: [
          'So far the limper has been a stranger, and you played the default.',
          'Once you know something about the players, the right play changes. Start with the one who limped.',
        ],
      },
      {
        table: false,
        head: 'Two kinds of limper',
        text: [
          'Two numbers describe a player: the share of hands they play, and the share they raise. They are written 15/6.',
          'Both kinds of limper raise few hands. The share they **play** tells you which kind you face.',
        ],
        rows: [
          ['Weak-tight (15/6)', 'Plays about 15% of hands, raises 6%. Folds unless the flop helps'],
          ['Weak-loose (50/8)', 'Plays about 50% of hands, raises 8%. Hates to fold: a calling station'],
        ],
        callout: { kind: 'tip', text: 'Tracking software shows these numbers online. Without it, watch: a player who limps most hands is loose, and one who limps now and then is tight.' },
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KTs' }, notes: { MP: 'Plays 48% of hands, raises 7%' }, stats: { MP: [48, 7] }, action: [limp('MP')] },
        head: 'Read the numbers',
        ask: {
          q: 'MP plays 48% of hands and raises 7%. Which kind of limper is this?',
          options: [
            { id: 'tight', label: 'Weak-tight', why: 'A weak-tight player plays about 15% of hands. This one plays nearly half.' },
            { id: 'loose', label: 'Weak-loose' },
          ],
          correct: 'loose',
          why: 'Both kinds raise few hands, so look at the first number. This player enters nearly half of all pots, mostly by limping: weak-loose, a **calling station**.',
        },
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KTs' }, reads: { MP: 'weaktight' }, notes: { MP: 'Plays 12% of hands, raises 6%' }, action: [limp('MP')] },
        head: 'A tight limper: raise more hands',
        text: 'King-ten suited is not in the default range. But this limper plays few hands and gives up when the flop misses.',
        ask: {
          q: 'MP limps. You have king-ten suited in the cutoff. What do you do?',
          options: plays({
            fold: 'Too tight. King-ten suited is a good hand against one limper.',
            limp: 'Right against a stranger. But this limper folds so often that a raise wins more.',
          }),
          correct: 'iso',
          why: 'Against a limper who folds this much, a raise often wins the pot at once, or with one bet on the flop. So you add hands to the default range.',
        },
        after: { players: 6, hero: { seat: 'CO', hand: 'KTs' }, reads: { MP: 'weaktight' }, notes: { MP: 'Plays 12% of hands, raises 6%' }, action: [limp('MP'), ['CO', 'raise', 4]] },
        play: 'Raise to 4bb',
        expect: { by: 'limp', play: 'iso' },
        base: 'A tight limper',
        whatIf: [
          {
            label: 'A calling station',
            head: 'A calling station: the default range only',
            spot: { players: 6, hero: { seat: 'CO', hand: 'KTs' }, reads: { MP: 'station' }, action: [limp('MP')] },
            text: 'This limper does not fold, so a raise will not win the pot at once, and when called king-ten suited is often behind. Against a station raise only the default range. King-ten suited limps behind.',
            play: 'Limp 1bb',
            expect: { by: 'limp', play: 'limp' },
          },
        ],
      },
      {
        chart: { lit: ISO.strongerOptional, also: ISO.optional, focus: 'KTs' },
        head: 'The optional raises',
        text: [
          'The book marks 29 hands as **optional**: raise them or limp behind. Limping behind is the default.',
          'The six lit hands are the strongest: sevens, and five suited hands with a ten in them. Against a tight limper, always raise these six.',
        ],
        rows: [
          ['The six', list(ISO.strongerOptional)],
          ['The other optional hands', 'Limp behind. Raising a tight limper is fine too'],
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, reads: { UTG: 'station' }, notes: { UTG: 'Has called raises of up to 6bb' }, action: [limp('UTG')] },
        head: 'When to raise bigger',
        text: 'The formula is your size against a limper you know nothing about. This one you know: a calling station you have seen call raises of up to 6bb.',
        ask: {
          q: 'UTG limps. You have queens on the button. How big do you raise?',
          options: [
            { id: '4', label: '4bb', why: 'That is the size against a stranger. You know this player pays more, and queens want a big pot.' },
            { id: '5', label: '5bb', why: 'Adding 1bb at a time is for your other raising hands. With queens, go straight to the most they call.' },
            { id: '6', label: '6bb' },
            { id: '8', label: '8bb', why: 'You have not seen them call that much. If they fold, queens win only the 2.5bb in the pot.' },
          ],
          correct: '6',
          why: 'Queens are far ahead of a hand that limps and then calls. You want the call and a big pot, so raise the most you have seen them call.',
        },
        after: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, reads: { UTG: 'station' }, notes: { UTG: 'Has called raises of up to 6bb' }, action: [limp('UTG'), ['BTN', 'raise', 6]] },
        rows: [
          ['A limper you know nothing about', 'The formula'],
          ['A limper who keeps calling it', 'Add 1bb next time, and 1bb more if they call that too'],
          ['The same, and you hold JJ+ or AQ+', 'Skip the steps: raise the most you have seen them call'],
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: '76s' }, stacks: { MP: 24 }, action: [limp('MP')] },
        focus: ['MP'],
        head: 'A short stack limps',
        text: [
          `MP started this hand with only 24bb. A stack of ${SHORT_STACK.max}bb or less can go all-in over your raise: then you call for the lot, or fold and lose your raise.`,
          `So raise only hands you are glad to call that with: ${SHORT_STACK.text}. Seven-six suited limps behind. If a raiser is behind you, it folds.`,
        ],
        play: 'Limp 1bb',
        expect: { by: 'limp', play: 'limp' },
        base: 'Seven-six suited',
        whatIf: [
          {
            label: 'Ace-queen offsuit',
            head: 'You hold ace-queen offsuit',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, stacks: { MP: 24 }, action: [limp('MP')] },
            text: 'Ace-queen is glad to call a short stack\'s all-in. Raise the normal size, 3 + 1 = 4bb, and call if they go all-in.',
            play: 'Raise to 4bb',
            expect: { by: 'limp', play: 'iso' },
          },
          {
            label: 'King-queen suited',
            head: 'You hold king-queen suited',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'KQs' }, stacks: { MP: 24 }, action: [limp('MP')] },
            text: 'King-queen suited is in the default range, but it is not a hand to call 24bb with. Against a short stack it does not raise: limp behind.',
            play: 'Limp 1bb',
            expect: { by: 'limp', play: 'limp' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: '76s' }, reads: { BTN: 'isoraiser' }, action: [limp('UTG')] },
        focus: ['BTN'],
        head: 'Look behind you',
        ask: {
          q: 'UTG limps. The button raises limpers often. You have seven-six suited in the cutoff. What do you do?',
          options: plays({
            limp: 'The button will probably raise, and you will face that raise with a weak hand and without position.',
            iso: 'Seven-six suited is a limping hand, not a raising one. With a raiser behind, it folds.',
          }),
          correct: 'fold',
          why: 'Do not limp when a player who raises limpers is still to act. Raise your stronger hands yourself and fold the rest.',
        },
        callout: { kind: 'watch', text: 'The book does not say where "stronger" stops. This app draws the line at the six: raise those, and fold your other limping hands.' },
        expect: { by: 'limp', play: 'fold' },
        base: 'A raiser behind',
        whatIf: [
          {
            label: 'Nobody aggressive behind',
            spot: { players: 6, hero: { seat: 'CO', hand: '76s' }, action: [limp('UTG')] },
            text: 'With quiet players behind you, seven-six suited limps behind as usual.',
            play: 'Limp 1bb',
            expect: { by: 'limp', play: 'limp' },
          },
          {
            label: 'You hold jack-ten suited',
            spot: { players: 6, hero: { seat: 'CO', hand: 'JTs' }, reads: { BTN: 'isoraiser' }, action: [limp('UTG')] },
            text: 'Jack-ten suited is one of the six stronger optional hands. Rather than limp into a raise, raise it yourself: 3 + 1 = 4bb.',
            play: 'Raise to 4bb',
            expect: { by: 'limp', play: 'iso' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'ATs' }, notes: { CO: 'Plays 44% of hands, raises 5%' }, stats: { CO: [44, 5] }, action: [limp('CO')] },
        head: 'Your turn',
        ask: {
          q: 'The cutoff limps: a player who plays 44% of hands and raises 5%. You have ace-ten suited on the button. What do you do?',
          options: plays({
            fold: 'Too tight. Ace-ten suited is well worth 1bb in position.',
            iso: 'This limper plays 44% of hands and will not fold. The six raise only against a tight limper.',
          }),
          correct: 'limp',
          why: 'A player who plays 44% of hands is weak-loose: a calling station. Against a station raise only the default range. Ace-ten suited is one of the six: it would raise a tight limper, and here it limps behind.',
        },
        callout: { kind: 'tip', text: `Tight limper: add the six. Calling station: the default range only. ${SHORT_STACK.max}bb or less: raise only ${SHORT_STACK.text}. Raiser behind: never limp.` },
        expect: { by: 'limp', play: 'limp' },
      },
    ],
  },
];
