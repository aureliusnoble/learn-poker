// Walkthroughs for the chapter "Continuation betting". See js/walkthrough.js for what a step may carry.
//
// Five lessons, in the order of the chapter's path. One question runs through
// them: you raised before the flop, so do you bet again?
//   c-plan     the four kinds of hand, each with a plan
//   c-draws    a strong draw bets, a weak one checks
//   c-crowd    more players: check more                 -> Bet or check?
//   c-streets  look again on every street
//   c-later    the exceptions: check now, bet later     -> Play the hand
// The hands are the book's where it gives one, read from js/data/cbet.js. Every
// table is a post-flop spot (see "AFTER THE FLOP" in js/table.js) in plain
// chips. A play the book only leans to is told, or asked as a fact: no
// question here marks a lean as right or wrong.
import { PLANS, STRONG_DRAWS, STRONG_OUTS, BOOK, VALUE_GUIDE, STACKS } from '../cbet.js';
import { CHART } from '../maths.js';
import { TEXTURE_BOOK, HAND_TABLES } from '../flop.js';

/** Your two cards and the shared cards, as the player who raised before the flop. */
const hand = (hero, cards, more = {}) => ({ board: cards, hero: { cards: hero }, acts: { you: 'raised', him: 'called' }, ...(cards.length > 3 ? { gap: true } : {}), ...more });
const sign = (c) => `${c[0]}${{ s: '♠', h: '♥', d: '♦', c: '♣' }[c[1]]}`;
const signs = (cards) => cards.map(sign).join(' ');
const BET_CHECK = (why = {}) => [{ id: 'check', label: 'Check', ...(why.check ? { why: why.check } : {}) }, { id: 'bet', label: 'Bet', ...(why.bet ? { why: why.bet } : {}) }];

const K82 = TEXTURE_BOOK.high;
const A97 = HAND_TABLES[0].flop;
const [WEAK_ACE, SECOND_PAIR, EIGHTS] = BOOK.medium;
const [LOW_END, LOW_FLUSH] = BOOK.weakDraws;
const TOP_SET = BOOK.monsters[4];
const TWO_PAIR = BOOK.runouts.find((r) => r.id === 'twopair');

// ---- c-draws: the chance to hit by the river, from the maths chapter's chart

const byRiver = (outs) => CHART.find((r) => r[0] === outs)[2];
const DRAW_BARS = [[15, '15 outs'], [9, '9: a flush draw']].map(([outs, label]) => ({ label, value: byRiver(outs), text: `${Math.round(byRiver(outs))}%` }));
const NUT_DRAW = hand(['As', 'Ks'], ['Qs', '7s', '2d'], { pot: 8, checked: true });

// ---- c-streets

const BACKDOOR = { hero: ['9s', '8s'], board: ['7s', '6d', 'Kh', '2s', 'Jd'] };

export default [
  {
    id: 'c-plan',
    chapter: 'cbet',
    title: 'Bet again?',
    blurb: 'You raised before the flop. Each of the four kinds of hand has a plan.',
    steps: [
      {
        spot: hand(['As', 'Kd'], K82, { pot: 8, checked: true }),
        head: 'You raised, he called',
        text: 'You raised before the flop with ace-king and one player called. The flop gives you top pair. He checks.',
        ask: {
          q: 'What do you do?',
          options: BET_CHECK({ check: 'Worse hands would pay to see the turn. A check wins nothing from them.' }),
          correct: 'bet',
          why: 'Bet. You raised, so you are the aggressor, and you bet again: a **continuation bet**, or c-bet. With a strong hand: if you think you have the best hand, bet it.',
        },
        after: hand(['As', 'Kd'], K82, { pot: 8, myBet: 6 }),
      },
      {
        spot: hand(['As', 'Kd'], [...K82, '5s'], { pot: 20, story: ['He called.', 'The turn.', 'Pot 20.', 'He checks.'], checked: true }),
        head: 'The turn',
        text: 'He called, and the turn is the 5♠. He checks again. You can c-bet on every street: the flop, the turn and the river. Each of those bets is a **barrel**.',
        ask: {
          q: 'Which barrel would a bet now be?',
          fact: true,
          options: [
            { id: 'first', label: 'The first', why: 'The flop bet was the first.' },
            { id: 'second', label: 'The second' },
          ],
          correct: 'second',
          why: 'The second. While you still think you have the best hand, you can bet again.',
        },
      },
      {
        spot: hand(WEAK_ACE.hero, WEAK_ACE.flop, { pot: 8, checked: true }),
        head: 'A medium hand',
        text: `A new hand. ${signs(WEAK_ACE.hero)} on ${signs(WEAK_ACE.flop)}: top pair, but a five kicker. A medium hand.`,
        ask: {
          q: 'What does a medium hand mostly do?',
          fact: true,
          options: BET_CHECK({ bet: 'A better ace calls and beats you. Worse hands mostly fold.' }),
          correct: 'check',
          why: 'Mostly check. You keep the pot small and try to reach showdown cheaply: that is **pot control**.',
        },
      },
      {
        spot: hand(['Qs', 'Js'], K82, { pot: 8, checked: true }),
        head: 'A weak hand',
        text: 'Q♠ J♠ on K♥ 8♦ 2♣: no pair and no draw. He checks.',
        ask: {
          q: 'What do you do?',
          options: BET_CHECK({ bet: 'A bet here is a bluff, and most players call too much.' }),
          correct: 'check',
          why: 'Check, and fold if he bets. Most players call too much for bluffs to pay. Your profit comes from betting your good hands.',
        },
      },
      {
        table: false,
        head: 'Sort it first',
        text: `Two kings on ${signs(A97)}. First ask what kind of hand it is here. Then take that kind's plan.`,
        ask: {
          q: 'What do kings mostly do here?',
          fact: true,
          options: BET_CHECK({ bet: 'Under an ace, kings are a medium hand: any ace beats them.' }),
          correct: 'check',
          why: 'Mostly check: under an ace, kings are medium. To remember: strong bets. Medium checks. Weak gives up. A draw counts its outs.',
        },
        rows: PLANS.map((p) => [p.name, p.plan]),
        hug: true,
      },
    ],
  },
  {
    id: 'c-draws',
    chapter: 'cbet',
    title: 'Strong draw or weak draw',
    blurb: 'A draw bets when it is strong and checks when it is weak. Count the outs.',
    steps: [
      {
        spot: NUT_DRAW,
        head: 'No pair, many outs',
        text: 'A♠ K♠ on Q♠ 7♠ 2♦. No pair yet. A spade makes a flush, and an ace or a king makes top pair.',
        ask: {
          q: 'How many outs?',
          options: [
            { id: '9', label: '9', why: 'That is the spades alone. Aces and kings help too.' },
            { id: '12', label: '12', why: 'Nine spades, then three aces and three kings.' },
            { id: '15', label: '15' },
          ],
          correct: '15',
          why: 'Nine spades, three aces and three kings: 15 outs. With the ace it is the nut flush draw: no flush beats it.',
        },
      },
      {
        spot: NUT_DRAW,
        head: 'Fourteen or more',
        text: 'Your chance to hit by the river:',
        bars: { rows: DRAW_BARS, max: 100, marks: [{ at: 50, label: 'Half the time' }] },
        ask: {
          q: 'He checks. What do you do with 15 outs?',
          options: BET_CHECK({ check: 'A draw this strong can bet.' }),
          correct: 'bet',
          why: `Bet: a semi-bluff. With ${STRONG_OUTS} outs or more you hit over half the time: the book is happy to get all in.`,
        },
      },
      {
        table: false,
        head: 'Draws the book bets',
        text: `Five draws, with their outs. The first three have ${STRONG_OUTS} or more: strong. The last two are in between: a bet against one player. If you check a draw and he bets, call only at the right price.`,
        rows: STRONG_DRAWS.map((d) => [d.name, d.outs]),
        hug: true,
      },
      {
        spot: hand(LOW_END.hero, LOW_END.flop, { pot: 8, checked: true }),
        head: 'A weak draw',
        text: `${signs(LOW_END.hero)} on ${signs(LOW_END.flop)}. Only an eight makes your straight: a gutshot, four outs, and no overcards.`,
        ask: {
          q: 'What do you do?',
          options: BET_CHECK({ bet: 'Few cards help you, and the one that does can still lose.' }),
          correct: 'check',
          why: 'Check: too few outs. And an eight gives anyone with a queen a bigger straight: yours is the low end. A weak draw can lose even when it hits.',
        },
      },
      {
        spot: hand(LOW_FLUSH.hero, LOW_FLUSH.flop, { pot: 8, checked: true, mark: ['3c', ...LOW_FLUSH.flop] }),
        head: 'One small club',
        text: `${signs(LOW_FLUSH.hero)} on ${signs(LOW_FLUSH.flop)}. Any club gives you a flush.`,
        ask: {
          q: 'What do you do?',
          options: BET_CHECK({ bet: 'Your flush would be a small one.' }),
          correct: 'check',
          why: 'Check. A bigger club beats your flush.',
        },
        rows: [
          [`${STRONG_OUTS} outs or more`, 'Bet'],
          ['In between', 'One player: lean to a bet. Several: check'],
          ['A weak draw', 'Check, and mostly fold to a bet'],
        ],
        hug: true,
      },
    ],
  },
  {
    id: 'c-crowd',
    chapter: 'cbet',
    title: 'How many are in the pot?',
    blurb: 'The more players, the stronger the hand you need to bet, and the less a bluff works.',
    // A line under the lesson where its seat or its pot cannot happen at your table (js/players.js).
    notes: { 3: 'At most two can call. Same rule.', 2: 'Heads-up only one player can call.' },
    practice: { route: 'c-bet', label: 'Bet or check?' },
    steps: [
      {
        spot: hand(SECOND_PAIR.hero, SECOND_PAIR.flop, { pot: 16, villains: 3, checked: true }),
        head: 'Three callers',
        text: `You raised and three players called. ${signs(SECOND_PAIR.hero)} on ${signs(SECOND_PAIR.flop)}: second pair, a medium hand.`,
        ask: {
          q: 'What do you do?',
          options: BET_CHECK({ bet: 'With three players in, one of them often has an ace.' }),
          correct: 'check',
          why: 'Check. Against one player a medium hand mostly checks. Against several it always checks: the more players, the more often one of them beats you.',
        },
      },
      {
        spot: hand(['Qs', 'Js'], K82, { pot: 16, villains: 3, checked: true }),
        head: 'A bluff needs every fold',
        text: 'Q♠ J♠ on K♥ 8♦ 2♣ again: nothing. This time three players are in.',
        ask: {
          q: 'Against three players, a bluff works...',
          fact: true,
          options: [
            { id: 'more', label: 'More often', why: 'All three must fold. That happens less often than one player folding.' },
            { id: 'less', label: 'Less often' },
          ],
          correct: 'less',
          why: 'Less often: all three must fold. So with more players, bluff less and semi-bluff less.',
        },
      },
      {
        spot: hand(['Ad', 'Kc'], K82, { pot: 16, villains: 3, checked: true }),
        head: 'A strong hand still bets',
        text: 'Ace-king on the same flop, three players in: top pair, ace kicker.',
        ask: {
          q: 'What do you do?',
          options: BET_CHECK({ check: 'It is still a strong hand. Worse kings will call.' }),
          correct: 'bet',
          why: 'Bet. A strong hand bets against any number of players.',
        },
      },
      {
        spot: hand(['Jd', '9c'], A97, { pot: 8, checked: true, mark: ['9s', '7s'] }),
        head: 'One player, a wet board',
        text: `Now one player only. ${signs(['Jd', '9c'])} on ${signs(A97)}: second pair, and two spades are out.`,
        ask: {
          q: 'Why might you bet here?',
          fact: true,
          options: [
            { id: 'pay', label: 'So his draws pay' },
            { id: 'fold', label: 'So better hands fold', why: 'They rarely fold.' },
          ],
          correct: 'pay',
          why: 'A **protection bet**. Against one player on a wet board, a medium hand can sometimes bet.',
        },
      },
    ],
  },
  {
    id: 'c-streets',
    chapter: 'cbet',
    title: 'Look again on every street',
    blurb: 'A new card can change what your hand is. Still the best hand: bet again. If not, play the hand it has become.',
    steps: [
      {
        spot: hand(TWO_PAIR.hero, TWO_PAIR.board.slice(0, 4), { pot: 20, story: ['The flop went bet, call.', 'The turn.', 'Pot 20.', 'He checks.'], checked: true }),
        head: 'The turn changes nothing',
        text: `${signs(TWO_PAIR.hero)} on ${signs(TWO_PAIR.board.slice(0, 3))}: top two pair. You bet the flop and he called. The turn is the ${sign(TWO_PAIR.board[3])}.`,
        ask: {
          q: 'What do you do?',
          options: BET_CHECK({ check: 'The four of clubs helps nobody. You still have the best hand.' }),
          correct: 'bet',
          why: 'Bet again. On each new card, ask again what your hand is. Still strong: bet again.',
        },
      },
      {
        spot: hand(TWO_PAIR.hero, TWO_PAIR.board, { pot: 50, story: ['The turn went bet, call.', 'The river.', 'Pot 50.', 'He checks.'], checked: true, mark: ['Ad', '9d', 'Td'] }),
        head: 'The river changes a lot',
        text: `He called again. The river is the ${sign(TWO_PAIR.board[4])}: a third diamond.`,
        ask: {
          q: 'What do you do?',
          options: BET_CHECK({ bet: 'A flush and a straight are possible now. Only better hands call.' }),
          correct: 'check',
          why: 'Check. Three diamonds, and king-jack makes a straight. Your two pair is a medium hand now: play it as what it is.',
        },
      },
      {
        table: false,
        head: 'How many bets?',
        text: 'So far a strong hand just kept betting. How many bets is it worth? The book gives a guide, not a rule.',
        rows: VALUE_GUIDE,
        ask: {
          q: 'Top pair, and he calls a lot. Worth more bets, or fewer?',
          fact: true,
          options: [
            { id: 'more', label: 'More' },
            { id: 'fewer', label: 'Fewer', why: 'He calls with worse hands, so each bet wins more.' },
          ],
          correct: 'more',
          why: 'More: up to three. He pays with worse. The guide:',
        },
      },
      {
        spot: hand(['Ac', 'Jd'], ['Ah', '8d', '3s', 'Jc'], { pot: 20, story: ['The flop went bet, call.', 'The turn.', 'Pot 20.', 'He checks.'], checked: true, mark: ['Ac', 'Ah', 'Jd', 'Jc'] }),
        head: 'A card that helps',
        text: 'A♣ J♦ on A♥ 8♦ 3♠: top pair, jack kicker. Strong, so you bet the flop and he called. The turn is the J♣.',
        ask: {
          q: 'What do you have now?',
          fact: true,
          options: [
            { id: 'pair', label: 'Top pair', why: 'Count the pairs again: aces and jacks.' },
            { id: 'two', label: 'Two pair' },
          ],
          correct: 'two',
          why: 'Two pair: your kicker paired. A card that makes your hand stronger is a reason to bet again.',
        },
      },
      {
        spot: hand(BACKDOOR.hero, BACKDOOR.board.slice(0, 4), { pot: 20, story: ['The flop went bet, call.', 'The turn.', 'Pot 20.', 'He checks.'], checked: true, mark: ['9s', '8s', '7s', '2s'] }),
        head: 'A draw on the turn',
        text: '9♠ 8♠ on 7♠ 6♦ K♥: a straight draw. You bet the flop as a semi-bluff and he called. The turn is the 2♠.',
        ask: {
          q: 'What did the 2♠ give you?',
          fact: true,
          options: [
            { id: 'flush', label: 'A flush draw too' },
            { id: 'none', label: 'Nothing', why: 'Count the spades: four now.' },
          ],
          correct: 'flush',
          why: 'A flush draw too: a backdoor draw arrived. That is a reason to bet again. So is a player who often folds to a second bet.',
        },
      },
      {
        spot: hand(BACKDOOR.hero, BACKDOOR.board, { pot: 50, story: ['The turn went bet, call.', 'The river.', 'Pot 50.', 'He checks.'], checked: true }),
        head: 'The draw misses',
        text: 'You bet the turn and he called again. The river is the J♦: no straight, no flush.',
        ask: {
          q: 'What do you do?',
          options: BET_CHECK({ bet: 'He has called two bets already. The book does not bet a third time.' }),
          correct: 'check',
          why: 'Check: give up. After two called semi-bluffs and a missed draw, let it go and move on to the next hand.',
        },
      },
    ],
  },
  {
    id: 'c-later',
    chapter: 'cbet',
    title: 'Check now, bet later',
    blurb: 'Exceptions to the four plans: when to check the flop and bet later. None is a rule.',
    practice: { route: 'c-hand', label: 'Play the hand' },
    steps: [
      {
        spot: hand(TOP_SET.hero, TOP_SET.flop, { pot: 8, checked: true }),
        head: 'A monster',
        text: `${signs(TOP_SET.hero)} on ${signs(TOP_SET.flop)}: top set, on a dry board. A hand this big is a **monster**. You hold two of the kings.`,
        ask: {
          q: 'If you bet, what will he mostly do?',
          fact: true,
          options: [
            { id: 'call', label: 'He calls', why: 'He needs a hand to call with, and you hold most of the cards that would give him one.' },
            { id: 'fold', label: 'He folds' },
          ],
          correct: 'fold',
          why: 'He folds: he can hardly call. So consider a check: a **slow play**. He may bluff, or catch a card and pay you later. That later bet is a **delayed c-bet**.',
        },
      },
      {
        table: false,
        head: 'Only for these',
        text: 'Slow play only a monster, on a board where no turn card can hurt it. Every other strong hand bets the flop.',
        rows: BOOK.monsters.map((m) => [m.name, `${signs(m.hero)} on ${signs(m.flop)}`]),
      },
      {
        spot: hand(EIGHTS.hero, [...EIGHTS.flop, '2d'], { pot: 8, story: ['The flop went check, check.', 'The turn.', 'Pot 8.', 'He checks again.'], checked: true }),
        head: 'Pot control, then a late bet',
        text: `${signs(EIGHTS.hero)} on ${signs(EIGHTS.flop)}: medium. You checked the flop for pot control. The turn is the 2♦ and he checks again.`,
        ask: {
          q: 'What does his second check usually tell you?',
          fact: true,
          options: [
            { id: 'weak', label: 'He has little' },
            { id: 'strong', label: 'He has a strong hand', why: 'A strong hand would usually have bet by now.' },
          ],
          correct: 'weak',
          why: 'That he has little. Now a medium hand can sometimes bet for value, one street late: a delayed c-bet again. Mostly against one player who calls a lot.',
        },
      },
      {
        spot: hand(['Qs', 'Js'], [...K82, '5d', '3h'], { pot: 8, story: ['The turn went check, check.', 'The river.', 'Pot 8.', 'He checks again.'], checked: true }),
        head: 'A late bluff',
        text: 'Q♠ J♠ on K♥ 8♦ 2♣: nothing. The flop and the turn were checked through. On the river he checks again.',
        ask: {
          q: 'Which player is worth a bluff?',
          fact: true,
          options: [
            { id: 'folds', label: 'One who folds a lot' },
            { id: 'calls', label: 'One who calls a lot', why: 'He will call again. A bluff only works when he folds.' },
          ],
          correct: 'folds',
          why: 'One who folds a lot. Against anyone else, bluff a weak hand only when nobody wants the pot: after two checked streets, you can sometimes bet.',
        },
      },
      {
        table: false,
        head: 'Stacks and position',
        text: 'Acting last, a draw can check and see the turn for nothing. Every kind of hand is easier to play last. Stacks matter too:',
        rows: STACKS,
      },
      {
        spot: hand(WEAK_ACE.hero, [...WEAK_ACE.flop, '7c'], { pot: 8, bet: 6, story: ['The flop went check, check.', 'The turn.', 'Pot 8.', 'He bets 6.'] }),
        head: 'When he bets',
        text: `${signs(WEAK_ACE.hero)} again: top pair, five kicker. You checked the flop. On the turn a passive player bets 6.`,
        ask: {
          q: 'A passive player bets. What does he usually have?',
          fact: true,
          options: [
            { id: 'strong', label: 'A strong hand' },
            { id: 'bluff', label: 'A bluff', why: 'Passive players rarely bluff.' },
          ],
          correct: 'strong',
          why: 'A strong hand. Your medium hand can call this one bet. If he bets again, fold. Only against an aggressive player who bluffs a lot can it call again.',
        },
      },
    ],
  },
];
