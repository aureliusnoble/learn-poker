// Walkthroughs for the chapter "The blinds". See js/walkthrough.js for what a step may carry.
//
// Four lessons, in the order of the chapter's path:
//   bl-who      a steal, and what a read on the blinds changes   -> Steal or fold, on the button
//   bl-size     the size, the 3-bettor, the other seats          -> Steal or fold, every seat
//   bl-defend   fold, call or 3-bet when a late seat raises      -> Call, 3-bet or fold
//   bl-steal    the sums behind the small raise                  -> The sums (more practice)
// Ranges and figures are read from the data, so a chart here cannot disagree
// with the drills or the cheat sheet. A step holds one idea, and a rule is
// asked before it is told.
import { MODERATE_ADDS, PREFER_CALL, DEFENCE, BREAK_EVEN, whole } from '../blinds.js';
import { POSITIONS } from '../preflop-ranges.js';
import { POSITION_RULE } from '../cards.js';
import { rankWord } from '../../ranges.js';

const raise = (seat, to = 3) => [seat, 'raise', to];
const rangeOf = (seat) => {
  const p = POSITIONS.find((x) => x.id === seat);
  return [...p.pairs, ...p.suited, ...p.offsuit];
};
// 'K8s' -> 'king-eight suited'
const words = (hand) => `${rankWord(hand[0])}-${rankWord(hand[1])} ${hand[2] === 's' ? 'suited' : 'offsuit'}`;
const listed = (hands) => `${hands.slice(0, -1).map(words).join(', ')} and ${words(hands[hands.length - 1])}`;

// The folds each raise needs, as the lessons say them: 67%, 63%.
const [AT_3, AT_25] = BREAK_EVEN.map(([, pct]) => whole(pct));

const FOLDS = 'Folds a lot: 80% of steals';
const CALLS = 'Calls a lot: rarely folds to a steal';
const THREE_BETS = 'Raises a lot: 3-bets steals often';
const BOTH_FOLD = { reads: { SB: 'nit', BB: 'nit' }, notes: { SB: FOLDS, BB: FOLDS } };
const ONE_FOLDS = { reads: { SB: 'nit' }, notes: { SB: FOLDS } };
const ONE_CALLS = { reads: { SB: 'nit', BB: 'station' }, notes: { SB: FOLDS, BB: CALLS } };
const BB_CALLS = { reads: { BB: 'station' }, notes: { BB: CALLS } };
const BB_3BETS = { reads: { BB: 'aggro3b' }, notes: { BB: THREE_BETS } };
const BB_FOLDS = { reads: { BB: 'nit' }, notes: { BB: FOLDS } };
const seat = (name) => (hand, more = {}) => ({ players: 6, hero: { seat: name, hand }, ...more });
const btn = seat('BTN');
const co = seat('CO');
const sb = seat('SB');
const bb = seat('BB');

// The three answers of the drill "Steal or fold", each wrong one with what is wrong with it here.
const steals = (why) => [
  { id: 'fold', label: 'Fold', why: why.fold },
  { id: 'std', label: 'Raise 3bb', why: why.std },
  { id: 'small', label: 'Raise 2.5bb', why: why.small },
];
const defends = (toCall, why) => [
  { id: 'fold', label: 'Fold', why: why.fold },
  { id: 'call', label: `Call ${toCall}bb`, why: why.call },
  { id: '3bet', label: '3-bet', why: why['3bet'] },
];

export default [
  {
    id: 'bl-who',
    chapter: 'blinds',
    title: 'Stealing the blinds',
    blurb: 'What a steal is, and what a read on the blinds changes.',
    practice: { route: 'bl-steal', label: 'Steal or fold', params: { filter: 'who' } },
    steps: [
      {
        spot: btn('K7s'),
        head: 'Folded to you on the button',
        text: 'Same: with no read, a steal is your opening raise. Plus: a read on the blinds can add hands and change the size. Everyone has folded, and only the two blinds are left.',
        callout: { kind: 'term', title: 'Steal', text: 'A raise from the cutoff, the button or the small blind when everyone before you has folded. You hope the blinds fold.' },
      },
      {
        spot: btn('T8o'),
        head: 'No read on the blinds',
        text: 'A new hand: ten-eight offsuit on the button, and everyone has folded to you. You have no read on the two blinds.',
        ask: {
          q: 'What do you do?',
          options: steals({
            std: 'The button opens ten-nine offsuit, but not ten-eight offsuit. With no read, keep to your normal range.',
            small: 'A smaller raise does not make the hand playable. With no read, keep to your normal range.',
          }),
          correct: 'fold',
          why: 'Ten-eight offsuit is just outside your button range from chapter 2, and with no read you keep to that range.',
        },
        play: 'Fold',
        expect: { by: 'steal', play: 'fold' },
      },
      {
        head: 'A steal you already know',
        text: 'With no read, a steal is the opening raise of chapter 2: the same hands, the same size.',
        callout: { kind: 'rule', title: 'No read', text: 'Your normal range, and a raise to 3bb.' },
      },
      {
        chart: { lit: rangeOf('BTN'), also: MODERATE_ADDS.BTN, focus: 'T8o' },
        head: 'The optional steals',
        text: `The strong colour is your normal button range. The pale squares are ${MODERATE_ADDS.BTN.length} more hands just below it: the **optional steals**. Ten-eight offsuit (ringed) is one of them.`,
      },
      {
        spot: btn('T8o', BOTH_FOLD),
        head: 'Both blinds fold a lot',
        text: 'The same hand, but now you have a read: each blind folds to 80% of steals.',
        ask: {
          q: 'What do you do with ten-eight offsuit?',
          options: steals({
            fold: 'These blinds fold so often that a small raise pays for itself, whatever you hold.',
            std: 'Raising is right. But against blinds that fold this much, a smaller raise wins the same 1.5bb and risks less.',
          }),
          correct: 'small',
          why: 'Against blinds that fold this much a small raise pays for itself, so the optional steals come in, at 2.5bb.',
        },
        after: btn('T8o', { ...BOTH_FOLD, action: [raise('BTN', 2.5)] }),
        play: 'Raise to 2.5bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        head: 'A smaller raise',
        text: 'It wins the same 1.5bb and risks less. The book gives the small raise as 2bb to 2.5bb. This app always uses 2.5bb, so there is one number to learn.',
        callout: { kind: 'rule', title: 'Both blinds fold a lot', text: 'Add the optional steals, and raise to 2.5bb.' },
      },
      {
        spot: btn('T8o', ONE_FOLDS),
        head: 'A read on one blind',
        ask: {
          q: 'Now only the small blind folds a lot, and you have no read on the big blind. What do you do with ten-eight offsuit?',
          options: steals({
            std: 'Ten-eight offsuit is an optional steal. It needs both blinds to fold a lot, and you have a read on one.',
            small: 'The optional steals and the small raise both need a read on both blinds. You have a read on one.',
          }),
          correct: 'fold',
          why: 'Both blinds have to fold, so a read on one of them is no read: back to your normal range.',
        },
        play: 'Fold',
        expect: { by: 'steal', play: 'fold' },
      },
      {
        spot: btn('T8o', ONE_CALLS),
        head: 'A blind who calls a lot',
        ask: {
          q: 'The small blind folds a lot, but the big blind calls a lot. What do you do with ten-eight offsuit?',
          options: steals({
            std: 'The big blind rarely folds, and ten-eight offsuit is not a hand that wants a call.',
            small: 'The small raise is for blinds that fold a lot. This big blind calls.',
          }),
          correct: 'fold',
          why: 'The big blind rarely folds, so the two will not both fold often enough, whatever the small blind does.',
        },
        play: 'Fold',
        expect: { by: 'steal', play: 'fold' },
      },
      {
        table: false,
        head: 'Stealing, in short',
        text: 'Same: with no read, a steal is your opening raise.',
        rows: [
          ['No read', 'Normal range, 3bb'],
          ['Both blinds fold a lot', 'Add the optional steals, 2.5bb'],
          ['Only one folds a lot', 'That is no read: normal range, 3bb'],
          ['A blind calls a lot', 'No optional steals, 3bb. Your weakest opens may fold'],
        ],
      },
      {
        spot: btn('K7s', BOTH_FOLD),
        head: 'Your turn',
        ask: {
          q: 'King-seven suited is in your normal button range. Both blinds fold to 80% of steals. What do you do?',
          options: steals({
            fold: 'King-seven suited is in your normal button range. You raise it against anyone.',
            std: 'Raising is right. But these blinds fold a lot, so the raise is the small one.',
          }),
          correct: 'small',
          why: 'Your normal range still raises against blinds that fold a lot, and the raise is 2.5bb.',
        },
        after: btn('K7s', { ...BOTH_FOLD, action: [raise('BTN', 2.5)] }),
        expect: { by: 'steal', play: 'open' },
      },
    ],
  },
  {
    id: 'bl-size',
    chapter: 'blinds',
    title: 'The blinds decide the size',
    blurb: 'A blind who 3-bets a lot, hands that want a call, and the other stealing seats.',
    practice: { route: 'bl-steal', label: 'Steal or fold' },
    steps: [
      {
        spot: btn('TT', BB_3BETS),
        focus: ['BB'],
        head: 'A blind who 3-bets a lot',
        text: 'Plus: your open, with one change of size. Against some blinds it is 2.5bb. This big blind re-raises steals often, so the optional steals stay out.',
      },
      {
        head: 'What a 3-bet costs you',
        text: 'You have pocket tens: a raise against anyone. But each time you raise and then fold to a 3-bet, you lose your raise.',
        ask: {
          q: 'The big blind 3-bets a lot. How big do you raise?',
          options: [
            { id: 'small', label: '2.5bb' },
            { id: 'std', label: '3bb', why: 'That is the size with no read. Against a blind who 3-bets a lot, risk less.' },
            { id: 'big', label: '4bb', why: 'A bigger raise loses more each time you have to fold to the 3-bet.' },
          ],
          correct: 'small',
          why: 'Against a blind who 3-bets a lot, raise to 2.5bb: each time you fold to a 3-bet you lose less.',
        },
        after: btn('TT', { ...BB_3BETS, action: [raise('BTN', 2.5)] }),
        play: 'Raise to 2.5bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        spot: btn('AJs', BB_CALLS),
        focus: ['BB'],
        head: 'Some hands want a call',
        text: 'Not every button raise is a steal. About the top 10% of hands are ahead of what calls them, so a call is welcome.',
        ask: {
          q: 'Ace-jack suited, and the big blind calls a lot. What do you do?',
          options: steals({
            fold: 'Ace-jack suited is far too strong to fold on the button, whoever is in the blinds.',
            small: 'The small raise is for blinds that fold a lot or 3-bet a lot. This one does neither.',
          }),
          correct: 'std',
          why: 'Ace-jack suited is ahead of the hands that call it, so it raises against anyone, at your normal 3bb.',
        },
        after: btn('AJs', { ...BB_CALLS, action: [raise('BTN')] }),
        play: 'Raise to 3bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        table: false,
        head: 'Hands that want a call',
        text: 'They are close to the hands you open in middle position. Raise them whoever is in the blinds.',
        rows: [['Wants a call', PREFER_CALL.join(', ')], ['The rest of your range', 'Hopes they fold']],
      },
      {
        spot: btn('AKs', BOTH_FOLD),
        head: 'A strong hand, blinds that fold',
        text: 'Your cards decide whether you raise. Now for the size.',
        ask: {
          q: 'Ace-king suited, and both blinds fold to 80% of steals. How big do you raise?',
          options: [
            { id: 'small', label: '2.5bb' },
            { id: 'std', label: '3bb', why: 'These blinds fold a lot, so the raise is 2.5bb with every hand you play.' },
            { id: 'big', label: '4bb', why: 'A bigger raise risks more to win the same 1.5bb. And the size never depends on your cards.' },
          ],
          correct: 'small',
          why: 'Against blinds that fold a lot the raise is 2.5bb with every hand, so the size tells them nothing about your cards.',
        },
        after: btn('AKs', { ...BOTH_FOLD, action: [raise('BTN', 2.5)] }),
        play: 'Raise to 2.5bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        table: false,
        head: 'The size goes by the blinds',
        text: 'Never by your cards.',
        rows: [
          ['No read', 'Raise to 3bb'],
          ['Both blinds fold a lot', 'Raise to 2.5bb'],
          ['A blind 3-bets a lot', 'Raise to 2.5bb'],
          ['A blind calls a lot', 'Raise to 3bb'],
        ],
      },
      {
        chart: { lit: rangeOf('CO'), also: MODERATE_ADDS.CO, focus: '65s' },
        head: 'Each seat has its own optional steals',
        text: `This is the cutoff. Its normal range is smaller than the button's, and it has only ${MODERATE_ADDS.CO.length} optional steals: ${listed(MODERATE_ADDS.CO)}.`,
      },
      {
        spot: sb('JTo', BB_FOLDS),
        head: 'From the small blind',
        text: 'Here only one player has to fold. But if the big blind calls, you act first on every later round. So the small blind steals with the cutoff\'s hands.',
        ask: {
          q: 'Jack-ten offsuit, and the big blind folds to 80% of steals. What do you do?',
          options: steals({
            fold: 'Jack-ten offsuit is an optional steal, and this big blind folds four times in five. That is when they come in.',
            std: 'Raising is right. But against a blind that folds a lot, the raise is the small one.',
          }),
          correct: 'small',
          why: 'Only the big blind has to fold, and it folds four times in five, so the optional steals come in at 2.5bb.',
        },
        after: sb('JTo', { ...BB_FOLDS, action: [raise('SB', 2.5)] }),
        play: 'Raise to 2.5bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        table: false,
        head: 'The whole steal, in short',
        text: 'Plus: your open, at 2.5bb against blinds who fold a lot or 3-bet a lot.',
        rows: [
          ['Hands that want a call', 'Raise against anyone'],
          ['Optional steals', 'Only when every blind left to act folds a lot'],
          ['The size', 'Goes by the blinds: 2.5bb if they fold a lot or 3-bet a lot'],
          ['Small blind', 'Steals with the cutoff\'s hands'],
        ],
      },
      {
        spot: co('65s'),
        head: 'Your turn',
        ask: {
          q: 'Everyone has folded to you in the cutoff. You have no read on the blinds. What do you do with six-five suited?',
          options: steals({
            std: 'An optional steal needs a read that both blinds fold a lot. You have none.',
            small: 'The small raise needs that read as well.',
          }),
          correct: 'fold',
          why: 'An optional steal with no read: fold.',
        },
        play: 'Fold',
        expect: { by: 'steal', play: 'fold' },
        base: 'No read',
        whatIf: [
          {
            label: 'Both blinds fold a lot',
            spot: co('65s', BOTH_FOLD),
            text: 'Now the optional steals come in, at the small size.',
            play: 'Raise to 2.5bb',
            expect: { by: 'steal', play: 'open' },
          },
        ],
      },
    ],
  },
  {
    id: 'bl-defend',
    chapter: 'blinds',
    title: 'Defending your blind',
    blurb: 'A late seat raises and you have a blind in the pot: fold, call or 3-bet.',
    // A line under the lesson where its seat or its pot cannot happen at your table (js/players.js).
    notes: { 3: 'No chart for a small-blind raise.' },
    practice: { route: 'bl-defend', label: 'Call, 3-bet or fold' },
    steps: [
      {
        spot: bb('22', { action: [raise('BTN')] }),
        head: 'The button raises, you are in the big blind',
        text: 'Same: a blind 3-bets the hands of chapter 3. Instead of the calling charts: a list for each blind. The button raises, and you hold twos.',
        callout: { kind: 'rule', title: 'The aim', text: 'You post a blind before you see your cards, so these two seats lose a little. Aim to lose as little as you can.' },
      },
      {
        head: 'The price of a call',
        text: 'There is 4.5bb in the pot. Calling costs you 2bb more, which makes the pot 6.5bb.',
        ask: {
          q: 'About what share of that 6.5bb pot would your 2bb be?',
          options: [
            { id: 'fifth', label: 'A fifth', why: '2 is a fifth of 10. This pot is only 6.5bb, so your share is bigger.' },
            { id: 'third', label: 'A third' },
            { id: 'half', label: 'A half', why: 'Half would be 2 out of 4. Count the whole pot once your call is in: 6.5bb.' },
          ],
          correct: 'third',
          why: '2 ÷ 6.5 = 31%, a little under a third.',
        },
      },
      {
        head: 'Pot odds',
        text: 'Win the hand more often than the price, and the call pays.',
        callout: { kind: 'term', title: 'Pot odds', text: 'The price of a call: your call ÷ the pot after you call. Here 2 ÷ 6.5 = 31%.' },
      },
      {
        spot: sb('22', { action: [raise('BTN')] }),
        head: 'The price from the small blind',
        text: 'In the small blind only half a blind of yours is in. The call costs 2.5bb, and the pot would be 7bb.',
        ask: {
          q: 'Is that price better or worse than the big blind\'s 31%?',
          options: [
            { id: 'better', label: 'Better', why: 'You have less in the pot already, so you pay more to call.' },
            { id: 'same', label: 'The same', why: 'The pot is nearly the same size, but you pay 2.5bb for it, not 2bb.' },
            { id: 'worse', label: 'Worse' },
          ],
          correct: 'worse',
          why: '2.5 ÷ 7 = 36%: the same call costs more from the small blind.',
        },
      },
      {
        spot: bb('22', { action: [raise('BTN'), ['SB', 'call']] }),
        head: 'The small blind calls first',
        text: 'Back in the big blind. This time the small blind calls, so 7bb is in the pot, and your 2bb would make it 9bb.',
        ask: {
          q: 'Is your price better or worse than 31% now?',
          options: [
            { id: 'better', label: 'Better' },
            { id: 'same', label: 'The same', why: 'You still pay 2bb, but the pot is bigger: 9bb, not 6.5bb.' },
            { id: 'worse', label: 'Worse', why: 'A second player has paid into the pot, so the same 2bb buys a share of more.' },
          ],
          correct: 'better',
          why: '2 ÷ 9 = 22%: a caller in front makes your price better.',
        },
      },
      {
        spot: bb('22', { action: [raise('BTN')] }),
        head: 'Why not call with everything',
        text: 'At a price of 31%, almost any two cards look good enough. But you act first on every later round, and a hand played out of position wins fewer pots than its cards deserve.',
        callout: { kind: 'why', text: 'So the price is a reason to play more hands than usual, not every hand.' },
      },
      {
        head: 'The big blind calls many hands',
        text: 'Nobody is left to raise behind the big blind, and its price is the best at the table.',
        ask: {
          q: 'The button raises and the small blind folds. You have pocket twos in the big blind. What do you do?',
          options: defends(2, {
            fold: 'At this price, and with nobody left to act behind you, the big blind calls with every pair up to tens.',
            '3bet': 'The 3-bets are the hands that are ahead of a late raiser: jacks or better and the big aces. Twos are not.',
          }),
          correct: 'call',
          why: 'The big blind calls every pair from tens down to twos.',
        },
        after: bb('22', { action: [raise('BTN'), ['BB', 'call']] }),
        play: 'Call 2bb',
        expect: { by: 'defend', play: 'call' },
      },
      {
        spot: sb('22', { action: [raise('BTN')] }),
        head: 'The same pair in the small blind',
        ask: {
          q: 'The button raises. You have pocket twos in the small blind: the price is 36%, and the big blind is still to act. What do you do?',
          options: defends(2.5, {
            call: 'The price is worse here, and the big blind can still re-raise or call behind you.',
            '3bet': 'The 3-bets are jacks or better and the big aces. Twos are not ahead of a late raiser.',
          }),
          correct: 'fold',
          why: 'The big blind can re-raise, or call and leave you first to act against two players, so small pairs fold.',
        },
        play: 'Fold',
        expect: { by: 'defend', play: 'fold' },
      },
      {
        spot: sb('AQo', { action: [raise('CO')] }),
        head: '3-bet your best hands',
        text: 'A new hand. These are the same 3-bets as chapter 3 against a cutoff or button raise, at the same size out of position.',
        ask: {
          q: 'The cutoff raises to 3bb. You have ace-queen offsuit in the small blind. What do you do?',
          options: defends(2.5, {
            fold: 'Ace-queen offsuit is ahead of most hands a late raiser holds. It is far too strong to fold.',
            call: 'Ace-queen offsuit is ahead of most hands a late raiser holds, so it wants more chips in.',
          }),
          correct: '3bet',
          why: 'Ace-queen offsuit is ahead of most hands a late raiser holds, so it 3-bets from either blind: 3.5 × 3bb = 10.5bb.',
        },
        after: sb('AQo', { action: [raise('CO'), raise('SB', 10.5)] }),
        play: '3-bet to 10.5bb',
        expect: { by: 'defend', play: '3bet' },
      },
      {
        head: 'The 3-bets from the blinds',
        text: 'Against a raiser who opens many hands (the book says half of them or more), add the optional 3-bets of chapter 3.',
        rows: [
          ['3-bet from either blind', DEFENCE.value3bet.join(', ')],
          ['The size', `3.5 × their raise. ${POSITION_RULE}`],
        ],
        base: 'They raise to 3bb',
        whatIf: [
          {
            label: 'They raise to 2.5bb',
            spot: sb('AQo', { action: [raise('CO', 2.5)] }),
            text: 'The same play, and the 3-bet is still 3.5 times their raise: 3.5 × 2.5bb = 8.75bb, so 9bb. These ranges hold against a late raise of 2.5bb or 3bb.',
            play: '3-bet to 9bb',
            expect: { by: 'defend', play: '3bet' },
          },
        ],
      },
      {
        chart: { lit: DEFENCE.SB.call, also: DEFENCE.value3bet, focus: 'QTo' },
        head: 'What the small blind calls',
        text: 'The strong colour is what the small blind calls: sevens to tens, and two cards ten or higher that are not 3-bets. The pale squares are the 3-bets. Look for queen-ten offsuit (ringed).',
      },
      {
        spot: sb('QTo', { action: [raise('BTN')] }),
        head: 'Two big cards',
        ask: {
          q: 'The button raises to 3bb. You have queen-ten offsuit in the small blind. What do you do?',
          options: defends(2.5, {
            call: 'Two cards ten or higher usually call from the small blind, but queen-ten offsuit is one of the two that fold.',
            '3bet': 'The 3-bets are jacks or better, ace-jack suited or better, and ace-queen offsuit or better.',
          }),
          correct: 'fold',
          why: 'The small blind calls two cards ten or higher, with two exceptions: queen-ten offsuit and jack-ten offsuit fold.',
        },
        play: 'Fold',
        expect: { by: 'defend', play: 'fold' },
      },
      {
        chart: { lit: DEFENCE.BB.call, also: DEFENCE.value3bet },
        head: 'What the big blind adds',
        text: 'The big blind calls all of that and much more: pairs down to twos, every suited ace, suited connectors down to six-five, and offsuit hands down to ace-seven, king-nine, queen-nine, jack-nine and ten-nine.',
      },
      {
        table: false,
        head: 'Defending, in short',
        text: 'Same 3-bets as chapter 3. Instead of the calling charts: a list for each blind. The book gives these lists for cutoff and button raises only, and none against UTG or MP.',
        rows: [
          ['3-bet', 'The same as chapter 3: jacks or better, AJs+, AQo+'],
          ['Big blind', 'Calls many hands: the best price, and nobody behind'],
          ['Small blind', 'Calls few hands: a worse price, and the big blind behind'],
        ],
      },
      {
        spot: bb('QTo', { action: [raise('BTN')] }),
        head: 'Your turn',
        ask: {
          q: 'The button raises to 3bb and the small blind folds. You have queen-ten offsuit in the big blind. What do you do?',
          options: defends(2, {
            fold: 'The big blind has a better price than the small blind, and nobody can raise behind it.',
            '3bet': 'The 3-bets are jacks or better, ace-jack suited or better, and ace-queen offsuit or better.',
          }),
          correct: 'call',
          why: 'The big blind calls offsuit queens down to queen-nine: in the blinds, your seat decides as much as your hand.',
        },
        after: bb('QTo', { action: [raise('BTN'), ['BB', 'call']] }),
        expect: { by: 'defend', play: 'call' },
      },
    ],
  },
  {
    id: 'bl-steal',
    chapter: 'blinds',
    title: 'The sums behind a steal',
    blurb: 'How often a steal has to work, and why the small raise is small.',
    practice: { route: 'bl-sums', label: 'The sums', params: { filter: 'steal' } },
    steps: [
      {
        spot: btn('K7s', { action: [raise('BTN')] }),
        head: 'What you risk, what you win',
        text: 'Same plays as before: this lesson is the sums behind them. You raise to 3bb. If both blinds fold, you win 1.5bb. If one plays on, count your 3bb as lost.',
        ask: {
          q: 'Out of 3 steals like this, how many must work for you to break even?',
          options: [
            { id: '1', label: '1 of the 3', why: 'One steal wins 1.5bb, and the two that fail cost 6bb.' },
            { id: '2', label: '2 of the 3' },
            { id: '3', label: 'All 3', why: 'Three wins would put you 4.5bb ahead. To be level you need fewer.' },
          ],
          correct: '2',
          why: 'Two steals win 1.5bb each, 3bb in all, and the one that fails costs 3bb.',
        },
      },
      {
        head: 'The break-even sum',
        text: 'It is your raise as a share of the pot once the raise is in.',
        callout: { kind: 'rule', title: 'Break-even', text: `Risk ÷ (risk + reward). Here 3 ÷ (3 + 1.5) = 3 ÷ 4.5 = ${AT_3}: two times in three.` },
      },
      {
        spot: btn('K7s', { action: [raise('BTN', 2.5)] }),
        head: 'A smaller raise',
        text: 'Now you raise to 2.5bb. You risk less to win the same 1.5bb.',
        ask: {
          q: 'How often must the blinds fold this time?',
          options: [
            { id: '50', label: '50%', why: 'That would be right if you risked 1.5bb to win 1.5bb. You still risk more than you win.' },
            { id: '63', label: AT_25 },
            { id: '67', label: AT_3, why: 'That is the figure for 3bb. You risk less now, so you need fewer folds.' },
          ],
          correct: '63',
          why: `2.5 ÷ (2.5 + 1.5) = 2.5 ÷ 4 = ${AT_25}.`,
        },
      },
      {
        table: false,
        head: 'What each size needs',
        text: 'The less you risk, the fewer folds you need.',
        rows: BREAK_EVEN.map(([size, pct]) => [`Raise to ${size}bb`, `Needs ${whole(pct)} folds`]),
      },
      {
        spot: btn('K7s', BOTH_FOLD),
        head: 'Both blinds have to fold',
        text: 'Each blind folds to 80% of steals. Your steal works only when both of them fold.',
        ask: {
          q: 'How often do both blinds fold?',
          options: [
            { id: '80', label: '80%', why: 'That is one blind alone. The other has to fold as well, and sometimes it will not.' },
            { id: '72', label: '72%', why: 'Too high. Of the 80 times in 100 that the small blind folds, the big blind folds in only 80%.' },
            { id: '64', label: '64%' },
          ],
          correct: '64',
          why: 'Of 100 steals the small blind folds 80 times, and the big blind folds in 80% of those: 64.',
        },
      },
      {
        head: 'Two blinds',
        text: 'One blind folding is not enough.',
        callout: { kind: 'rule', title: 'Two blinds', text: 'Multiply the two, as with two limpers in chapter 5: 80% of 80% is 64%. Both folding is always rarer than either one alone.' },
      },
      {
        head: 'Is 64% enough?',
        text: `Both blinds fold 64% of the time. A 3bb raise needs ${AT_3} folds, and a 2.5bb raise needs ${AT_25}.`,
        ask: {
          q: 'Which size of raise pays for itself, even if you lose every hand that gets called?',
          options: [
            { id: '3', label: '3bb', why: `A 3bb raise needs ${AT_3} folds and these blinds give 64%. It falls just short.` },
            { id: '2.5', label: '2.5bb' },
            { id: 'both', label: 'Both', why: `Only one does. A 3bb raise needs ${AT_3} folds and these blinds give 64%.` },
          ],
          correct: '2.5',
          why: `64% is more than the ${AT_25} a 2.5bb raise needs, and less than the ${AT_3} a 3bb raise needs.`,
        },
        after: btn('K7s', { ...BOTH_FOLD, action: [raise('BTN', 2.5)] }),
        play: 'Raise to 2.5bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        spot: btn('K7s', { ...BOTH_FOLD, action: [raise('BTN', 2.5), ['BB', 'call']] }),
        head: 'And when they call anyway',
        text: 'The sum counts every call as a lost hand. It is not: on the button you act last on every later round. So the real bar is a little lower than the sum says.',
        callout: { kind: 'why', text: 'This is why the raise is smaller against blinds that fold a lot: the same 1.5bb to win, and less at risk.' },
      },
      {
        // Words and a sum: without the table, the three answers fit on the screen.
        table: false,
        head: 'Your turn',
        text: `New blinds. The small blind folds to 90% of steals and the big blind to 60%. A 2.5bb raise needs ${AT_25} folds.`,
        ask: {
          q: 'Do the folds alone pay for a 2.5bb raise?',
          options: [
            { id: 'one', label: 'They do: the small blind folds 90%', why: 'One blind is not enough. Both have to fold.' },
            { id: 'avg', label: 'They do: together they fold 75%', why: '75% is the average of the two. Both have to fold, so multiply: 90% of 60%.' },
            { id: 'short', label: 'They do not: together they fold 54%' },
          ],
          correct: 'short',
          why: `Both fold 54% of the time (90% of 60%), which is under the ${AT_25} a 2.5bb raise needs.`,
        },
      },
    ],
  },
];
