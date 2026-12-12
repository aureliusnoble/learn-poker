// Continuation betting (book chapter 25). One question runs through the
// chapter: you raised before the flop, so do you bet again? The four kinds of
// hand from post-flop basics each get a plan; the number of players, the next
// card and a few delayed bets adjust it.
//
// Everything here is the book's, in the app's own short words. What the book
// states as a rule is marked by the drills; what it offers as "sometimes",
// "typically" or "consider" is a lean: shown, never marked (see js/cbet.js).
// The book's online stats are said here as what you have seen him do.
//
// Cards are two characters, rank then suit: 'Ah', '9s'.

/** The plan of each kind of hand for the player who raised before the flop. */
export const PLANS = [
  { id: 'strong', name: 'Strong', plan: 'Bet' },
  { id: 'medium', name: 'Medium', plan: 'Mostly check' },
  { id: 'draw', name: 'Draw', plan: 'Bet a strong one, check a weak one' },
  { id: 'weak', name: 'Weak', plan: 'Check, fold to a bet' },
];
export const planOf = (id) => PLANS.find((p) => p.id === id);

/** From this many outs a draw hits more often than not by the river. */
export const STRONG_OUTS = 14;

/** The book's strong draws, with the outs it counts for each. */
export const STRONG_DRAWS = [
  { id: 'nutflush', name: 'Nut flush draw and two overcards', outs: '15' },
  { id: 'combo', name: 'Open-ended straight draw and a flush draw', outs: '15' },
  { id: 'pairflush', name: 'Top pair and the nut flush draw', outs: '14' },
  { id: 'gutflush', name: 'Gutshot and a flush draw', outs: '12' },
  { id: 'backdoor', name: 'Straight draw and a backdoor flush draw', outs: '5 to 9' },
];

/** The book's example hands. They are facts: the cards as it prints them. */
export const BOOK = {
  /** Two draws too weak to bet. */
  weakDraws: [
    { id: 'lowend', hero: ['7s', '6s'], flop: ['Jc', 'Td', '9h'] },
    { id: 'lowflush', hero: ['As', '3c'], flop: ['Kc', 'Tc', '7c'] },
  ],
  /** Five flops so big, on boards so safe, that a check can win more than a bet. */
  monsters: [
    { name: 'Royal flush', hero: ['Ah', 'Kh'], flop: ['Qh', 'Jh', 'Th'] },
    { name: 'Four of a kind', hero: ['Kd', 'Kc'], flop: ['Kh', 'Ks', '2c'] },
    { name: 'Full house', hero: ['As', 'Ac'], flop: ['Ah', '3d', '3s'] },
    { name: 'Nut flush', hero: ['Ac', 'Kc'], flop: ['Qc', '7c', '2c'] },
    { name: 'Top set, dry board', hero: ['Ks', 'Kh'], flop: ['Kd', '8h', '3c'] },
  ],
  /** Three strong hands that the river turns medium: two bets, not three. */
  runouts: [
    { id: 'straight', hero: ['8s', '7s'], board: ['Jc', 'Td', '9h', '2c', 'Qs'] },
    { id: 'set', hero: ['3s', '3d'], board: ['Ac', '8c', '3c', 'Jd', 'Qc'] },
    { id: 'twopair', hero: ['Ah', 'Qh'], board: ['Ad', 'Qs', '9d', '4c', 'Td'] },
  ],
  /** Three medium hands. */
  medium: [
    { hero: ['As', '5s'], flop: ['Ah', 'Jd', '3s'] },
    { hero: ['Kd', 'Qc'], flop: ['Ah', 'Qs', '2c'] },
    { hero: ['8c', '8h'], flop: ['Qs', '7h', '4c'] },
  ],
};

/** How many bets a strong hand is worth. The book calls this a guide, not a rule. */
export const VALUE_GUIDE = [
  ['Three bets', 'The nuts or close to it: a strong flush, a set, top two pair'],
  ['Two bets', 'A strong hand the river turns medium'],
  ['One bet', 'One pair against a good player, or against several players'],
];

/** Stacks: one line each. */
export const STACKS = [
  ['Short stacks', 'Bluff and semi-bluff less, unless the draw is very strong'],
  ['Deep stacks', 'Build the pot with good draws'],
  ['A value bet', 'The same at any stack size'],
];

/** What you have seen him do, in the words of a live table. */
export const READS = {
  station: { text: 'Calls a lot' },
  folder: { text: 'Folds a lot' },
};

// ---- Play the hand
//
// Hands written out street by street, each as the player who raised before the
// flop. `board` is the flop, the turn and the river; a hand with fewer streets
// than cards stops early. `opponents` is how many called (1 when left out).
// Each street says what the hand is (`kind`, and `draw` for a draw on the
// flop: 'strong' | 'weak' | 'between'), which test/cbet.test.mjs works out
// again from the cards, and one of:
//   rule: 'bet' | 'check'   the book's rule: marked. `right` is said after the
//                           right answer, `miss` after the wrong one.
//   lean: 'bet' | 'check'   no rule: either answer is accepted. `say` tells
//                           which way the book leans and why. It must read
//                           true whichever answer was tapped.
//   open: true              no rule and no lean ("No rule here"): only on a
//                           hand's last street.
// The hand then goes on as the rule or the lean says. In the words, {Qs} is a
// card and {spade}, {spades} a suit: the suits are turned at random when the
// hand is dealt, and the words turn with them. `mark` rings cards.

export const HANDS = [
  {
    id: 'set', title: 'Bottom set', hero: ['5d', '5c'], board: ['Ks', '9h', '5s', '2c', 'Jd'],
    streets: [
      { kind: 'strong', rule: 'bet', right: 'A set of fives: strong. You very likely have the best hand, so bet it for value.', miss: 'A set of fives: strong. A check wins nothing from the kings and nines that would call. Bet.' },
      { kind: 'strong', rule: 'bet', right: 'The {2c} changes nothing. Still a set, still strong: bet again.', miss: 'The {2c} helps nobody. Your set is still the best hand: bet again.' },
      { kind: 'strong', rule: 'bet', right: 'No flush is possible, and only queen-ten makes a straight. A set is worth three bets.', miss: 'Only queen-ten makes a straight. Your set is still strong: bet a third time.' },
    ],
  },
  {
    id: 'toptwo', title: 'Top two pair', hero: ['Ac', 'Kd'], board: ['Ah', 'Ks', '6d', '2c', '8h'],
    streets: [
      { kind: 'strong', rule: 'bet', right: 'Top two pair: strong. Bet it for value.', miss: 'Top two pair: strong. Any ace or king would call a bet, and a check wins nothing from them. Bet.' },
      { kind: 'strong', rule: 'bet', right: 'Look again: the {2c} changes nothing. Still strong, so bet again.', miss: 'Nothing changed on the {2c}. While you still have the best hand, bet again.' },
      { kind: 'strong', rule: 'bet', right: 'A quiet river. Top two pair is close to the best hand here: a third bet.', miss: 'The {8h} completes nothing. Still strong: bet for value once more.' },
    ],
  },
  {
    id: 'run-straight', title: 'A straight, then a fourth card to it', hero: ['8s', '7s'], board: ['Jc', 'Td', '9h', '2c', 'Qs'],
    streets: [
      { kind: 'strong', rule: 'bet', right: 'A straight: strong. Bet it for value.', miss: 'A straight already: strong. Pairs and draws will pay to see the turn. Bet.' },
      { kind: 'strong', rule: 'bet', right: 'The {2c} changes nothing. Still a straight: bet again.', miss: 'The {2c} helps nobody. Still strong: bet again.' },
      { kind: 'medium', rule: 'check', mark: ['Qs', 'Jc', 'Td', '9h'], right: 'The queen puts four to a straight on the board: any king now beats you. Strong has become medium: check.', miss: 'Look again. With Q-J-T-9 out, any king makes a bigger straight. Your hand is medium now: check.' },
    ],
  },
  {
    id: 'run-set', title: 'A set, then a fourth card of the suit', hero: ['3s', '3d'], board: ['Ac', '8c', '3c', 'Jd', 'Qc'],
    streets: [
      { kind: 'strong', rule: 'bet', right: 'A set of threes: strong. Three {clubs} are out, so make the draws pay: bet.', miss: 'A set: strong. A check lets every {club} see the turn for nothing. Bet.' },
      { kind: 'strong', rule: 'bet', right: 'The {Jd} is no {club}. Still a set, still strong: bet again.', miss: 'No fourth {club} came. Your set is still strong: bet again.' },
      { kind: 'medium', rule: 'check', mark: ['Ac', '8c', '3c', 'Qc'], right: 'A fourth {club}: one {club} in his hand is now a flush. Your set has become medium: check.', miss: 'Look again. Four {clubs} are on the board, and one {club} in his hand beats you. Medium now: check.' },
    ],
  },
  {
    id: 'run-twopair', title: 'Top two pair, then a bad river', hero: ['Ah', 'Qh'], board: ['Ad', 'Qs', '9d', '4c', 'Td'],
    streets: [
      { kind: 'strong', rule: 'bet', right: 'Top two pair: strong. Two {diamonds} are out, so bet now.', miss: 'Top two pair: strong. A check lets a flush draw see the turn for nothing. Bet.' },
      { kind: 'strong', rule: 'bet', right: 'The {4c} completes nothing. Still strong: bet again.', miss: 'The {4c} helps nobody. Still the best hand: bet again.' },
      { kind: 'medium', rule: 'check', mark: ['Ad', '9d', 'Td'], right: 'A third {diamond}, and king-jack now makes a straight. Two pair is medium here: check.', miss: 'Look again. A flush and a straight both got there on the {Td}. Two pair is medium now: check.' },
    ],
  },
  {
    id: 'turn-ace', title: 'Queens, then an ace', hero: ['Qs', 'Qd'], board: ['Jh', '7c', '3d', 'As', '5d'],
    streets: [
      { kind: 'strong', rule: 'bet', right: 'An overpair: your queens are above every card. Strong: bet.', miss: 'An overpair: strong. Jacks and smaller pairs will call. Bet for value.' },
      { kind: 'medium', rule: 'check', mark: ['As', 'Qs', 'Qd'], right: 'An ace. Any ace beats you now: queens under an ace are medium. Check.', miss: 'Look again. The ace changed your hand: strong on the flop, medium now. Check, and aim for a cheap showdown.' },
      { kind: 'medium', lean: 'check', say: 'The book leans to a check: a medium hand is mostly checked down. Against a player who calls a lot, a bet for value is fine too.' },
    ],
  },
  {
    id: 'kicker', title: 'Ace-ten: the ten pairs', hero: ['Ac', 'Td'], board: ['Ah', '8d', '3s', 'Tc', '6h'],
    streets: [
      { kind: 'medium', lean: 'check', say: 'The book leans to a check. Top pair, ten kicker: medium. Mostly keep the pot small. Against one player who calls a lot, a bet is fine too.' },
      { kind: 'strong', lean: 'bet', mark: ['Ac', 'Td', 'Ah', 'Tc'], say: 'The book leans to a bet. The ten pairs your kicker: two pair now. Medium has become strong, and a hand that improves can bet for value.' },
      { kind: 'strong', rule: 'bet', right: 'Only nine-seven makes a straight. Still top two pair: bet again.', miss: 'The {6h} helps only nine-seven. Still strong: bet again.' },
    ],
  },
  {
    id: 'backdoor', title: 'A straight draw, then a flush draw', hero: ['9s', '8s'], board: ['7s', '6d', 'Kh', '2s', 'Jd'],
    streets: [
      { kind: 'draw', draw: 'between', lean: 'bet', say: 'The book leans to a bet. An open-ended straight draw with a backdoor flush draw: against one player, a fair semi-bluff.' },
      { kind: 'draw', lean: 'bet', mark: ['9s', '8s', '7s', '2s'], say: 'The book leans to a bet. The {2s} gives you a flush draw too: 15 outs now. A backdoor draw that arrives is a reason to bet again.' },
      { kind: 'weak', rule: 'check', right: 'Your draw missed, and he called two bets: give up, and check.', miss: 'No straight and no flush for you, and he has called two bets. The book gives up here: check, and move on to the next hand.' },
    ],
  },
  {
    id: 'nutflush', title: 'A 15-out draw that gets there', hero: ['As', 'Ks'], board: ['Qs', '7s', '2d', '5s', '9d'],
    streets: [
      { kind: 'draw', draw: 'strong', rule: 'bet', right: 'No pair, but 15 outs: nine {spades}, three aces, three kings. With 14 or more, bet: a semi-bluff.', miss: 'This draw is strong: 15 outs. You hit more often than not by the river, and he may fold now. Bet.' },
      { kind: 'strong', lean: 'bet', say: 'The book leans to a bet. The {5s} makes your flush, the best one possible. A draw that completes is a strong hand now.' },
      { kind: 'strong', rule: 'bet', right: 'Still the best flush. Bet a third time.', miss: 'Nothing changed: still the best flush. Bet for value.' },
    ],
  },
  {
    id: 'monster-set', title: 'Top set on a dry board', hero: ['Ks', 'Kh'], board: ['Kd', '8h', '3c', '9s', '4d'],
    streets: [
      { kind: 'strong', lean: 'check', say: 'The book leans to a check. Top set on a dry board: he rarely has a hand that can call, and no turn card hurts you. A slow play. Betting is fine too.' },
      { kind: 'strong', lean: 'bet', say: 'The book leans to a bet now: a delayed c-bet. After a checked flop he is more likely to call. Checking once more is a slow play too.' },
      { kind: 'strong', rule: 'bet', right: 'Still top set, and the last street: bet.', miss: 'Still top set, and no street is left to wait for. A strong hand gets paid by betting: bet.' },
    ],
  },
  {
    id: 'monster-boat', title: 'A full house on the flop', hero: ['As', 'Ac'], board: ['Ah', '3d', '3s', 'Kd', '7c'],
    streets: [
      { kind: 'strong', lean: 'check', say: 'The book leans to a check. A full house: nothing can catch you, and he rarely has a hand that can call. Check, and let him catch up or bluff. Betting is fine too.' },
      { kind: 'strong', lean: 'bet', say: 'The book leans to a bet now: a delayed c-bet. After a checked flop he is more likely to call. Checking once more is a slow play too.' },
      { kind: 'strong', rule: 'bet', right: 'Still a full house, and the last street: bet.', miss: 'A full house, and no street is left to wait for. Bet.' },
    ],
  },
  {
    id: 'medium-crowd', title: 'Top pair, weak kicker, three players', hero: ['As', '5s'], board: ['Ah', 'Jd', '3s', '7c'], opponents: 3,
    streets: [
      { kind: 'medium', rule: 'check', right: 'Top pair, five kicker: medium. Against three players someone often has a better ace. Check.', miss: 'Top pair, but a five kicker: medium. With three players in, you need a stronger hand to bet. Check.' },
      { kind: 'medium', lean: 'check', say: 'The book leans to a check. Still medium, still three players. Aim for a cheap showdown.' },
    ],
  },
  {
    id: 'bluff-late', title: 'Nothing, and he checks twice', hero: ['Qs', 'Js'], board: ['Kh', '8d', '2c', '5d', '3h'],
    streets: [
      { kind: 'weak', rule: 'check', right: 'No pair and no draw: weak. Check, and fold if he bets.', miss: 'No pair and no draw: weak. Most players call too much for a bluff to pay. Check.' },
      { kind: 'weak', lean: 'check', say: 'The book leans to a check. Still no pair and no draw: weak. Against a player who folds a lot, a bluff is fine too.' },
      { kind: 'weak', open: true, say: 'No rule here. The flop and the turn were checked through: nobody wants the pot. A weak hand that cannot win a showdown can sometimes bluff now.' },
    ],
  },
  {
    id: 'weak-improves', title: 'Ace-jack misses, then hits', hero: ['Ad', 'Jd'], board: ['Ks', '8h', '4c', 'Ac'],
    streets: [
      { kind: 'weak', rule: 'check', right: 'No pair and no draw: weak. Check.', miss: 'Ace-high missed this flop: weak. Check, and fold if he bets.' },
      { kind: 'strong', lean: 'bet', mark: ['Ad', 'Ac'], say: 'The book leans to a bet. An ace: top pair, jack kicker. Weak has become strong, and a hand that improves can bet for value.' },
    ],
  },
  {
    id: 'crowd-toppair', title: 'Top pair, three players', hero: ['Ad', 'Kc'], board: ['Kh', '8s', '2d', '6c'], opponents: 3,
    streets: [
      { kind: 'strong', rule: 'bet', right: 'Top pair, ace kicker: strong. A strong hand bets against any number of players.', miss: 'Top pair, ace kicker: strong. Even against three players, bet it for value.' },
      { kind: 'strong', open: true, say: 'No rule here. One pair in a pot that began with several players is often worth just one bet. Against someone who calls a lot, it can be worth more.' },
    ],
  },
  {
    id: 'crowd-twopair', title: 'Top two pair, two players', hero: ['Js', 'Ts'], board: ['Jd', 'Tc', '4h', '2s', '7d'], opponents: 2,
    streets: [
      { kind: 'strong', rule: 'bet', right: 'Top two pair: strong. Against two players, still bet for value.', miss: 'Top two pair: strong. A strong hand bets against any number of players. Bet.' },
      { kind: 'strong', rule: 'bet', right: 'The {2s} changes nothing. Still strong: bet again.', miss: 'The {2s} helps nobody. Still the best hand: bet again.' },
      { kind: 'strong', rule: 'bet', right: 'No flush is possible, and only nine-eight makes a straight. Top two pair: a third bet.', miss: 'The {7d} helps only nine-eight. Still strong: bet once more.' },
    ],
  },
  {
    id: 'crowd-draw', title: 'A flush draw, three players', hero: ['Ah', '5h'], board: ['Kh', '9h', '2s', '7h', '3c'], opponents: 3,
    streets: [
      { kind: 'draw', draw: 'between', lean: 'check', say: 'The book leans to a check. A flush draw and one overcard: 12 outs. Against three players a semi-bluff rarely gets them all to fold.' },
      { kind: 'strong', lean: 'bet', say: 'The book leans to a bet. The {7h} makes your flush, with the ace on top. A draw that completes is a strong hand now.' },
      { kind: 'strong', rule: 'bet', right: 'Still the best flush. Bet again.', miss: 'Nothing changed: still the best flush. Bet for value.' },
    ],
  },
  {
    id: 'lowend', title: 'Seven-six on J-T-9', hero: ['7s', '6s'], board: ['Jc', 'Td', '9h', '8c'],
    streets: [
      { kind: 'draw', draw: 'weak', rule: 'check', right: 'Only an eight makes your straight, and you have no overcards. A weak draw: check.', miss: 'Four outs only, and an eight also gives a queen a bigger straight. A weak draw: check.' },
      { kind: 'medium', lean: 'check', mark: ['7s', 'Jc', 'Td', '9h', '8c'], say: 'The book leans to a check. You hit, but at the low end: any queen makes a bigger straight. That is why the draw was weak. Play it as a medium hand.' },
    ],
  },
];

// ---- Quick facts
//
// The meanings of the chapter's new words, and the one number to know. Nothing
// a drill already asks.

export const FACTS = [
  { id: 'barrel', q: 'What is a barrel?', a: 'One bet by the aggressor, on any street', wrong: ['A bet as big as the pot', 'A raise before the flop', 'A call on every street'], why: 'A c-bet on the flop is one barrel, on the turn two, on the river three.' },
  { id: 'delayed', q: 'What is a delayed c-bet?', a: 'You check the flop and bet a later street', wrong: ['You bet the flop a second time', 'You wait for him to bet, then raise', 'You bet less than half the pot'], why: 'The bet comes one or two streets late.' },
  { id: 'slowplay', q: 'What is a slow play?', a: 'Checking a monster so he can bluff or catch up', wrong: ['Taking a long time to act', 'Checking a weak hand', 'Betting small with a draw'], why: 'Only for a hand so big that he can hardly call and no card can hurt you. Most strong hands just bet.' },
  { id: 'potcontrol', q: 'What is pot control?', a: 'Keeping the pot small with a medium hand', wrong: ['Betting the whole pot', 'Raising to end the hand at once', 'Counting the pot before you bet'], why: 'You check to get to showdown cheaply.' },
  { id: 'strongdraw', q: 'From how many outs does a draw hit more often than not by the river?', a: '14 or more', wrong: ['4 or more', '8 or more', '9 or more'], why: 'With 14 or more the book is happy to get all in on the flop.' },
];
