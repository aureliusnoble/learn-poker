// Walkthroughs for the chapter "Post-flop basics". See js/walkthrough.js for what a step may carry.
//
// Eight lessons, in the order of the chapter's path. One question runs through
// them: what have I got, and what does it usually do?
//   f-role      who raised last, and what each player may do   (no drill)
//   f-texture   wet or dry                                       -> Wet or dry?
//   f-hands     four kinds of hand, and the usual play of each   -> How strong is your hand?
//   f-size      bet three-quarters of the pot                    -> Three questions on one flop
//   f-showdown  on the river: showdown value                     -> Bet or check it down?
//   f-range     what can he have?                                (no drill)
//   f-bluff     bluffing                                         (no drill on the path)
//   f-stacks    worth your whole stack?                          -> Commit or not?
// The hands, boards and numbers are the book's and are read from js/data/flop.js,
// so a lesson cannot disagree with the drills or the cheat sheet. Every table
// is a post-flop spot (see "AFTER THE FLOP" in js/table.js) unless it is a
// pre-flop line; amounts are plain chips. `mark` rings the cards a step is
// about; `bare` shows the board alone, large, with no table round it.
import {
  ROLES, TEXTURE_BOOK, TURN_BOOK, TEXTURE_RULE, KINDS, HAND_TABLES, RELATIVE,
  HIS_DRAWS, PRICE_LINE, VALUE_RULE, CHIPS_TIP, SHOWDOWN_BOOK, SHOWDOWN_RULE, FUNNEL, FUNNEL_RULE,
  STATION, BLUFF_RULE, BLUFF_EV, WHO_FOLDS, FIT_OR_FOLD, SPR_EXAMPLES, SPR_BANDS, SIZES,
} from '../flop.js';
import { OPPONENTS } from '../../opponents.js';

/** The shared cards alone, large, with no table. */
const board = (cards, more = {}) => ({ board: cards, hero: {}, bare: true, ...more });
/** The shared cards on the table. A turn and a river stand a little apart from the flop. */
const flop = (cards, more = {}) => ({ board: cards, hero: {}, ...(cards.length > 3 ? { gap: true } : {}), ...more });
/** Your two cards and the shared cards. */
const hand = (hero, cards, more = {}) => ({ board: cards, hero: { cards: hero }, ...(cards.length > 3 ? { gap: true } : {}), ...more });
/** A pre-flop line at a six-seat table. */
const pre = (seat, card, action) => ({ players: 6, hero: { seat, hand: card }, action });
const sign = (c) => `${c[0]}${{ s: '♠', h: '♥', d: '♦', c: '♣' }[c[1]]}`;
const signs = (cards) => cards.map(sign).join(' ');
const pct = (n) => `${n}%`;
const kind = (id) => KINDS.find((k) => k.id === id);
const KIND_OPTIONS = (why = {}) => KINDS.map((k) => ({ id: k.id, label: k.name, ...(why[k.id] ? { why: why[k.id] } : {}) }));

// You raised in the cutoff and the small blind called: a pot of 7.
const YOU_RAISED = { pre: 'You are in the cutoff, he is in the small blind.', acts: { you: 'raised', him: 'called' } };
const HE_RAISED = { acts: { you: 'called', him: 'raised' } };
const K82 = TEXTURE_BOOK.high;
const [WET] = HAND_TABLES;
const A97 = WET.flop;

// ---- f-hands: the book's two tables as two bars of shares, rounded

const SHARE_BARS = HAND_TABLES.map((t) => ({
  label: `${signs(t.flop)}: ${t.name.toLowerCase()}`,
  parts: t.rows.map((r) => ({ value: r.share, cls: r.kind })),
  note: t.rows.map((r) => `${kind(r.kind).name} ${Math.round(r.share)}%`).join(' · '),
}));
const share = (t, id) => Math.round(t.rows.find((r) => r.kind === id).share);

// ---- f-size: his draws against the price of a three-quarter bet

const DRAW_SHORT = { 8: 'Open-ended draw', 12: 'Flush draw, gutshot' };
const DRAW_BARS = HIS_DRAWS.map((d) => ({ label: d.short || DRAW_SHORT[d.outs] || d.name, value: d.pct, text: pct(d.pct) }));
const FLUSH_DRAW = HIS_DRAWS.find((d) => d.outs === 9);

// ---- f-range

const [PRE, ON_FLOP, ON_TURN, ON_RIVER] = FUNNEL.streets;
const STRIP = FUNNEL.streets.map((s) => `${s.name} ${s.pct.toFixed(1)}%`);
// A check/raise: you bet 15 into 20, and he raises to 45. Both chips are drawn.
const CHECK_RAISED = { pot: 20, myBet: 15, bet: 45, raised: true, story: ['The flop.', 'He checks, you bet 15, and he raises to 45.'] };

// ---- f-bluff

const MISSED = hand(['Qs', 'Js'], K82, { pot: 40, checked: true });
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const SIZE_SHORT = { half: 'Half the pot', threequarters: 'Three-quarters', pot: 'The whole pot' };
const evBars = (list) => list.map((x) => ({ label: SIZE_SHORT[x.size], value: x.ev, text: String(x.ev) }));

// ---- f-stacks

const [SHORT, MIDDLE, DEEP] = SPR_EXAMPLES;
/** King-queen on the book's dry flop, with one of its three stacks. `behind` draws the pots behind. */
const KQ = (stack, him, behind = true) => hand(['Ks', 'Qd'], K82, { pot: stack.pot, stacks: { you: stack.stack, him }, behind });

export default [
  {
    id: 'f-role',
    chapter: 'flop',
    title: 'Who raised last?',
    blurb: 'The last player to raise before the flop is the aggressor. What he may do, and what a caller may do.',
    steps: [
      {
        spot: pre('CO', 'AQo', [['CO', 'raise', 3], ['SB', 'call']]),
        head: 'You raise, he calls',
        text: [
          'Most of your profit after the flop comes from betting your good hands. Bluff now and then.',
          'A flop can fall 19,600 ways, so you learn what to look at each time. Here you raise and the small blind calls.',
        ],
        ask: {
          q: 'Who raised last before the flop?',
          options: [
            { id: 'you', label: 'You' },
            { id: 'sb', label: 'The small blind', why: 'He only called. A call is not a raise.' },
          ],
          correct: 'you',
          why: 'You did. The last player to raise before the flop is the **aggressor**. Each player who called him is a **caller**. The two roles play the flop differently.',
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
          why: 'The button: his 3-bet was the last raise. Every raise you have learned (open, steal, 3-bet, squeeze) makes you the aggressor, unless someone raises after you. Every call makes you a caller.',
        },
      },
      {
        spot: hand(['Ah', 'Qs'], K82, { ...YOU_RAISED, pot: 7, checked: true }),
        head: 'He checks to you',
        text: 'You raised last, so you are the aggressor. He checks.',
        ask: {
          q: 'What can you do?',
          options: [
            { id: 'bet', label: 'Bet or check' },
            { id: 'fcr', label: 'Fold, call or raise', why: 'Nobody has bet yet: there is nothing to call or raise.' },
          ],
          correct: 'bet',
          why: 'Bet or check. If you bet, you carry on from your raise: a continuation bet, or **c-bet**. You have the same two options when you are first to act.',
        },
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
          why: 'A **donk bet**: a caller bets before the aggressor has had his turn. You face a bet: raise it, call it, or fold.',
        },
      },
      {
        spot: hand(['Ah', 'Qs'], K82, { ...HE_RAISED, pot: 7, lines: ['You are first to act.'] }),
        head: 'You called, and act first',
        text: 'Now he raised last and you called. You act first. After a check you can still raise his bet: a **check/raise**.',
        ask: {
          q: 'What can you do first?',
          fact: true,
          options: [
            { id: 'cbet', label: 'C-bet or check' },
            { id: 'donk', label: 'Donk bet or check' },
          ],
          correct: 'donk',
          why: 'Only the aggressor can c-bet.',
        },
        rows: ROLES,
        hug: true,
      },
    ],
  },
  {
    id: 'f-texture',
    chapter: 'flop',
    title: 'Wet or dry',
    blurb: 'Can he be drawing? On a wet board your good hands bet now.',
    practice: { route: 'f-texture', label: 'Wet or dry?' },
    steps: [
      {
        spot: board(TEXTURE_BOOK.suited, { mark: TEXTURE_BOOK.suited }),
        head: 'Three spades',
        text: [
          'Anyone with two spades has a flush already. With one spade he has a flush draw.',
          'Two spades on the flop are enough for a flush draw. A board with draws on it is a **wet** board.',
        ],
      },
      {
        spot: hand(['Qs', 'Jh'], TEXTURE_BOOK.connected),
        head: 'Three cards in a row',
        text: 'J-T-9, and you hold queen-jack.',
        ask: {
          q: 'What do you have?',
          options: [
            { id: 'both', label: 'A pair and a straight draw' },
            { id: 'pair', label: 'A pair, nothing more', why: 'Q-J-T-9: four in a row.' },
            { id: 'straight', label: 'A straight', why: 'A straight is five in a row.' },
          ],
          correct: 'both',
          why: 'A pair. A king or eight makes a straight. (The book\'s name for a hand with more than one way to improve: a combo draw.) Cards this close make a board wet.',
        },
      },
      {
        spot: hand(['Qs', 'Jc'], TEXTURE_BOOK.both),
        head: 'A good hand in danger',
        text: [
          'Two pair. But ace-king already has a straight, any two hearts have a flush, and many cards can beat you.',
          'On a wet board you often bet for value and for **protection**: draws must pay to see the next card.',
        ],
      },
      {
        spot: board(K82),
        head: 'King, eight, two',
        text: 'K♥ 8♦ 2♣: three suits, and big gaps between the cards.',
        ask: {
          q: 'Wet or dry?',
          options: [
            { id: 'wet', label: 'Wet', why: 'No two cards share a suit, and no two are close enough for a straight draw.' },
            { id: 'dry', label: 'Dry' },
          ],
          correct: 'dry',
          why: '**Dry**: no flush draw, no straight draw. A heart on the turn and another on the river still make a flush: a draw that needs both cards is a **backdoor** draw.',
        },
        callout: { kind: 'rule', text: TEXTURE_RULE },
      },
      {
        spot: board(TEXTURE_BOOK.paired),
        head: 'A pair on the board',
        text: 'K♣ 5♠ 5♦: three suits again.',
        ask: {
          q: 'Wet or dry?',
          options: [
            { id: 'wet', label: 'Wet', why: 'Three suits: no flush draw. And the king is far from the fives: no straight draw.' },
            { id: 'dry', label: 'Dry' },
          ],
          correct: 'dry',
          why: 'Dry. You are way ahead or way behind: a worse hand rarely catches up. So there is no need to protect a good hand: get the most value from it.',
        },
      },
      {
        spot: board([...TURN_BOOK.flop, TURN_BOOK.turn], { mark: ['Jd', '7d', 'Qh'] }),
        head: 'Then the turn comes',
        text: `${signs(TURN_BOOK.flop)} is a dry flop. The turn is the ${sign(TURN_BOOK.turn)}.`,
        ask: {
          q: 'Did the turn change it?',
          options: [
            { id: 'wetter', label: 'Wetter' },
            { id: 'same', label: 'Still dry', why: 'Look at the two diamonds, and the jack beside the queen.' },
          ],
          correct: 'wetter',
          why: 'Wetter. The J♦ is a second diamond: a flush draw. And it sits beside the queen: ace-ten and king-ten now have straight draws. Look again on every card.',
        },
        rows: [
          ['Wet board', 'Bet good hands now'],
          ['Dry board', 'No need to protect'],
        ],
        hug: true,
      },
    ],
  },
  {
    id: 'f-hands',
    chapter: 'flop',
    title: 'Four kinds of hand',
    blurb: 'Strong, medium, draw or weak: what your hand is on this board, and what each kind usually does.',
    practice: { route: 'f-hand', label: 'How strong is your hand?' },
    steps: [
      {
        spot: hand(['Ad', 'Jc'], A97, { mark: ['Ad', 'Ah'] }),
        head: 'Ace-jack on an ace',
        text: `The flop is ${signs(A97)} and you hold ace-jack.`,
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
        spot: hand(['Ad', 'Jc'], A97, { pot: 10, checked: true }),
        head: 'Top pair, jack kicker',
        text: 'The same hand. He checks to you.',
        ask: {
          q: 'What does this hand usually do?',
          options: [
            { id: 'bet', label: 'Bet for value' },
            { id: 'check', label: 'Check, and fold to a bet', why: 'That is for a weak hand. Worse hands than yours will pay to see more cards.' },
          ],
          correct: 'bet',
          why: 'A **strong hand**: top pair with a good kicker, or better. Bet for value. In the book\'s tables a good kicker is a jack or better: ace-jack is strong, ace-ten is medium.',
        },
      },
      {
        spot: hand(['Kc', 'Kd'], A97, { mark: ['Kc', 'Kd', 'Ah'] }),
        head: 'Kings, under an ace',
        text: 'Now you hold two kings: a strong hand before the flop.',
        ask: {
          q: 'How strong are they here?',
          options: [
            { id: 'strong', label: 'Strong', why: 'Any ace beats them now, and many hands that play on hold an ace.' },
            { id: 'medium', label: 'Medium' },
          ],
          correct: 'medium',
          why: 'A **medium hand**: any ace beats them. Try to get to showdown cheaply, and fold if he keeps betting. Against loose players who call with worse, it can sometimes bet for value.',
        },
      },
      {
        spot: hand(['Ks', 'Qs'], A97, { mark: ['Ks', 'Qs', '9s', '7s'] }),
        head: 'No pair yet',
        text: 'K♠ Q♠ on the same flop.',
        ask: {
          q: 'What do you have?',
          options: [
            { id: 'draw', label: 'A flush draw' },
            { id: 'none', label: 'Nothing', why: 'Count the spades: two in your hand, two on the board.' },
          ],
          correct: 'draw',
          why: 'No pair, but four spades: a **draw**. Play it by the price, or bet it yourself: he may fold, and if not you can still hit. That bet is a **semi-bluff**.',
        },
      },
      {
        spot: hand(['Kd', 'Jc'], A97),
        head: 'No pair, no draw',
        text: 'K♦ J♣ on the same flop.',
        ask: {
          q: 'How strong is it?',
          options: KIND_OPTIONS({
            medium: 'A medium hand has a pair. This has no pair.',
            draw: 'You have no spade, and not four cards to a straight.',
          }),
          correct: 'weak',
          why: 'A **weak hand**: usually check, and fold to a bet. When nobody wants the pot, it can bluff. Bottom pair, or a small pocket pair like fours here, is weak too.',
        },
      },
      {
        spot: hand(['Jd', '9c'], A97, { mark: ['9c', '9s', 'Ah'] }),
        head: 'Second pair',
        text: 'J♦ 9♣ on the same flop.',
        ask: {
          q: 'How strong is it?',
          options: KIND_OPTIONS(),
          correct: 'medium',
          why: 'A pair of nines, under the ace. Any ace beats you: medium. The four kinds:',
        },
        rows: KINDS.map((k) => [k.name, cap(k.play)]),
        hug: true,
      },
      {
        table: false,
        head: 'By the river',
        text: 'Say all four kinds stay in to the river. The bars show the share of the pot each wins.',
        bars: { rows: SHARE_BARS, max: 100 },
        ask: {
          q: 'On the wet board, which wins more by the river?',
          options: [
            { id: 'medium', label: 'Medium hands', why: 'They are ahead of the draws now. But the draws have more ways to win by the river.' },
            { id: 'draw', label: 'Draws' },
          ],
          correct: 'draw',
          why: `Draws: ${share(WET, 'draw')}% against ${share(WET, 'medium')}%. A draw is behind a medium hand now, yet wins more often by the river. So on a wet board a good hand makes draws pay.`,
        },
      },
      {
        spot: hand(['Ac', '9d'], A97, { pot: 10, checked: true }),
        head: 'Top two pair, wet board',
        text: 'A♣ 9♦: top two pair. Two spades are on the board, and he checks.',
        ask: {
          q: 'How do you play it?',
          options: [
            { id: 'now', label: 'Bet it now' },
            { id: 'later', label: 'Check, and bet later' },
          ],
          correct: 'now',
          why: 'Bet now: a check gives draws a free card.',
        },
        base: 'Wet board',
        whatIf: [{
          label: 'Dry board',
          head: 'Top two pair, dry board',
          spot: hand(['Kc', '8h'], K82, { pot: 10, checked: true }),
          text: `Top two pair again, on ${signs(K82)}: nothing can draw. No need to protect it: get the most value. On a wet board you bet at once (the book calls that fast-play).`,
        }],
      },
    ],
  },
  {
    id: 'f-size',
    chapter: 'flop',
    title: 'Bet three-quarters',
    blurb: 'Your bet sets his price. Three-quarters of the pot makes draws pay too much, and most players call it anyway.',
    practice: { route: 'f-three', label: 'Three questions on one flop' },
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
        head: 'His draws against your bet',
        text: `Bet 30 into 40 and he must call 30 to win a pot of 100: a price of ${PRICE_LINE}%. Each bar is his chance to hit on the next card.`,
        bars: { rows: DRAW_BARS, max: 36, marks: [{ at: PRICE_LINE, label: `${PRICE_LINE}%: his price` }] },
        ask: {
          q: 'He has a flush draw. On the price alone, what should he do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call', why: `He needs ${PRICE_LINE}% to call, and has ${FLUSH_DRAW.pct}%.` },
          ],
          correct: 'fold',
          why: `Fold: ${FLUSH_DRAW.pct}% is short of ${PRICE_LINE}%, so a call pays too much. Only the 15-out draws beat the price. They are rare and usually raise: do not size your bet for them.`,
        },
      },
      {
        spot: hand(['As', 'Kc'], K82, { pot: 40, checked: true }),
        head: 'As big as he will still call',
        text: 'A value bet is as big as he will still call. Most players you will meet call with the same hands whether you bet half the pot or three-quarters.',
        ask: {
          q: 'Which bet wins more from him?',
          options: [
            { id: 'half', label: 'Half the pot', why: 'He calls just as often when you bet more. The smaller bet wins less.' },
            { id: 'threeq', label: 'Three-quarters' },
          ],
          correct: 'threeq',
          why: 'Three-quarters: he calls as often, so the bigger bet wins more. A good, thinking player calls less often when the bet is bigger.',
        },
      },
      {
        spot: hand(['As', 'Kc'], K82, { pot: 40, myBet: 30 }),
        head: 'Bet three-quarters',
        text: 'It makes his draws pay too much, and most players call it as often as a smaller bet.',
        callout: { kind: 'rule', text: VALUE_RULE },
      },
      {
        spot: { board: [], hero: {}, pot: 60 },
        head: 'Three-quarters, quickly',
        text: 'Half the pot, then half of that again.',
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
    title: 'On the river',
    blurb: 'Too weak to bet, too strong to bluff: the hands you check on the river.',
    practice: { route: 'f-river', label: 'Bet or check it down?' },
    steps: [
      {
        spot: hand(SHOWDOWN_BOOK[0].hero, SHOWDOWN_BOOK[0].board.slice(0, 3)),
        head: 'Second pair',
        text: 'You hold Q♠ J♠ and the flop is K♥ J♦ 3♣: a pair of jacks, under the king.',
        ask: {
          q: 'How strong is it?',
          options: KIND_OPTIONS({
            strong: 'Any king beats it, and a king is the first card he is likely to have hit.',
            weak: 'A pair of jacks beats every smaller pair, and every hand that missed.',
            draw: 'It has a pair already. A draw has no pair yet.',
          }),
          correct: 'medium',
          why: 'Medium: any king beats you. So you try to get to showdown cheaply. The turn comes: the 9♠.',
        },
        after: hand(SHOWDOWN_BOOK[0].hero, SHOWDOWN_BOOK[0].board.slice(0, 4)),
      },
      {
        spot: hand(SHOWDOWN_BOOK[0].hero, SHOWDOWN_BOOK[0].board, { pot: 20, checked: true }),
        head: 'The river: he checks',
        text: 'The river is the 2♥. No more cards come, and your jacks are still second pair. He checks.',
        ask: {
          q: 'What is the play?',
          options: [
            { id: 'bet', label: 'Bet for value', why: 'Jacks under a king: usually not strong enough to bet for value.' },
            { id: 'check', label: 'Check it down' },
          ],
          correct: 'check',
          why: 'Usually too weak to bet for value, too strong to bluff: it has **showdown value**. If nobody bets, the cards are shown and it wins often enough. That is checking it down.',
        },
      },
      {
        spot: hand(SHOWDOWN_BOOK[0].hero, SHOWDOWN_BOOK[0].board, { pot: 20, bet: 10 }),
        head: 'When he bets',
        text: [
          'Against an aggressive player, a hand like this can sometimes call a river bet: it loses to his good hands but beats his bluffs (a bluff catcher).',
          'Do not bluff with it yourself. It can win as it is.',
        ],
      },
      {
        spot: hand(SHOWDOWN_BOOK[1].hero, SHOWDOWN_BOOK[1].board, { pot: 20, checked: true, mark: ['Ac', 'Ad'] }),
        head: 'Top pair, small kicker',
        text: `${signs(SHOWDOWN_BOOK[1].hero)} on ${signs(SHOWDOWN_BOOK[1].board)}. He checks.`,
        ask: {
          q: 'What is the play?',
          options: [
            { id: 'bet', label: 'Bet for value', why: 'Top pair, but with a three kicker: on the river that is usually too weak to bet for value.' },
            { id: 'check', label: 'Check it down' },
          ],
          correct: 'check',
          why: `Check it down: top pair with a three kicker has showdown value. So have ${signs(SHOWDOWN_BOOK[2].hero)} on ${signs(SHOWDOWN_BOOK[2].board)}: a middling pocket pair.`,
        },
      },
      {
        spot: hand(['9s', '8s'], ['Ks', '7h', '2s', '4d', 'Jc'], { pot: 20, checked: true }),
        head: 'Your flush draw missed',
        text: 'You had a flush draw on the flop. No spade came, and he checks.',
        ask: {
          q: 'What is your hand worth now?',
          options: [
            { id: 'sdv', label: 'Showdown value' },
            { id: 'none', label: 'Nothing' },
          ],
          correct: 'none',
          why: `No pair, and any pair beats you. Give up, or bluff when nobody wants the pot. ${SHOWDOWN_RULE}`,
        },
      },
    ],
  },
  {
    id: 'f-range',
    chapter: 'flop',
    title: 'What can he have?',
    blurb: 'Your hand is only as strong as his range lets it be. Work out his range from what he does.',
    steps: [
      {
        spot: hand(RELATIVE.hero, RELATIVE.board, { acts: { you: 'called', him: '3-bet' } }),
        head: 'A full house, and he 3-bet',
        text: `The board is ${signs(RELATIVE.board)} and you hold two sevens: a full house. He 3-bet before the flop.`,
        ask: {
          q: 'How strong is your hand here?',
          options: [
            { id: 'strong', label: 'Strong' },
            { id: 'medium', label: 'Medium' },
          ],
          correct: 'medium',
          why: 'Medium: any ace, king or ten beats it, and so does any pair from eights up. A new card can turn a strong hand weak, or a draw strong.',
        },
        rows: [
          ['His range, before the flop', 'Action, seat, style'],
          ['After the flop', 'The board, and his bets'],
        ],
        hug: true,
      },
      {
        spot: flop(K82, CHECK_RAISED),
        head: 'A check/raise on a dry board',
        text: `${signs(K82)} is a dry board. He checks, you bet, and he raises: a check/raise.`,
        ask: {
          q: 'What does it usually say?',
          options: [
            { id: 'strong', label: 'Strength' },
            { id: 'draw', label: 'A draw' },
          ],
          correct: 'strong',
          why: 'Strength: on a dry board there are few draws to raise with.',
        },
        base: 'Dry board',
        whatIf: [{
          label: 'Wet board',
          head: 'A check/raise on a wet board',
          spot: flop(TEXTURE_BOOK.both, CHECK_RAISED),
          text: 'On a wet board a check/raise says less: it can be a very strong hand, or a draw. (The book calls that polarized.)',
        }],
      },
      {
        chart: { lit: PRE.range, board: [], strip: STRIP, at: 0 },
        head: 'Before the flop: he opens',
        text: 'A TAG opens under the gun and one player calls. You cannot know his two cards, but you know his range: start from your chart for that seat.',
      },
      {
        chart: { lit: PRE.range, board: FUNNEL.board.slice(0, 3), strip: STRIP, at: 0, after: { lit: ON_FLOP.range, also: PRE.range, focus: ON_FLOP.one, at: 1 } },
        head: 'The flop: he bets',
        text: 'He c-bets, and the caller calls. He would bet his sets, his pairs above the queen (overpairs), top pairs and draws.',
        ask: {
          q: 'Which hand has left his range?',
          options: [
            { id: '88', label: '8 8' },
            { id: 'kq', label: 'K Q', why: 'Top pair with a king kicker: a strong hand, so he bets it.' },
            { id: 'ak', label: 'A K', why: 'A jack makes it a straight: he bets his draws.' },
          ],
          correct: '88',
          why: 'Eights: a pair under the queen and the ten, so he checks. Blue: what he bets. Grey: gone. Of the ace-tens only A♠T♠ stays (the ring): a flush draw.',
        },
      },
      {
        chart: { lit: ON_FLOP.range, focus: ON_FLOP.one, board: FUNNEL.board.slice(0, 4), strip: STRIP, at: 1, after: { lit: ON_TURN.range, also: ON_FLOP.range, at: 2 } },
        head: 'The turn: he bets again',
        text: 'The turn is the 2♦. Say he rarely bluffs twice: when he misses, he checks his draws.',
        ask: {
          q: 'Which hand has left his range?',
          options: [
            { id: 'kjs', label: 'K J suited' },
            { id: 'aqo', label: 'A Q offsuit', why: 'Top pair with an ace kicker: a strong hand, so he bets it again.' },
            { id: 'qq', label: 'Q Q', why: 'A set of queens: the strongest hand he can have. It stays.' },
          ],
          correct: 'kjs',
          why: `King-jack suited: a straight draw, so he checks it. He bets only strong hands now: ${ON_TURN.range.join(', ')}.`,
        },
      },
      {
        chart: { lit: ON_TURN.range, board: FUNNEL.board, strip: STRIP, at: 2, after: { lit: ON_RIVER.range, also: PRE.range, at: 3 } },
        head: 'The river: he bets',
        text: 'The river is the 7♦. He would check some of his weaker queens, and bet the rest. The caller folds.',
        ask: {
          q: 'Which hand has left his range?',
          options: [
            { id: 'kq', label: 'K Q' },
            { id: 'aq', label: 'A Q', why: 'Top pair with the best kicker: he bets it.' },
            { id: 'tt', label: 'T T', why: 'A set of tens: he bets it.' },
          ],
          correct: 'kq',
          why: `King-queen: a queen with the weaker kicker. Blue is his range now, grey where it started. ${FUNNEL_RULE}`,
        },
      },
    ],
  },
  {
    id: 'f-bluff',
    chapter: 'flop',
    title: 'Bluffing',
    blurb: 'A bluff works only when he folds: who folds, and how big to bluff.',
    steps: [
      {
        spot: { ...MISSED, read: { text: OPPONENTS.station.text, tag: OPPONENTS.station.tag } },
        head: 'You missed, and he checks',
        text: 'Q♠ J♠ on K♥ 8♦ 2♣: no pair and no draw. He checks. What you know about him is below.',
        ask: {
          q: 'Bluff or check?',
          options: [
            { id: 'bluff', label: 'Bluff' },
            { id: 'check', label: 'Check' },
          ],
          correct: 'check',
          why: `Check: he rarely folds. ${STATION}`,
        },
        base: 'A calling station',
        whatIf: [{
          label: 'Folds when he misses',
          head: 'He gives up when he misses',
          spot: { ...MISSED, read: { text: FIT_OR_FOLD.text } },
          text: 'He folds fairly often: against him a bluff is worth making.',
        }],
      },
      {
        table: false,
        head: 'Who folds',
        text: 'Before you bluff, ask how often this player folds. (The book calls that your fold equity.)',
        rows: [
          [`Folds ${WHO_FOLDS.often.label.toLowerCase()}`, WHO_FOLDS.often.who],
          [`Folds ${WHO_FOLDS.less.label.toLowerCase()}`, WHO_FOLDS.less.who],
        ],
      },
      {
        spot: { board: [], hero: {}, pot: 40, story: ['Pot 40.', 'You bluff 20.'], myBet: 20 },
        head: 'How often it must work',
        text: 'A bluff risks your bet to win the pot. It is the sum for a steal: risk ÷ (risk + reward).',
        ask: {
          q: 'You bluff 20 into 40. How often must it work?',
          options: [
            { id: '25', label: '25%', why: 'That is the price he gets. Here it is risk ÷ (risk + reward): 20 ÷ 60.' },
            { id: '33', label: '33%' },
            { id: '50', label: '50%', why: 'That is for a bluff the size of the pot. You risk 20 to win 40.' },
          ],
          correct: '33',
          why: '20 ÷ (20 + 40) = 33%. If he folds more than one time in three, the bluff makes money. The bigger the bluff, the more often it must work:',
        },
        rows: [['Half, three-quarters, the whole pot', SIZES.filter((s) => s.breakEven).map((s) => pct(s.breakEven)).join(', ')]],
        hug: true,
      },
      {
        table: false,
        head: 'How big?',
        text: `A pot of ${BLUFF_EV.pot}. What each size of bluff makes on average, against two kinds of player:`,
        bars: {
          rows: [
            { head: 'He folds more to bigger bets' }, ...evBars(BLUFF_EV.more),
            { head: 'He folds just as often to any size' }, ...evBars(BLUFF_EV.same),
          ],
          max: 30,
        },
        ask: {
          q: 'He folds just as often to any size. Which bluff?',
          options: [
            { id: 'half', label: 'Half the pot' },
            { id: 'pot', label: 'The whole pot', why: 'He folds just as often to the small bluff, and this one risks more.' },
          ],
          correct: 'half',
          why: 'Half the pot: the same folds for less risk. Look for the smallest bet that still gets the folds.',
        },
        callout: { kind: 'rule', text: BLUFF_RULE },
      },
    ],
  },
  {
    id: 'f-stacks',
    chapter: 'flop',
    title: 'Worth your whole stack?',
    blurb: 'Count the pots behind. Few, and top pair is enough.',
    practice: { route: 'f-commit', label: 'Commit or not?' },
    steps: [
      {
        spot: KQ(SHORT, 150, false),
        head: 'How many pots behind?',
        text: 'Top pair, queen kicker. Before you bet, look at the stacks. Take the smaller one, yours or his.',
        ask: {
          q: 'How many pots is the smaller stack?',
          fact: true,
          options: [
            { id: 'one', label: 'About one' },
            { id: 'eight', label: 'About eight', why: `That is his stack. Yours is the smaller: ${SHORT.stack}.` },
          ],
          correct: 'one',
          why: `About one: your ${SHORT.stack} against a pot of ${SHORT.pot}. That count is the pots behind. The book calls it the stack-to-pot ratio, the **SPR**.`,
        },
        after: KQ(SHORT, 150),
      },
      {
        spot: KQ(SHORT, 150),
        head: 'About one pot behind',
        text: `The same top pair, with ${SHORT.stack} behind and ${SHORT.pot} in the pot.`,
        ask: {
          q: 'Commit (play for your whole stack) with top pair?',
          options: [
            { id: 'commit', label: 'Commit' },
            { id: 'no', label: 'Do not commit' },
          ],
          correct: 'commit',
          why: 'You **commit**. With two pots or fewer behind, top pair is enough: you risk little to win the pot.',
        },
        base: `${SHORT.stack} behind`,
        whatIf: [
          {
            label: `${MIDDLE.stack} behind`,
            head: 'A little over four pots behind',
            spot: KQ(MIDDLE, 150),
            text: 'With 3 to 6 pots behind, people commit with top two pair, a set, a straight or a flush.',
          },
          {
            label: `${DEEP.stack} behind`,
            head: 'About ten pots behind',
            spot: KQ(DEEP, 250),
            text: 'With seven or more behind, top pair is still worth a bet for value, but not your whole stack: only a set or the nuts (the best hand possible) is.',
          },
        ],
      },
      {
        table: false,
        head: 'To look up',
        text: 'The fewer pots behind, the weaker the hand people commit with. **The nuts** is the best hand possible.',
        rows: SPR_BANDS.map((b) => [`${cap(b.range)} behind`, b.commit]),
      },
      {
        // No table: the answer and the two rows under it need the room.
        table: false,
        head: 'A 3-bet pot',
        text: 'You raise with queens, the big blind re-raises and you call: a **3-bet pot**. With one raise only it is a **single-raised pot**.',
        ask: {
          q: 'Which pot leaves fewer pots behind?',
          fact: true,
          options: [
            { id: 'three', label: 'The 3-bet pot' },
            { id: 'single', label: 'The single-raised pot', why: 'A re-raise takes more out of the stacks and puts it in the pot.' },
          ],
          correct: 'three',
          why: 'The 3-bet pot: more goes in before the flop, so the pot is bigger and the stacks are smaller.',
        },
        // The two rows of POT_TYPES (js/data/flop.js), shortened to fit under the answer.
        rows: [
          ['Single-raised pot', 'From 100bb stacks, usually more than 10 behind: only the nuts or a very strong hand'],
          ['3-bet pot', 'From 100bb stacks, usually 4 or fewer behind: often top pair with a good kicker, an overpair or better'],
        ],
      },
    ],
  },
];
