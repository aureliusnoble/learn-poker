// Walkthroughs for the chapter "The blinds". See js/walkthrough.js for what a step may carry.
//
// Three lessons, one for each of the chapter's range and sum drills:
//   bl-steal    what a steal is and how often it must work        -> The sums
//   bl-who      which hands to steal with, and how big            -> Steal the blinds
//   bl-defend   fold, call or 3-bet when a late seat raises       -> Defend your blind
// Ranges and figures are read from the data, so a chart here cannot disagree
// with the drills or the cheat sheet.
import { MODERATE_ADDS, PREFER_CALL, DEFENCE, BREAK_EVEN, whole } from '../blinds.js';
import { POSITIONS } from '../preflop-ranges.js';
import { rankWord } from '../../ranges.js';

const raise = (seat, to = 3) => [seat, 'raise', to];
const rangeOf = (seat) => {
  const p = POSITIONS.find((x) => x.id === seat);
  return [...p.pairs, ...p.suited, ...p.offsuit];
};
// 'K8s' -> 'king-eight suited'
const words = (hand) => `${rankWord(hand[0])}-${rankWord(hand[1])} ${hand[2] === 's' ? 'suited' : 'offsuit'}`;
const listed = (hands) => `${hands.slice(0, -1).map(words).join(', ')} and ${words(hands[hands.length - 1])}`;

// The folds each raise needs, as the lessons say them: 67%, 63%, 57%.
const [AT_3, AT_25] = BREAK_EVEN.map(([, pct]) => whole(pct));

const TIGHT = 'Folds to 80% of steals';
const NITS = { reads: { SB: 'nit', BB: 'nit' }, notes: { SB: TIGHT, BB: TIGHT } };
const seat = (name) => (hand, more = {}) => ({ players: 6, hero: { seat: name, hand }, ...more });
const btn = seat('BTN');
const co = seat('CO');
const sb = seat('SB');
const bb = seat('BB');

export default [
  {
    id: 'bl-steal',
    chapter: 'blinds',
    title: 'Stealing the blinds',
    blurb: 'What a steal is, and how often it has to work.',
    practice: { route: 'bl-sums', label: 'The sums', params: { filter: 'steal' } },
    steps: [
      {
        spot: btn('K7s'),
        head: 'Folded to you on the button',
        text: 'Everyone before you has folded. Only the two blinds are left to act, and their 1.5bb is sitting in the middle.',
        callout: { kind: 'term', title: 'Steal', text: 'A raise from the cutoff, the button or the small blind when everyone before you has folded. You hope the blinds fold, and you win their 1.5bb without seeing a flop.' },
      },
      {
        spot: btn('K7s', { action: [raise('BTN')] }),
        head: 'What you risk, what you win',
        text: 'You raise to 3bb. If both blinds fold, you win their 1.5bb. If one of them plays on, count your 3bb as lost: that is the worst case.',
        ask: {
          q: 'Out of 3 steals like this, how many must work for you to break even?',
          options: [
            { id: '1', label: '1 of the 3', why: 'One steal wins 1.5bb, and the two that fail cost 6bb.' },
            { id: '2', label: '2 of the 3' },
            { id: '3', label: 'All 3', why: 'Three wins would put you 4.5bb ahead. To be level you need fewer.' },
          ],
          correct: '2',
          why: 'Two steals win 1.5bb each: 3bb. The one that fails costs 3bb. You are level.',
        },
        callout: { kind: 'rule', title: 'Break-even', text: `Risk ÷ (risk + reward). Here 3 ÷ (3 + 1.5) = 3 ÷ 4.5 = ${AT_3}: two times in three. It is your raise as a share of the pot once the raise is in.` },
      },
      {
        spot: btn('K7s', { action: [raise('BTN', 2.5)] }),
        head: 'A smaller raise needs fewer folds',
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
        rows: BREAK_EVEN.map(([size, pct]) => [`Raise to ${size}bb`, `Needs ${whole(pct)} folds`]),
        callout: { kind: 'rule', title: 'The size', text: 'Your normal open is still 3bb. This chapter adds the one exception: 2.5bb, when you know the blinds fold a lot or 3-bet a lot. The next lesson shows when.' },
      },
      {
        spot: btn('K7s', NITS),
        head: 'Both blinds have to fold',
        text: 'Now suppose you know the blinds. Each one folds to 80% of steals. Your steal works only when both of them fold.',
        ask: {
          q: 'How often do both blinds fold?',
          options: [
            { id: '80', label: '80%', why: 'That is one blind alone. The other has to fold as well, and sometimes it will not.' },
            { id: '72', label: '72%', why: 'Too high. Of the 80 times in 100 that the small blind folds, the big blind folds in only 80%.' },
            { id: '64', label: '64%' },
          ],
          correct: '64',
          why: 'Of 100 steals, the small blind folds 80 times. In 80% of those 80, the big blind folds too: 64. So both fold 64% of the time.',
        },
        callout: { kind: 'rule', title: 'Two blinds', text: 'Multiply the two: 80% of 80% is 64%. Both folding is always rarer than either one alone.' },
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
        after: btn('K7s', { ...NITS, action: [raise('BTN', 2.5)] }),
        callout: { kind: 'why', text: 'This is why the raise is smaller against blinds that fold a lot: the same 1.5bb to win, and less at risk.' },
        play: 'Raise to 2.5bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        spot: btn('K7s', { ...NITS, action: [raise('BTN', 2.5), ['BB', 'call']] }),
        head: 'And when they call anyway',
        text: [
          'The sum counts every call as a lost hand. It is not. On the button you act last on the flop, the turn and the river, and a blind playing out of position makes more mistakes than you do.',
          'So the real bar is a little lower than the sum says.',
        ],
      },
      {
        // Words and a sum: without the table, the three answers fit on the screen.
        table: false,
        head: 'Your turn',
        text: `A new hand on the button, against new blinds. The small blind folds to 90% of steals and the big blind to 60%. A 2.5bb raise needs ${AT_25} folds.`,
        ask: {
          q: 'Do the folds alone pay for a 2.5bb raise?',
          options: [
            { id: 'one', label: 'They do: the small blind folds 90%', why: 'One blind is not enough. Both have to fold.' },
            { id: 'avg', label: 'They do: together they fold 75%', why: '75% is the average of the two. Both have to fold, so multiply: 90% of 60%.' },
            { id: 'short', label: 'They do not: together they fold 54%' },
          ],
          correct: 'short',
          why: `Both fold 54% of the time (90% of 60%). That is under the ${AT_25} a 2.5bb raise needs, so the folds alone do not pay for it. Which hands you raise anyway is the next lesson.`,
        },
      },
    ],
  },
  {
    id: 'bl-who',
    chapter: 'blinds',
    title: 'Who is in the blinds',
    blurb: 'Which hands to steal with, and how big to raise, depends on the players left to act.',
    practice: { route: 'bl-steal', label: 'Steal the blinds' },
    steps: [
      {
        spot: btn('T8o'),
        head: 'No read on the blinds',
        text: 'Ten-eight offsuit on the button, and everyone has folded to you. You know nothing about the two blinds.',
        ask: {
          q: 'What do you do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'std', label: 'Raise 3bb', why: 'The button opens ten-nine offsuit, but not ten-eight offsuit. With no read, keep to your normal range.' },
            { id: 'small', label: 'Raise 2.5bb', why: 'A smaller raise does not make the hand playable. With no read, keep to your normal range.' },
          ],
          correct: 'fold',
          why: 'Ten-eight offsuit is just outside your normal button range from chapter 2. With no read on the blinds, that range and a 3bb raise are the whole plan.',
        },
        callout: { kind: 'rule', title: 'No read', text: 'Your normal range, and a raise to 3bb.' },
        play: 'Fold',
        expect: { by: 'steal', play: 'fold' },
      },
      {
        chart: { lit: rangeOf('BTN'), also: MODERATE_ADDS.BTN, focus: 'T8o' },
        head: 'The extra hands',
        text: `The strong colour is your normal button range. The pale squares are ${MODERATE_ADDS.BTN.length} more hands that sit just below it. Ten-eight offsuit (ringed) is one of them.`,
        callout: { kind: 'term', title: 'Extra hands', text: 'Hands just outside a seat\'s normal range. They are too weak to raise against just anyone. You add them only against blinds you know fold a lot.' },
      },
      {
        spot: btn('T8o', NITS),
        head: 'Both blinds fold a lot',
        text: 'The same hand, but now you know the blinds: each folds to 80% of steals, so both fold 64% of the time. Against these two your cards hardly matter. The raise only has to make them fold.',
        ask: {
          q: 'What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'These blinds fold so often that a small raise pays for itself, whatever you hold. This is when the extra hands come in.' },
            { id: 'std', label: 'Raise 3bb', why: `Raising is right, but 3bb needs ${AT_3} folds and these two give 64%. The smaller raise needs only ${AT_25}.` },
            { id: 'small', label: 'Raise 2.5bb' },
          ],
          correct: 'small',
          why: `Both fold 64% of the time and a 2.5bb raise needs ${AT_25}, so the raise pays for itself. Ten-eight offsuit is one of the extra hands, and against blinds like these they come in.`,
        },
        after: btn('T8o', { ...NITS, action: [raise('BTN', 2.5)] }),
        play: 'Raise to 2.5bb',
        expect: { by: 'steal', play: 'open' },
        base: 'Both fold a lot',
        whatIf: [
          {
            label: 'A calling station in the big blind',
            spot: btn('T8o', { reads: { SB: 'nit', BB: 'station' }, notes: { SB: TIGHT, BB: 'Rarely folds to a steal' } }),
            text: 'The big blind rarely folds, so both blinds will not fold often enough, however tight the small blind is. Go back to your normal range, and ten-eight offsuit is not in it.',
            play: 'Fold',
            expect: { by: 'steal', play: 'fold' },
          },
          {
            label: 'The big blind 3-bets a lot',
            spot: btn('T8o', { reads: { SB: 'nit', BB: 'aggro3b' }, notes: { SB: TIGHT, BB: '3-bets steals often' } }),
            text: 'A re-raise takes the pot away from a weak hand. Against a blind who 3-bets a lot, go back to your normal range, and ten-eight offsuit is not in it.',
            play: 'Fold',
            expect: { by: 'steal', play: 'fold' },
          },
          {
            label: 'Only the small blind is tight',
            spot: btn('T8o', { reads: { SB: 'nit' }, notes: { SB: TIGHT } }),
            text: 'One tight blind is not enough. Both have to fold, and you know nothing about the big blind. A read on one blind is no read: back to your normal range.',
            play: 'Fold',
            expect: { by: 'steal', play: 'fold' },
          },
        ],
      },
      {
        spot: btn('AJs', { reads: { SB: 'tag' }, notes: { SB: 'Tight and aggressive: a good player who defends the blind well' } }),
        head: 'Some hands want a call',
        text: 'Not every button raise is a steal. About the top 10% of hands, roughly the ones you would open under the gun, are ahead of what calls them. A call is welcome, so it does not matter who is in the blinds.',
        ask: {
          q: 'Ace-jack suited, and the small blind is a good player. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Ace-jack suited is far too strong to fold on the button, whoever is in the blinds.' },
            { id: 'std', label: 'Raise 3bb' },
            { id: 'small', label: 'Raise 2.5bb', why: 'The small raise is for blinds you know fold a lot or 3-bet a lot. You have neither read here, so the raise stays 3bb.' },
          ],
          correct: 'std',
          why: 'Ace-jack suited wants a call, so it is a raise against anyone. You have no read that the blinds fold a lot or 3-bet a lot, so the size is your normal 3bb.',
        },
        after: btn('AJs', { reads: { SB: 'tag' }, notes: { SB: 'Tight and aggressive: a good player who defends the blind well' }, action: [raise('BTN')] }),
        rows: [['Wants a call', PREFER_CALL.join(', ')], ['The rest of your range', 'Hopes they fold']],
        play: 'Raise to 3bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        spot: btn('TT', { reads: { BB: 'aggro3b' }, notes: { BB: '3-bets steals often' } }),
        head: 'A blind who 3-bets a lot',
        text: [
          'This big blind re-raises steals often. Two things change.',
          'No extra hands: a weak hand has to fold to the 3-bet. And a smaller raise: each time you do fold to one, you lose 2.5bb and not 3bb.',
        ],
        ask: {
          q: 'You have pocket tens. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Pocket tens are one of the hands that want a call. They raise against anyone.' },
            { id: 'std', label: 'Raise 3bb', why: 'Raising is right. But against a blind who 3-bets a lot, the raise is the small one.' },
            { id: 'small', label: 'Raise 2.5bb' },
          ],
          correct: 'small',
          why: 'Pocket tens want a call, so they raise against anyone. The size goes by the blinds: against one who 3-bets a lot, 2.5bb.',
        },
        after: btn('TT', { reads: { BB: 'aggro3b' }, notes: { BB: '3-bets steals often' }, action: [raise('BTN', 2.5)] }),
        play: 'Raise to 2.5bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        spot: btn('AKs', NITS),
        head: 'The size goes by the blinds',
        text: 'Your cards decide whether you raise. The blinds decide how big. Here you have ace-king suited, and both blinds fold to 80% of steals.',
        ask: {
          q: 'How big do you raise?',
          options: [
            { id: 'small', label: '2.5bb' },
            { id: 'std', label: '3bb', why: 'These blinds fold a lot, so the raise is 2.5bb with every hand you play. The size never depends on your cards.' },
            { id: 'big', label: '4bb', why: 'A bigger raise risks more to win the same 1.5bb. And the size never depends on your cards.' },
          ],
          correct: 'small',
          why: 'Against blinds that fold a lot the raise is 2.5bb, with ace-king suited just as with ten-eight offsuit. The size goes by the blinds, so it still tells them nothing about your cards.',
        },
        after: btn('AKs', { ...NITS, action: [raise('BTN', 2.5)] }),
        rows: [
          ['No read', 'Raise to 3bb'],
          ['Both blinds fold a lot', 'Raise to 2.5bb'],
          ['A blind 3-bets a lot', 'Raise to 2.5bb'],
          ['A calling station', 'Raise to 3bb'],
        ],
        callout: { kind: 'tip', text: 'The book gives the small raise as 2bb to 2.5bb. This app always uses 2.5bb, so there is one number to learn.' },
        play: 'Raise to 2.5bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        chart: { lit: rangeOf('CO'), also: MODERATE_ADDS.CO, focus: '65s' },
        head: 'Each seat has its own extra hands',
        text: `This is the cutoff. Its normal range is smaller than the button's, and it has only ${MODERATE_ADDS.CO.length} extra hands: ${listed(MODERATE_ADDS.CO)}.`,
        callout: { kind: 'tip', text: 'The small blind steals with the cutoff\'s hands: the same normal range, and the same extra hands.' },
      },
      {
        spot: sb('JTo', { reads: { BB: 'nit' }, notes: { BB: TIGHT } }),
        head: 'From the small blind',
        text: [
          'Folded to you in the small blind, only one player has to fold. But if the big blind calls, you act first on the flop, the turn and the river.',
          'The small blind steals with the cutoff\'s hands, not the button\'s.',
        ],
        ask: {
          q: 'Jack-ten offsuit, and the big blind folds to 80% of steals. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Jack-ten offsuit is one of the extra hands, and this big blind folds four times in five. That is when they come in.' },
            { id: 'std', label: 'Raise 3bb', why: 'Raising is right. But against a blind that folds a lot, the raise is the small one.' },
            { id: 'small', label: 'Raise 2.5bb' },
          ],
          correct: 'small',
          why: 'Only the big blind has to fold, and it folds four times in five. Jack-ten offsuit is one of the extra hands, so it comes in, and against a blind that folds a lot the raise is 2.5bb.',
        },
        after: sb('JTo', { reads: { BB: 'nit' }, notes: { BB: TIGHT }, action: [raise('SB', 2.5)] }),
        play: 'Raise to 2.5bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        spot: co('65s'),
        head: 'Your turn',
        ask: {
          q: 'Six-five suited in the cutoff, and everyone has folded to you. You know nothing about the blinds. What do you do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'std', label: 'Raise 3bb', why: 'Six-five suited is one of the cutoff\'s extra hands. They need a read that both blinds fold a lot, and you have none.' },
            { id: 'small', label: 'Raise 2.5bb', why: 'Six-five suited is an extra hand, and the small raise needs a read as well. You have neither.' },
          ],
          correct: 'fold',
          why: 'Six-five suited is one of the extra hands you add only against blinds that fold a lot. With no read you play your normal range, and it is not in it.',
        },
        play: 'Fold',
        expect: { by: 'steal', play: 'fold' },
        base: 'No read',
        whatIf: [
          {
            label: 'Both blinds fold a lot',
            spot: co('65s', NITS),
            text: `Now the extra hands come in. Each blind folds to 80% of steals, so both fold 64% of the time, and a 2.5bb raise needs only ${AT_25}.`,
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
    practice: { route: 'bl-defend', label: 'Defend your blind' },
    steps: [
      {
        spot: bb('22', { action: [raise('BTN')] }),
        head: 'The button raises, you are in the big blind',
        text: 'Now you are the one being stolen from. The small blind folds, so it is up to you. You have pocket twos, and 1bb of yours is already in the pot.',
        callout: { kind: 'rule', title: 'The aim', text: 'You post a blind before you see your cards, so everyone loses a little from these two seats. Aim to lose as little as you can.' },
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
          why: '2 ÷ 6.5 = 31%, a little under a third. If you would win the hand more often than that, the call pays.',
        },
        callout: { kind: 'term', title: 'Pot odds', text: 'The price of a call: your call ÷ the pot after you call. Here 2 ÷ 6.5 = 31%. Win more often than the price and the call pays.' },
        base: 'Big blind',
        whatIf: [
          {
            label: 'You are in the small blind',
            spot: sb('22', { action: [raise('BTN')] }),
            text: 'From the small blind the call costs 2.5bb, and the pot would be 7bb: 2.5 ÷ 7 = 36%. Only half a blind of yours is in already, so the same call costs more.',
          },
          {
            label: 'The small blind calls first',
            spot: bb('22', { action: [raise('BTN'), ['SB', 'call']] }),
            text: 'Now there is 7bb in the pot, and your 2bb makes it 9bb: 2 ÷ 9 = 22%. A caller in front makes your price better. (What to play against a raise and a caller is chapter 6.)',
          },
        ],
      },
      {
        head: 'Why not call with everything',
        text: [
          'At a price of 31%, almost any two cards are good enough on paper.',
          'But you act first on the flop, the turn and the river, and a hand played out of position wins fewer pots than its cards deserve.',
        ],
        callout: { kind: 'why', text: 'So the price is a reason to play more hands than usual, not every hand. The next steps give the hands.' },
      },
      {
        head: 'The big blind calls wide',
        text: 'Nobody is left to raise behind you, and your price is the best at the table. So the big blind calls with a wide range: every pair up to tens, the suited aces below ace-jack, suited connectors and the better offsuit hands.',
        ask: {
          q: 'Pocket twos in the big blind. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'At this price, and with nobody left to act behind you, the big blind calls with every pair up to tens.' },
            { id: 'call', label: 'Call 2bb' },
            { id: '3bet', label: '3-bet', why: 'The 3-bets are the hands that are ahead of a late raiser: jacks or better and the big aces. Twos are not.' },
          ],
          correct: 'call',
          why: 'Pocket twos are in the big blind\'s calling range: it calls every pair from tens down to twos.',
        },
        after: bb('22', { action: [raise('BTN'), ['BB', 'call']] }),
        play: 'Call 2bb',
        expect: { by: 'defend', play: 'call' },
        base: 'Big blind',
        whatIf: [
          {
            label: 'You are in the small blind',
            spot: sb('22', { action: [raise('BTN')] }),
            text: 'Your price is worse (36%), and the big blind is still to act. They can re-raise, or call and leave you first to act against two players. From the small blind, small pairs fold.',
            play: 'Fold',
            expect: { by: 'defend', play: 'fold' },
          },
        ],
      },
      {
        spot: sb('AQo', { action: [raise('CO')] }),
        head: '3-bet your best hands',
        text: 'A new hand. The cutoff raises and you are in the small blind with ace-queen offsuit. Some hands are ahead of most of what a late raiser holds. From either blind, they want more chips in.',
        ask: {
          q: 'What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Ace-queen offsuit is ahead of most hands a late raiser holds. It is far too strong to fold.' },
            { id: 'call', label: 'Call 2.5bb', why: 'Ace-queen offsuit is ahead of most hands a late raiser holds, so it wants more chips in. It 3-bets.' },
            { id: '3bet', label: '3-bet' },
          ],
          correct: '3bet',
          why: 'Ace-queen offsuit is a 3-bet from either blind. You are out of position, so the size is 3 times their raise: 3 × 3bb = 9bb.',
        },
        after: sb('AQo', { action: [raise('CO'), raise('SB', 9)] }),
        rows: [
          ['3-bet from either blind', DEFENCE.value3bet.join(', ')],
          ['In words', 'Jacks or better, ace-jack suited or better, ace-queen offsuit or ace-king offsuit'],
        ],
        callout: { kind: 'tip', text: 'Against a raiser who opens half their hands or more, 3-bet a wider range.' },
        play: '3-bet to 9bb',
        expect: { by: 'defend', play: '3bet' },
        base: 'They raise to 3bb',
        whatIf: [
          {
            label: 'They raise to 2.5bb',
            spot: sb('AQo', { action: [raise('CO', 2.5)] }),
            text: 'The play is the same, and the 3-bet is still 3 times their raise: 3 × 2.5bb = 7.5bb. The ranges in this lesson are the same against a late raise of 2.5bb or 3bb.',
            play: '3-bet to 7.5bb',
            expect: { by: 'defend', play: '3bet' },
          },
        ],
      },
      {
        chart: { lit: DEFENCE.SB.call, also: DEFENCE.value3bet, focus: 'QTo' },
        head: 'What the small blind calls',
        text: [
          'The strong colour is what the small blind calls: sevens to tens, and two cards ten or higher that are not strong enough to 3-bet. The pale squares are the 3-bets.',
          'Two big-card hands are missing. Queen-ten offsuit (ringed) and jack-ten offsuit fold.',
        ],
      },
      {
        chart: { lit: DEFENCE.BB.call, also: DEFENCE.value3bet },
        head: 'What the big blind adds',
        text: 'The big blind calls everything the small blind calls, and a lot more: pairs down to twos, suited aces down to ace-two, suited connectors down to six-five, and offsuit hands down to ace-seven, king-nine, queen-nine, jack-nine and ten-nine.',
        callout: { kind: 'tip', text: 'Both ranges are for a raise from the cutoff or the button, and are the same against either seat.' },
      },
      {
        spot: sb('QTo', { action: [raise('BTN')] }),
        head: 'Your turn',
        ask: {
          q: 'The button raises to 3bb. You have queen-ten offsuit in the small blind. What do you do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 2.5bb', why: 'Two cards ten or higher usually call from the small blind, but queen-ten offsuit is one of the two that fold. The other is jack-ten offsuit.' },
            { id: '3bet', label: '3-bet', why: 'The 3-bets are jacks or better, ace-jack suited or better, and ace-queen offsuit or better. Queen-ten offsuit is a long way short.' },
          ],
          correct: 'fold',
          why: 'The small blind calls two cards ten or higher that are not 3-bets, with two exceptions: queen-ten offsuit and jack-ten offsuit fold.',
        },
        play: 'Fold',
        expect: { by: 'defend', play: 'fold' },
      },
      {
        spot: bb('QTo', { action: [raise('BTN')] }),
        head: 'The same hand in the big blind',
        ask: {
          q: 'The button raises to 3bb and the small blind folds. You have queen-ten offsuit in the big blind. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'The big blind has a better price than the small blind, and nobody can raise behind it. It calls offsuit queens down to queen-nine.' },
            { id: 'call', label: 'Call 2bb' },
            { id: '3bet', label: '3-bet', why: 'The 3-bets are jacks or better, ace-jack suited or better, and ace-queen offsuit or better. Queen-ten offsuit calls.' },
          ],
          correct: 'call',
          why: 'The big blind calls offsuit queens down to queen-nine. The same cards fold one seat earlier: in the blinds, your seat decides as much as your hand.',
        },
        after: bb('QTo', { action: [raise('BTN'), ['BB', 'call']] }),
        play: 'Call 2bb',
        expect: { by: 'defend', play: 'call' },
      },
    ],
  },
];
