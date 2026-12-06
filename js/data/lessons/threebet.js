// Walkthroughs for the chapter "3-betting". See js/walkthrough.js for what a step may carry.
//
// Four lessons, each followed on the chapter's path by its own drill:
//   tb-threebet  the three zones, the size, the K-Q-J ladder   -> 3-bet or not, by raiser
//   tb-reads     reads, optional 3-bets, bluffs                 -> 3-bet or not, with a read
//   tb-facing    they 3-bet you: fold, call or 4-bet           -> Read the table, facing a 3-bet
//   tb-fourbet   4-bets, and when they 4-bet you               -> Read the table, 4-bets
// The first two ask one question only: 3-bet or not? Whether a hand that does
// not 3-bet calls or folds is chapter 4, and these lessons say so and leave it.
//
// Ranges are never typed here: the rows come from the same table the cheat
// sheet and the drills read (VALUE_BY_OPENER, through ../threebet.js).
// Opponents size their bets by the rule the chapter teaches: a 3-bet over 3bb
// is 9bb from the button and 10.5bb from the blinds.
import { VALUE_ROWS, OPTIONAL_ROWS, BLUFFS, BLUFF_TOKENS, FACING_4BET_DEFAULT, unbroken } from '../threebet.js';
import { LADDER_CARD, POSITION_RULE } from '../cards.js';

const raise = (seat, to = 3) => [seat, 'raise', to];

// The notes under the table. The drills use the same words.
const LOOSE = 'Opens many hands';
const TIGHT = 'Opens few hands';
const FOLDS = 'Folds a lot to 3-bets';
const STICKY = 'Calls a lot: rarely folds to a 3-bet';
const STRONG_ONLY = '3-bets few hands: only QQ+ and AKs';
const WIDE = 'Raises a lot: 3-bets often, bluffs included';

// "3-bet or not?", worded as the drill's buttons are.
const NOT = "Don't 3-bet";
const orNot = (right, why) => (right === '3bet'
  ? [{ id: 'pass', label: NOT, why }, { id: '3bet', label: '3-bet' }]
  : [{ id: 'pass', label: NOT }, { id: '3bet', label: '3-bet', why }]);

const btn = (hand, more = {}) => ({ players: 6, hero: { seat: 'BTN', hand }, ...more });

export default [
  {
    id: 'tb-threebet',
    chapter: 'threebet',
    title: 'The 3-bet',
    blurb: 'Someone raises. Which hands raise again, and how big?',
    practice: { route: 'tb-charts', label: '3-bet or not', params: { filter: 'seat' } },
    steps: [
      {
        spot: btn('QQ', { action: [raise('CO')] }),
        head: 'Three zones',
        text: 'The cutoff raises before you. Against a raise, every hand you hold falls into one of three zones.',
        rows: [['Your strongest hands', 'Raise again'], ['The middle', 'Call'], ['The rest', 'Fold']],
      },
      {
        head: 'This chapter: the top zone',
        text: 'The blinds are the first bet and the raise is the second. Raising again is the third: a **3-bet**.',
        callout: { kind: 'tip', title: 'one question', text: 'This chapter asks only: 3-bet or not? Whether a hand that does not 3-bet calls or folds is chapter 4.' },
      },
      {
        head: 'Your turn',
        text: 'You hold pocket queens. Before the flop only aces and kings are better.',
        ask: {
          q: 'The cutoff raises to 3bb. Do you 3-bet?',
          options: orNot('3bet', 'Queens are the third-best hand you can be dealt. That is the top zone.'),
          correct: '3bet',
          why: 'Queens are far ahead of the hands a cutoff raises, so you want more money in the pot.',
        },
        expect: { by: 'call', play: '3bet' },
      },
      {
        head: 'For value',
        text: 'You 3-bet queens because worse hands will call. A bet made for that reason is a **value bet**.',
        callout: { kind: 'rule', text: 'A 3-bet is for value only if worse hands call it.' },
      },
      {
        spot: btn('QQ', { action: [raise('CO'), raise('BTN', 9)] }),
        head: 'How big',
        text: 'A 3-bet is a multiple of their raise. On the button you act after the cutoff on every later round, so you are in position: 3 × 3bb = 9bb.',
        callout: { kind: 'rule', title: POSITION_RULE.slice(0, -1), text: 'In position, 3 times their raise. Out of position, 3.5 times.' },
        play: '3-bet to 9bb',
      },
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'QQ' }, action: [raise('CO')] },
        head: 'Now from the big blind',
        text: 'The same raise, but you are in the big blind. You act before the cutoff on every later round: you are out of position.',
        ask: {
          q: 'How big is your 3-bet?',
          options: [
            { id: '7.5', label: '7.5bb', why: 'That is 2.5 times their raise. Too small: it gives them a cheap call.' },
            { id: '9', label: '9bb', why: '9bb is the size in position. From the big blind you are out of position.' },
            { id: '10.5', label: '10.5bb' },
            { id: '12', label: '12bb', why: 'That is 4 times their raise. It risks more than it needs to.' },
          ],
          correct: '10.5',
          why: 'Out of position, 3.5 times their raise: 3.5 × 3bb = 10.5bb.',
        },
        after: { players: 6, hero: { seat: 'BB', hand: 'QQ' }, action: [raise('CO'), raise('BB', 10.5)] },
        play: '3-bet to 10.5bb',
        base: 'They raise to 3bb',
        whatIf: [
          {
            label: 'They raise to 4bb',
            head: 'A bigger raise',
            spot: { players: 6, hero: { seat: 'BB', hand: 'QQ' }, action: [raise('CO', 4)] },
            text: 'A bigger raise gets a bigger 3-bet. You are still out of position: 3.5 × 4bb = 14bb.',
            play: '3-bet to 14bb',
          },
        ],
      },
      {
        spot: btn('JJ', { action: [raise('UTG')] }),
        head: 'Who raised matters',
        text: 'A new hand. UTG raises fewer than one hand in ten, so their hands are strong. The ones that call a 3-bet are stronger still.',
        ask: {
          q: 'UTG raises to 3bb. You hold pocket jacks. Do you 3-bet?',
          options: orNot('pass', 'Against the cutoff, yes. Most hands UTG calls a 3-bet with beat jacks.'),
          correct: 'pass',
          why: 'Most hands UTG calls a 3-bet with beat jacks, so the 3-bet is not for value.',
        },
      },
      {
        table: false,
        head: LADDER_CARD.title,
        text: 'The later the raiser sits, the more hands they raise, and the more of yours are ahead. One pair to remember for each raiser.',
        rows: LADDER_CARD.rows,
      },
      {
        table: false,
        head: 'The full value ranges',
        text: 'The ladder, with the aces that go with each pair. "AQ+" means ace-queen or ace-king, suited or not.',
        rows: VALUE_ROWS,
      },
      {
        spot: btn('AQo', { action: [raise('MP')] }),
        head: 'Your turn',
        ask: {
          q: 'MP raises to 3bb. You hold ace-queen offsuit on the button. Do you 3-bet?',
          options: orNot('pass', 'Against the cutoff or button, yes. Against MP the only ace that 3-bets is ace-king suited.'),
          correct: 'pass',
          why: `Against MP you 3-bet ${VALUE_ROWS[1][1]} only. Ace-queen is a value 3-bet against the cutoff or button.`,
        },
      },
    ],
  },
  {
    id: 'tb-reads',
    chapter: 'threebet',
    title: 'Reading the raiser',
    blurb: 'What you know about the raiser adds optional 3-bets, and sometimes a bluff.',
    practice: { route: 'tb-charts', label: '3-bet or not', params: { filter: 'reads' } },
    steps: [
      {
        spot: btn('KQs', { action: [raise('CO')] }),
        head: 'Know your opponent',
        text: 'So far you have had no read on any raiser. From here on, a line under the table may say what you have seen a player do. That is a **read**.',
      },
      {
        table: false,
        head: 'What a read says',
        text: 'Reads use the same few words every time. The book has names for the types of player. They follow in brackets.',
        rows: [
          ['Opens few hands', 'Only strong ones (Nit, TAG)'],
          ['Opens many hands', 'Weak ones too (LAG)'],
          ['Folds a lot', 'Gives up to a raise'],
          ['Calls a lot', 'Hates to fold (Rec)'],
          ['Raises a lot', 'Bluffs included (3-bettor)'],
          ['No read', 'You have seen nothing yet'],
        ],
      },
      {
        spot: btn('KQs', { reads: { CO: 'lag' }, notes: { CO: LOOSE }, action: [raise('CO')] }),
        head: 'A raiser who opens many hands',
        text: 'This cutoff opens far more hands than most. So more of the hands that call your 3-bet are worse than yours.',
        ask: {
          q: 'You hold king-queen suited on the button. Do you 3-bet?',
          options: orNot('3bet', 'With no read, right. But this raiser opens many hands, and king-queen suited is ahead of them.'),
          correct: '3bet',
          why: 'Against a range that wide, king-queen suited is ahead of enough of the hands that call. The 3-bet is for value.',
        },
        after: btn('KQs', { reads: { CO: 'lag' }, notes: { CO: LOOSE }, action: [raise('CO'), raise('BTN', 9)] }),
        play: '3-bet to 9bb',
      },
      {
        head: 'Optional 3-bets',
        text: 'King-queen suited is an **optional 3-bet**: one that sits just outside the value range.',
        callout: { kind: 'rule', title: 'Optional 3-bets', text: '3-bet them for value against a raiser who opens many hands. Against anyone else, do not.' },
      },
      {
        spot: btn('KQs', { action: [raise('CO')] }),
        head: 'The same hand, no read',
        text: 'A different cutoff, and you have no read on this one.',
        ask: {
          q: 'Do you 3-bet king-queen suited?',
          options: orNot('pass', 'Optional 3-bets need a raiser who opens many hands. You have no read here.'),
          correct: 'pass',
          why: 'With no read, keep to the value range. King-queen suited is not in it.',
        },
        base: 'No read',
        whatIf: [
          {
            label: 'Opens few hands',
            head: 'A raiser who opens few hands',
            spot: btn('KQs', { reads: { CO: 'nit' }, notes: { CO: TIGHT }, action: [raise('CO')] }),
            text: 'This cutoff raises only strong hands. King-queen suited is not ahead of the hands that call a 3-bet.',
            play: NOT,
          },
        ],
      },
      {
        table: false,
        head: 'The optional 3-bets, by raiser',
        text: 'Against UTG and MP: the next pair down the ladder, and the next ace. Against the cutoff or button: more.',
        rows: OPTIONAL_ROWS,
      },
      {
        spot: btn('A4s', { reads: { CO: 'tag' }, notes: { CO: FOLDS }, action: [raise('CO')] }),
        head: 'The bluff',
        text: 'A 3-bet can also win because they fold. That is a **bluff**. The read: this cutoff folds a lot to 3-bets.',
        ask: {
          q: 'You hold ace-four suited. Do you 3-bet?',
          options: orNot('3bet', 'Ace-four suited is not a value hand. But this raiser folds a lot, and a fold wins the pot.'),
          correct: '3bet',
          why: 'Ace-four suited is behind the hands that call. But this raiser usually folds, so the 3-bet often wins at once.',
        },
        after: btn('A4s', { reads: { CO: 'tag' }, notes: { CO: FOLDS }, action: [raise('CO'), raise('BTN', 9)] }),
        play: '3-bet to 9bb',
      },
      {
        spot: btn('A4s', { reads: { CO: 'rec' }, notes: { CO: STICKY }, action: [raise('CO')] }),
        head: 'A raiser who calls a lot',
        text: 'The same hand against a different cutoff. This one calls a lot.',
        ask: {
          q: 'Do you 3-bet ace-four suited?',
          options: orNot('pass', 'A bluff wins only when they fold, and this player rarely does.'),
          correct: 'pass',
          why: 'No fold, no bluff. Against a player who calls a lot, 3-bet for value only.',
        },
        base: 'Calls a lot',
        whatIf: [
          {
            label: 'No read',
            head: 'No read on the raiser',
            spot: btn('A4s', { action: [raise('CO')] }),
            text: 'You have not seen this player fold to a 3-bet, so do not bluff.',
            play: NOT,
          },
        ],
      },
      {
        chart: { lit: BLUFF_TOKENS },
        head: 'Which hands to bluff with',
        text: 'Bluff with hands that can still make something strong when called: a flush, a straight or three of a kind. Three kinds, lit on the chart.',
        rows: BLUFFS.map((b) => [b.name, unbroken(b.tokens.join(', '))]),
      },
      {
        table: false,
        head: 'Bluff rarely',
        text: 'At the lowest stakes most players call a lot. Bluff only against a raiser you have seen fold to 3-bets.',
      },
      {
        spot: btn('K7o', { reads: { CO: 'tag' }, notes: { CO: FOLDS }, action: [raise('CO')] }),
        head: 'Your turn',
        ask: {
          q: 'This cutoff folds a lot to 3-bets. You hold king-seven offsuit. Do you 3-bet?',
          options: orNot('pass', 'The read is right, but the hand is wrong: it is not one of the three kinds.'),
          correct: 'pass',
          why: 'The read is right but the hand is wrong. King-seven offsuit makes nothing strong when the bluff is called.',
        },
      },
    ],
  },
  {
    id: 'tb-facing',
    chapter: 'threebet',
    title: 'When they 3-bet you',
    blurb: 'You raise and get re-raised. Fold, call or 4-bet?',
    practice: { route: 'tb-spots', label: 'Read the table', params: { filter: 'face' } },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'QJs' } },
        head: 'You raise first',
        text: 'Instead of a chart, this lesson turns on who re-raised you. It starts with a raise you know: everyone folds, and you hold queen-jack suited in the cutoff.',
        ask: {
          q: 'What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Queen-jack suited is one of the hands the cutoff opens (chapter 2).' },
            { id: 'raise', label: 'Raise to 3bb' },
          ],
          correct: 'raise',
          why: 'Queen-jack suited is one of the hands the cutoff opens.',
        },
        after: { players: 6, hero: { seat: 'CO', hand: 'QJs' }, action: [raise('CO')] },
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'QJs' }, action: [raise('CO'), raise('BB', 10.5)] },
        head: 'The big blind 3-bets',
        text: 'The big blind raises again, to 10.5bb. You can fold, call 7.5bb more, or raise again: a **4-bet**.',
        callout: { kind: 'tip', text: 'First ask: does this player 3-bet few hands, or a lot of them, bluffs included?' },
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'QJs' }, reads: { BB: 'nit' }, notes: { BB: STRONG_ONLY }, action: [raise('CO'), raise('BB', 10.5)] },
        head: 'A player who 3-bets few hands',
        text: 'The read is under the table: this big blind 3-bets only queens or better and ace-king suited.',
        ask: {
          q: 'What do you do with queen-jack suited?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 7.5bb', why: 'You would pay 7.5bb with a hand that loses to everything they hold.' },
            { id: '4bet', label: '4-bet', why: 'Only hands that beat you would call a 4-bet.' },
          ],
          correct: 'fold',
          why: 'Queen-jack suited loses to every hand this player 3-bets. You are behind their range.',
        },
        play: 'Fold',
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KK' }, reads: { BB: 'nit' }, notes: { BB: STRONG_ONLY }, action: [raise('CO'), raise('BB', 10.5)] },
        head: 'Kings against the same player',
        text: 'A new hand. You open kings, and the same big blind 3-bets to 10.5bb.',
        ask: {
          q: 'What do you do with kings?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Kings beat queens and ace-king. Only aces beat them.' },
            { id: 'call', label: 'Call 7.5bb', why: 'A call keeps the pot small when worse hands would pay more.' },
            { id: '4bet', label: '4-bet' },
          ],
          correct: '4bet',
          why: 'Kings beat queens and ace-king and lose only to aces. Ahead of their range, you 4-bet for value.',
        },
        play: '4-bet',
      },
      {
        table: false,
        head: 'Against few 3-bets: two plays',
        text: 'A player who 3-bets few hands leaves you two plays, not three. Compare your hand with the hands they 3-bet.',
        rows: [['Ahead of their range', '4-bet'], ['Behind it', 'Fold']],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KQs' }, reads: { BB: 'aggro3b' }, notes: { BB: WIDE }, action: [raise('CO'), raise('BB', 10.5)] },
        head: 'A player who raises a lot',
        text: 'A new hand and a new big blind. This one 3-bets often, bluffs included, so their range is much weaker.',
        ask: {
          q: 'What do you do with king-queen suited?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Too tight. Many of this player\'s 3-bets are bluffs.' },
            { id: 'call', label: 'Call 7.5bb' },
            { id: '4bet', label: '4-bet', why: 'King-queen suited is not ahead of the hands that would call a 4-bet.' },
          ],
          correct: 'call',
          why: 'King-queen suited is ahead of enough of this range to call, and you act last after the flop.',
        },
        play: 'Call 7.5bb',
        base: 'Raises a lot',
        whatIf: [
          {
            label: '3-bets few hands',
            head: 'The same hand against few 3-bets',
            spot: { players: 6, hero: { seat: 'CO', hand: 'KQs' }, reads: { BB: 'nit' }, notes: { BB: STRONG_ONLY }, action: [raise('CO'), raise('BB', 10.5)] },
            text: 'Against queens or better and ace-king suited, king-queen suited is far behind. Fold.',
            play: 'Fold',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'JJ' }, reads: { BB: 'aggro3b' }, notes: { BB: WIDE }, action: [raise('CO'), raise('BB', 10.5)] },
        head: 'A stronger hand',
        ask: {
          q: 'The same big blind 3-bets to 10.5bb. What do you do with pocket jacks?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Far too tight. Many of this player\'s 3-bets are bluffs.' },
            { id: 'call', label: 'Call 7.5bb', why: 'Jacks are well ahead of this range. Worse hands will put in more money, so ask for it.' },
            { id: '4bet', label: '4-bet' },
          ],
          correct: '4bet',
          why: 'Against a range full of bluffs, jacks are well ahead, and worse hands call. 4-bet for value.',
        },
        play: '4-bet',
      },
      {
        table: false,
        head: 'Three answers to a 3-bet',
        text: 'Instead of a chart, who 3-bet decides. The call is for players who 3-bet a lot, and most of all when you have position.',
        rows: [
          ['Ahead, and worse hands call', '4-bet'],
          ['Behind', 'Fold'],
          ['Ahead often enough, but too weak to 4-bet', 'Call'],
        ],
      },
      {
        table: false,
        head: 'If it keeps happening',
        text: 'Some players in the blinds 3-bet your cutoff and button raises again and again. Three fixes, easiest first.',
        rows: [
          ['First', 'Open fewer, stronger hands'],
          ['From the cutoff and button', 'Open smaller: 2.5bb, not 3bb. Chapter 7 has the rule'],
          ['When they 3-bet', 'Call and 4-bet with more hands'],
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AJs' }, reads: { SB: 'aggro3b' }, notes: { SB: WIDE }, action: [raise('BTN'), raise('SB', 10.5)] },
        head: 'Your turn',
        ask: {
          q: 'You open the button and the small blind 3-bets to 10.5bb. What do you do with ace-jack suited?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Right against few 3-bets, too tight here. Many of this player\'s 3-bets are bluffs.' },
            { id: 'call', label: 'Call 7.5bb' },
            { id: '4bet', label: '4-bet', why: 'Ace-jack is not ahead of the hands that would call a 4-bet.' },
          ],
          correct: 'call',
          why: 'Against a player who 3-bets a lot, ace-jack suited is ahead often enough to call, and you have position.',
        },
        play: 'Call 7.5bb',
      },
    ],
  },
  {
    id: 'tb-fourbet',
    chapter: 'threebet',
    title: '4-bets',
    blurb: 'Raising a 3-bet, and what to do when they raise yours.',
    practice: { route: 'tb-spots', label: 'Read the table', params: { filter: 'four' } },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KK' }, action: [raise('CO'), raise('BTN', 9)] },
        head: 'Raise again',
        text: 'You open kings in the cutoff and the button 3-bets to 9bb. Raising again here is a **4-bet**.',
        ask: {
          q: 'What do you do with kings?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Only aces beat kings.' },
            { id: 'call', label: 'Call 6bb', why: 'A call keeps the pot small when worse hands would pay more.' },
            { id: '4bet', label: '4-bet' },
          ],
          correct: '4bet',
          why: 'Only aces beat you, and at the lowest stakes players often put in a whole stack with worse.',
        },
        play: '4-bet',
      },
      {
        table: false,
        head: 'For value, never as a bluff',
        text: 'At the lowest stakes a player who 3-bets usually has a strong hand, and strong hands do not fold. So a 4-bet is never a bluff.',
        callout: { kind: 'rule', text: 'Before you 4-bet, ask: will they put in more money with a worse hand?' },
      },
      {
        table: false,
        head: 'Which hands',
        text: 'One list for everyone, and one to add when the test is easier to pass.',
        rows: [['Always', 'KK+'], ['Add against players who raise a lot or call a lot', 'AK, QQ, JJ']],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KK' }, action: [raise('CO'), raise('BTN', 9), raise('CO', 23)] },
        head: 'How big',
        text: `A 4-bet is a little over double their 3-bet: 2.2 times in position, 2.5 times out. ${POSITION_RULE} You act before the button after the flop, so 2.5 × 9bb is about 23bb.`,
        callout: { kind: 'note', text: 'The book gives 2 to 2.2 times in position and 2.2 to 2.5 times out. This app takes the top of each, so there is one number to learn.' },
        play: '4-bet to 23bb',
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AA' }, action: [raise('BTN'), raise('BB', 10.5)] },
        head: 'Size this one',
        text: 'You open aces on the button and the big blind 3-bets to 10.5bb. This time you act last after the flop.',
        ask: {
          q: 'How big is your 4-bet?',
          options: [
            { id: '16', label: '16bb', why: 'That is about 1.5 times their 3-bet. Too small: it gives them a cheap call.' },
            { id: '23', label: '23bb' },
            { id: '26', label: '26bb', why: 'That is 2.5 times, the size out of position. On the button you are in position.' },
            { id: '32', label: '32bb', why: 'That is 3 times, the multiple for a 3-bet. A 4-bet is a little more than double.' },
          ],
          correct: '23',
          why: 'In position, 2.2 times their 3-bet: 2.2 × 10.5bb is about 23bb.',
        },
        after: { players: 6, hero: { seat: 'BTN', hand: 'AA' }, action: [raise('BTN'), raise('BB', 10.5), raise('BTN', 23)] },
        play: '4-bet to 23bb',
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'QQ' }, reads: { BTN: 'nit' }, notes: { BTN: STRONG_ONLY }, action: [raise('CO'), raise('BTN', 9)] },
        head: 'Queens against few 3-bets',
        text: 'This button 3-bets only queens or better and ace-king suited. If you 4-bet, only aces and kings put in more money.',
        ask: {
          q: 'You opened queens in the cutoff. What do you do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 6bb', why: 'Queens are behind this range, and you would play the rest of the hand out of position.' },
            { id: '4bet', label: '4-bet', why: 'Run the test: the only hands that put in more money are aces and kings, and both beat you.' },
          ],
          correct: 'fold',
          why: 'Queens fail the test: no worse hand pays. Behind a range of strong hands, fold.',
        },
        play: 'Fold',
        base: '3-bets few hands',
        whatIf: [
          {
            label: 'Calls a lot',
            head: 'Queens against a player who calls a lot',
            spot: { players: 6, hero: { seat: 'CO', hand: 'QQ' }, reads: { BTN: 'rec' }, notes: { BTN: 'Calls a lot: 3-bets and calls with weak hands' }, action: [raise('CO'), raise('BTN', 9)] },
            text: 'This player puts in more money with worse hands: smaller pairs and weaker aces. Now queens pass the test.',
            play: '4-bet to 23bb',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, reads: { CO: 'nit' }, notes: { CO: '4-bets few hands: only KK+' }, action: [raise('CO'), raise('BTN', 9), raise('CO', 23)] },
        head: 'When they 4-bet you',
        text: 'You 3-bet queens on the button and the cutoff 4-bets to 23bb. At the lowest stakes many players 4-bet only aces and kings.',
        ask: {
          q: 'What do you do with queens?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 14bb', why: 'Against aces and kings only, queens are far behind. 14bb is a lot to pay to find out.' },
            { id: 'jam', label: 'All-in', why: 'Only aces and kings call, and both beat you.' },
          ],
          correct: 'fold',
          why: 'Queens are far behind aces and kings. With 100bb stacks fold queens and jacks: the book excepts only deep stacks.',
        },
        play: 'Fold',
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, reads: { CO: 'lag' }, notes: { CO: 'Raises a lot: 4-bets with bluffs too' }, action: [raise('CO'), raise('BTN', 9), raise('CO', 23)] },
        head: 'A player who bluffs with 4-bets',
        text: 'A different cutoff. This one raises a lot, and 4-bets with bluffs as well as strong hands.',
        ask: {
          q: 'They 4-bet to 23bb. What do you do with queens?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Right against a player who 4-bets only aces and kings. This one bluffs, and queens beat every bluff.' },
            { id: 'call', label: 'Call 14bb' },
            { id: 'jam', label: 'All-in' },
          ],
          correct: ['call', 'jam'],
          why: 'With bluffs in their range, queens are too strong to fold.',
        },
      },
      {
        table: false,
        head: 'Call or all-in?',
        text: FACING_4BET_DEFAULT,
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'A5s' }, reads: { BTN: 'tag' }, notes: { BTN: '3-bets few hands' }, action: [raise('CO'), raise('BTN', 9)] },
        head: 'Your turn',
        text: 'Small suited aces made good 3-bet bluffs. Now you open ace-five suited and the button 3-bets to 9bb.',
        ask: {
          q: 'What do you do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 6bb', why: 'Ace-five suited is far behind a strong 3-betting range, and you are out of position.' },
            { id: '4bet', label: '4-bet', why: 'With ace-five suited a 4-bet is a bluff: no worse hand calls it. A 4-bet is never a bluff.' },
          ],
          correct: 'fold',
          why: 'You 4-bet for value only. Ace-five suited is behind their range, so it folds.',
        },
        play: 'Fold',
      },
    ],
  },
];
