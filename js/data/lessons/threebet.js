// Walkthroughs for the chapter "3-betting". See js/walkthrough.js for what a step may carry.
//
// Ranges are never typed here: the rows come from the same table the cheat
// sheet and the drills read (VALUE_BY_OPENER, through ../threebet.js).
// Opponents size their bets by the rule the chapter teaches: a 3-bet over 3bb
// is 10.5bb from the button and 9bb from the blinds.
import { VALUE_ROWS, BLUFFS, BLUFF_TOKENS, FACING_4BET_DEFAULT, unbroken } from '../threebet.js';

const raise = (seat, to = 3) => [seat, 'raise', to];

// The notes under the table. The drills use the same words.
const LOOSE = 'Opens too many hands';
const TIGHT = 'Opens few hands';
const FOLDS = 'Folds to 3-bets often';
const STICKY = 'Rarely folds to a 3-bet';
const STRONG_ONLY = '3-bets only QQ+ and AKs';
const WIDE = '3-bets a lot, bluffs included';

export default [
  {
    id: 'tb-threebet',
    chapter: 'threebet',
    title: 'The 3-bet',
    blurb: 'Someone raises. When do you raise again, and how big?',
    practice: { route: 'tb-spots', label: 'Play the spot', params: { filter: 'bet' } },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, action: [raise('CO')] },
        head: 'Count the bets',
        text: 'The blinds are the first bet. The cutoff\'s raise is the second. If you raise again, that is the third: a **3-bet**.',
        rows: [['1st bet', 'The blinds'], ['2nd bet', 'A raise'], ['3rd bet', 'A 3-bet'], ['4th bet', 'A 4-bet'], ['5th bet', 'Usually all-in']],
      },
      {
        head: 'Your turn',
        text: 'You hold pocket queens. Before the flop only aces and kings are better.',
        ask: {
          q: 'The cutoff raises to 3bb. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Queens are the third-best hand you can be dealt.' },
            { id: 'call', label: 'Call 3bb', why: 'A call keeps the pot small with a hand that is far ahead.' },
            { id: '3bet', label: '3-bet' },
          ],
          correct: '3bet',
          why: 'Queens are far ahead of the hands a cutoff raises, so you want more money in the pot.',
        },
        callout: { kind: 'term', title: 'Value bet', text: 'A bet you make because worse hands will call it. This 3-bet is **for value**.' },
      },
      {
        head: 'How big',
        text: [
          'A 3-bet is a multiple of their raise.',
          'On the button you act after the cutoff on every later round, so you are in position. Make it 3.5 times: 3.5\u00a0×\u00a03bb = 10.5bb.',
        ],
        callout: { kind: 'rule', text: 'In position, 3.5 times their raise. Out of position, 3 times.' },
        play: '3-bet to 10.5bb',
        whatIf: [
          {
            label: 'You are in the big blind',
            head: 'Out of position',
            spot: { players: 6, hero: { seat: 'BB', hand: 'QQ' }, action: [raise('CO')] },
            text: 'From the big blind you act before the cutoff on every later round, so you are out of position. Make it 3 times their raise: 3\u00a0×\u00a03bb = 9bb.',
            play: '3-bet to 9bb',
          },
          {
            label: 'They raise to 4bb',
            head: 'A bigger raise',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, action: [raise('CO', 4)] },
            text: 'A bigger raise gets a bigger 3-bet. You are still in position: 3.5\u00a0×\u00a04bb = 14bb.',
            play: '3-bet to 14bb',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, action: [raise('CO')] },
        head: 'Who raised matters',
        text: [
          'A new hand: ace-queen offsuit. The cutoff raises about one hand in five.',
          'Many of the hands that call your 3-bet are worse than ace-queen, so this 3-bet is for value too.',
        ],
        callout: { kind: 'rule', text: 'A 3-bet is for value only if worse hands call it. A tight raiser calls with fewer worse hands.' },
        play: '3-bet to 10.5bb',
        base: 'The cutoff raises',
        whatIf: [
          {
            label: 'UTG raises',
            head: 'The same hand against UTG',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, action: [raise('UTG')] },
            text: 'UTG raises fewer than one hand in ten. The hands they would call a 3-bet with beat ace-queen. Just call.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
          {
            label: 'MP raises',
            head: 'The same hand against MP',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, action: [raise('MP')] },
            text: 'MP is still too tight. Ace-queen is not ahead of the hands that call a 3-bet. Just call.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'JJ' }, action: [raise('UTG')] },
        head: 'Your turn',
        ask: {
          q: 'UTG raises to 3bb. What do you do with pocket jacks?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Too tight. Jacks are still good enough to call a raise.' },
            { id: 'call', label: 'Call 3bb' },
            { id: '3bet', label: '3-bet to 10.5bb', why: 'Against the cutoff, yes. UTG raises far fewer hands, and most of the ones that call a 3-bet beat jacks.' },
          ],
          correct: 'call',
          why: 'Jacks are not enough against UTG. A hand that is not a 3-bet calls or folds: chapter 4 covers that choice. The later the raiser sits, the more hands you 3-bet for value:',
        },
        rows: VALUE_ROWS,
        callout: { kind: 'tip', text: 'Kings against UTG, queens against MP, jacks against the cutoff or button. "AQ+" means ace-queen or ace-king, suited or not.' },
        expect: { by: 'call', play: 'call' },
      },
      {
        table: false,
        head: 'Know your opponent',
        text: [
          'So far every raiser has been a stranger. From here on, some seats carry a label for the kind of player sitting there.',
          'A line under the table says what you have seen that player do.',
        ],
        rows: [
          ['Nit', 'Plays only premium hands'],
          ['TAG', 'Tight and aggressive: few hands, bet hard'],
          ['LAG', 'Loose and aggressive: many hands, bet hard'],
          ['Rec', 'Recreational: plays for fun, calls too much'],
          ['3-bettor', 'Re-raises often, bluffs included'],
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'KQs' }, reads: { CO: 'lag' }, notes: { CO: LOOSE }, action: [raise('CO')] },
        head: 'A raiser who opens too many hands',
        text: 'This cutoff opens far more hands than most. Against a range that wide, king-queen suited is ahead of enough of the hands that call.',
        callout: { kind: 'term', title: 'Merged 3-bet', text: 'A value 3-bet with a good hand that would normally just call.' },
        play: '3-bet to 10.5bb',
        base: 'Opens too many hands',
        whatIf: [
          {
            label: 'No read',
            head: 'A raiser you know nothing about',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'KQs' }, action: [raise('CO')] },
            text: 'With no read, keep to the usual hands against a cutoff raise. King-queen suited is not one of them. Call.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
          {
            label: 'Opens few hands',
            head: 'A raiser who opens few hands',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'KQs' }, reads: { CO: 'nit' }, notes: { CO: TIGHT }, action: [raise('CO')] },
            text: 'This cutoff raises only strong hands. King-queen suited is not ahead of the hands that call a 3-bet. Call.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'A4s' }, reads: { CO: 'tag' }, notes: { CO: FOLDS }, action: [raise('CO')] },
        head: 'The bluff',
        text: [
          'A 3-bet can also win because they fold. That is a **bluff**.',
          'Ace-four suited is not ahead of the hands that call. But this cutoff folds to most 3-bets, so a 3-bet often wins the pot at once.',
        ],
        play: '3-bet to 10.5bb',
        base: 'Folds to 3-bets',
        whatIf: [
          {
            label: 'Rarely folds',
            head: 'A raiser who rarely folds',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'A4s' }, reads: { CO: 'rec' }, notes: { CO: STICKY }, action: [raise('CO')] },
            text: 'No fold, no bluff. Against this player, 3-bet for value only. Ace-four suited is too weak to call a cutoff raise as well (chapter 4), so it folds.',
            play: 'Fold',
            expect: { by: 'call', play: 'fold' },
          },
          {
            label: 'No read',
            head: 'A raiser you know nothing about',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'A4s' }, action: [raise('CO')] },
            text: 'You have not seen this player fold to a 3-bet, so do not bluff. Ace-four suited is too weak to call a cutoff raise (chapter 4), so it folds.',
            play: 'Fold',
            expect: { by: 'call', play: 'fold' },
          },
        ],
      },
      {
        chart: { lit: BLUFF_TOKENS },
        head: 'Which hands to bluff with',
        text: 'Bluff with hands that can still make something strong when the bluff is called: a flush, a straight or three of a kind. Three kinds, lit on the chart.',
        rows: BLUFFS.map((b) => [b.name, unbroken(b.tokens.join(', '))]),
        callout: { kind: 'watch', text: 'Bluff rarely, and only against a player you have seen fold to 3-bets. At the lowest stakes most players call too much.' },
      },
      {
        spot: { players: 6, hero: { seat: 'SB', hand: 'JJ' }, action: [raise('BTN')] },
        head: 'Your turn',
        text: 'The button raises to 3bb. Jacks against a button raise are a value 3-bet.',
        ask: {
          q: 'You are in the small blind. How big is your 3-bet?',
          options: [
            { id: '7.5', label: '7.5bb', why: 'That is 2.5 times their raise. Too small: it gives them a cheap call.' },
            { id: '9', label: '9bb' },
            { id: '10.5', label: '10.5bb', why: '10.5bb is the size in position. From the small blind you act first after the flop, so you are out of position.' },
            { id: '12', label: '12bb', why: 'That is 4 times their raise. It risks more than it needs to.' },
          ],
          correct: '9',
          why: 'The small blind acts first after the flop. Out of position, 3 times their raise: 3\u00a0×\u00a03bb = 9bb.',
        },
        after: { players: 6, hero: { seat: 'SB', hand: 'JJ' }, action: [raise('BTN'), raise('SB', 9)] },
      },
    ],
  },
  {
    id: 'tb-facing',
    chapter: 'threebet',
    title: 'When they 3-bet you',
    blurb: 'You raise and get re-raised. Fold, call or 4-bet?',
    practice: { route: 'tb-spots', label: 'Play the spot', params: { filter: 'face' } },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'QJs' } },
        head: 'You raise first',
        text: 'Everyone before you folds. You hold queen-jack suited in the cutoff.',
        ask: {
          q: 'What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Queen-jack suited is one of the hands the cutoff opens (chapter 2).' },
            { id: 'raise', label: 'Raise to 3bb' },
          ],
          correct: 'raise',
          why: 'A normal open. But the big blind raises again, to 9bb: you face a 3-bet. You can fold, call or 4-bet.',
        },
        after: { players: 6, hero: { seat: 'CO', hand: 'QJs' }, action: [raise('CO'), raise('BB', 9)] },
        callout: { kind: 'tip', text: 'First ask: does this player 3-bet only strong hands, or bluffs as well?' },
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'QJs' }, reads: { BB: 'nit' }, notes: { BB: STRONG_ONLY }, action: [raise('CO'), raise('BB', 9)] },
        head: 'Strong hands only',
        text: 'This big blind is a nit. They 3-bet only queens or better and ace-king suited: the note under the table says so.',
        ask: {
          q: 'What do you do with queen-jack suited?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 6bb', why: 'You would pay 6bb with a hand that loses to everything they hold.' },
            { id: '4bet', label: '4-bet', why: 'Only hands that beat you would call a 4-bet.' },
          ],
          correct: 'fold',
          why: 'Queen-jack suited loses to every hand this player 3-bets. You are behind their range.',
        },
        callout: { kind: 'rule', text: 'Against a player who 3-bets strong hands only: ahead of their range, 4-bet. Behind it, fold.' },
        base: 'Queen-jack suited',
        whatIf: [
          {
            label: 'You hold kings',
            head: 'Kings against the same 3-bet',
            spot: { players: 6, hero: { seat: 'CO', hand: 'KK' }, reads: { BB: 'nit' }, notes: { BB: STRONG_ONLY }, action: [raise('CO'), raise('BB', 9)] },
            text: 'Kings beat queens and ace-king, and lose only to aces. You are ahead of their range, so 4-bet for value. The next lesson covers the size.',
            play: '4-bet',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KQs' }, reads: { BB: 'aggro3b' }, notes: { BB: WIDE }, action: [raise('CO'), raise('BB', 9)] },
        head: 'A player who 3-bets a lot',
        text: [
          'A new hand and a new big blind. This one 3-bets often, bluffs included, so their range is much weaker.',
          'King-queen suited is ahead of enough of it to call, and you act last after the flop.',
        ],
        play: 'Call 6bb',
        base: '3-bets a lot',
        whatIf: [
          {
            label: '3-bets strong hands only',
            head: 'The same hand against the nit',
            spot: { players: 6, hero: { seat: 'CO', hand: 'KQs' }, reads: { BB: 'nit' }, notes: { BB: STRONG_ONLY }, action: [raise('CO'), raise('BB', 9)] },
            text: 'Against queens or better and ace-king suited, king-queen suited is far behind. Fold.',
            play: 'Fold',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'JJ' }, reads: { BB: 'aggro3b' }, notes: { BB: WIDE }, action: [raise('CO'), raise('BB', 9)] },
        head: 'Your turn',
        ask: {
          q: 'The same big blind 3-bets to 9bb. What do you do with pocket jacks?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Far too tight. Many of this player\'s 3-bets are bluffs.' },
            { id: 'call', label: 'Call 6bb', why: 'Jacks are well ahead of this range. Worse hands will put in more money, so ask for it.' },
            { id: '4bet', label: '4-bet' },
          ],
          correct: '4bet',
          why: 'Against a range full of bluffs, jacks are well ahead, and worse hands call. 4-bet for value.',
        },
      },
      {
        table: false,
        head: 'Three answers to a 3-bet',
        text: 'Compare your hand with the hands they 3-bet.',
        rows: [
          ['Ahead, and worse hands call', '4-bet'],
          ['Behind', 'Fold'],
          ['Ahead often enough, but not strong enough to 4-bet', 'Call'],
        ],
        callout: { kind: 'watch', text: 'The call is for players who 3-bet a lot, and most of all when you have position. Against strong hands only, it is 4-bet or fold.' },
      },
      {
        table: false,
        head: 'If it keeps happening',
        text: 'Some players in the blinds 3-bet your cutoff and button raises again and again. Three fixes, easiest first.',
        rows: [
          ['First', 'Open fewer, stronger hands'],
          ['From the cutoff and button', 'Open to 2bb or 2.5bb, not 3bb'],
          ['When they 3-bet', 'Call and 4-bet with more hands'],
        ],
        callout: { kind: 'why', text: 'A stronger range has to fold less often. A smaller raise loses less when you do fold.' },
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AJs' }, reads: { SB: 'aggro3b' }, notes: { SB: WIDE }, action: [raise('BTN'), raise('SB', 9)] },
        head: 'Your turn',
        ask: {
          q: 'You open the button and the small blind 3-bets to 9bb. What do you do with ace-jack suited?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Right against a nit, too tight here. Many of this player\'s 3-bets are bluffs.' },
            { id: 'call', label: 'Call 6bb' },
            { id: '4bet', label: '4-bet', why: 'Ace-jack is not ahead of the hands that would call a 4-bet.' },
          ],
          correct: 'call',
          why: 'Against a player who 3-bets a lot, ace-jack suited is ahead often enough to call, and you have position.',
        },
      },
    ],
  },
  {
    id: 'tb-fourbet',
    chapter: 'threebet',
    title: '4-bets',
    blurb: 'Raising a 3-bet, and what to do when they raise yours.',
    practice: { route: 'tb-spots', label: 'Play the spot', params: { filter: 'four' } },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KK' }, action: [raise('CO'), raise('BTN', 10.5)] },
        head: 'Raise again',
        text: 'You open kings in the cutoff and the button 3-bets to 10.5bb. Raising again here is a **4-bet**.',
        ask: {
          q: 'What do you do with kings?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Only aces beat kings.' },
            { id: 'call', label: 'Call 7.5bb', why: 'A call keeps the pot small when worse hands would pay more.' },
            { id: '4bet', label: '4-bet' },
          ],
          correct: '4bet',
          why: 'Only aces beat you. At the lowest stakes a player who 3-bets will often put in their whole stack with a worse hand.',
        },
      },
      {
        table: false,
        head: 'For value, never as a bluff',
        text: 'At the lowest stakes a player who 3-bets usually has a strong hand, and strong hands do not fold. So 4-bet only with hands that beat the hands they would call with.',
        callout: { kind: 'rule', text: 'Before you 4-bet, ask: will they put in more money with a worse hand?' },
        rows: [['Always', 'KK+'], ['Add against players who 3-bet or call too much', 'AK, QQ, JJ']],
      },
      {
        head: 'How big',
        text: [
          'You act before the button after the flop, so you are out of position. Make it 2.5 times: 2.5\u00a0×\u00a010.5bb is about 26bb.',
        ],
        callout: { kind: 'rule', text: 'A 4-bet is a little over double their 3-bet: 2 to 2.2 times in position, 2.2 to 2.5 times out of position.' },
        play: '4-bet to 26bb',
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AA' }, action: [raise('BTN'), raise('BB', 9)] },
        head: 'Your turn',
        text: 'You open aces on the button and the big blind 3-bets to 9bb. This time you act last after the flop.',
        ask: {
          q: 'How big is your 4-bet?',
          options: [
            { id: '14', label: '14bb', why: 'That is about 1.5 times their 3-bet. Too small: it gives them a cheap call.' },
            { id: '20', label: '20bb' },
            { id: '23', label: '23bb', why: 'That is 2.5 times, the size out of position. On the button you are in position.' },
            { id: '32', label: '32bb', why: 'That is 3.5 times, the multiple for a 3-bet. A 4-bet is a little more than double.' },
          ],
          correct: '20',
          why: 'In position, up to 2.2 times their 3-bet: 2.2\u00a0×\u00a09bb is about 20bb. The book gives a range for each size. To keep one number in mind, take the top of it.',
        },
        after: { players: 6, hero: { seat: 'BTN', hand: 'AA' }, action: [raise('BTN'), raise('BB', 9), raise('BTN', 20)] },
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'QQ' }, reads: { BTN: 'nit' }, notes: { BTN: STRONG_ONLY }, action: [raise('CO'), raise('BTN', 10.5)] },
        head: 'Queens against a nit',
        text: [
          'This button 3-bets only queens or better and ace-king suited. If you 4-bet, only aces and kings put in more money, and both beat you.',
          'Queens fail the test. They are behind this range too, and behind a range of strong hands means fold.',
        ],
        play: 'Fold',
        base: 'A nit 3-bets',
        whatIf: [
          {
            label: 'A loose player 3-bets',
            head: 'Queens against a loose player',
            spot: { players: 6, hero: { seat: 'CO', hand: 'QQ' }, reads: { BTN: 'rec' }, notes: { BTN: '3-bets and calls with weak hands' }, action: [raise('CO'), raise('BTN', 10.5)] },
            text: 'This player puts in more money with worse hands: smaller pairs and weaker aces. Now queens pass the test. 4-bet for value.',
            play: '4-bet to 26bb',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, reads: { CO: 'nit' }, notes: { CO: '4-bets only KK+' }, action: [raise('CO'), raise('BTN', 10.5), raise('CO', 26)] },
        head: 'When they 4-bet you',
        text: [
          'You 3-bet queens on the button and the cutoff 4-bets to 26bb. At the lowest stakes many players 4-bet only aces and kings.',
          'Queens are far behind those two hands. With 100bb stacks, fold queens and jacks: the book makes an exception only when stacks are deep.',
        ],
        play: 'Fold',
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, reads: { CO: 'lag' }, notes: { CO: '4-bets with bluffs too' }, action: [raise('CO'), raise('BTN', 10.5), raise('CO', 26)] },
        head: 'A player who bluffs with 4-bets',
        text: 'A different cutoff. This one 4-bets with bluffs as well as strong hands.',
        ask: {
          q: 'They 4-bet to 26bb. What do you do with queens?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Right against a player who 4-bets only aces and kings. This one bluffs, and queens beat every bluff.' },
            { id: 'call', label: 'Call 15.5bb' },
            { id: 'jam', label: 'All-in' },
          ],
          correct: ['call', 'jam'],
          why: `With bluffs in their range, queens are too strong to fold. ${FACING_4BET_DEFAULT} Here you are in position.`,
        },
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'A5s' }, reads: { BTN: 'tag' }, notes: { BTN: '3-bets a strong range' }, action: [raise('CO'), raise('BTN', 10.5)] },
        head: 'Your turn',
        text: 'Small suited aces made good 3-bet bluffs. Now you open ace-five suited and the button 3-bets to 10.5bb.',
        ask: {
          q: 'What do you do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 7.5bb', why: 'Ace-five suited is far behind a strong 3-betting range, and you are out of position.' },
            { id: '4bet', label: '4-bet', why: 'With ace-five suited a 4-bet is a bluff: no worse hand calls it. At the lowest stakes a player who 3-bets rarely folds, so the bluff fails.' },
          ],
          correct: 'fold',
          why: 'At the lowest stakes you 4-bet for value only. Ace-five suited is behind their range, so it folds.',
        },
      },
    ],
  },
];
