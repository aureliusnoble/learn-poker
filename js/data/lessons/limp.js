// Walkthroughs for the chapter "Limpers". See js/walkthrough.js for what a step may carry.
//
// Three lessons, each followed on the chapter's path by its own set of the drill
// "Raise, limp or fold":
//   limp-raise    the raise after a limp: which hands, how big     -> the set 'raise'
//   limp-behind   limping behind, crowds and blinds                -> the set 'limp'
//   limp-reads    who limped, their stack, who is behind           -> the set 'reads'
// Ranges and numbers are read from the data file, so a step cannot drift away
// from the charts. A step holds one idea: a rule is asked before it is told.
import { ISO, OVER_LIMP, SHORT_STACK, FOLD_EXAMPLE, EQUITY_EXAMPLE } from '../limpers.js';

const limp = (seat) => [seat, 'limp'];
const list = (tokens) => tokens.join(', ');
const at = (seat, hand, action, more = {}) => ({ players: 6, hero: { seat, hand }, action, ...more });
const allFold = Object.fromEntries(FOLD_EXAMPLE.all.map(([n, pct]) => [n, Math.round(pct)]));
const vsThree = Math.round(EQUITY_EXAMPLE.equity.find(([n]) => n === 3)[1]);

const PLAYS = [{ id: 'fold', label: 'Fold' }, { id: 'limp', label: 'Limp 1bb' }, { id: 'iso', label: 'Raise' }];
// The three plays, each wrong one with what is wrong with it here.
const plays = (why, labels = {}) => PLAYS.map((o) => ({ ...o, ...(labels[o.id] ? { label: labels[o.id] } : {}), ...(why[o.id] ? { why: why[o.id] } : {}) }));
const sizes = (why) => [3, 4, 5, 6].map((n) => (why[n] ? { id: String(n), label: `${n}bb`, why: why[n] } : { id: String(n), label: `${n}bb` }));

// The reads of lesson 3. A limper is read from two numbers, so the notes that
// ask the learner to read them carry the numbers alone.
const FOLDS = { reads: { MP: 'weaktight' }, notes: { MP: 'Folds a lot: plays 12% of hands, raises 6%' } };
const CALLS = { reads: { MP: 'station' }, notes: { MP: 'Calls a lot: plays 48% of hands, raises 7%' } };
const PAYS = { reads: { UTG: 'station' }, notes: { UTG: 'Calls a lot: has called raises of up to 6bb' } };
const SHORT = { stacks: { MP: 24 }, notes: { MP: 'Started the hand with 24bb' } };
const RAISER = { reads: { BTN: 'isoraiser' } };

export default [
  {
    id: 'limp-raise',
    chapter: 'limp',
    title: 'Raising a limper',
    blurb: 'Why, with which hands, and how big.',
    practice: { route: 'limp-drill', label: 'Raise, limp or fold', params: { filter: 'raise' } },
    steps: [
      {
        spot: at('BTN', 'AJo', [limp('UTG')]),
        head: 'UTG just calls the big blind',
        text: 'Instead of your seat\'s opening chart, a limp in front brings one list for every seat. The size is your 3bb open, plus 1bb for each limper. First, the limp: UTG puts in 1bb.',
        callout: { kind: 'term', title: 'Limp', text: 'Calling the big blind instead of raising is a **limp**.' },
      },
      {
        head: 'Who limps first?',
        text: 'In the low-stakes games this book is about, good players raise or fold when they are first in. A player who limps first is almost always a weak one.',
      },
      {
        head: 'Your turn',
        text: 'You can fold, raise, or call 1bb yourself. Calling after a limper is **limping behind**: the next lesson is about it.',
        ask: {
          q: 'UTG limps. You have ace-jack offsuit on the button. What do you do?',
          options: plays({
            fold: 'Too tight. Ace-jack offsuit beats most of the hands a limper holds.',
            limp: 'Too passive. Calling lets the blinds in cheaply and wins only a small pot with a good hand.',
          }),
          correct: 'iso',
          why: 'Ace-jack beats most of the hands a limper holds, so raise and build the pot while you are ahead.',
        },
        expect: { by: 'limp', play: 'iso' },
      },
      {
        table: false,
        head: 'The isolation raise',
        text: 'A raise made after a limp is an **isolation raise**: it tries to leave you alone against the limper. It does three things.',
        rows: [
          ['Fewer opponents', 'The players behind you usually fold'],
          ['A bigger pot', 'Your hand is usually better than a limper\'s'],
          ['Sometimes wins at once', 'If everyone folds you take the 2.5bb in the pot'],
        ],
      },
      {
        head: 'Hands that win when called',
        text: 'Most limpers call a raise with almost anything. So raise hands good enough to **win at showdown**, when the cards are turned over at the end. Do not raise hands that need a fold.',
      },
      {
        chart: { lit: ISO.default, focus: 'AJo' },
        head: 'The hands to raise',
        text: 'The 18 lit hands are the **default range**: what you raise when you have no read on the limper. 88 and up, plus any two cards jack or better. Queen-jack only suited.',
      },
      {
        spot: at('BTN', 'A9o', [limp('CO')]),
        head: 'Most hands still fold',
        ask: {
          q: 'The cutoff limps. You have ace-nine offsuit on the button. What do you do?',
          options: plays({
            limp: 'Ace-nine offsuit rarely makes a hand that wins a big pot. The next lesson shows which hands are worth a limp.',
            iso: 'Not in the default range. The nine is too low to win at showdown often enough.',
          }),
          correct: 'fold',
          why: 'First in on the button you would open ace-nine offsuit. Behind a limper your opening chart no longer decides: the default range stops at ace-jack offsuit.',
        },
        expect: { by: 'limp', play: 'fold' },
      },
      {
        spot: at('BTN', 'AJo', [limp('UTG')]),
        head: 'How big',
        text: 'Back to ace-jack. Your normal opening raise is 3bb, and the limper has put 1bb more in the pot.',
        ask: {
          q: 'One limper, and you are on the button. How big do you raise?',
          options: sizes({
            3: 'That is a normal opening raise. The limper has put 1bb more in the pot, so charge 1bb more.',
            5: 'That is 1bb too much. You add 1bb for each limper, and there is one.',
            6: 'That is 2bb too much. You add 1bb for each limper, and there is one.',
          }),
          correct: '4',
          why: 'Start at 3bb, your normal opening raise, and add 1bb for the limper: 3 + 1 = 4bb.',
        },
        after: at('BTN', 'AJo', [limp('UTG'), ['BTN', 'raise', 4]]),
        expect: { by: 'limp', play: 'iso' },
      },
      {
        spot: at('BTN', 'AJo', [limp('UTG'), limp('MP')]),
        head: 'Two limpers',
        ask: {
          q: 'Now UTG and MP both limp. How big do you raise?',
          options: sizes({
            3: 'That is a normal opening raise, with nothing added for the limpers.',
            4: 'That is the size against one limper. There are two.',
            6: 'That counts three limpers. There are two.',
          }),
          correct: '5',
          why: 'One more limper, one more big blind: 3 + 1 + 1 = 5bb.',
        },
        after: at('BTN', 'AJo', [limp('UTG'), limp('MP'), ['BTN', 'raise', 5]]),
        expect: { by: 'limp', play: 'iso' },
      },
      {
        spot: at('SB', 'AJo', [limp('UTG')]),
        head: 'From the small blind',
        text: 'From a blind you act first after the flop: you are **out of position**. That makes the hand harder to play. Out of position, raise bigger.',
        ask: {
          q: 'One limper, and you are in the small blind. How big do you raise?',
          options: sizes({
            3: 'That is a normal opening raise, with nothing added.',
            4: 'That is the size in position. From the small blind you act first after the flop.',
            6: 'That counts two limpers. There is one.',
          }),
          correct: '5',
          why: 'Out of position costs 1bb more: 3 + 1 + 1 = 5bb, and the 0.5bb you posted counts towards it.',
        },
        after: at('SB', 'AJo', [limp('UTG'), ['SB', 'raise', 5]]),
        expect: { by: 'limp', play: 'iso' },
      },
      {
        table: false,
        head: 'Raising a limper, in short',
        text: 'Instead of your opening chart: one list for every seat. Raise 88 or better and any two cards jack or better, queen-jack only suited.',
        callout: { kind: 'rule', title: 'The size', text: 'Your 3bb open, plus 1bb for each limper, plus 1bb if you are out of position.' },
      },
      {
        spot: at('BB', 'TT', [limp('CO')]),
        head: 'Your turn',
        text: 'You hold tens in the big blind. Your 1bb is in already, so you could **check** and see the flop for free. Say you raise.',
        ask: {
          q: 'The cutoff limps and the rest fold. How big do you raise?',
          options: sizes({
            3: 'That is a plain opening raise, with nothing added for the limper.',
            4: 'That is the size in position. From the big blind you act first after the flop.',
            6: 'That counts two limpers. There is one.',
          }),
          correct: '5',
          why: '3bb, plus 1bb for the limper, plus 1bb for being out of position: 3 + 1 + 1 = 5bb.',
        },
        after: at('BB', 'TT', [limp('CO'), ['BB', 'raise', 5]]),
        expect: { by: 'limp', play: 'iso' },
      },
    ],
  },
  {
    id: 'limp-behind',
    chapter: 'limp',
    title: 'Limping behind',
    blurb: 'When just calling is the better play.',
    practice: { route: 'limp-drill', label: 'Raise, limp or fold', params: { filter: 'limp' } },
    steps: [
      {
        spot: at('BTN', '44', [limp('UTG'), limp('MP')]),
        head: 'Two limpers, and you hold fours',
        text: 'Same as chapter 2: first in, you raise or fold, and never limp. Instead, once someone has limped, a list of hands may call 1bb.',
        callout: { kind: 'term', title: 'Limping behind', text: 'Calling 1bb after one or more players have limped.' },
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
          why: 'For 1bb you see a flop **in position**, and if a four comes, players who call a lot will pay you.',
        },
        expect: { by: 'limp', play: 'limp' },
      },
      {
        table: false,
        head: 'Will they both fold?',
        text: 'A raise wins at once only if every limper folds.',
        ask: {
          q: `Say each limper folds to a raise ${FOLD_EXAMPLE.each}% of the time. How often do two limpers both fold?`,
          options: [
            { id: 'same', label: `${FOLD_EXAMPLE.each}%`, why: 'That is one limper. Both have to fold, and the second one folds only some of the time.' },
            { id: 'two', label: `${allFold[2]}%` },
            { id: 'low', label: '10%', why: 'Too low. Multiply the two chances: 0.65 × 0.65.' },
          ],
          correct: 'two',
          why: `0.65 × 0.65 is about ${allFold[2]}%: less than half the time.`,
        },
      },
      {
        table: false,
        head: 'More limpers, fewer folds',
        text: 'Each extra limper makes it less likely that your raise wins at once.',
        rows: [
          ['One limper', `Folds ${FOLD_EXAMPLE.each}% of the time`],
          ['Two limpers', `Both fold ${allFold[2]}% of the time`],
          ['Three limpers', `All fold ${allFold[3]}% of the time`],
          ['Four limpers', `All fold ${allFold[4]}% of the time`],
        ],
      },
      {
        table: false,
        head: 'So a crowd needs a stronger hand',
        text: 'The more limpers there are, the more often you are called, and the stronger the hand you need to raise.',
        callout: { kind: 'rule', text: 'Against two or more limpers, only JJ+ and AQ+ are certain raises.' },
      },
      {
        spot: at('BTN', 'AQo', [limp('UTG'), limp('MP'), limp('CO')]),
        head: 'A big hand against a crowd',
        ask: {
          q: 'Three players limp. You have ace-queen offsuit on the button. What do you do?',
          options: plays({
            fold: 'Far too tight. Ace-queen is one of the best hands you can hold here.',
            limp: 'Too passive. Ace-queen is usually ahead of all three limpers: make them pay to see the flop.',
          }),
          correct: 'iso',
          why: `JJ+ and AQ+ stay ahead when called: against three callers they still win about ${vsThree}% of the time, where an equal share is 25%.`,
        },
        after: at('BTN', 'AQo', [limp('UTG'), limp('MP'), limp('CO'), ['BTN', 'raise', 6]]),
        play: 'Raise to 6bb',
        expect: { by: 'limp', play: 'iso' },
      },
      {
        spot: at('BTN', 'T9s', [limp('UTG'), limp('MP'), limp('CO')]),
        head: 'A weaker hand against the same crowd',
        ask: {
          q: 'The same three limpers. This time you have ten-nine suited. What do you do?',
          options: plays({
            fold: 'Too tight. For 1bb, in position, a hand that makes straights and flushes is worth a look.',
            iso: 'Three limpers almost never all fold, and ten-nine suited is not ahead when called.',
          }),
          correct: 'limp',
          why: 'Ten-nine suited is not strong enough to raise three limpers, but it can make a straight or a flush for 1bb.',
        },
        play: 'Limp 1bb',
        expect: { by: 'limp', play: 'limp' },
      },
      {
        chart: { lit: OVER_LIMP, also: ISO.default },
        head: 'The hands to limp with',
        text: 'Lit: weak hands that can make three of a kind, a flush or a straight. Pale: the default raises.',
        rows: [
          ['Pairs', '77 down to 22'],
          ['Suited aces', 'A9s down to A2s'],
          ['Suited neighbours', 'JTs down to 54s'],
          ['Suited, one apart', 'J9s, T8s, 97s, 86s'],
          ['Two more', 'K9s and Q9s'],
        ],
      },
      {
        spot: at('SB', '76s', [limp('CO')]),
        head: 'From the small blind',
        text: 'In the small blind half the price is paid already: limping behind costs 0.5bb more (players call this completing).',
        ask: {
          q: 'The cutoff limps. You have seven-six suited in the small blind. What do you do?',
          options: plays({
            fold: 'Too tight. Seven-six suited is a limping hand, and here it costs half the usual price.',
            iso: 'Seven-six suited is a limping hand, not a raising one, and you would be out of position.',
          }, { limp: 'Limp 0.5bb' }),
          correct: 'limp',
          why: 'Seven-six suited is one of the limping hands, and from the small blind the call is only 0.5bb.',
        },
        play: 'Limp 0.5bb',
        expect: { by: 'limp', play: 'limp' },
      },
      {
        spot: at('BB', '76s', [limp('CO')]),
        head: 'From the big blind',
        ask: {
          q: 'The same hand in the big blind. Your 1bb is in already. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Folding gives up a flop you can see for nothing.' },
            { id: 'check', label: 'Check' },
            { id: 'iso', label: 'Raise', why: 'Seven-six suited is a limping hand, not a raising one, and you would be out of position.' },
          ],
          correct: 'check',
          why: 'There is nothing to call, so you **check** and see the flop for free.',
        },
        play: 'Check',
        expect: { by: 'limp', play: 'check' },
      },
      {
        spot: at('SB', 'QQ', [limp('CO')]),
        head: 'Raising from a blind',
        text: 'After the flop a blind acts first. Out of position you raise a stronger range. Queens raise from any seat: 3 + 1 + 1 = 5bb.',
        callout: { kind: 'rule', text: 'From a blind, only JJ+ and AQ+ are certain raises.' },
        play: 'Raise to 5bb',
        expect: { by: 'limp', play: 'iso' },
      },
      {
        table: false,
        head: 'Limping behind, in short',
        rows: [
          ['First in', 'The same as chapter 2: raise or fold'],
          ['Limp behind with', 'Small pairs, suited aces, suited connectors'],
          ['Two or more limpers', 'Only JJ+ and AQ+ are certain raises'],
          ['From a blind', 'The same: only JJ+ and AQ+'],
        ],
      },
      {
        spot: at('BTN', 'J9s', [limp('UTG'), limp('MP')], {
          reads: { UTG: 'passive', MP: 'passive', BB: 'passive' },
          notes: { UTG: 'Calls a lot', MP: 'Calls a lot', BB: 'Calls a lot' },
        }),
        head: 'Your turn',
        ask: {
          q: 'Two players who call a lot limp, and the big blind calls a lot too. You have jack-nine suited on the button. What do you do?',
          options: plays({
            fold: 'Too tight. Jack-nine suited is one of the limping hands, and nobody here is likely to raise.',
            iso: 'Two limpers rarely both fold, and jack-nine suited does not win at showdown without help.',
          }),
          correct: 'limp',
          why: 'With two limpers in, a raise seldom wins at once, and jack-nine suited can make a straight or a flush in position.',
        },
        expect: { by: 'limp', play: 'limp' },
      },
    ],
  },
  {
    id: 'limp-reads',
    chapter: 'limp',
    title: 'Who limped?',
    blurb: 'A limper who folds a lot, one who calls a lot, a short stack, a raiser behind.',
    practice: { route: 'limp-drill', label: 'Raise, limp or fold', params: { filter: 'reads' } },
    steps: [
      {
        spot: at('CO', 'KTs', [limp('MP')]),
        head: 'Not every limper is the same',
        text: 'Plus: the default range of lesson 1, with hands added or taken away by who limped. Start with the player who limped.',
      },
      {
        table: false,
        head: 'Two numbers',
        text: 'Two numbers describe a player: the share of hands they play, and the share they raise. They are written 15/6. Limpers raise few hands, so read the first number.',
        rows: [
          ['Folds a lot', 'About 15/6. Gives up unless the flop helps. The book says weak-tight'],
          ['Calls a lot', 'About 50/8. Rarely folds. The book says weak-loose, or a calling station'],
        ],
      },
      {
        table: false,
        head: 'Without the numbers',
        text: 'Tracking software shows these numbers online. Without it, watch. A player who limps most hands calls a lot. One who limps now and then folds a lot.',
      },
      {
        spot: at('CO', 'KTs', [limp('MP')], { notes: { MP: 'Plays 48% of hands, raises 7%' }, stats: { MP: [48, 7] } }),
        head: 'Read the numbers',
        ask: {
          q: 'MP plays 48% of hands and raises 7%. Which kind of limper is this?',
          options: [
            { id: 'tight', label: 'Folds a lot', why: 'That limper plays about 15% of hands. This one plays nearly half.' },
            { id: 'loose', label: 'Calls a lot' },
          ],
          correct: 'loose',
          why: 'This player enters nearly half of all pots, mostly by limping: a limper who calls a lot.',
        },
      },
      {
        spot: at('CO', 'KTs', [limp('MP')], FOLDS),
        head: 'A limper who folds a lot',
        text: 'King-ten suited is not in the default range. But this limper plays few hands and gives up when the flop misses.',
        ask: {
          q: 'MP limps. You have king-ten suited in the cutoff. What do you do?',
          options: plays({
            fold: 'Too tight. King-ten suited is a good hand against one limper.',
            limp: 'Right with no read. But this limper folds so often that a raise wins more.',
          }),
          correct: 'iso',
          why: 'Against a limper who folds a lot, a raise often wins the pot at once, or with one bet on the flop.',
        },
        after: at('CO', 'KTs', [limp('MP'), ['CO', 'raise', 4]], FOLDS),
        play: 'Raise to 4bb',
        expect: { by: 'limp', play: 'iso' },
      },
      {
        spot: at('CO', 'KTs', [limp('MP')], CALLS),
        head: 'A limper who calls a lot',
        ask: {
          q: 'The same hand, but this limper calls a lot. What do you do with king-ten suited?',
          options: plays({
            fold: 'Too tight. King-ten suited is well worth 1bb in position.',
            iso: 'This limper will not fold, and when called king-ten suited is often behind.',
          }),
          correct: 'limp',
          why: 'This limper does not fold, so raise only the default range: the hands that win at showdown.',
        },
        play: 'Limp 1bb',
        expect: { by: 'limp', play: 'limp' },
      },
      {
        chart: { lit: ISO.optional, also: ISO.default, focus: 'KTs' },
        head: 'The optional raises',
        text: 'The book marks the 29 lit hands as **optional raises**: raise them or limp behind. Limping behind is the default. Raise them against a limper who folds a lot.',
      },
      {
        chart: { lit: ISO.strongerOptional, also: ISO.optional, focus: 'KTs' },
        head: 'The six stronger optional raises',
        text: 'The book names six optional raises as the stronger ones: sevens, and five suited hands with a ten in them. Against a limper who folds a lot, always raise these six.',
        rows: [['The stronger six', list(ISO.strongerOptional)]],
      },
      {
        spot: at('BTN', 'QQ', [limp('UTG')], PAYS),
        head: 'When to raise bigger',
        text: 'The formula is your size when you have no read. This limper calls a lot, and you have seen them call raises of up to 6bb.',
        ask: {
          q: 'UTG limps. You have queens on the button. How big do you raise?',
          options: [
            { id: '4', label: '4bb', why: 'That is the size with no read. You know this player pays more, and queens want a big pot.' },
            { id: '5', label: '5bb', why: 'Adding 1bb at a time is for your other raising hands. With queens, go straight to the most they call.' },
            { id: '6', label: '6bb' },
            { id: '8', label: '8bb', why: 'You have not seen them call that much. If they fold, queens win only the 2.5bb in the pot.' },
          ],
          correct: '6',
          why: 'Queens are far ahead of a hand that limps and then calls, so raise the most you have seen them call.',
        },
        after: at('BTN', 'QQ', [limp('UTG'), ['BTN', 'raise', 6]], PAYS),
      },
      {
        table: false,
        head: 'The size against a limper who calls a lot',
        text: 'Everywhere else the size never goes by your cards. This is the book\'s one exception.',
        rows: [
          ['No read', 'The formula'],
          ['They keep calling it', 'Add 1bb next time, and 1bb more if they call that too'],
          ['The same, and you hold JJ+ or AQ+', 'Raise the most you have seen them call'],
        ],
      },
      {
        spot: at('BTN', 'KQs', [limp('MP')], SHORT),
        focus: ['MP'],
        head: 'A short stack limps',
        text: `MP started this hand with only 24bb. A stack of ${SHORT_STACK.max}bb or less can go all-in over your raise. Then you call for the lot, or fold and lose your raise.`,
        callout: { kind: 'rule', text: `Against ${SHORT_STACK.max}bb or less, raise only hands you are glad to call an all-in with: ${SHORT_STACK.text}.` },
      },
      {
        spot: at('BTN', 'KQs', [limp('MP')], SHORT),
        focus: ['MP'],
        head: 'A default raise, against 24bb',
        ask: {
          q: 'MP limps with 24bb. You have king-queen suited on the button. What do you do?',
          options: plays({
            fold: 'Folding is allowed here, but for 1bb in position king-queen suited is worth a look.',
            iso: 'If MP goes all-in you must call 24bb with king-queen suited, or fold and lose your raise.',
          }),
          correct: 'limp',
          why: 'King-queen suited is in the default range, but it is not a hand to call 24bb with, so it limps behind.',
        },
        play: 'Limp 1bb',
        expect: { by: 'limp', play: 'limp' },
        base: 'King-queen suited',
        whatIf: [
          {
            label: 'Ace-queen offsuit',
            head: 'You hold ace-queen offsuit',
            spot: at('BTN', 'AQo', [limp('MP')], SHORT),
            text: 'Ace-queen is glad to call a short stack\'s all-in. Raise the normal size, 3 + 1 = 4bb, and call if they go all-in.',
            play: 'Raise to 4bb',
            expect: { by: 'limp', play: 'iso' },
          },
        ],
      },
      {
        spot: at('CO', '76s', [limp('UTG')], RAISER),
        focus: ['BTN'],
        head: 'Look behind you',
        ask: {
          q: 'UTG limps. The button raises limpers a lot. You have seven-six suited in the cutoff. What do you do?',
          options: plays({
            limp: 'The button will probably raise, and you will face that raise with a weak hand.',
            iso: 'Seven-six suited is a limping hand, not a raising one.',
          }),
          correct: 'fold',
          why: 'Do not limp when a player who raises limpers is still to act: you would face that raise with a weak hand.',
        },
        play: 'Fold',
        expect: { by: 'limp', play: 'fold' },
      },
      {
        spot: at('CO', 'JTs', [limp('UTG')], RAISER),
        focus: ['BTN'],
        head: 'With a raiser behind',
        text: 'Raise your stronger hands yourself and fold the rest. Jack-ten suited is one of the six stronger optional raises: raise to 4bb.',
        callout: { kind: 'watch', text: 'The book does not say where "stronger" stops. This app draws the line at those six: raise them, and fold your other limping hands.' },
        play: 'Raise to 4bb',
        expect: { by: 'limp', play: 'iso' },
      },
      {
        table: false,
        head: 'Who limped, in short',
        text: 'Plus: the default range, changed by who limped.',
        rows: [
          ['Limper folds a lot', 'Add the optional raises: always the six stronger ones'],
          ['Limper calls a lot', 'Raise the default range only'],
          [`Limper has ${SHORT_STACK.max}bb or less`, `Raise only ${SHORT_STACK.text}`],
          ['A raiser behind', 'Never limp'],
        ],
      },
      {
        spot: at('BTN', 'ATs', [limp('CO')], { notes: { CO: 'Plays 44% of hands, raises 5%' }, stats: { CO: [44, 5] } }),
        head: 'Your turn',
        ask: {
          q: 'The cutoff limps: a player who plays 44% of hands and raises 5%. You have ace-ten suited on the button. What do you do?',
          options: plays({
            fold: 'Too tight. Ace-ten suited is well worth 1bb in position.',
            iso: 'This limper plays 44% of hands and will not fold. The six stronger optional raises go in only against a limper who folds a lot.',
          }),
          correct: 'limp',
          why: 'A player who plays 44% of hands calls a lot, so raise only the default range: ace-ten suited limps behind.',
        },
        expect: { by: 'limp', play: 'limp' },
      },
    ],
  },
];
