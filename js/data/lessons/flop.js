// Walkthroughs for the chapter "Post-flop basics". See js/walkthrough.js for what a step may carry.
//
// Eight lessons, in the order of the chapter's path:
//   f-role      who raised last, and each player's options    -> Read the table (who raised last)
//   f-texture   wet or dry, and how the turn changes it        -> Wet or dry (the flop)
//   f-hands     four kinds of hand                             -> Strong, medium, draw or weak (the flop)
//   f-size      bet three-quarters of the pot                  -> Size the bet
//   f-showdown  showdown value on the river                    -> Strong, medium, draw or weak (the river)
//   f-range     his range narrows                              -> no drill: Next goes back to the chapter
//   f-bluff     how often a bluff must work, and who folds     -> Bluffs: who folds, how big
//   f-stacks    single-raised and 3-bet pots, and the SPR      -> How deep: the SPR, then commit
// The first five read the flop; the last three read the player and the stacks.
// The hands, numbers and lists are the book's and are read from js/data/flop.js,
// so a lesson cannot disagree with the drills or the cheat sheet. Every table
// is a post-flop spot (see "AFTER THE FLOP" in js/table.js) unless it is a
// pre-flop line; amounts are plain chips. Who did what before the flop is drawn
// on the plaques (`acts`); the line under the table says only the seats.
import {
  PLAN, EXPLOIT_EXAMPLE, ROLES, TEXTURE_BOOK, TURN_BOOK, CONNECTED_HANDS, TEXTURE_RULE, TURN_RULE, TEXTURE_PLAY,
  WET_WORDS, DRY_WORDS, KINDS, KIND_RULES, HAND_TABLES, HAND_RULE, RELATIVE, SIZES, HIS_DRAWS, VALUE_RULE, VALUE_TRICK, CHIPS_TIP,
  SHOWDOWN_BOOK, RIVER_KINDS, RIVER_RULES, SHOWDOWN_RULE, ACTION_ORDER, CHECK_RAISE, FUNNEL, FUNNEL_RULE,
  BLUFF_RULE, BLUFF_SUM, BLUFF_EV, FOLD_EQUITY, WHO_FOLDS, POT_TYPES, SPR_EXAMPLES, SPR_BANDS, SPR_AT_100, SPR_TRICK, BALANCE,
} from '../flop.js';
import { MAP, FLOP_ROLES } from '../map.js';
import { OPPONENTS } from '../../opponents.js';
import { POS } from '../../ranges.js';

/** The shared cards alone. A turn and a river stand a little apart from the flop. */
const flop = (board, more = {}) => ({ board, hero: {}, ...(board.length > 3 ? { gap: true } : {}), ...more });
/** Your two cards and the shared cards. */
const hand = (hero, board, more = {}) => ({ board, hero: { cards: hero }, ...(board.length > 3 ? { gap: true } : {}), ...more });
/** A pre-flop line at a six-seat table. */
const pre = (seat, card, action) => ({ players: 6, hero: { seat, hand: card }, action });
const sign = (c) => `${c[0]}${{ s: '♠', h: '♥', d: '♦', c: '♣' }[c[1]]}`;
const signs = (cards) => cards.map(sign).join(' ');
const pct = (n) => `${n}%`;
const sizeOf = (id) => SIZES.find((s) => s.id === id);
const kind = (id) => KINDS.find((k) => k.id === id);
const KIND_OPTIONS = (why = {}) => KINDS.map((k) => ({ id: k.id, label: k.name, ...(why[k.id] ? { why: why[k.id] } : {}) }));
const RIVER_OPTIONS = (why = {}) => RIVER_KINDS.map((k) => ({ id: k.id, label: k.name, ...(why[k.id] ? { why: why[k.id] } : {}) }));

// ---- f-role

// The roles of every pre-flop play the app teaches, grouped: read from the map.
const ROLE_ROWS = Object.entries(FLOP_ROLES).map(([role, name]) => {
  const plays = [...new Set(MAP.flatMap((row) => (row.flop || []).filter(([, r]) => r === role).map(([play]) => play)))];
  const list = plays.map((p, i) => (i ? p[0].toLowerCase() + p.slice(1) : p)).join(', ');
  return [name, role === 'nobody' ? `${list}: a limped pot. This chapter leaves it out` : list];
});
// You raised in the cutoff and the small blind called: a pot of 7, as in step 3.
const YOU_RAISED = { pre: 'You are in the cutoff, he is in the small blind.', acts: { you: 'raised', him: 'called' } };
const HE_RAISED = { pre: 'You are in the small blind, he is in the cutoff.', acts: { you: 'called', him: 'raised' } };
const K82 = TEXTURE_BOOK.high;
const A97 = HAND_TABLES[0].flop;
const Q73 = TURN_BOOK.semiwet.flop;

// ---- f-hands

const tableRows = (t) => t.rows.map((r) => [`${kind(r.kind).name}: ${r.hands}`, pct(r.share)]);

// ---- f-size

// The two 15-out draws share a line, so the table fits.
const DRAW_ROWS = [
  [`${HIS_DRAWS[0].name}, or ${HIS_DRAWS[1].name.toLowerCase()}: ${HIS_DRAWS[0].outs} outs`, pct(HIS_DRAWS[0].pct)],
  ...HIS_DRAWS.slice(2).map((d) => [`${d.name}: ${d.outs} outs`, pct(d.pct)]),
];
const FLUSH_DRAW = HIS_DRAWS.find((d) => d.outs === 9);
const THREE_Q = sizeOf('threequarters');

// ---- f-range

const [PRE, ON_FLOP, ON_TURN, ON_RIVER] = FUNNEL.streets;
const board = (n) => signs(FUNNEL.board.slice(0, n));
const share = (seat) => {
  let n = 0;
  for (const h of POS[seat].hands) n += h.length === 2 ? 6 : h[2] === 's' ? 4 : 12;
  return n / 1326;
};
const oneIn = (seat) => Math.round(1 / share(seat));
// A check/raise: you bet 15 into 20, and he raises to 45. Both chips are drawn.
const CHECK_RAISED = { pot: 20, myBet: 15, bet: 45, raised: true, story: ['The flop.', 'He checks, you bet 15, and he raises to 45: a check/raise.'] };

// ---- f-bluff

const MISSED = hand(['Qs', 'Js'], K82, { pot: 40, checked: true });
const evRow = (x) => {
  const s = sizeOf(x.size);
  const fold = x.fold / 100;
  return [`${s.name}: he folds ${x.fold}%`, `${fold} × ${BLUFF_EV.pot} − ${Math.round((1 - fold) * 100) / 100} × ${x.bet} = ${x.ev}bb`];
};

// ---- f-stacks

const [SHORT, MIDDLE, DEEP] = SPR_EXAMPLES;
const sprWords = (x) => (Math.floor(x * 10) / 10).toFixed(1);
// You raised in the cutoff, he 3-bet on the button, and you called.
const CALLED_3BET = { pre: 'You are in the cutoff, he is on the button.', acts: { you: 'called', him: '3-bet' } };

export default [
  {
    id: 'f-role',
    chapter: 'flop',
    title: 'Who raised last?',
    blurb: 'The first read on every flop: who made the last raise before it, and what each player may do.',
    practice: { route: 'f-table', label: 'Read the table', params: { filter: 'role' } },
    steps: [
      {
        spot: flop(K82),
        head: 'What to read on a flop',
        text: [
          'The flop can fall 19,600 ways: too many to learn one by one. So you learn what to read on every flop, before you decide anything.',
          'The first read: who raised last before the flop.',
        ],
      },
      {
        table: false,
        head: 'The plan after the flop',
        text: 'To **exploit** a player is to play against his mistakes. A **semi-bluff** is a bet with a draw: he may fold, and if he calls you can still hit.',
        rows: [...PLAN, ['For example', EXPLOIT_EXAMPLE]],
      },
      {
        spot: pre('CO', 'AQo', [['CO', 'raise', 3], ['SB', 'call']]),
        head: 'You raise, he calls',
        text: 'You raise in the cutoff and the small blind calls. Then the flop comes.',
        ask: {
          q: 'Who raised last before the flop?',
          options: [
            { id: 'you', label: 'You' },
            { id: 'sb', label: 'The small blind', why: 'He only called. A call is not a raise.' },
          ],
          correct: 'you',
          why: 'You did. The last raiser before the flop is the **pre-flop aggressor**, or just the aggressor. Each player who called him is a **caller**.',
        },
      },
      {
        spot: pre('CO', 'AQo', [['CO', 'raise', 3], ['BTN', 'raise', 9], ['CO', 'call']]),
        head: 'He re-raises',
        text: 'This time the button 3-bets your raise, and you call.',
        ask: {
          q: 'Who is the aggressor now?',
          options: [
            { id: 'you', label: 'You', why: 'You raised first, but he raised after you. Only the last raise counts.' },
            { id: 'btn', label: 'The button' },
          ],
          correct: 'btn',
          why: 'The button: his 3-bet was the last raise before the flop. You called it, so you are the caller.',
        },
      },
      {
        table: false,
        head: 'Every play you know, sorted',
        text: 'What each pre-flop play from the earlier chapters makes you on the flop.',
        rows: ROLE_ROWS,
      },
      {
        spot: hand(['Ah', 'Qs'], K82, { ...YOU_RAISED, pot: 7, checked: true }),
        head: 'He checks to you',
        text: 'You are the aggressor, and he checks. You have two options: bet or check. You have the same two when you are first to act.',
        callout: { kind: 'term', title: 'C-bet', text: 'A **continuation bet**, or c-bet: the aggressor bets the flop, carrying on from his raise before it.' },
      },
      {
        spot: hand(['Ah', 'Qs'], K82, { ...YOU_RAISED, pot: 7, bet: 5 }),
        head: 'He bets first',
        text: 'The same hand, but this time he bets before you can act.',
        ask: {
          q: 'He only called before the flop. What is his bet?',
          options: [
            { id: 'cbet', label: 'A c-bet', why: 'Only the aggressor can c-bet, and you raised last: you are the aggressor.' },
            { id: 'donk', label: 'A donk bet' },
          ],
          correct: 'donk',
          why: 'A **donk bet**: a caller bets before the aggressor has had his turn. Your options: raise, call or fold.',
        },
      },
      {
        spot: hand(['Ah', 'Qs'], K82, { ...HE_RAISED, pot: 7, lines: ['You are first to act.'] }),
        head: 'You called, and act first',
        text: 'Now you are the caller, out of position. He raised last, so he is the aggressor.',
        ask: {
          q: 'What can you do first?',
          options: [
            { id: 'cbet', label: 'C-bet or check', why: 'Only the aggressor c-bets. He raised last, not you.' },
            { id: 'donk', label: 'Donk bet or check' },
          ],
          correct: 'donk',
          why: 'Donk bet, or check. If you check and he c-bets: fold, call, or **check/raise**, which is to raise after you checked.',
        },
      },
      {
        table: false,
        head: 'The four cases',
        text: 'In position, a caller facing his c-bet can fold, call or raise. Which option to choose is for the book\'s later chapters.',
        rows: ROLES.map((r) => [r.who, r.options]),
      },
      {
        spot: hand(['Ah', 'Qs'], K82, { pre: 'You are on the button, he is in the cutoff.', acts: { you: '3-bet', him: 'called' }, pot: 22, checked: true }),
        head: 'A 3-bet pot',
        text: 'Now you made the 3-bet, and he checks.',
        ask: {
          q: 'What are your options?',
          options: [
            { id: 'cbet', label: 'C-bet or check' },
            { id: 'fcr', label: 'Fold, call or raise', why: 'Nobody has bet yet.' },
            { id: 'donk', label: 'Donk bet or check', why: 'A donk bet is a caller\'s lead. Your 3-bet was the last raise.' },
          ],
          correct: 'cbet',
          why: 'Your 3-bet was the last raise: you are the aggressor. C-bet or check.',
        },
      },
    ],
  },
  {
    id: 'f-texture',
    chapter: 'flop',
    title: 'Wet or dry',
    blurb: 'How many draws a flop allows: wet, dry, and how the turn can change it.',
    practice: { route: 'f-texture', label: 'Wet or dry', params: { filter: 'flop' } },
    steps: [
      {
        spot: flop(TEXTURE_BOOK.suited),
        head: 'Three of a suit',
        text: [
          'Three spades: a **suited** flop. Anyone with two spades has a flush already. With one spade, he has a flush draw.',
          'Two cards of a suit are enough to make a flop suited: a flush draw is then possible.',
        ],
      },
      {
        spot: flop(TEXTURE_BOOK.connected),
        head: 'Three cards in one straight',
        text: 'J-T-9: a **connected** flop. The three cards fit in one straight.',
        ask: {
          q: 'Which hand has a straight already?',
          options: [
            { id: 'kq', label: 'K Q' },
            { id: 'ak', label: 'A K', why: 'A-K-J-T-9 has a gap: it needs a queen. That is a straight draw.' },
            { id: 'a9', label: 'A 9', why: 'That is a pair of nines. A straight is five cards in a row.' },
          ],
          correct: 'kq',
          why: `K-Q-J-T-9. ${CONNECTED_HANDS.straight.slice(1).join(' and ')} have straights too, and ${CONNECTED_HANDS.draws.join(', ')} all have straight draws.`,
        },
      },
      {
        spot: hand(['Qs', 'Jh'], TEXTURE_BOOK.connected),
        head: 'Two draws at once',
        text: 'With Q J here you have a pair of jacks, and a straight draw as well: a king or an eight makes a straight.',
        callout: { kind: 'term', title: 'Combo draw', text: 'A **combo draw** is more than one draw at once, or a draw with a pair. Each one is another way to improve.' },
      },
      {
        spot: flop(TEXTURE_BOOK.both),
        head: 'Suited and connected',
        text: 'Q♥ J♥ T♥: flushes, straights and two pair are all possible already, and draws of every kind. The book calls it extremely wet.',
        callout: { kind: 'term', title: 'Wet board', text: `A **wet** board has ${WET_WORDS}: flush draws or straight draws are possible.` },
      },
      {
        spot: hand(['Qs', 'Jc'], TEXTURE_BOOK.both),
        head: 'Your good hand is in danger',
        text: 'Q♠J♣: two pair, which may already be beaten: ace-king and king-nine have straights, two hearts a flush. Bet for value and for **protection**: give the many draws a bad price. "Bet three-quarters" says how much.',
      },
      {
        spot: flop(K82),
        head: 'Three suits, spread out',
        text: `K-8-2 has ${DRY_WORDS}. That is a **dry** board: no flush draw, and no straight draw.`,
        ask: {
          q: 'How can he still make a flush here?',
          options: [
            { id: 'two', label: 'A heart on the turn and the river' },
            { id: 'one', label: 'One more heart', why: 'The board has one heart. With two in his hand that makes three: he needs two more.' },
          ],
          correct: 'two',
          why: 'He needs both: a heart on the turn and another on the river. A draw that needs two cards to come is a **backdoor** draw.',
        },
      },
      {
        spot: flop(TEXTURE_BOOK.paired),
        head: 'A paired flop',
        text: 'K-5-5 in three suits.',
        ask: {
          q: 'Wet or dry?',
          options: [
            { id: 'wet', label: 'Wet', why: 'Three suits: no flush draw. And a king and a five are far apart: seven ranks between them.' },
            { id: 'dry', label: 'Dry' },
          ],
          correct: 'dry',
          why: 'Dry: the pair counts once, and the cards are spread out. A king or a five is way ahead; a small pair is way behind, with little chance to catch up.',
        },
      },
      {
        spot: flop(Q73),
        head: 'On a dry board',
        text: `${TEXTURE_PLAY.dry} ${signs(Q73)} is dry too: four ranks between the queen and the seven, three between the seven and the three.`,
        callout: { kind: 'rule', title: 'Wet or dry', text: TEXTURE_RULE },
      },
      {
        spot: flop(TURN_BOOK.backdoor.flop.concat(TURN_BOOK.backdoor.turn)),
        head: 'The turn can change it',
        text: `${signs(TURN_BOOK.backdoor.flop)} is wet. The turn ${sign(TURN_BOOK.backdoor.turn)} adds a second heart: ${TURN_BOOK.backdoor.hands}, with straight draws already, now have a flush draw too.`,
        callout: { kind: 'rule', text: TURN_RULE },
      },
      {
        spot: flop(Q73.concat(TURN_BOOK.semiwet.turn)),
        head: 'A dry flop, then the turn',
        text: `${signs(Q73)}: the book's dry flop. The turn: ${sign(TURN_BOOK.semiwet.turn)}.`,
        ask: {
          q: 'Did the turn make it wetter?',
          options: [
            { id: 'wetter', label: 'Wetter' },
            { id: 'same', label: 'No change', why: 'Look at the two diamonds, and the jack beside the queen.' },
          ],
          correct: 'wetter',
          why: `Wetter: ${TURN_BOOK.semiwet.hands[0].toLowerCase()}${TURN_BOOK.semiwet.hands.slice(1)}. The book calls it semi-wet now.`,
        },
      },
    ],
  },
  {
    id: 'f-hands',
    chapter: 'flop',
    title: 'Four kinds of hand',
    blurb: 'Strong value, medium, drawing or weak: what your hand is on this board, and what each kind usually does.',
    practice: { route: 'f-hand', label: 'Strong, medium, draw or weak', params: { filter: 'flop' } },
    steps: [
      {
        spot: hand(['Ad', 'Jc'], A97),
        head: 'Ace-jack on an ace',
        text: `The flop is ${signs(A97)} and you hold A J.`,
        ask: {
          q: 'What do you have?',
          options: [
            { id: 'top', label: 'Top pair' },
            { id: 'two', label: 'Two pair', why: 'Only the ace pairs. For two pair both your cards must pair the board.' },
            { id: 'none', label: 'No pair', why: 'Your ace matches the ace on the board: that is a pair.' },
          ],
          correct: 'top',
          why: 'Your ace pairs the highest card on the board: **top pair**. Your other card is your **kicker**: with the same pair, the higher kicker wins.',
        },
      },
      {
        head: 'Strong value',
        text: 'Top pair with a jack kicker is a strong value hand. So are two pair with both your cards, a set, and better.',
        callout: { kind: 'term', title: kind('strong').term, text: 'Top pair with a good kicker, a jack or better, all the way up to a royal flush. Bet it for value: once, or on several streets.' },
      },
      {
        spot: hand(['Kc', 'Kd'], A97),
        head: 'Kings, under an ace',
        text: 'Now you hold K K: strong before the flop. Here any ace beats it, and so do 99, 77 and 97.',
        callout: { kind: 'term', title: kind('medium').term, text: 'Behind many of the hands that play on. Against a strong range, get to showdown cheaply. Against weak, loose callers it can sometimes bet for value.' },
      },
      {
        spot: hand(['Ks', 'Qs'], A97),
        head: 'Not made yet',
        text: 'K♠Q♠: no pair, but with the two spades on the board you have a flush draw. T8 would have a straight draw.',
        callout: { kind: 'term', title: kind('draw').term, text: 'Play it by the price and implied odds, as in the maths chapter. Or bet it as a semi-bluff: he may fold now, and if he calls you can still hit.' },
      },
      {
        spot: hand(['Kd', 'Jc'], A97),
        head: 'No pair, no draw',
        text: 'K♦J♣: no pair, and no draw of any use.',
        ask: {
          q: 'What kind of hand is it?',
          options: KIND_OPTIONS({
            medium: 'A medium hand has a pair. This has no pair.',
            draw: 'You have no spade, and not four cards of any straight.',
          }),
          correct: 'weak',
          why: 'Weak: against a bet, check and fold. When nobody wants the pot, it can bluff. Bottom pair and pocket fours are weak too.',
        },
      },
      {
        spot: hand(['Qs', 'Ts'], A97),
        head: 'Queen-ten of spades',
        text: 'Q♠T♠ on the same flop.',
        ask: {
          q: 'What kind of hand is it?',
          options: KIND_OPTIONS({
            weak: 'Count the spades: two in your hand, two on the board.',
            medium: 'You have no pair yet. But one more spade makes a flush.',
          }),
          correct: 'draw',
          why: 'Drawing: four spades, so one more spade gives you a flush.',
        },
      },
      {
        table: false,
        head: 'Every kind in one list',
        text: 'What makes each kind, read from the book\'s two tables.',
        rows: KIND_RULES,
      },
      {
        table: false,
        head: `The book's table: ${signs(A97)}`,
        text: 'Run against each other to the river, the four kinds win these shares. Drawing hands are behind medium ones now, yet win more by the river.',
        rows: tableRows(HAND_TABLES[0]),
        hug: true,
      },
      {
        table: false,
        head: `The book's table: ${signs(HAND_TABLES[1].flop)}`,
        text: 'A dry flop: nothing is drawing. The strong hands win 80% of the time.',
        rows: tableRows(HAND_TABLES[1]),
        hug: true,
      },
      {
        spot: hand(['Ac', '9d'], A97),
        head: 'Wet or dry decides how',
        text: 'A♣9♦: top two pair, on a wet board. To **fast-play** a hand is to bet and raise it now, not later.',
        ask: {
          q: 'How do you play it?',
          options: [
            { id: 'now', label: 'Bet it now' },
            { id: 'later', label: 'Check, and bet later', why: 'On a wet board draws can catch up. A check gives them a free card.' },
          ],
          correct: 'now',
          why: HAND_RULE,
        },
      },
    ],
  },
  {
    id: 'f-size',
    chapter: 'flop',
    title: 'Bet three-quarters',
    blurb: 'Your bet sets his price. Three-quarters of the pot prices out his draws and still gets called.',
    practice: { route: 'f-size', label: 'Size the bet' },
    steps: [
      {
        spot: { board: [], hero: {}, pot: 40, myBet: 20 },
        head: 'Now you bet',
        text: 'In the maths chapter he bet, and you worked out the price of a call. Now you bet, and he faces the price.',
        ask: {
          q: 'You bet 20 into 40. What price does he get?',
          options: [20, 25, 33].map((n) => ({
            id: String(n),
            label: pct(n),
            ...(n === 33 ? { why: 'That is 20 ÷ 60. His call goes into the pot too.' } : n === 20 ? { why: 'That counts one bet too many. The pot is two of your bets.' } : {}),
          })),
          correct: '25',
          why: 'The pot is two of your bets. Add your bet and his call: four. He pays one of them: 1 in 4, 25%.',
        },
      },
      {
        table: false,
        head: 'Each size, his price',
        text: 'The same count for each size. For three-quarters: bet 3 into 4, and the pot after he calls is 4 + 3 + 3 = 10. He pays 3 of the 10.',
        rows: SIZES.map((s) => [cap(s.words), pct(s.price)]),
        hug: true,
      },
      {
        table: false,
        head: 'His draws',
        text: 'His chance on the next card with the draws he calls with: the maths chapter\'s numbers.',
        rows: DRAW_ROWS,
        hug: true,
      },
      {
        spot: { board: ['Kh', '8h', '2c'], hero: {}, pot: 40, myBet: 30 },
        head: 'He has a flush draw',
        text: `You bet 30 into 40: three-quarters, a price of ${THREE_Q.price}%. He has a flush draw: ${FLUSH_DRAW.pct}% on the next card.`,
        ask: {
          q: 'On the price alone, what should he do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call', why: `He needs ${THREE_Q.price}% to call, and has ${FLUSH_DRAW.pct}%.` },
          ],
          correct: 'fold',
          why: `Fold: his ${FLUSH_DRAW.pct}% is short of the ${THREE_Q.price}% price. If he calls anyway, he pays too much for his draw.`,
        },
      },
      {
        table: false,
        head: 'Draws pay too much',
        text: 'A three-quarters bet gives every draw short of 15 outs a bad price. The 15-out draws are rare, and most players play them aggressively: do not size your bet for them.',
      },
      {
        table: false,
        head: 'Most players do not adjust',
        text: 'Most players you will meet are **inelastic**: they call with the same hands whatever the size. Good, thinking players tend to be **elastic**: they call less against bigger bets.',
        callout: { kind: 'why', text: 'A value bet is as big as he will still call. Against an inelastic player a bigger bet is called just as often. So bet three-quarters, not two-thirds.' },
      },
      {
        table: false,
        head: 'Bet three-quarters',
        text: 'It prices out his draws, and most players call it as often as a smaller bet.',
        callout: { kind: 'rule', text: VALUE_RULE },
      },
      {
        spot: { board: [], hero: {}, pot: 60 },
        head: 'Three-quarters, quickly',
        text: VALUE_TRICK,
        ask: {
          q: 'The pot is 60. How much is three-quarters?',
          options: [
            { id: '30', label: '30', why: 'That is half. Add half of that again.' },
            { id: '40', label: '40', why: 'That is two-thirds of 60.' },
            { id: '45', label: '45' },
          ],
          correct: '45',
          why: `Half of 60 is 30, and half of that is 15: 30 + 15 = 45. ${CHIPS_TIP}`,
        },
      },
    ],
  },
  {
    id: 'f-showdown',
    chapter: 'flop',
    title: 'Showdown value',
    blurb: 'On the river the four kinds become three: bet the strong, check down showdown value, give up the rest.',
    practice: { route: 'f-hand', label: 'Strong, medium, draw or weak', params: { filter: 'river' } },
    steps: [
      {
        spot: hand(SHOWDOWN_BOOK[0].hero, SHOWDOWN_BOOK[0].board),
        head: 'All five cards are out',
        text: 'The river. No more cards come, so a draw that missed is now nothing. Your pair of jacks is still a pair.',
      },
      {
        head: 'Too weak to bet, too strong to bluff',
        text: 'Second pair is usually too weak to bet for value. Yet it wins often enough when the hand is checked down.',
        callout: { kind: 'term', title: 'Showdown value', text: 'A hand with **showdown value** wins often enough at showdown, when nobody bets. It is usually a medium-strength hand.' },
      },
      {
        spot: hand(SHOWDOWN_BOOK[0].hero, SHOWDOWN_BOOK[0].board, { checked: true }),
        head: 'He checks to you',
        text: 'The same river, and he checks.',
        ask: {
          q: 'What is the play?',
          options: [
            { id: 'check', label: 'Check' },
            { id: 'bet', label: 'Bet', why: 'Too weak to bet for value, and too strong to bluff with: it can win as it is.' },
          ],
          correct: 'check',
          why: 'Check. Too weak to bet for value, too strong to bluff: it can win at showdown when the hand is checked down.',
        },
      },
      {
        spot: hand(SHOWDOWN_BOOK[0].hero, SHOWDOWN_BOOK[0].board, { bet: 10, pot: 20 }),
        head: 'When he bets',
        text: 'Against an aggressive player, a hand like this can call a river bet: he may be bluffing.',
        callout: { kind: 'term', title: 'Bluff catcher', text: 'A **bluff catcher** is a hand that beats only his bluffs. A showdown value hand is sometimes used as one.' },
      },
      {
        spot: hand(SHOWDOWN_BOOK[1].hero, SHOWDOWN_BOOK[1].board),
        head: 'The book\'s second hand',
        text: `${signs(SHOWDOWN_BOOK[1].hero)} on ${signs(SHOWDOWN_BOOK[1].board)}: top pair, with a three kicker.`,
        ask: {
          q: 'What kind of hand is it on the river?',
          options: RIVER_OPTIONS({
            strong: 'Top pair needs a good kicker, a jack or better, to be strong. A three is not.',
            none: 'You have a pair of aces. That can win at showdown.',
          }),
          correct: 'sdv',
          why: `Showdown value. So is the book's third hand, ${signs(SHOWDOWN_BOOK[2].hero)} on ${signs(SHOWDOWN_BOOK[2].board)}: only two cards are above the eights.`,
        },
      },
      {
        table: false,
        head: 'Four kinds become three',
        text: 'On the river no draws are left, so the four kinds become three. What makes each:',
        rows: RIVER_RULES,
      },
      {
        table: false,
        head: 'Before you bet or fold',
        text: 'A river decision starts here, whether you raised before the flop or called.',
        callout: { kind: 'rule', text: SHOWDOWN_RULE },
      },
      {
        spot: hand(['9s', '8s'], ['Ks', '7h', '2s', '4d', 'Jc'], { pot: 20, checked: true }),
        head: 'Your flush draw missed',
        text: 'You had a flush draw on the flop. No spade came, and he checks.',
        ask: {
          q: 'What is your hand now?',
          options: RIVER_OPTIONS({
            sdv: 'Nine high rarely wins at showdown: any pair beats it.',
            strong: 'You have no pair at all.',
          }),
          correct: 'none',
          why: 'Nothing: no pair, so it rarely wins at showdown. Give up, or bluff when nobody wants the pot.',
        },
      },
    ],
  },
  {
    id: 'f-range',
    chapter: 'flop',
    title: 'His range narrows',
    blurb: 'How strong your hand is depends on what he holds. Read it from his actions, and cut it street by street.',
    steps: [
      {
        spot: hand(['As', 'Kc'], K82, { pot: 20, bet: 15 }),
        head: 'How strong is your hand?',
        text: 'Top pair, ace kicker. How strong it is depends on what he holds. Three things narrow that down.',
        rows: [
          ['Before the flop', 'What he did, and from where'],
          ['How he plays', 'Your read on him'],
          ['After the flop', 'The board, and how he bets'],
        ],
      },
      {
        spot: hand(RELATIVE.hero, RELATIVE.board),
        head: 'A full house, in a 3-bet pot',
        text: `The board: ${signs(RELATIVE.board)}. You hold ${signs(RELATIVE.hero)}: a full house. The pot was 3-bet before the flop, so his range is strong.`,
        ask: {
          q: 'What kind of hand is it here?',
          options: [
            { id: 'strong', label: 'Strong', why: 'Any ace, king or ten beats it, and so does any pair from 88 up.' },
            { id: 'medium', label: 'Medium' },
          ],
          correct: 'medium',
          why: 'Medium: many hands he plays beat it. How strong your hand is depends on what he holds, not on its name.',
        },
      },
      {
        table: false,
        head: 'Weak and strong actions',
        text: 'Limping and calling are weak actions. Betting, raising and re-raising are strong ones.',
        ask: {
          q: 'Which shows the most strength before the flop?',
          fact: true,
          options: [
            { id: '3bet', label: '3-bet' },
            { id: 'open', label: 'Open', why: 'An open is a raise. A 3-bet re-raises it.' },
            { id: 'call', label: 'Cold call', why: 'A call is a weak action: he did not raise.' },
          ],
          correct: '3bet',
          why: `A ${ACTION_ORDER[0]}, then an ${ACTION_ORDER[1].toLowerCase()}, then a ${ACTION_ORDER[2].toLowerCase()}. A re-raise says more than a raise, and a raise more than a call.`,
        },
      },
      {
        chart: { lit: PRE.range, also: [...POS.BTN.hands] },
        head: 'His seat, and his read',
        text: `An open under the gun is tighter than one on the button: about 1 hand in ${oneIn('UTG')} against 1 in ${oneIn('BTN')}, as on your opening charts. And a Nit opens fewer hands than a LAG.`,
      },
      {
        spot: flop(K82, CHECK_RAISED),
        head: 'After the flop',
        text: `${signs(K82)}: a dry board.`,
        ask: {
          q: 'He check/raises. What does it usually say?',
          options: [
            { id: 'strong', label: 'Strength' },
            { id: 'draw', label: 'A draw', why: 'Three suits, and the cards spread out: there are hardly any draws here to raise with.' },
          ],
          correct: 'strong',
          why: CHECK_RAISE.dry.replace(/\.$/, ': there are few draws to raise with.'),
        },
      },
      {
        spot: flop(TEXTURE_BOOK.both, CHECK_RAISED),
        head: 'On a wet board',
        text: 'On a wet board a check/raise is **polarized**: very strong, or a draw, with little in between.',
      },
      {
        chart: { lit: PRE.range },
        head: 'Before the flop: he opens under the gun',
        text: '**Hand reading** is not guessing one hand, or reading his soul. A TAG opens under the gun and MP calls. With no other read, start from his default range: your chart for under the gun.',
      },
      {
        chart: { lit: ON_FLOP.range, also: PRE.range, focus: ON_FLOP.one.hand },
        head: `Flop ${board(3)}: he bets`,
        text: `He c-bets and MP calls. He bets sets, overpairs, top pair and draws. Of the ace-tens only ${ON_FLOP.one.cards} stays (the ring): a flush draw. Blue: still in his range. Grey: gone.`,
      },
      {
        chart: { lit: ON_FLOP.range, focus: ON_FLOP.one.hand },
        head: `Turn ${sign(FUNNEL.board[3])}: he bets again`,
        text: 'Say he rarely bluffs twice: when he misses, he checks his draws.',
        ask: {
          q: 'Which hand has left his range?',
          options: [
            { id: 'kjs', label: 'K J suited' },
            { id: 'aqo', label: 'A Q offsuit', why: 'Top pair with an ace kicker: a strong hand, so he bets it again.' },
            { id: 'qq', label: 'Q Q', why: 'A set of queens: the strongest hand he can have. It stays.' },
          ],
          correct: 'kjs',
          why: `KJ suited: a straight draw, so he checks it. He bets only strong hands now: ${ON_TURN.range.join(', ')}.`,
        },
      },
      {
        chart: { lit: ON_RIVER.range, also: PRE.range },
        head: `River ${sign(FUNNEL.board[4])}: he bets, MP folds`,
        text: 'He checks back some weaker queens and bets the rest. MP folds his missed A♠J♠. Blue: his river range. Grey: his range before the flop.',
        ask: {
          q: 'How did his range change?',
          options: [
            { id: 'narrower', label: 'It got narrower' },
            { id: 'wider', label: 'It got wider', why: 'A range never widens: each action can only cut it.' },
            { id: 'same', label: 'It stayed the same', why: 'Each bet cut it: the draws and weaker hands left it.' },
          ],
          correct: 'narrower',
          why: `Narrower, with every action, and it never widens. ${FUNNEL_RULE}`,
        },
      },
    ],
  },
  {
    id: 'f-bluff',
    chapter: 'flop',
    title: 'Bluffing',
    blurb: 'How often a bluff must work, who folds, and how big to bluff.',
    practice: { route: 'f-bluff', label: 'Bluffs: who folds, how big' },
    steps: [
      {
        spot: MISSED,
        head: 'A small part of the plan',
        text: 'You missed the flop, and he checks. Most of your profit comes from value bets, not bluffs. So bluff only where it is likely to work.',
      },
      {
        spot: { board: [], hero: {}, pot: 40, story: ['Pot 40.', 'You bluff 20.'], myBet: 20 },
        head: 'How often it must work',
        text: 'A bluff risks your bet to win the pot. It is the sum for a steal in chapter 7: risk ÷ (risk + reward).',
        ask: {
          q: 'You bluff 20 into 40. How often must it work?',
          options: [
            { id: '25', label: '25%', why: 'That is the price he gets. Here it is risk ÷ (risk + reward): 20 ÷ 60.' },
            { id: '33', label: '33%' },
            { id: '50', label: '50%', why: 'That is for a bluff the size of the pot. You risk 20 to win 40.' },
          ],
          correct: '33',
          why: '20 ÷ (20 + 40) = 33%. If he folds more than one time in three, the bluff makes money.',
        },
      },
      {
        table: false,
        head: 'Each size',
        text: `The bigger the bluff, the more often it must work. ${BLUFF_SUM}`,
        rows: SIZES.filter((s) => s.breakEven).map((s) => [cap(s.words), pct(s.breakEven)]),
        hug: true,
      },
      {
        table: false,
        head: 'Who folds',
        text: 'A bluff works only when he folds. How likely he is to fold is your **fold equity**. The book\'s two lists, and what you have seen him do:',
        rows: [
          [FOLD_EQUITY.decent.label, WHO_FOLDS.decent],
          [FOLD_EQUITY.less.label, WHO_FOLDS.less],
        ],
      },
      {
        spot: { ...MISSED, read: { text: OPPONENTS.station.text, tag: OPPONENTS.station.tag } },
        head: 'A calling station',
        text: 'You missed again, and he checks. Your read on him is below the table.',
        ask: {
          q: 'Do you bluff?',
          options: [
            { id: 'bluff', label: 'Bluff', why: 'A calling station folds less: less fold equity. Your bluff mostly gets called.' },
            { id: 'check', label: 'Check' },
          ],
          correct: 'check',
          why: 'Check. A calling station gives you less fold equity, so a bluff mostly gets called.',
        },
      },
      {
        table: false,
        head: 'He folds more to bigger bets',
        text: `The book's pot is ${BLUFF_EV.pot}bb. Against an **elastic** player, a bigger bluff gets more folds. Each bluff wins the pot when he folds and loses the bet when he calls:`,
        rows: BLUFF_EV.elastic.map(evRow),
      },
      {
        table: false,
        head: 'He folds as often whatever the size',
        text: `Against an **inelastic** player, the book has him fold ${BLUFF_EV.inelastic[0].fold}% of the time at every size.`,
        ask: {
          q: 'Which size do you bluff?',
          options: [
            { id: 'half', label: sizeOf('half').name },
            { id: 'pot', label: sizeOf('pot').name, why: 'He folds just as often to the small bluff, and this one risks more.' },
          ],
          correct: 'half',
          why: `${sizeOf('half').name}: the same folds for less risk. It makes ${BLUFF_EV.inelastic[0].ev}bb, three-quarters ${BLUFF_EV.inelastic[1].ev}bb, the full pot ${BLUFF_EV.inelastic[2].ev}bb.`,
        },
      },
      {
        table: false,
        head: 'The sweet spot',
        text: 'Look for the smallest bluff that still gets as many folds as a bigger one.',
        callout: { kind: 'rule', text: BLUFF_RULE },
      },
      {
        table: false,
        head: 'Against a good player',
        text: 'A good, thinking player notices if you bet only your strong hands. Against him, mix it up: play **balanced**. Most players never notice: exploit them.',
        ask: {
          q: 'Whom do you play balanced against?',
          options: [
            { id: 'good', label: 'A good, thinking player' },
            { id: 'station', label: 'A calling station', why: 'He does not adjust: exploit him. Bet bigger for value, and rarely bluff.' },
            { id: 'most', label: 'Most players you will meet', why: 'Most never notice what you do: exploit their mistakes.' },
          ],
          correct: 'good',
          why: BALANCE,
        },
      },
    ],
  },
  {
    id: 'f-stacks',
    chapter: 'flop',
    title: 'How deep?',
    blurb: 'Stacks against the pot: how much is behind decides which hands are worth your whole stack.',
    practice: { route: 'f-spr', label: 'How deep: the SPR, then commit' },
    steps: [
      {
        spot: hand(['As', 'Kc'], K82, { pot: 22, ...CALLED_3BET }),
        head: 'Two kinds of pot',
        text: 'A **single-raised pot** had one raise before the flop. A **3-bet pot** had a re-raise: here he 3-bet your raise, and you called.',
      },
      {
        table: false,
        head: 'How the two differ',
        text: 'To **commit** is to be ready to put in your whole stack.',
        // A hyphen that does not break: "3-" never ends a line.
        rows: POT_TYPES.map(([what, one, three]) => [what, `Single-raised: ${one.toLowerCase()}; 3\u2011bet: ${three.toLowerCase()}`]),
      },
      {
        spot: hand(['Ks', 'Qd'], K82, { pot: MIDDLE.pot, stacks: { you: MIDDLE.stack, him: 150 } }),
        head: 'The stack-to-pot ratio',
        text: 'The **SPR**: the effective stack ÷ the pot. It says how many pots you have behind. The effective stack is the smaller of your two stacks.',
        callout: { kind: 'tip', title: 'At the table', text: 'Nobody tells you the numbers. Count the smaller stack, yours or his, and the chips in the middle.' },
      },
      {
        head: 'Work it out',
        text: `The pot is ${MIDDLE.pot}. You have ${MIDDLE.stack} and he has 150, so the effective stack is ${MIDDLE.stack}.`,
        ask: {
          q: 'What is the SPR?',
          options: [
            { id: 'short', label: sprWords(SHORT.spr), why: `That is ${SHORT.stack} ÷ ${SHORT.pot}: the book's short stack.` },
            { id: 'middle', label: sprWords(MIDDLE.spr) },
            { id: 'deep', label: sprWords(DEEP.spr), why: `That is ${DEEP.stack} ÷ ${DEEP.pot}: the book's deep stack.` },
          ],
          correct: 'middle',
          why: `${MIDDLE.stack} ÷ ${MIDDLE.pot} = ${sprWords(MIDDLE.spr)}. The book's other two: ${SHORT.stack} behind is ${sprWords(SHORT.spr)}, and ${DEEP.stack} behind is ${sprWords(DEEP.spr)}.`,
        },
      },
      {
        table: false,
        head: 'How deep, and what to commit',
        text: '**The nuts** is the best hand possible. The lower the SPR, the weaker the hand people commit with.',
        rows: SPR_BANDS.map((b) => [`${b.name}: ${b.range}`, b.commit]),
      },
      {
        spot: hand(['Ks', 'Qd'], K82, { pot: SHORT.pot, stacks: { you: SHORT.stack, him: 150 } }),
        head: `SPR ${sprWords(SHORT.spr)}`,
        text: `Top pair, queen kicker. You have ${SHORT.stack} behind, and the pot is ${SHORT.pot}.`,
        ask: {
          q: 'Do you commit your stack?',
          options: [
            { id: 'commit', label: 'Commit' },
            { id: 'no', label: 'Do not commit', why: 'At an SPR of 2 or less, top pair is enough.' },
          ],
          correct: 'commit',
          why: 'Commit: the SPR is low, so top pair or better is enough. You risk little to win the pot.',
        },
      },
      {
        spot: hand(['Ks', 'Qd'], K82, { pot: DEEP.pot, stacks: { you: DEEP.stack, him: 250 } }),
        head: `SPR ${sprWords(DEEP.spr)}`,
        text: `The same top pair. Now you have ${DEEP.stack} behind.`,
        ask: {
          q: 'Do you commit your stack?',
          options: [
            { id: 'commit', label: 'Commit', why: 'At 7 or more, top pair is not enough. You would risk a lot to win the pot.' },
            { id: 'no', label: 'Do not commit' },
          ],
          correct: 'no',
          why: 'Do not commit: at 7 or more, only sets and the nuts. The deeper the stacks, the stronger the hand you need.',
        },
      },
      {
        table: false,
        head: 'With 100bb stacks',
        text: 'Where both of you start with 100bb or more:',
        rows: SPR_AT_100,
      },
      {
        table: false,
        head: 'A way to remember it',
        text: 'The SPR is a count of pots.',
        callout: { kind: 'tip', text: SPR_TRICK },
      },
      {
        spot: hand(['Qs', 'Qc'], ['Jd', '7c', '3h'], { pot: 22, ...CALLED_3BET, lines: ['100bb each.'] }),
        head: 'An overpair in a 3-bet pot',
        text: 'You called a 3-bet with queens, and the flop is all below them.',
        ask: {
          q: 'Do you commit your stack with it?',
          options: [
            { id: 'yes', label: 'Commit, often' },
            { id: 'no', label: 'Do not commit' },
          ],
          correct: 'yes',
          why: 'Commit, often. A 3-bet pot at 100bb is usually 4 or less: you often commit with top pair and a good kicker, an overpair or better.',
        },
      },
    ],
  },
];

function cap(s) {
  return s[0].toUpperCase() + s.slice(1);
}
