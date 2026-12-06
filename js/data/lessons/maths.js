// Walkthroughs for the chapter "Poker maths". See js/walkthrough.js for what a step may carry.
//
// Six lessons, in the order of the chapter's path:
//   m-price     the price of a call                     -> Name the price
//   m-outs      outs, and the four draws by heart        -> Count the outs (clean draws)
//   m-rule      the rule of 2 and 4                      -> Your chance
//   m-call      price, chance, compare                   -> Call or fold (on the price alone)
//   m-dirty     outs that help him more                  -> Count the outs (dirty outs)
//   m-implied   when a bad price is still a call         -> Call or fold (implied odds)
// The first four are the base: after them the decision can be made. The hands
// and the numbers are the book's and are read from the data, so a lesson
// cannot disagree with the drills or the cheat sheet. Every table here is a
// post-flop spot (see "AFTER THE FLOP" in js/table.js); amounts are plain chips.
import { PRICES, DRAWS, RULE_ROWS, RULE_LOOSE_FROM, STEPS, IMPLIED, BOOK_HANDS, BOOK_PRICES, BOOK_CALLS, POCKET_ACES, CHART } from '../maths.js';

const bookPrice = (id) => BOOK_PRICES.find((p) => p.id === id);
/** A pot and a bet, with no cards: the picture of a price. */
const bet = (pot, size, more = {}) => ({ board: [], hero: {}, pot, bet: size, ...more });
const priced = (id) => {
  const p = bookPrice(id);
  return bet(p.pot, p.bet, { callers: p.callers, allIn: !!p.allIn });
};
/** Your two cards and the shared cards, with what he bets (if anything). */
const hand = (hero, board, more = {}) => ({ board, hero: { cards: hero }, ...more });
const book = (id, more = {}) => hand(BOOK_HANDS[id].hero, BOOK_HANDS[id].board, more);
const pct = (n) => `${n}%`;
const pcts = (list, why = {}) => list.map((n) => ({ id: String(n), label: pct(n), ...(why[n] ? { why: why[n] } : {}) }));
const counts = (list, why = {}) => list.map((n) => ({ id: String(n), label: String(n), ...(why[n] ? { why: why[n] } : {}) }));
const callOrFold = (size, why = {}) => [
  { id: 'fold', label: 'Fold', ...(why.fold ? { why: why.fold } : {}) },
  { id: 'call', label: `Call ${size}`, ...(why.call ? { why: why.call } : {}) },
];
const chartRow = (outs) => CHART.find((r) => r[0] === outs);

const QUICK = bookPrice('quick');
const [SMALL, BIG] = BOOK_CALLS;
const DRAW = Object.fromEntries(DRAWS.map((d) => [d.id, d]));
const PRICE = Object.fromEntries(PRICES.map((p) => [p.id, p]));

// Hands the lessons deal where the book has none of that kind: one draw, and nothing else going on.
const FLUSH_DRAW = [['9h', '4h'], ['Kh', '7h', '2s']];
const GUTSHOT = [['9d', '8s'], ['Qc', 'Jh', '2d']];
const OPEN_ENDED = [['Td', '9s'], ['Jc', '8h', '2d']];
const DIRTY_OVERCARDS = [['Kd', 'Qs'], ['9h', '6h', '2c']];

const PAYS = { text: 'Calls a lot: pays you off when you hit', tag: 'Station' };
const BETS_ON = { text: 'Raises a lot: keeps betting when you hit' };
const SHUTS = { text: 'Shuts down when you hit: no more money goes in' };

export default [
  {
    id: 'm-price',
    chapter: 'maths',
    title: 'The price of a call',
    blurb: 'What a call costs you, as a share of the pot.',
    practice: { route: 'm-price', label: 'Name the price' },
    steps: [
      {
        spot: priced('quick'),
        head: 'He bets. Call or fold?',
        text: [
          `The cards are out and the pot holds ${QUICK.pot}. He bets his last ${QUICK.bet}. You can call ${QUICK.bet} or fold.`,
          'To decide you need two numbers: what the call costs you, and how often you will win. Both are percentages.',
        ],
      },
      {
        table: false,
        head: 'A chance is a percentage',
        text: 'A chance says how often a thing happens in 100 tries. A 60% chance of rain means rain on 60 days out of 100. The book works one out for pocket aces.',
        rows: [
          ['Your first card is an ace', '4 in 52'],
          ['Your second is an ace too', '3 in 51'],
          ['Pocket aces', `${POCKET_ACES.sum} = ${POCKET_ACES.pct}%`],
        ],
      },
      {
        head: 'What the call costs',
        text: `If you call, the pot will hold ${QUICK.pot + 2 * QUICK.bet}: the ${QUICK.pot} that was there, his ${QUICK.bet} and your ${QUICK.bet}.`,
        ask: {
          q: 'What share of that pot is your call?',
          options: pcts([25, 33, 50], {
            25: 'That would be 10 ÷ 40. The pot after you call holds 30.',
            50: 'That is 10 ÷ 20. Your own call goes into the pot too.',
          }),
          correct: '33',
          why: '10 ÷ 30 = 33%. You pay a third of the pot, so the call is right if you win at least a third of the time.',
        },
      },
      {
        head: 'The price',
        text: 'That share is the **price** of the call. A low price is a cheap call.',
        callout: { kind: 'term', title: 'The price', text: 'Your call ÷ the pot after you call. The book calls it pot odds. It is the sum you met in chapter 7 for a blind\'s call.' },
      },
      {
        spot: priced('hand1'),
        head: 'A bigger pot',
        text: 'A new hand. The pot is 200 and he bets 100. After you call it holds 200 + 100 + 100.',
        ask: {
          q: 'What is the price of your call?',
          options: pcts([25, 33, 50], {
            33: 'That is 100 ÷ 300: his bet is counted, but your call is not.',
            50: 'That is 100 ÷ 200. Add his bet and your call to the pot first.',
          }),
          correct: '25',
          why: '100 ÷ 400 = 25%. The pot you divide by is everything that will be there once you have called.',
        },
      },
      {
        spot: priced('hand2'),
        head: 'A caller in front',
        text: 'The pot is 50. He bets 25, and another player calls before it is your turn. That call is in the pot as well.',
        ask: {
          q: 'What is the price of your call?',
          options: pcts([20, 25, 33], {
            25: 'That is 25 ÷ 100. It leaves out the 25 the other player called.',
            33: 'That is 25 ÷ 75. Count his bet, the other call and your own.',
          }),
          correct: '20',
          why: '25 ÷ 125 = 20%. The pot after you call: 50, his 25, the caller\'s 25 and your 25. A caller in front makes your price better.',
        },
      },
      {
        spot: priced('hand3'),
        head: 'A small bet',
        text: 'The pot is 50 and he bets only 10.',
        ask: {
          q: 'What is the price of your call?',
          options: pcts([14, 17, 20], {
            17: 'That is 10 ÷ 60: your own call is missing.',
            20: 'That is 10 ÷ 50. Add his bet and your call to the pot.',
          }),
          correct: '14',
          why: '10 ÷ 70 = 14%. A small bet into a big pot is a low price.',
        },
      },
      {
        table: false,
        head: 'Four prices to know by heart',
        text: [
          'At the table there is no time for long division. Most bets are close to one of four sizes, so learn the four prices.',
          'The book gives the sum. These four are worked from it.',
        ],
        rows: PRICES.map((p) => [`He bets ${p.bet}`, pct(p.pct)]),
      },
      {
        spot: bet(60, 30),
        head: 'Half the pot',
        text: 'The pot is 60 and he bets 30: half the pot.',
        ask: {
          q: 'What is the price of your call?',
          options: pcts([17, 25, 33], {
            17: 'That is the price of a quarter of the pot: 15 into 60.',
            33: 'That is the price of a bet the size of the pot: 60 into 60.',
          }),
          correct: String(PRICE.half.pct),
          why: `30 ÷ 120 = ${PRICE.half.pct}%. Half the pot is always ${PRICE.half.pct}%, whatever the amounts.`,
        },
      },
      {
        spot: bet(60, 40),
        head: 'Name the price',
        text: 'The pot is 60 and he bets 40.',
        ask: {
          q: 'What is the price of your call?',
          options: pcts([25, 29, 33], {
            25: 'That is the price of half the pot: 30 into 60.',
            33: 'That is the price of a bet the size of the pot: 60 into 60.',
          }),
          correct: String(PRICE.twothirds.pct),
          why: `40 is two-thirds of 60, and two-thirds of the pot is always ${PRICE.twothirds.pct}%. The sum: 40 ÷ 140.`,
        },
      },
    ],
  },
  {
    id: 'm-outs',
    chapter: 'maths',
    title: 'Outs',
    blurb: 'The cards that make your hand, and four counts to know by heart.',
    practice: { route: 'm-outs', label: 'Count the outs', params: { filter: 'clean' } },
    steps: [
      {
        spot: book('overcards'),
        head: 'Two more cards to come',
        text: 'You hold queen-jack and the flop has missed you. Two more shared cards are still to come, one at a time.',
        callout: { kind: 'term', title: 'Turn and river', text: 'The fourth shared card is the turn. The fifth and last is the river. There is a round of betting after each.' },
      },
      {
        head: 'Outs',
        text: 'A queen or a jack on the turn would give you a pair. Each card that would make your hand is an **out**.',
        callout: { kind: 'term', title: 'Out and draw', text: 'An out is a card still to come that makes your hand. A hand that is waiting for one is a draw.' },
      },
      {
        head: 'Count them',
        text: 'There are four cards of every rank in the pack. You hold one queen and one jack.',
        ask: {
          q: 'How many outs do you have?',
          options: counts([4, 6, 8], {
            4: 'Either rank pairs you: count the queens and the jacks.',
            8: 'You hold one queen and one jack yourself. Three of each are left.',
          }),
          correct: String(DRAW.over.outs),
          why: 'Three queens and three jacks: 6 outs. Both your cards are higher than every card on the flop, so this draw is called two overcards.',
        },
      },
      {
        spot: hand(...FLUSH_DRAW),
        head: 'A flush draw',
        text: 'A new hand. You hold two hearts and the flop brings two more. One more heart makes a flush: five cards of one suit. This is a **flush draw**.',
        ask: {
          q: 'A suit has 13 cards. How many hearts are still to come?',
          options: counts([9, 11, 13], {
            11: 'Take off the two hearts on the flop as well as your own two.',
            13: 'Four of the hearts are already in front of you.',
          }),
          correct: String(DRAW.flush.outs),
          why: '13 hearts, less the 4 you can see: 9 outs.',
        },
      },
      {
        spot: book('hidden'),
        head: 'An open-ended straight draw',
        text: 'You hold eight-six and the flop has a seven and a five: four ranks in a row. A nine or a four makes a straight: five ranks in a row.',
        callout: { kind: 'term', title: 'Open-ended straight draw', text: 'Four ranks in a row, open at both ends. Two ranks finish it, four cards of each: 8 outs.' },
      },
      {
        spot: hand(...GUTSHOT),
        head: 'A gutshot',
        text: 'Now the gap is in the middle. You have eight, nine, jack and queen, and only a ten makes the straight. This is a **gutshot**.',
        ask: {
          q: 'How many outs do you have?',
          options: counts([3, 4, 8], {
            3: 'You hold no ten yourself, so all four are still to come.',
            8: 'An open-ended draw has two ranks to hit. This one has only the ten.',
          }),
          correct: String(DRAW.gut.outs),
          why: 'One rank fills the gap, and all four tens are still to come: 4 outs.',
        },
      },
      {
        table: false,
        head: 'Four draws to know by heart',
        text: 'These four come up all the time. Know the numbers, and you will not have to count at the table.',
        rows: DRAWS.map((d) => [d.name, `${d.outs} outs. ${d.why}`]),
      },
      {
        spot: hand(...OPEN_ENDED),
        head: 'Name the draw',
        text: 'A new hand. You hold ten-nine and the flop is jack, eight, two.',
        ask: {
          q: 'Which draw is it, and how many outs?',
          options: [
            { id: 'gut', label: 'Gutshot: 4', why: 'There is no gap: eight, nine, ten and jack are in a row.' },
            { id: 'oesd', label: 'Open-ended: 8' },
            { id: 'flush', label: 'Flush draw: 9', why: 'The flop has three different suits. No flush is near.' },
          ],
          correct: 'oesd',
          why: 'Eight, nine, ten, jack: four in a row. A seven or a queen finishes it, four cards of each: 8 outs.',
        },
      },
    ],
  },
  {
    id: 'm-rule',
    chapter: 'maths',
    title: 'The rule of 2 and 4',
    blurb: 'Turn your outs into a chance of hitting, in your head.',
    practice: { route: 'm-chance', label: 'Your chance' },
    steps: [
      {
        spot: hand(...FLUSH_DRAW, { pot: 60, bet: 30 }),
        head: 'From outs to a chance',
        text: 'You have a flush draw: 9 outs. He bets 30. How often will the turn be a heart? You do not have to work it out exactly.',
        callout: { kind: 'rule', title: 'Outs × 2', text: 'With one card to come, your outs × 2 is your chance of hitting, as a percentage.' },
      },
      {
        head: 'One card to come',
        ask: {
          q: 'What is your chance of hitting on the turn?',
          options: pcts([9, 18, 36], {
            9: 'That is the number of outs. Multiply it by 2.',
            36: 'That is × 4. Your call buys one card here, so × 2.',
          }),
          correct: '18',
          why: '9 outs × 2 = 18%.',
        },
      },
      {
        spot: hand(...FLUSH_DRAW, { pot: 60, bet: 60, allIn: true }),
        head: 'All-in on the flop',
        text: 'The same cards, but now he bets all his chips. If you call, nobody can bet again: you see the turn and the river for one payment.',
        callout: { kind: 'rule', title: 'Outs × 4', text: 'On the flop, when the money goes all-in, you see two cards: your outs × 4.' },
      },
      {
        head: 'Two cards to come',
        ask: {
          q: 'What is your chance of hitting now?',
          options: pcts([18, 27, 36], {
            18: 'That is × 2, for one card. All-in on the flop you see two.',
            27: 'All-in on the flop it is × 4: 9 × 4.',
          }),
          correct: '36',
          why: '9 outs × 4 = 36%. Two cards to come is twice the chance of one.',
        },
      },
      {
        spot: hand(...FLUSH_DRAW, { pot: 60, bet: 30 }),
        head: 'Why not always × 4 on the flop?',
        text: 'Back to the bet of 30. He has more chips behind.',
        ask: {
          q: 'What does your call buy?',
          options: [
            { id: 'one', label: 'The turn only' },
            { id: 'two', label: 'The turn and the river', why: 'Only an all-in is sure to show you both. Here he can bet again on the turn.' },
          ],
          correct: 'one',
          why: 'If the turn misses you, he can bet again, and the river costs you another call. One payment, one card: × 2.',
        },
      },
      {
        spot: hand(FLUSH_DRAW[0], [...FLUSH_DRAW[1], '3c'], { pot: 120, bet: 60 }),
        head: 'On the turn',
        text: 'You called, and the turn missed you. He bets again. One card is left, whether he is all-in or not.',
        ask: {
          q: 'What is your chance of hitting on the river?',
          options: pcts([9, 18, 36], {
            9: 'That is the number of outs. Multiply it by 2.',
            36: '× 4 is for two cards to come. Only the river is left.',
          }),
          correct: '18',
          why: '9 outs × 2 = 18%. On the turn it is always × 2: there is only one card left to see.',
        },
      },
      {
        table: false,
        head: 'The whole rule',
        text: 'Count your outs, then multiply.',
        rows: RULE_ROWS,
      },
      {
        table: false,
        head: 'A rule of thumb, and good enough',
        text: [
          `With ${RULE_LOOSE_FROM} outs or more the rule is a little off: × 2 comes out low and × 4 high, by 1 to 3 points.`,
          'The book says it does not matter: you are guessing at his cards anyway.',
        ],
        rows: [
          ['12 outs × 2 = 24%', `Exact: ${chartRow(12)[1]}%`],
          ['12 outs × 4 = 48%', `Exact: ${chartRow(12)[2]}%`],
          ['Every exact chance', 'The book\'s chart, on the cheat sheet'],
        ],
      },
      {
        spot: hand(...GUTSHOT, { pot: 40, bet: 40, allIn: true }),
        head: 'Your chance',
        text: 'A new hand. You have a gutshot, and he goes all-in on the flop.',
        ask: {
          q: 'What is your chance of hitting?',
          options: pcts([8, 16, 32], {
            8: 'That is × 2. All-in on the flop you see both cards: × 4.',
            32: 'That is an open-ended draw, with 8 outs. A gutshot has 4.',
          }),
          correct: '16',
          why: 'A gutshot has 4 outs. All-in on the flop: 4 × 4 = 16%.',
        },
      },
    ],
  },
  {
    id: 'm-call',
    chapter: 'maths',
    title: 'Call or fold',
    blurb: 'Price, chance, compare: the decision in three steps.',
    practice: { route: 'm-call', label: 'Call or fold', params: { filter: 'price' } },
    steps: [
      {
        spot: book('callOrFold', { pot: SMALL.pot, bet: SMALL.bet }),
        head: 'Three steps',
        text: `You hold ace-ten of clubs, and the flop has two clubs and a king. He bets ${SMALL.bet} into ${SMALL.pot}. Three steps decide it.`,
        rows: STEPS,
      },
      {
        head: 'Step 1: the price',
        text: `The pot is ${SMALL.pot} and he bets ${SMALL.bet}.`,
        ask: {
          q: 'What is the price of your call?',
          options: pcts([14, 17, 20], {
            17: 'That is 10 ÷ 60: your own call is missing.',
            20: 'That is 10 ÷ 50. Add his bet and your call to the pot.',
          }),
          correct: String(SMALL.price),
          why: `10 ÷ 70 = ${SMALL.price}%.`,
        },
      },
      {
        spot: book('callOrFold', { pot: SMALL.pot, bet: SMALL.bet, lines: [BOOK_HANDS.callOrFold.given] }),
        head: 'Step 2: your outs',
        text: 'Any club makes your flush. And say he has a pair of kings: then an ace gives you the better pair.',
        ask: {
          q: 'How many outs do you have?',
          options: counts([9, 12, 15], {
            9: 'That is the flush alone. An ace also beats a pair of kings.',
            15: 'A ten does not count: a pair of tens loses to a pair of kings.',
          }),
          correct: String(SMALL.outs),
          why: '9 clubs and 3 aces: 12 outs. The aces count only because you think he has a pair of kings.',
        },
      },
      {
        head: 'Step 2: your chance',
        text: 'It is the flop, and he is not all-in.',
        ask: {
          q: 'What is your chance of hitting?',
          options: pcts([12, 24, 48], {
            12: 'That is the number of outs. Multiply it by 2.',
            48: '× 4 is for an all-in on the flop. Here your call buys one card.',
          }),
          correct: String(SMALL.chance),
          why: `12 outs × 2 = ${SMALL.chance}%.`,
        },
      },
      {
        head: 'Step 3: compare',
        text: `The price is ${SMALL.price}%. Your chance is ${SMALL.chance}%.`,
        ask: {
          q: 'What is the play?',
          options: callOrFold(SMALL.bet, { fold: 'You hit 24 times in 100, and the call costs you only 14 parts in 100 of the pot.' }),
          correct: 'call',
          why: 'Your chance is greater than the price, so over time the call wins more than it costs.',
        },
        play: `Call ${SMALL.bet}`,
      },
      {
        head: 'The comparison',
        text: 'That is the whole decision, on the price alone.',
        callout: { kind: 'rule', title: 'Call or fold', text: 'Chance greater than the price: call. Chance less than the price: fold.' },
      },
      {
        spot: book('callOrFold', { pot: BIG.pot, bet: BIG.bet, lines: [BOOK_HANDS.callOrFold.given] }),
        head: 'The same hand, a bigger bet',
        text: `Now he bets ${BIG.bet} into ${BIG.pot}. After you call, the pot holds 130.`,
        ask: {
          q: 'What is the price of your call?',
          options: pcts([25, 31, 44], {
            25: 'That is the price of half the pot. 40 into 50 is a much bigger bet.',
            44: 'That is 40 ÷ 90: your own call is missing.',
          }),
          correct: String(BIG.price),
          why: `40 ÷ 130 = ${BIG.price}%. Your chance has not changed: it is still ${BIG.chance}%.`,
        },
      },
      {
        head: 'Compare again',
        text: `The price is ${BIG.price}%. Your chance is ${BIG.chance}%.`,
        ask: {
          q: 'On the price alone, what is the play?',
          options: callOrFold(BIG.bet, { call: 'You pay 31 parts in 100 of the pot and hit only 24 times in 100.' }),
          correct: 'fold',
          why: `${BIG.chance}% is less than ${BIG.price}%: on the price alone, fold. The same cards with a bigger bet give a different answer.`,
        },
        play: 'Fold',
      },
      {
        spot: hand(...OPEN_ENDED, { pot: 80, bet: 10 }),
        head: 'All three steps',
        text: 'A new hand. You have an open-ended straight draw, and he bets 10 into 80.',
        ask: {
          q: 'On the price alone, what is the play?',
          options: callOrFold(10, { fold: 'The price is 10 ÷ 100 = 10%. Your chance is 8 outs × 2 = 16%.' }),
          correct: 'call',
          why: 'Price: 10 ÷ 100 = 10%. Chance: 8 × 2 = 16%. Call. You can now make the decision. The next two lessons sharpen it.',
        },
        play: 'Call 10',
      },
    ],
  },
  {
    id: 'm-dirty',
    chapter: 'maths',
    title: 'Dirty outs',
    blurb: 'An out that may make him a better hand is not an out.',
    practice: { route: 'm-outs', label: 'Count the outs', params: { filter: 'dirty' } },
    steps: [
      {
        spot: book('dirtyStraight'),
        head: 'One more check',
        text: [
          'Same: you count your outs. Plus one check: could the card help him more than you?',
          'You hold king-queen and the flop is jack, ten, two. Open-ended: an ace or a nine makes your straight.',
        ],
      },
      {
        head: 'Look at the suits',
        text: 'Two of the cards on the flop are hearts. If he holds two hearts, he has a flush draw.',
        ask: {
          q: 'The ace of hearts comes. What may he have now?',
          options: [
            { id: 'pair', label: 'A pair of aces', why: 'A pair would not hurt you: your straight beats it. Look at the three hearts.' },
            { id: 'flush', label: 'A flush' },
          ],
          correct: 'flush',
          why: 'It makes your straight, but it is the third heart: it may make him a flush, and a flush beats a straight. So does the nine of hearts.',
        },
      },
      {
        head: 'Dirty outs',
        text: 'A card that makes your hand and makes him a better one is no use to you.',
        callout: { kind: 'term', title: 'Dirty out', text: 'An out that may also make him a better hand. Do not count it. When you are not sure, leave it out.' },
      },
      {
        head: 'Count again',
        text: 'An open-ended straight draw has 8 outs. Two of yours are hearts.',
        ask: {
          q: 'How many outs do you count?',
          options: counts([6, 7, 8], {
            7: 'Both hearts go: the ace and the nine.',
            8: 'Two of the eight are hearts, and a heart may make him a flush.',
          }),
          correct: String(BOOK_HANDS.dirtyStraight.outs),
          why: '8, less the ace of hearts and the nine of hearts: 6 outs.',
        },
      },
      {
        head: 'Cards he may be holding',
        text: 'The book adds one thing. If he is likely to hold an ace (ace-queen, ace-jack, ace-ten), some of your aces are in his hand and not in the pack. Count fewer of them.',
      },
      {
        spot: book('twoDraws'),
        head: 'Two draws at once',
        text: 'You hold ace-ten. A king makes your straight (a gutshot: 4 outs) and an ace gives you a pair of aces (3 more). The flop has two clubs.',
        ask: {
          q: 'How many outs do you count?',
          options: counts([5, 6, 7], {
            6: 'Two of the seven are clubs: the king and the ace.',
            7: 'A club may make him a flush. Drop the king of clubs and the ace of clubs.',
          }),
          correct: String(BOOK_HANDS.twoDraws.outs),
          why: '7, less the king of clubs and the ace of clubs: 5 outs. Three kings and two aces.',
        },
      },
      {
        spot: book('smallPair', { lines: [BOOK_HANDS.smallPair.given] }),
        head: 'A small pair',
        text: 'You hold a pair of sevens, and you think he has a pair of tens. Only a third seven wins for you. Two are left: the seven of diamonds and the seven of spades.',
        ask: {
          q: 'How many outs do you count?',
          options: counts([0, 1, 2], {
            0: 'The seven of diamonds is clean: no flush comes with it.',
            2: 'The flop has two spades. The seven of spades may make him a flush.',
          }),
          correct: String(BOOK_HANDS.smallPair.outs),
          why: 'The flop has two spades, so the seven of spades is dirty. Only the seven of diamonds counts: 1 out.',
        },
      },
      {
        spot: hand(...DIRTY_OVERCARDS),
        head: 'Count the outs',
        text: 'A new hand. You hold king-queen and the flop is nine, six, two, with two hearts.',
        ask: {
          q: 'How many outs do you count?',
          options: counts([4, 5, 6], {
            5: 'Both hearts go: the king and the queen.',
            6: 'That is two overcards on a clean flop. Here two of the six are hearts.',
          }),
          correct: '4',
          why: 'Two overcards: 6. Less the king of hearts and the queen of hearts: 4 outs.',
        },
      },
    ],
  },
  {
    id: 'm-implied',
    chapter: 'maths',
    title: 'When a bad price is still a call',
    blurb: 'Implied odds: what he pays you after you hit.',
    practice: { route: 'm-call', label: 'Call or fold', params: { filter: 'implied' } },
    steps: [
      {
        spot: book('callOrFold', { pot: BIG.pot, bet: BIG.bet, lines: [BOOK_HANDS.callOrFold.given] }),
        head: 'One more thing to weigh',
        text: [
          'Same: price, chance, compare. Plus one thing: what happens after you hit.',
          `This is the fold from lesson 4. He bets ${BIG.bet} into ${BIG.pot}: the price is ${BIG.price}% and your chance is ${BIG.chance}%.`,
        ],
      },
      {
        head: 'The money still to come',
        text: 'The price counts only what is in the pot now. But if a club comes and he calls a big bet from you, you win more than that.',
        callout: { kind: 'term', title: 'Implied odds', text: 'What you expect to win on later rounds of betting when you hit. You met the idea in chapter 4: a set mine is a call for implied odds.' },
      },
      {
        spot: book('callOrFold', { pot: BIG.pot, bet: BIG.bet, lines: [BOOK_HANDS.callOrFold.given], read: PAYS }),
        head: 'He pays you off',
        text: `The same hand: price ${BIG.price}%, chance ${BIG.chance}%. This player hates to fold.`,
        ask: {
          q: 'Call or fold?',
          options: callOrFold(BIG.bet, { fold: 'Right on the price alone. But he pays you much more when you hit.' }),
          correct: 'call',
          why: 'The price is bad, but he pays you off when you hit. Those are good implied odds, and they make up for the price.',
        },
        play: `Call ${BIG.bet}`,
      },
      {
        spot: book('callOrFold', { pot: BIG.pot, bet: BIG.bet, lines: [BOOK_HANDS.callOrFold.given], read: SHUTS }),
        head: 'He shuts down',
        text: 'The same hand again. This player stops putting money in as soon as the third club or an ace comes.',
        ask: {
          q: 'Call or fold?',
          options: callOrFold(BIG.bet, { call: 'When you hit, you win only what is in the pot now. The price has to be good by itself.' }),
          correct: 'fold',
          why: 'When you hit, no more money goes in. Those are bad implied odds, so the bad price decides: fold.',
        },
        play: 'Fold',
      },
      {
        spot: book('callOrFold', { pot: BIG.pot, bet: BIG.bet, lines: [BOOK_HANDS.callOrFold.given] }),
        head: 'The rule, complete',
        text: 'So the comparison has one exception.',
        callout: { kind: 'rule', title: 'Call or fold', text: 'Chance greater than the price: call. Chance less than the price: fold, unless he will pay you off when you hit.' },
      },
      {
        table: false,
        head: 'When he pays you off',
        text: 'The book names six situations with good implied odds. The first three are about him and your seat.',
        rows: IMPLIED.slice(0, 3).map((s) => [s.name, s.why]),
      },
      {
        table: false,
        head: 'The pot, the stacks, the draw',
        text: 'The other three.',
        rows: IMPLIED.slice(3).map((s) => [s.name, s.why]),
      },
      {
        spot: book('callOrFold', { pot: BIG.pot, bet: BIG.bet, lines: [BOOK_HANDS.callOrFold.given] }),
        head: 'For later: raising all-in',
        text: 'For this hand the book gives one more option: raise all-in on the flop yourself. Take it as something for later.',
        ask: {
          q: 'If he calls your all-in, what is your chance with 12 outs?',
          options: pcts([24, 36, 48], {
            24: 'That is × 2. All-in on the flop you see both cards.',
            36: 'All-in on the flop it is × 4: 12 × 4.',
          }),
          correct: String(BIG.allInChance),
          why: `12 × 4 = ${BIG.allInChance}%: you see both cards. And he may fold a pair of kings, which wins you the pot at once.`,
        },
      },
      {
        spot: book('hidden', { pot: 60, bet: 30, read: BETS_ON }),
        head: 'A hidden draw',
        text: 'A new hand: eight-six on a flop of king, seven, five. Open-ended: 16%. He bets 30 into 60: the price is 25%. A straight made with a gap in your hand is hard to see.',
        ask: {
          q: 'Call or fold?',
          options: callOrFold(30, { fold: 'Right on the price alone. But he keeps betting when you hit, and that makes up for it.' }),
          correct: 'call',
          why: 'The price is bad, but he is aggressive and your draw is hidden: he keeps betting when you hit. Good implied odds: call.',
        },
        play: 'Call 30',
      },
    ],
  },
];
