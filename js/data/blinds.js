// Stealing the blinds and defending them (chapter 22 of the source book).
// Charts and tables are transcribed exactly. BOOK_POINTS is the book's argument
// in short form, not its text. Spots marked source: 'book' are its practice
// hands; 'derived' ones follow directly from a rule it states.
//
// Not received: the pages after "Blind Defense Practice Hands", and the page
// between Blind Stealing Practice Hands #2 and #3.

/** Seats a steal can come from: first in from one of these is an attempt on the blinds. */
export const STEAL_SEATS = ['CO', 'BTN', 'SB'];

/**
 * The "moderate" hands the book shades on top of each conservative opening
 * range. This app opens the conservative ranges by default; these are added
 * only against blinds that fold enough. On screen they are "the optional steals".
 */
export const MODERATE_ADDS = {
  CO: ['K8s', '75s', '65s', 'QTo', 'JTo'],
  BTN: ['K6s', 'K5s', 'Q7s', 'Q6s', 'J7s', 'T7s', '64s', '43s', 'K8o', 'K7o', 'Q9o', 'J9o', 'T8o', '87o'],
  SB: ['K8s', '75s', '65s', 'QTo', 'JTo'],
};
export const MODERATE_PCT = { CO: 24.89, BTN: 43.29, SB: 24.89 };

/** The part of a late-position opening range that wants a call: about the top 10% of hands. */
export const PREFER_CALL = ['77+', 'A9s+', 'KTs+', 'QTs+', 'AJo+', 'KQo'];

/** What a steal wins when it works: the two blinds. */
export const STEAL_REWARD = 1.5;
/** Steal size and how often it must work to break even: risk / (risk + reward). */
export const BREAK_EVEN = [[3, 66.7], [2.5, 62.5], [2, 57.1]];
/**
 * Open size against blinds that fold a lot, or that 3-bet a lot: the book's
 * range. The app plays the top of it (2.5bb), so there is one number to learn.
 */
export const SMALL_STEAL = [2, 2.5];

/** The price each blind is offered against a steal of each size (its pot odds), in percent. */
export const POT_ODDS = [
  { steal: 2, sb: 30.0, bbAfterCall: 16.67, bbAfterFold: 22.22 },
  { steal: 2.5, sb: 33.33, bbAfterCall: 20.0, bbAfterFold: 27.27 },
  { steal: 3, sb: 35.71, bbAfterCall: 22.22, bbAfterFold: 30.77 },
];

/**
 * Defending against a late-position steal. The book draws these charts against
 * a button opening 43.29% of hands; `equity` is the defending range's share of
 * the pot against that range (kept for reference, not shown).
 */
export const DEFENCE = {
  value3bet: ['JJ+', 'AJs+', 'AQo+'],
  SB: {
    name: 'Small blind',
    equity: 59.4,
    call: ['TT-77', 'ATs', 'KTs+', 'QTs+', 'JTs', 'AJo-ATo', 'KTo+', 'QJo'],
  },
  BB: {
    name: 'Big blind',
    equity: 52.93,
    call: ['TT-22', 'ATs-A2s', 'K9s+', 'Q9s+', 'J9s+', 'T8s+', '97s+', '86s+', '76s', '65s',
      'AJo-A7o', 'K9o+', 'Q9o+', 'J9o+', 'T9o'],
  },
};

/**
 * The book's argument, point by point. It is the record the lessons, the cheat
 * sheet and the feedback are written from, and is not shown as it stands. Two
 * of its phrases are looser than its own charts and tables, so the app follows
 * the charts: "medium pairs and Broadway hands" (the small blind's chart folds
 * QTo and JTo), and "risk as little as you can" (the default open is still 3bb).
 */
export const BOOK_POINTS = {
  steal: [
    'Raising first in from the cutoff, button or small blind is a steal attempt: you can win the 1.5bb in the middle without a fight.',
    'The cutoff and button are the most profitable seats at the table. The blinds are the least.',
    'Only your strongest hands, about the top 10%, want a call. With the rest of a late-position opening range you are hoping the blinds fold.',
    'Position still helps when they call: the blinds make a lot of mistakes playing out of position.',
  ],
  maths: [
    'You risk 2bb to 3bb to win 1.5bb.',
    'Break-even = risk ÷ (risk + reward). A 3bb steal must work 66.7% of the time, 2.5bb 62.5%, 2bb 57.1%.',
    'So a steal has to work about two times in three, and a smaller raise lowers the bar. Risk as little as you can.',
    'Two blinds both have to fold: multiply. If each folds 80% of the time, both fold 64%.',
  ],
  who: [
    'Blinds that fold a lot: steal with more hands and a small raise.',
    'Blinds that call or 3-bet a lot: steal more carefully. Drop the hands at the bottom of the range.',
    'Players who give up unless the flop helps are the best targets. Be wary of good players who defend well.',
    'A strong hand still raises against good defenders: it wants the action.',
  ],
  defend: [
    'You lose money in the blinds over time. The goal is to lose as little as possible.',
    'In theory you could defend with almost anything: the blinds get a great price, and pot odds are the equity you need to call.',
    'In practice, defend a conservative range. Out of position, hands win less than their equity says.',
    'The small blind is worse still: the big blind can squeeze or call behind you, leaving you out of position against two players.',
  ],
  ranges: [
    'From either blind, 3-bet JJ+, AJs+ and AQo+ for value against a cutoff or button steal. 3-bet more hands against a raiser who opens many hands: half of them or more.',
    'Small blind: call only medium pairs and Broadway hands.',
    'Big blind: you close the action and get a better price, so call many more hands. Small pairs, small suited aces and suited connectors become calls.',
  ],
};

// The themes the written spots are filed under.
export const LESSONS = [
  { id: 'steal', title: 'Stealing the blinds' },
  { id: 'maths', title: 'The sums' },
  { id: 'who', title: 'Who is in the blinds' },
  { id: 'defend', title: 'Defending your blind' },
  { id: 'ranges', title: 'The defending ranges' },
];

/** A percentage as the lessons say it: a whole number. */
export const whole = (x) => `${Math.round(x)}%`;
const SMALL = `${SMALL_STEAL[1]}bb`;

// The cheat sheet, most used rule first. The page puts the charts straight after the first block.
export const CHEAT = {
  stealing: {
    title: 'Folded to you in the cutoff, the button or the small blind',
    rows: [
      ['No read on the blinds', 'Normal range. Raise to 3bb'],
      ['Both blinds fold a lot', `Add the optional steals. Raise to ${SMALL}`],
      ['A blind 3-bets a lot', `No optional steals. Raise to ${SMALL}. Your weakest opens may fold`],
      ['A blind calls a lot', 'No optional steals. Raise to 3bb. Your weakest opens may fold'],
      ['Hands that want a call', 'Raise them against anyone'],
      ['Best blinds to steal from', 'Players who give up unless the flop helps'],
    ],
    note: `The book gives the small raise as ${SMALL_STEAL[0]}bb to ${SMALL}. This app always uses ${SMALL}.`,
  },
  defending: {
    title: 'The cutoff or the button raises, and you are in a blind',
    rows: [
      ['3-bet from either blind', `${DEFENCE.value3bet.join(', ')}: the same hands as chapter 3 against a cutoff or button raise`],
      ['3-bet size', '3.5 times their raise. Out of position, raise bigger'],
      ['Small blind calls', '77 to TT, and two cards ten or higher that are not 3-bets. Not QTo or JTo'],
      ['Big blind also calls', '22 to 66, suited aces down to A2s, suited connectors down to 65s, offsuit down to A7o, K9o, Q9o, J9o, T9o'],
      ['Raiser opens many hands: half or more', 'Add the optional 3-bets of chapter 3'],
    ],
  },
  sums: {
    title: 'The sums',
    rows: [
      ['Folds a steal needs', 'Risk ÷ (risk + reward)'],
      [`At ${BREAK_EVEN.map(([size]) => `${size}bb`).join(', ')}`, BREAK_EVEN.map(([, pct]) => whole(pct)).join(', ')],
      ['Both blinds fold', 'Multiply: 80% of 80% is 64%'],
      ['Price of a call (pot odds)', 'Your call ÷ the pot after you call'],
    ],
  },
};

/** The price each blind is offered, as a table: one row per seat, one column per raise size. */
export const PRICE_TABLE = {
  title: 'The price of a call',
  sizes: POT_ODDS.map((r) => r.steal),
  rows: [
    ['Small blind', POT_ODDS.map((r) => whole(r.sb))],
    ['Big blind', POT_ODDS.map((r) => whole(r.bbAfterFold))],
    ['Big blind, after the small blind calls', POT_ODDS.map((r) => whole(r.bbAfterCall))],
  ],
};

export const TRICKS = [
  'Every sum here is one sum: what you put in, divided by the pot once it is in. A 3bb steal is 3 ÷ 4.5. A 2bb call is 2 ÷ 6.5.',
  'A 3bb steal needs two folds in three. Each half blind off the raise takes about 5 points off: 67, 63, 57.',
  'Both blinds folding is rarer than either one. Four times in five each is only two times in three together.',
  'Your cards decide whether you raise. The blinds decide how big.',
  'Small blind calls 77 to TT and two big cards. Big blind adds small pairs, small suited aces and suited connectors.',
];

export const FACTS = [
  { id: 'be-3', q: 'A 3bb steal must work how often to break even?', a: '67%', wrong: ['50%', '57%', '75%'], why: '3 ÷ (3 + 1.5): two times in three.' },
  { id: 'be-25', q: 'A 2.5bb steal must work how often to break even?', a: '63%', wrong: ['50%', '57%', '67%'], why: '2.5 ÷ (2.5 + 1.5).' },
  { id: 'be-2', q: 'A 2bb steal must work how often to break even?', a: '57%', wrong: ['40%', '63%', '67%'], why: '2 ÷ (2 + 1.5).' },
  { id: 'formula', q: 'How do you work out how often a steal must succeed?', a: 'Risk ÷ (risk + reward)', wrong: ['Reward ÷ risk', 'Risk × reward', 'Risk − reward'], why: 'What you put in, divided by the pot once it is in.' },
  { id: 'both', q: 'Each blind folds 80% of the time. How often do both fold?', a: '64%', wrong: ['80%', '72%', '40%'], why: '80% of 80%. Both folding is rarer than either one.' },
  { id: 'want', q: 'How much of a late-position opening range wants a call?', a: 'About the top 10% of hands', wrong: ['All of it', 'About half', 'None of it'], why: `${PREFER_CALL.join(', ')}. The rest hope the blinds fold.` },
  { id: 'default', q: 'You have no read on the blinds. How big do you open?', a: '3bb', wrong: ['2bb', '2.5bb', '4.5bb'], why: 'The small raise needs a read: blinds who fold a lot or 3-bet a lot.' },
  { id: 'small', q: 'You know both blinds fold a lot. How big do you open?', a: SMALL, wrong: ['3bb', '3.5bb', '4bb'], why: `A smaller raise wins the same blinds and needs fewer folds. The book says ${SMALL_STEAL[0]}bb to ${SMALL}, and this app uses ${SMALL}.` },
  { id: 'aggro', q: 'A blind 3-bets a lot. How big do you open?', a: SMALL, wrong: ['3bb', '3.5bb', '4.5bb'], why: 'Each time you fold to a 3-bet you lose the raise. A smaller raise loses less.' },
  { id: 'size-by', q: 'What decides the size of a steal?', a: 'Who is in the blinds', wrong: ['How strong your hand is', 'Which seat you are in', 'How many players have folded'], why: `Your cards decide whether you raise. The blinds decide how big: 3bb, or ${SMALL} against blinds who fold a lot or 3-bet a lot.` },
  { id: 'extras', q: 'When do you add the optional steals to a stealing range?', a: 'Only when you know the blinds fold a lot', wrong: ['Whenever it is folded to you', 'When one of the two blinds folds a lot', 'Against a blind who calls a lot'], why: 'Both blinds have to fold for a steal to work. With no read, keep to your normal range.' },
  { id: 'station', q: 'The big blind calls a lot. What does that do to your steals?', a: 'No optional steals: both blinds must fold, and this one rarely does', wrong: ['More hands: this player plays badly', 'Nothing changes', 'Same hands, smaller raise'], why: 'The optional steals only have to make the blinds fold. A blind who calls a lot does not fold.' },
  { id: 'val', seats: ['CO', 'BTN'], q: 'Which hands 3-bet from the blinds against a cutoff or button raise?', a: DEFENCE.value3bet.join(', '), wrong: ['KK+, AKs', 'Any pair', 'TT+, any ace'], why: 'They are ahead of most of what a late raiser holds.' },
  { id: 'sb-call', seats: ['SB'], q: 'What does the small blind call a late raise with?', a: '77 to TT, and big cards too weak to 3-bet', wrong: ['Any two suited cards', 'Every pair and every ace', 'Nothing: 3-bet or fold'], why: 'Two cards ten or higher that are not 3-bets, except QT offsuit and JT offsuit, which fold.' },
  { id: 'sb-fold', seats: ['SB'], q: 'Which two big-card hands does the small blind fold to a late raise?', a: 'QT offsuit and JT offsuit', wrong: ['KT offsuit and QJ offsuit', 'AT offsuit and KT offsuit', 'KJ offsuit and QJ offsuit'], why: 'Every other pair of cards ten or higher calls or 3-bets from the small blind.' },
  { id: 'bb-why', seats: ['SB'], q: 'Why does the big blind call more hands than the small blind?', a: 'Nobody can raise behind it, and its price is better', wrong: ['It acts last after the flop', 'It has more chips', 'The raiser is weaker'], why: 'The big blind is last to act before the flop, and already has 1bb in.' },
  { id: 'odds', q: 'What do pot odds tell you?', a: 'How often you must win for a call to pay', wrong: ['How often they are bluffing', 'How big to raise', 'Your chance of a set'], why: 'Your call ÷ the pot after you call. At 33%, the call pays if you win more than one time in three.' },
  { id: 'odds-bb', seats: ['BTN'], q: 'The button raises to 3bb and the small blind folds. What is the price of the big blind\'s call?', a: 'About 31%', wrong: ['About 22%', 'About 44%', 'About 50%'], why: 'The pot is 4.5bb and your 2bb makes it 6.5bb: 2 ÷ 6.5.' },
  { id: 'goal', q: 'What is the aim when you defend your blinds?', a: 'To lose as little as possible', wrong: ['To win every pot', 'Never to fold', 'Always to 3-bet'], why: 'You post the blinds before you see your cards, so these two seats lose a little for everyone.' },
];

// Actions run in table order. Seats not listed before the hero have folded.
// A steal's size question is worked out from the reads (see blinds/model.js).
export const SPOTS = [
  {
    id: 'st-book-1',
    source: 'book',
    lesson: 'maths',
    title: 'Both blinds fold a lot',
    // The book names no hand here: it steals with the whole wider range. J9o is from the bottom of it.
    hero: { seat: 'BTN', hand: 'J9o' },
    reads: { SB: 'nit', BB: 'nit' },
    notes: { SB: 'Folds a lot: 80% of steals', BB: 'Folds a lot: 80% of steals' },
    options: ['fold', 'open'],
    correct: ['open'],
    why: 'Each blind folds 80% of the time, so both fold 64% of the time (80% of 80%). A 2.5bb raise needs only 63%, so it pays for itself. Against blinds that fold this much the button adds its optional steals, and J9 offsuit is one of them.',
  },
  {
    id: 'st-book-2',
    source: 'book',
    lesson: 'who',
    title: 'A big blind who calls a lot',
    hero: { seat: 'BTN', hand: 'T8o' },
    reads: { SB: 'nit', BB: 'station' },
    notes: { SB: 'Folds a lot: 80% of steals', BB: 'Calls a lot: rarely folds to a steal' },
    options: ['fold', 'open'],
    correct: ['fold'],
    why: 'T8 offsuit is one of the optional steals. They need both blinds to fold a lot: together about two times in three, which is each of them about four times in five. A blind who calls a lot does not come close.',
  },
  {
    id: 'st-derived-3',
    source: 'derived',
    lesson: 'who',
    title: 'A good hand against a good defender',
    hero: { seat: 'BTN', hand: 'AJs' },
    reads: { SB: 'tag' },
    notes: { SB: 'Opens few hands: defends the blind well' },
    options: ['fold', 'open'],
    correct: ['open'],
    why: 'AJ suited is strong enough to want a call, so it does not need the blinds to fold. Raise it against anyone.',
  },
  {
    id: 'st-derived-aggro',
    source: 'derived',
    lesson: 'who',
    title: 'A big blind who 3-bets a lot',
    hero: { seat: 'BTN', hand: 'Q9o' },
    reads: { BB: 'aggro3b' },
    notes: { BB: 'Raises a lot: 3-bets steals often' },
    options: ['fold', 'open'],
    correct: ['fold'],
    why: 'Q9 offsuit is one of the optional steals, for blinds that fold a lot. This big blind 3-bets a lot, and a re-raise takes the pot away from a weak hand.',
  },
  {
    id: 'st-derived-mixed',
    source: 'derived',
    lesson: 'who',
    title: 'Only one blind folds a lot',
    hero: { seat: 'CO', hand: '65s' },
    reads: { SB: 'nit' },
    notes: { SB: 'Folds a lot: 80% of steals' },
    options: ['fold', 'open'],
    correct: ['fold'],
    why: '65 suited is one of the cutoff\'s optional steals. They come in only when both blinds fold a lot, and you have no read on the big blind.',
  },
  {
    id: 'st-derived-sb',
    source: 'derived',
    lesson: 'who',
    title: 'Stealing from the small blind',
    hero: { seat: 'SB', hand: 'JTo' },
    reads: { BB: 'nit' },
    notes: { BB: 'Folds a lot: 80% of steals' },
    options: ['fold', 'open'],
    correct: ['open'],
    why: 'From the small blind only the big blind has to fold, and this one folds four times in five. JT offsuit is one of the small blind\'s optional steals, and against a blind that folds this much they come in.',
  },
  {
    id: 'st-derived-size',
    source: 'derived',
    lesson: 'who',
    title: 'A strong hand against blinds that fold a lot',
    hero: { seat: 'BTN', hand: 'AKs' },
    reads: { SB: 'nit', BB: 'nit' },
    notes: { SB: 'Folds a lot: 80% of steals', BB: 'Folds a lot: 80% of steals' },
    options: ['fold', 'open'],
    correct: ['open'],
    why: 'AK suited is strong enough to want a call. Raise it against anyone.',
  },
  {
    id: 'st-concept-want',
    source: 'derived',
    lesson: 'steal',
    title: 'Which hand wants a call?',
    question: 'You open the button. Which of these hands wants a call?',
    options: [
      { id: 'ajo', label: 'AJ offsuit' },
      { id: '54s', label: '54 suited' },
      { id: 'k7s', label: 'K7 suited' },
      { id: 'a4o', label: 'A4 offsuit' },
    ],
    correct: ['ajo'],
    why: 'Only about the top 10% of hands want a call: 77+, A9s+, KTs+, QTs+, AJo+ and KQo. The rest of the range is happy to take the blinds.',
  },
  {
    id: 'st-concept-size',
    source: 'derived',
    lesson: 'maths',
    title: 'What the small raise saves',
    question: 'You raise to 2bb in place of 3bb. What happens to the folds you need?',
    options: [
      { id: 'ten', label: 'About 10 points fewer: 57%, down from 67%' },
      { id: 'none', label: 'Nothing: still 67%' },
      { id: 'half', label: 'Half as many: about 33%' },
      { id: 'more', label: 'More: a small raise gets called more' },
    ],
    correct: ['ten'],
    why: 'A 3bb raise needs 67% folds and a 2bb raise needs 57%. Risk less to win the same 1.5bb and you need fewer folds.',
  },
  {
    id: 'st-concept-default',
    source: 'derived',
    lesson: 'who',
    title: 'No read on the blinds',
    question: 'You have no read on the blinds. How do you open the button?',
    options: [
      { id: 'std', label: 'Your normal range, to 3bb' },
      { id: 'small', label: 'Your normal range, to 2.5bb' },
      { id: 'wide', label: 'The optional steals too, to 2.5bb' },
      { id: 'widebig', label: 'The optional steals too, to 3bb' },
    ],
    correct: ['std'],
    why: 'The optional steals need a read that the blinds fold a lot. The small raise needs a read that they fold a lot or 3-bet a lot. With no read: normal range, 3bb.',
  },
  {
    id: 'bd-derived-22-sb',
    source: 'derived',
    lesson: 'ranges',
    title: 'A small pair in the small blind',
    hero: { seat: 'SB', hand: '22' },
    action: [['BTN', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: 'The small blind calls with pairs from tens down to sevens only. The big blind is still to act and can re-raise or call behind you, so a small pair folds.',
  },
  {
    id: 'bd-derived-22-bb',
    source: 'derived',
    lesson: 'ranges',
    title: 'The same pair in the big blind',
    hero: { seat: 'BB', hand: '22' },
    action: [['BTN', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: 'In the big blind nobody can raise behind you and your price is better. Hands the small blind folds, like small pairs, small suited aces and suited connectors, become calls.',
  },
  {
    id: 'bd-derived-aq',
    source: 'derived',
    lesson: 'ranges',
    title: 'A strong hand in the small blind',
    hero: { seat: 'SB', hand: 'AQo' },
    action: [['CO', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['3bet'],
    why: 'From either blind, JJ+, AJs+ and AQo+ are 3-bets against a cutoff or button raise. They are ahead of most of what a late raiser holds.',
  },
  {
    id: 'bd-derived-qto',
    source: 'derived',
    lesson: 'ranges',
    title: 'A big-card hand that folds',
    hero: { seat: 'SB', hand: 'QTo' },
    action: [['BTN', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: 'The small blind calls with two cards ten or higher that are not 3-bets, with two exceptions: QT offsuit and JT offsuit fold.',
  },
  {
    id: 'bd-concept-sb',
    source: 'derived',
    lesson: 'defend',
    title: 'Why the small blind is harder',
    question: 'Why does the small blind defend fewer hands than the big blind?',
    options: [
      { id: 'behind', label: 'The big blind can still re-raise or call behind you' },
      { id: 'oop', label: 'Only the small blind is out of position after the flop' },
      { id: 'cards', label: 'The raiser is stronger against the small blind' },
    ],
    correct: ['behind'],
    why: 'A call from the small blind can be re-raised, or called behind, which leaves you first to act against two players. Both blinds are out of position against the raiser, so that is not the difference. The small blind\'s price is worse too: only half a blind is in.',
  },
  {
    id: 'bd-concept-wide',
    source: 'derived',
    lesson: 'defend',
    title: 'Price and position',
    question: 'At a price of 31%, the big blind could call with almost any two cards. Why not do it?',
    options: [
      { id: 'oop', label: 'Acting first after the flop, a hand wins fewer pots than its cards deserve' },
      { id: 'strong', label: 'A late raiser always has a strong hand' },
      { id: 'pot', label: 'The pot is too small to be worth it' },
    ],
    correct: ['oop'],
    why: 'Out of position you cannot win your full share of pots. So the big blind calls many hands, but not everything.',
  },
];
