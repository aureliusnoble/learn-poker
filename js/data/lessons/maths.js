// Walkthroughs for the chapter "Poker maths". See js/walkthrough.js for what a step may carry.
//
// Six lessons, in the order of the chapter's path:
//   m-price     the price of a call                     -> Name the price
//   m-outs      outs, and the four draws by heart        -> Count the outs (clean draws)
//   m-rule      the rule of 2 and 4                      -> Your chance
//   m-call      price against chance                     -> Call or fold (on the price alone)
//   m-dirty     outs that help him more                  -> Count the outs (dirty outs)
//   m-implied   when a bad price is still a call         -> Call or fold (implied odds)
// The first four are the base: after them the decision can be made. The hands
// and the numbers are the book's and are read from the data, so a lesson
// cannot disagree with the drills or the cheat sheet. Every table here is a
// post-flop spot (see "AFTER THE FLOP" in js/table.js); amounts are plain chips.
import { PRICES, PRICE_TRICK, DRAWS, RULE_ROWS, RULE_LOOSE_FROM, IMPLIED, IMPLIED_ENOUGH, READS, BOOK_HANDS, BOOK_PRICES, BOOK_CALLS, CHART } from '../maths.js';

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

// How he plays, in the words the drill uses: what you can see him do, not what it means.
const [CALLS_A_LOT, BETS_A_LOT] = READS.pays;
const [GIVES_UP] = READS.quits;

export default [
  {
    id: 'm-price',
    chapter: 'maths',
    title: 'The price of a call',
    blurb: 'What a call costs you, as a share of the pot, and a quick way to count it.',
    practice: { route: 'm-price', label: 'Name the price' },
    steps: [
      {
        spot: priced('quick'),
        head: 'He bets. Call or fold?',
        text: [
          `The pot holds ${QUICK.pot}. He bets his last ${QUICK.bet}. You can call ${QUICK.bet} or fold.`,
          'You need two numbers: what the call costs, and your chance of winning. Both are percentages: a 25% chance comes in 25 times in 100.',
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
          why: '10 ÷ 30 = 33%. You pay a third of the pot, so the call is right if you win more than a third of the time.',
        },
      },
      {
        head: 'The price',
        text: 'That share is the **price** of the call. A low price is a cheap call.',
        callout: { kind: 'tip', title: 'Pot odds, from chapter 7', text: 'Your call ÷ the pot after you call. It is the sum you did for a blind\'s call in chapter 7, where the book calls it pot odds.' },
      },
      {
        head: 'Count in his bets',
        text: 'There is a quicker way than dividing. The pot of 10 is one of his bets. His bet and your call are two more. Three in all, and you pay one of them: one in 3.',
        callout: { kind: 'rule', title: 'The price, quickly', text: PRICE_TRICK },
      },
      {
        spot: priced('hand1'),
        head: 'A bigger pot',
        text: 'A new hand. The pot is 200 and he bets 100: the pot is two of his bets.',
        ask: {
          q: 'What is the price of your call?',
          options: pcts([25, 33, 50], {
            33: 'That is one in 3. The pot is two of his bets: add two and you have four.',
            50: 'That is one in 2. His bet and your call go into the pot as well: add two.',
          }),
          correct: '25',
          why: 'Two bets, add two: one in 4, 25%. The long way: 100 ÷ 400, the pot once you have called.',
        },
      },
      {
        spot: priced('hand2'),
        head: 'A caller in front',
        notes: { 2: 'Heads-up nobody can call in front of you.' },
        text: 'The pot is 50. He bets 25, and another player calls before it is your turn. That call is one more bet in the pot.',
        ask: {
          q: 'What is the price of your call?',
          options: pcts([20, 25, 33], {
            25: 'That is one in 4. It leaves out the 25 the other player called.',
            33: 'That is one in 3. Count the pot (two bets), the caller, and add two.',
          }),
          correct: '20',
          why: 'Two bets, the caller, and two more: one in 5, 20%. The long way: 25 ÷ 125. A caller in front makes your price better.',
        },
      },
      {
        spot: priced('hand3'),
        head: 'A small bet',
        text: 'The pot is 50 and he bets only 10: the pot is five of his bets.',
        ask: {
          q: 'What is the price of your call?',
          options: pcts([14, 17, 20], {
            17: 'That is one in 6: your own call is missing. Add two, not one.',
            20: 'That is one in 5: the pot alone. Add his bet and your call.',
          }),
          correct: '14',
          why: 'Five bets, add two: one in 7, 14%. A small bet into a big pot is a low price.',
        },
      },
      {
        table: false,
        head: 'Four sizes to know',
        text: 'Most bets are close to one of four sizes. Each is the same count, done once. Two-thirds of the pot comes to one in 3½: learn that one as 29%.',
        rows: PRICES.map((p) => [`He bets ${p.bet}`, `1 in ${p.parts}: ${pct(p.pct)}`]),
      },
      {
        spot: bet(80, 20),
        head: 'A quarter of the pot',
        text: 'The pot is 80 and he bets 20: a quarter of the pot.',
        ask: {
          q: 'What is the price of your call?',
          options: pcts([17, 20, 25], {
            20: 'That is one in 5. The pot is four of his bets: add two.',
            25: 'That is the price of half the pot: 40 into 80.',
          }),
          correct: String(PRICE.quarter.pct),
          why: `Four bets, add two: one in 6, ${PRICE.quarter.pct}%. A quarter of the pot is always ${PRICE.quarter.pct}%, whatever the amounts.`,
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
          why: `40 is two-thirds of 60: one in 3½, which is ${PRICE.twothirds.pct}%. The long way: 40 ÷ 140.`,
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
        text: 'A queen or a jack on the turn would give you a pair. Each card that makes the hand you are drawing to is an **out**.',
        callout: { kind: 'term', title: 'Out and draw', text: 'An out is a card still to come that makes your draw. A hand that is waiting for one is a draw.' },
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
          why: 'Three queens and three jacks: 6 outs. This draw is called two overcards. It counts only when a pair would be the best hand.',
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
        callout: { kind: 'rule', title: 'Outs × 2', text: 'Your outs × 2 is your chance of hitting on the next card, as a percentage. The book calls your chance equity.' },
      },
      {
        head: 'The next card',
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
    title: 'Price against chance',
    blurb: 'Two numbers and one comparison: the whole decision.',
    practice: { route: 'm-call', label: 'Call or fold', params: { filter: 'price' } },
    steps: [
      {
        spot: book('callOrFold', { pot: SMALL.pot, bet: SMALL.bet }),
        head: 'Two numbers, one comparison',
        text: `You hold ace-ten of clubs. He bets ${SMALL.bet} into ${SMALL.pot}. Two numbers and one comparison decide it.`,
        rows: [['First', 'The price'], ['Then', 'Your chance'], ['Last', 'Compare them']],
      },
      {
        head: 'First: the price',
        text: `The pot is ${SMALL.pot} and he bets ${SMALL.bet}.`,
        ask: {
          q: 'What is the price of your call?',
          options: pcts([14, 17, 20], {
            17: 'That is one in 6: your own call is missing. Add two.',
            20: 'That is one in 5: the pot alone. Add his bet and your call.',
          }),
          correct: String(SMALL.price),
          why: `The pot is five of his bets, add two: one in 7, ${SMALL.price}%.`,
        },
      },
      {
        spot: book('callOrFold', { pot: SMALL.pot, bet: SMALL.bet, lines: [BOOK_HANDS.callOrFold.given] }),
        head: 'Then: your outs',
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
        head: 'Then: your chance',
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
        head: 'Last: compare',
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
        text: `Now he bets ${BIG.bet} into ${BIG.pot}: more than two-thirds of the pot, less than the whole pot.`,
        ask: {
          q: 'What is the price of your call?',
          options: pcts([25, 31, 44], {
            25: 'That is the price of half the pot. 40 into 50 is a much bigger bet.',
            44: 'That is 40 ÷ 90: your own call is missing.',
          }),
          correct: String(BIG.price),
          why: `Between two-thirds of the pot (29%) and the whole pot (33%). In full: 40 ÷ 130 = ${BIG.price}%. Your chance is still ${BIG.chance}%.`,
        },
      },
      {
        head: 'Compare again',
        text: `The price is ${BIG.price}%. Your chance is ${BIG.chance}%.`,
        ask: {
          q: 'On the price alone, what is the play?',
          options: callOrFold(BIG.bet, { call: 'You pay 31 parts in 100 of the pot and hit only 24 times in 100.' }),
          correct: 'fold',
          why: `${BIG.chance}% is less than ${BIG.price}%: fold. The same cards, a bigger bet, a different answer.`,
        },
        play: 'Fold',
      },
      {
        spot: hand(...OPEN_ENDED, { pot: 80, bet: 10 }),
        head: 'The whole decision',
        text: 'A new hand: an open-ended straight draw. He bets 10 into 80.',
        ask: {
          q: 'On the price alone, what is the play?',
          options: callOrFold(10, { fold: 'The pot is eight of his bets: one in 10, 10%. Your chance is 8 × 2 = 16%.' }),
          correct: 'call',
          why: 'Price: eight bets, add two, one in 10: 10%. Chance: 8 × 2 = 16%. Call. You can now make the decision.',
        },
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
          'Same: you count your outs. Plus one check: an out counts only if you expect to win with it.',
          'King-queen on jack, ten, two. Take the straight draw alone, as the book does: an ace or a nine makes it.',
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
        spot: book('twoDraws', { lines: [BOOK_HANDS.twoDraws.given] }),
        head: 'Two draws at once',
        text: 'You hold ace-ten, and say he has a pair of queens. A king makes your straight (a gutshot: 4 outs) and an ace the better pair (3 more). The flop has two clubs.',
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
          `This is the fold from Price against chance. He bets ${BIG.bet} into ${BIG.pot}: the price is ${BIG.price}% and your chance is ${BIG.chance}%.`,
        ],
      },
      {
        head: 'The money still to come',
        text: 'The price counts only what is in the pot now. But if a club comes and he calls a big bet from you, you win more than that.',
        callout: { kind: 'term', title: 'Implied odds', text: 'What you expect to win on later rounds of betting when you hit. You met the idea in chapter 4: a set mine is a call for implied odds.' },
      },
      {
        spot: book('callOrFold', { pot: BIG.pot, bet: BIG.bet, lines: [BOOK_HANDS.callOrFold.given], read: CALLS_A_LOT }),
        head: 'He calls a lot',
        text: `The same hand: ${BIG.chance}% against a price of ${BIG.price}%. This player hates to fold.`,
        ask: {
          q: 'Call or fold?',
          options: callOrFold(BIG.bet, { fold: 'Right on the price alone. But he pays you much more when you hit.' }),
          correct: 'call',
          why: 'The price is a little short, but he pays you off when you hit. Good implied odds make up for it.',
        },
        play: `Call ${BIG.bet}`,
      },
      {
        spot: book('callOrFold', { pot: BIG.pot, bet: BIG.bet, lines: [BOOK_HANDS.callOrFold.given], read: GIVES_UP }),
        head: 'He gives up',
        text: 'The same hand again. This player stops putting money in as soon as the third club or an ace comes.',
        ask: {
          q: 'Call or fold?',
          options: callOrFold(BIG.bet, { call: 'When you hit, you win only what is in the pot now. The price has to be good by itself.' }),
          correct: 'fold',
          why: 'When you hit, he stops paying. Those are bad implied odds, so the bad price decides: fold.',
        },
        play: 'Fold',
      },
      {
        spot: book('callOrFold', { pot: BIG.pot, bet: BIG.bet, lines: [BOOK_HANDS.callOrFold.given] }),
        head: 'The rule, complete',
        text: `So the comparison has one exception. ${IMPLIED_ENOUGH}`,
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
        spot: book('hidden', { pot: 60, bet: 20, read: BETS_A_LOT }),
        head: 'A hidden draw',
        text: 'A new hand. Eight-six on king, seven, five: open-ended, 16%. He bets 20 into 60: one in 5, 20%.',
        ask: {
          q: 'Call or fold?',
          options: callOrFold(20, { fold: 'Right on the price alone. But he keeps betting when you hit, and that makes up for it.' }),
          correct: 'call',
          why: 'A little short, but he bets a lot and your draw is hidden: he pays when you hit. Call.',
        },
      },
    ],
  },
];
