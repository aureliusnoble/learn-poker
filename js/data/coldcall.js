// Calling a raise and set mining (chapter 18 of the source book).
// Charts are transcribed exactly. Everything else is the book's points in short
// form, in the words the lessons use. Spots marked source: 'book' are its
// practice hands; 'derived' ones follow directly from a rule the book states.
//
// Each fact lives here once. The lessons, the drills, the cheat sheet and the
// quick facts read from this file, and test/coldcall.test.mjs holds them together.

import { LADDER_CARD, SIZES_CARD } from './cards.js';

/**
 * Default ranges for calling a raise, by the raiser's seat. They assume the
 * conservative opening ranges, 100bb stacks and an opponent we know nothing
 * about. The book gives no chart for button or small-blind raises (blind play
 * is a separate chapter).
 *
 * `gap` hands are ahead of the raiser's range (the book's "gap concept" hands).
 * `weaker` hands are not: they call to win a big pot when they hit.
 * `optional3bet` hands can be 3-bet for value or called, as the book allows both.
 */
export const CALL_CHARTS = [
  {
    id: 'UTG',
    name: 'Against a UTG raise',
    openPct: 9.8,
    callPct: 7.69,
    gapPct: 4.52,
    gapEquity: 52.8,
    callLine: 'QQ-44, AQs-AJs, KQs, JTs, T9s, 98s, AQo+',
    gap: ['QQ-99', 'AQs-AJs', 'KQs', 'AQo+'],
    weaker: ['88-44', 'JTs', 'T9s', '98s'],
    value3bet: ['KK+', 'AKs'],
    optional3bet: ['QQ', 'AKo'],
  },
  {
    id: 'MP',
    name: 'Against an MP raise',
    openPct: 12.67,
    callPct: 9.65,
    gapPct: 5.13,
    gapEquity: 52.1,
    callLine: 'JJ-22, AQs-ATs, KJs+, QJs, JTs-76s, AQo+',
    gap: ['JJ-88', 'AQs-AJs', 'KJs+', 'QJs', 'AQo+'],
    weaker: ['77-22', 'ATs', 'JTs-76s'],
    value3bet: ['QQ+', 'AKs'],
    optional3bet: ['JJ', 'AKo', 'AQs'],
  },
  {
    id: 'CO',
    name: 'Against a cutoff raise',
    openPct: 22.17,
    callPct: 11.01,
    gapPct: 6.18,
    gapEquity: 51.37,
    callLine: 'TT-22, ATs, KTs+, QTs+, J9s+, T9s-54s, AJo, KJo+',
    gap: ['TT-66', 'ATs', 'KJs+', 'QJs', 'AJo', 'KJo+'],
    weaker: ['55-22', 'KTs', 'QTs', 'JTs-54s', 'J9s'],
    value3bet: ['JJ+', 'AJs+', 'AQo+'],
    optional3bet: ['AJo', 'ATs', 'KQs'],
  },
];

/** Seats that can cold-call each raiser. The blinds are left for the chapter on the blinds. */
export const CALLER_SEATS = { UTG: ['MP', 'CO', 'BTN'], MP: ['CO', 'BTN'], CO: ['BTN'] };

/** The book's example behind the gap: two hands against a UTG range of 12% of hands. */
export const EQUITY_EXAMPLE = {
  rangePct: 12,
  range: '55+, ATs+, KTs+, QTs+, JTs, T9s, 98s, 87s, AJo+, KQo',
  hands: [
    { hand: 'AQs', equity: 53.29, verdict: 'call', why: 'A little over half: ahead, but not strong enough to 3-bet a range this tight.' },
    { hand: 'KTs', equity: 41.51, verdict: 'fold', why: 'Behind, and when it pairs the king it loses to KJ, KQ and AK.' },
  ],
};

export const SET_MINING = {
  flopSetPct: 11.76, // a set or better: 7.5 to 1 against
  hitOneIn: 8.5, // the same thing as a count: 2 flops in every 17
  breakEvenMultiple: 9, // the book rounds 1 in 8.5 up to 1 in 9: one hit must pay for 9 calls
  ruleMultiple: 15, // call only with 15 times the call to win
  smallPairs: '22-55',
  // How the charts and the rule fit together. Against UTG the chart stops at 44.
  chartFirst: 'The chart comes first. Against a UTG raise, threes and twos fold by default, however deep the stacks. The checks decide whether a pair that is on the chart is still a call.',
  // Between break-even and the rule, as the book plays its own hand.
  between: 'Short of 15 times the call but past 9: call only against a player with a very strong hand who will not fold it: one who 3-bets few hands. Otherwise fold.',
};

/** What an aggressive 3-bettor still to act does to your calls, said once. */
export const RULES = {
  threeBettor: 'With a player who 3-bets a lot still to act, call only hands that can carry on against a 3-bet, such as ace-queen suited and jacks. Fold the rest.',
  bluff: 'Fold is the default. Against a raiser who folds a lot to 3-bets, you can 3-bet as a bluff instead.',
  noReads: 'With no reads, follow the chart. Adjust once you know the players.',
};

// The five checks, under the names every page uses. `ask` is the check as a
// question; `text` is the book's point in full.
export const CRITERIA = [
  { id: 'equity', name: 'Ahead', ask: 'Is your hand ahead of the hands this player raises?', text: 'Hands that are ahead of the raiser, but not strong enough to 3-bet, call for their strength. The book calls them the gap concept hands.' },
  { id: 'implied', name: 'Big pot', ask: 'When you hit, can you win a big pot?', text: 'A hand that is behind can still call if it wins a big pot when it hits. The book calls this implied odds. It helps when the raiser is strong and will pay off, stacks are deep (150bb or more), weak players are likely to call too, or the hand makes very strong hands: suited connectors and one-gappers, small pairs, suited aces.' },
  { id: 'position', name: 'Position', ask: 'Do you act after a raiser who opens many hands?', text: 'When the raiser opens a wide range and you act after them on every later round, you can call with more hands.' },
  { id: 'sizing', name: 'Raise size', ask: 'Is it a big raise from a player who rarely raises?', text: 'Read the size of the raise. A big raise from a player who calls a lot and rarely raises means a very strong range.' },
  { id: 'behind', name: 'Players behind', ask: 'Who is still to act: a player who 3-bets a lot, or players who call a lot?', text: 'The more players still to act, the fewer hands you call. A player behind who 3-bets a lot: fold the hands that cannot carry on against a 3-bet. Players behind who call a lot: add hands that play well in a crowd.' },
];

// The three set-mining checks, in the order to make them.
export const SET_CRITERIA = [
  { id: 'stacks', name: 'The stacks', ask: 'Is there 15 times the call to win?', text: 'The smaller of your stack and theirs is the most you can win. It has to be at least 15 times the call.' },
  { id: 'strength', name: 'Their hand', ask: 'Do they often have a strong hand?', text: 'A strong range pays off a set. A weak one has nothing to pay you with.' },
  { id: 'style', name: 'Their style', ask: 'Will they put the money in when you hit?', text: 'A player who bluffs, or who cannot fold one pair, pays off a set. A player who gives up easily does not.' },
];

// The book's points in full, for the foot of the cheat sheet.
export const LESSONS = [
  {
    id: 'terms',
    title: 'Two terms',
    points: [
      'Cold-calling: calling a raise when nobody has called before you.',
      'Set mining: calling with a small pair, hoping to flop three of a kind.',
    ],
  },
  {
    id: 'gap',
    title: 'The gap',
    points: [
      'You need a better hand to call a raise than to make one yourself. The book calls this the gap concept.',
      'Against a raise, sort your hand into one of three zones: 3-bet the strongest, call the good ones that are not strong enough to 3-bet, fold the rest.',
      'Fold hands the raiser dominates. KT suited looks fine against a UTG raise but loses to KJ, KQ and AK.',
      'The charts are a starting point, not a law. Some weaker hands are still worth a call when the table is right.',
    ],
  },
  {
    id: 'criteria',
    title: 'Five checks before you call',
    points: CRITERIA.map((c) => [c.name, c.text]),
  },
  {
    id: 'ranges',
    title: 'The three charts',
    points: [
      'One chart for each seat the raise comes from: UTG, MP and the cutoff. The later the raiser, the more hands you call.',
      'Each chart has two kinds of call. Some hands are ahead of the raiser. The others are not: they call to win a big pot when they hit.',
      `The hands that are ahead win a little over half the time: ${CALL_CHARTS.map((c) => `${Math.round(c.gapEquity)}% against ${c.id === 'CO' ? 'the cutoff' : c.id}`).join(', ')}.`,
      RULES.noReads,
    ],
  },
  {
    id: 'setmine',
    title: 'Set mining',
    points: [
      `You flop a set or better about 1 time in ${SET_MINING.hitOneIn} (${SET_MINING.flopSetPct}% of flops).`,
      `So the call only pays through what you win afterwards. The book rounds 1 in ${SET_MINING.hitOneIn} up to 1 in 9: one hit has to pay for ${SET_MINING.breakEvenMultiple} calls just to break even.`,
      `The rule: call only if there is at least ${SET_MINING.ruleMultiple} times the call to win. A 3bb call needs 45bb.`,
      'Then check the player: do they often have a strong hand, and will they put the money in when you hit?',
      SET_MINING.between,
      SET_MINING.chartFirst,
    ],
  },
];

// Player types as the book names them. See js/table.js for their labels.
// Actions run in table order. Seats not listed before the hero have folded.
// Titles sit beside the hand, so they do not repeat it.

// "Read the table". `walked: true` marks the hand the first lesson walks
// through, which the drill leaves out so that it tests reading, not recall.
export const CALL_SPOTS = [
  {
    id: 'cc-book-1',
    source: 'book',
    lesson: 'ranges',
    title: 'No reads on anyone',
    hero: { seat: 'CO', hand: 'KJo' },
    reads: { UTG: 'unknown' },
    action: [['UTG', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: `KJ offsuit is not on the chart against a UTG raise. ${RULES.noReads}`,
    factors: [['equity', 'against', 'Not ahead of the hands UTG raises'], ['behind', 'neutral', 'No reads on anyone yet']],
  },
  {
    id: 'cc-book-2',
    source: 'book',
    lesson: 'criteria',
    title: 'A 3-bettor behind you',
    hero: { seat: 'CO', hand: 'ATs' },
    reads: { MP: 'unknown', BTN: 'aggro3b' },
    action: [['MP', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: `AT suited is a call against MP by the chart, but the button is likely to 3-bet and AT suited cannot carry on. ${RULES.threeBettor}`,
    note: 'The book gives one other option: against a raiser who folds a lot to 3-bets, 3-bet as a bluff instead of folding. Nothing here says MP does.',
    factors: [['behind', 'against', 'The button 3-bets often'], ['equity', 'against', 'Not ahead of the hands MP raises']],
  },
  {
    id: 'cc-derived-2b',
    source: 'derived',
    lesson: 'ranges',
    title: 'Nobody behind who raises a lot',
    hero: { seat: 'CO', hand: 'ATs' },
    reads: { MP: 'unknown' },
    action: [['MP', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: 'With nobody behind you who is likely to 3-bet, AT suited is back on the chart. It calls an MP raise to win a big pot when it hits.',
    factors: [['behind', 'for', 'Nobody behind is known to 3-bet often'], ['implied', 'for', 'A suited ace can make a very strong hand']],
  },
  {
    id: 'cc-derived-2c',
    source: 'derived',
    lesson: 'criteria',
    title: 'A 3-bettor behind, and a raiser who folds',
    hero: { seat: 'CO', hand: 'ATs' },
    reads: { BTN: 'aggro3b' },
    notes: { MP: 'Folds a lot to 3-bets' },
    action: [['MP', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['3bet', 'fold'],
    why: `Calling is out with the 3-bettor behind. ${RULES.bluff} This MP folds a lot to 3-bets, so both plays are fine here.`,
    factors: [['behind', 'against', 'The button 3-bets often, so a call is out']],
  },
  {
    id: 'cc-derived-2d',
    source: 'derived',
    lesson: 'criteria',
    title: 'A strong hand, with a 3-bettor behind',
    hero: { seat: 'CO', hand: 'JJ' },
    reads: { BTN: 'aggro3b' },
    action: [['UTG', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: 'Jacks are ahead of the hands UTG raises, and strong enough to carry on if the button 3-bets. The 3-bettor behind takes away only the calls that cannot.',
    factors: [['equity', 'for', 'Ahead of the hands UTG raises'], ['behind', 'neutral', 'The button 3-bets often, but jacks can carry on']],
  },
  {
    id: 'cc-derived-2e',
    source: 'derived',
    lesson: 'criteria',
    title: 'A small pair, with a 3-bettor in the big blind',
    hero: { seat: 'BTN', hand: '66' },
    reads: { BB: 'aggro3b' },
    action: [['MP', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: 'Sixes call an MP raise to flop a set. But the big blind 3-bets often, and sixes cannot carry on against a 3-bet. Fold.',
    factors: [['behind', 'against', 'The big blind 3-bets often'], ['equity', 'against', 'Not ahead of the hands MP raises']],
  },
  {
    id: 'cc-derived-2f',
    source: 'derived',
    lesson: 'criteria',
    title: 'A very strong hand, with a 3-bettor behind',
    hero: { seat: 'CO', hand: 'QQ' },
    reads: { BTN: 'aggro3b' },
    action: [['MP', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['3bet'],
    why: 'Queens 3-bet an MP raise for value. A 3-bettor behind is a reason to drop weak calls, not strong hands.',
    factors: [['equity', 'for', 'Well ahead of the hands MP raises'], ['behind', 'neutral', 'The button 3-bets often, which does not hurt a hand this strong']],
  },
  {
    id: 'cc-book-3',
    source: 'book',
    lesson: 'criteria',
    title: 'Weak players in the blinds',
    hero: { seat: 'BTN', hand: '97s' },
    reads: { CO: 'lag', SB: 'rec', BB: 'rec' },
    action: [['CO', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: '97 suited is not on the chart against a cutoff raise, but this table makes it a call: the raiser opens many hands, both blinds are likely to call too, the hand plays well in a crowd, and you act last.',
    factors: [['position', 'for', 'You act last, after a raiser who opens many hands'], ['behind', 'for', 'Two players in the blinds who call a lot'], ['implied', 'for', 'A suited one-gapper wins big pots when it hits']],
  },
  {
    id: 'cc-derived-3b',
    source: 'derived',
    lesson: 'ranges',
    title: 'The same cards, no reads',
    hero: { seat: 'BTN', hand: '97s' },
    reads: { CO: 'unknown' },
    action: [['CO', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: `97 suited is not on the chart against a cutoff raise, and nothing at this table is a reason to add it. ${RULES.noReads}`,
    factors: [['equity', 'against', 'Not ahead of the hands the cutoff raises'], ['behind', 'neutral', 'No reads on anyone']],
  },
  {
    id: 'cc-derived-3c',
    source: 'derived',
    lesson: 'criteria',
    title: 'A raiser who opens many hands, a 3-bettor in the big blind',
    hero: { seat: 'BTN', hand: '97s' },
    reads: { CO: 'lag', BB: 'aggro3b' },
    action: [['CO', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: 'The raiser opens many hands and you act after them, but the big blind 3-bets often. 97 suited is not on the chart and cannot carry on against a 3-bet. Fold.',
    factors: [['position', 'for', 'You act after a raiser who opens many hands'], ['behind', 'against', 'The big blind 3-bets often']],
  },
  {
    id: 'cc-derived-3d',
    source: 'derived',
    lesson: 'criteria',
    title: 'A suited ace, weak players in the blinds',
    hero: { seat: 'BTN', hand: 'A5s' },
    reads: { CO: 'lag', SB: 'rec', BB: 'rec' },
    action: [['CO', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: 'A5 suited is not on the chart against a cutoff raise. But the raiser opens many hands, both blinds are likely to call too, and a suited ace plays well in a crowd. You act last. Call.',
    factors: [['position', 'for', 'You act last, after a raiser who opens many hands'], ['behind', 'for', 'Two players in the blinds who call a lot'], ['implied', 'for', 'A suited ace can make a very strong hand']],
  },
  {
    id: 'cc-book-4',
    source: 'book',
    lesson: 'gap',
    walked: true,
    title: "A TAG's UTG raise",
    hero: { seat: 'MP', hand: 'AQs' },
    reads: { UTG: 'tag' },
    action: [['UTG', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: 'AQ suited is ahead of the hands UTG raises: it wins a little over half the time. That is enough to call, and not enough to 3-bet for value.',
    factors: [['equity', 'for', 'Wins a little over half the time against the hands UTG raises']],
  },
  {
    id: 'cc-book-5',
    source: 'book',
    lesson: 'criteria',
    title: 'A big raise from a player who rarely raises',
    hero: { seat: 'BTN', hand: 'JTs' },
    reads: { MP: 'passive' },
    notes: { MP: 'Calls a lot: raises only 6% of hands' },
    action: [['MP', 'raise', 4]],
    options: ['fold', 'call', '3bet'],
    correct: ['call'],
    why: 'A player who calls a lot and rarely raises, and now makes it 4bb, has a very strong range, so you are not ahead. But JT suited makes two pair, straights and flushes that a strong hand pays off, and you act last. Call, as long as nobody in the blinds 3-bets often.',
    factors: [['equity', 'against', 'Not ahead of a range this strong'], ['sizing', 'for', 'A big raise from a player who rarely raises: very strong hands, which pay off'], ['implied', 'for', 'JT suited makes two pair, straights and flushes']],
  },
  {
    id: 'cc-derived-5b',
    source: 'derived',
    lesson: 'criteria',
    title: 'A big UTG raise from a player who rarely raises',
    hero: { seat: 'CO', hand: 'AQo' },
    reads: { UTG: 'passive' },
    notes: { UTG: 'Calls a lot: raises only 5% of hands' },
    action: [['UTG', 'raise', 4]],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: 'AQ offsuit calls an ordinary UTG raise because it is ahead. A player who calls a lot and rarely raises, and now makes it 4bb, has a very strong range: now AQ offsuit is behind, and it rarely makes a hand that wins a big pot. With no reason left to call, fold.',
    factors: [['sizing', 'against', 'A big raise from a player who rarely raises: a very strong range'], ['equity', 'against', 'Not ahead of a range this strong'], ['implied', 'against', 'An offsuit hand rarely makes a very strong hand']],
  },
  {
    id: 'cc-derived-5c',
    source: 'derived',
    lesson: 'criteria',
    title: 'Kings against a big raise from a player who rarely raises',
    hero: { seat: 'BTN', hand: 'KK' },
    reads: { MP: 'passive' },
    notes: { MP: 'Calls a lot: raises only 6% of hands' },
    action: [['MP', 'raise', 4]],
    options: ['fold', 'call', '3bet'],
    correct: ['3bet'],
    why: 'A big raise from a player who rarely raises is a very strong range, but kings are ahead of almost all of it. A hand that is well ahead 3-bets for value, whoever raised.',
    factors: [['sizing', 'neutral', 'A big raise from a player who rarely raises: a very strong range'], ['equity', 'for', 'Only aces beat kings']],
  },
  {
    id: 'cc-derived-6',
    source: 'derived',
    lesson: 'criteria',
    title: 'A short-stacked raiser',
    hero: { seat: 'BTN', hand: 'T9s' },
    stacks: { UTG: 20 },
    action: [['UTG', 'raise', 3]],
    options: ['fold', 'call', '3bet'],
    correct: ['fold'],
    why: 'T9 suited calls a UTG raise to win a big pot when it hits. This raiser started with 20bb, so there is no big pot to win. Fold.',
    factors: [['implied', 'against', 'Only 20bb to win'], ['equity', 'against', 'Not ahead of the hands UTG raises']],
  },
];

// "Set-mining practice": whole hands. `math` is the sum shown in the feedback;
// the tests check it against the table.
export const SET_SPOTS = [
  {
    id: 'sm-book-1',
    source: 'book',
    lesson: 'setmine',
    title: 'A raiser who raises a lot',
    hero: { seat: 'BB', hand: '22' },
    reads: { CO: 'maniac' },
    stacks: { CO: 168 },
    action: [['CO', 'raise', 4]],
    options: ['fold', 'call'],
    correct: ['call'],
    why: 'From the big blind the call is 3bb, so you need 45bb, and there is 100bb to win. A player who raises a lot often has a weak hand, which is a mark against. But this one bluffs and overplays one pair, so a set still gets paid.',
    factors: [['stacks', 'for', 'Need 45bb, 100bb to win'], ['strength', 'against', 'Often does not have a strong hand'], ['style', 'for', 'Bluffs, and bets one pair heavily']],
    math: { call: 3, effective: 100 },
  },
  {
    id: 'sm-book-2',
    source: 'book',
    lesson: 'setmine',
    title: 'A raise and a call',
    hero: { seat: 'CO', hand: '44', stack: 105 },
    reads: { UTG: 'tag', MP: 'passive' },
    stacks: { UTG: 147, MP: 47 },
    action: [['UTG', 'raise', 3], ['MP', 'call', 3]],
    options: ['fold', 'call'],
    correct: ['call'],
    why: 'You need 45bb, and both opponents started with more. A UTG raise is a strong range, and with two opponents a set is more likely to get paid. Call, unless a player who 3-bets a lot is still to act behind you.',
    note: 'This is the book\'s own hand. Its usual list behind a raise and a call (chapter 6) stops at fives and folds fours.',
    factors: [['stacks', 'for', 'Need 45bb: 105bb to win from the raiser, 47bb from the caller'], ['strength', 'for', 'A UTG raise is a strong range'], ['style', 'for', 'Two opponents who can flop a pair worth paying with']],
    math: { call: 3, effective: 105 },
  },
  {
    id: 'sm-book-3',
    source: 'book',
    lesson: 'setmine',
    title: 'A 3-bet from a player who 3-bets few hands',
    hero: { seat: 'CO', hand: '33', stack: 89 },
    reads: { BTN: 'nit' },
    stacks: { BTN: 89 },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 10]],
    options: ['fold', 'call'],
    correct: ['call'],
    why: 'Calling costs 7bb and there is 89bb to win: 12.7 times the call. That is short of 15 times but well past 9, and a player who 3-bets few hands has AA, KK, QQ or AK suited and will not let go of it. This is the one kind of player to call against here.',
    factors: [['stacks', 'against', 'Need 105bb, 89bb to win: 12.7 times the call'], ['strength', 'for', '3-bets few hands: only AA, KK, QQ and AK suited'], ['style', 'for', 'Will not fold a big pair']],
    math: { call: 7, effective: 89 },
  },
  {
    id: 'sm-derived-short',
    source: 'derived',
    lesson: 'setmine',
    title: 'A short stack raises',
    hero: { seat: 'BTN', hand: '55' },
    reads: { MP: 'unknown' },
    stacks: { MP: 22 },
    action: [['MP', 'raise', 3]],
    options: ['fold', 'call'],
    correct: ['fold'],
    why: "The most you can win is the raiser's 22bb. A 3bb call needs 45bb, and even 9 times the call is 27bb. Fold.",
    factors: [['stacks', 'against', 'Need 45bb, 22bb to win']],
    math: { call: 3, effective: 22 },
  },
  {
    id: 'sm-derived-you-short',
    source: 'derived',
    lesson: 'setmine',
    title: 'You are the short stack',
    hero: { seat: 'BTN', hand: '44', stack: 35 },
    reads: { UTG: 'tag' },
    stacks: { UTG: 120 },
    action: [['UTG', 'raise', 3]],
    options: ['fold', 'call'],
    correct: ['fold'],
    why: 'The raiser has plenty, but you can only win what you can match: your own 35bb. A 3bb call needs 45bb. Fold.',
    factors: [['stacks', 'against', 'Need 45bb, 35bb to win: the smaller stack is yours'], ['strength', 'for', 'A UTG raise is a strong range']],
    math: { call: 3, effective: 35 },
  },
  {
    id: 'sm-derived-3bet',
    source: 'derived',
    lesson: 'setmine',
    title: 'A 3-bet from a player who raises a lot',
    hero: { seat: 'CO', hand: '22' },
    reads: { BTN: 'aggro3b' },
    stacks: { BTN: 100 },
    action: [['CO', 'raise', 3], ['BTN', 'raise', 12]],
    options: ['fold', 'call'],
    correct: ['fold'],
    why: `Calling costs 9bb and there is 100bb to win: 11.1 times the call. ${SET_MINING.between} This player 3-bets often, bluffs included.`,
    factors: [['stacks', 'against', 'Need 135bb, 100bb to win: 11.1 times the call'], ['strength', 'against', '3-bets often, bluffs included']],
    math: { call: 9, effective: 100 },
  },
  {
    id: 'sm-derived-big',
    source: 'derived',
    lesson: 'setmine',
    title: 'A bigger raise, full stacks',
    hero: { seat: 'BTN', hand: '33' },
    reads: { MP: 'unknown' },
    stacks: { MP: 100 },
    action: [['MP', 'raise', 4]],
    options: ['fold', 'call'],
    correct: ['call'],
    why: 'A 4bb call needs 60bb, and you both started with 100bb. Threes are on the chart against MP, and you have no read on this player. Call.',
    factors: [['stacks', 'for', 'Need 60bb, 100bb to win'], ['strength', 'neutral', 'No reads on this player']],
    math: { call: 4, effective: 100 },
  },
];

// ---- The short version: what to know, and how to remember it

export const CHEAT = [
  LADDER_CARD,
  {
    title: 'Call one pair below the ladder',
    rows: [['UTG raises', 'QQ down to 44'], ['MP raises', 'JJ down to 22'], ['Cutoff raises', 'TT down to 22']],
  },
  {
    title: 'Five checks before you call',
    rows: CRITERIA.map((c) => [c.name, c.ask]),
  },
  {
    title: 'Set mining',
    rows: [
      ['Flop a set', `About 1 time in ${SET_MINING.hitOneIn}`],
      ['Break even', `Win ${SET_MINING.breakEvenMultiple} times the call`],
      ['The rule', `Call only with ${SET_MINING.ruleMultiple} times the call to win`],
      ['A 3bb call needs', '45bb'],
      ['Short of 15, past 9', 'Call only against a player who 3-bets few hands'],
      ['Then check', 'Their hand is strong. They pay off'],
    ],
  },
  SIZES_CARD,
];

export const TRICKS = [
  'Three zones against a raise: 3-bet the top, call the middle, fold the rest.',
  `${LADDER_CARD.title}: ${LADDER_CARD.text[0].toLowerCase()}${LADDER_CARD.text.slice(1)} Call one pair below each rung: queens, jacks, tens.`,
  'The pairs stop at 44 against UTG. Against MP and the cutoff, every pair plays.',
  'Suited connectors drop two each seat: down to 98s against UTG, 76s against MP, 54s against the cutoff.',
  'Dominated hands fold. KT suited against a UTG raise loses to KJ, KQ and AK.',
  '15 times the call: multiply the call by 15. If the smaller stack is not that big, fold the small pair.',
];

export const FACTS = [
  { id: 'gap', q: 'What is the gap, in one line?', a: 'Calling a raise needs a better hand than making one', wrong: ['Call with any hand you would raise', 'Never call a raise', 'Only call with pairs'], why: 'You need a better hand to call a raise than to raise yourself.' },
  { id: 'zones', q: 'Against a raise, what do you do with a good hand that is not strong enough to 3-bet?', a: 'Call', wrong: ['3-bet', 'Fold', 'Go all-in'], why: '3-bet the strongest, call the good ones that are not strong enough to 3-bet, fold the rest.' },
  { id: 'kts', seats: ['UTG'], q: 'KT suited facing a UTG raise?', a: 'Fold', wrong: ['Call', '3-bet', 'All-in'], why: 'It is behind, and dominated by KJ, KQ and AK when it pairs the king.' },
  { id: 'behind-3b', q: 'A player who 3-bets a lot is still to act behind you. Do you call with more hands, or fewer?', a: 'Fewer', wrong: ['More', 'The same', 'None: go all-in instead'], why: RULES.threeBettor },
  { id: 'behind-rec', q: 'The players behind you call a lot and will probably come along. Which hands can you add?', a: 'Hands that play well in a crowd', wrong: ['Offsuit hands with a gap', 'Hands that need to win without help', 'Any two cards'], why: 'Suited connectors, small pairs and suited aces win bigger pots when more players come along.' },
  { id: 'pairs-utg', seats: ['UTG'], q: 'Which pairs call a UTG raise?', a: 'QQ down to 44', wrong: ['Every pair', 'TT down to 22', 'KK down to 99'], why: 'KK+ 3-bets. QQ to 44 call. 33 and 22 fold by default.' },
  { id: 'pairs-mp', seats: ['MP'], q: 'Which pairs call an MP raise?', a: 'JJ down to 22', wrong: ['QQ down to 44', 'TT down to 22', 'JJ down to 55'], why: 'QQ+ 3-bets against MP, and every smaller pair calls.' },
  { id: 'pairs-co', seats: ['CO'], q: 'Which pairs call a cutoff raise?', a: 'TT down to 22', wrong: ['QQ down to 44', 'JJ down to 22', 'Only 99 and 88'], why: 'JJ+ 3-bets against the cutoff, and every smaller pair calls.' },
  { id: 'connectors', seats: ['MP'], q: 'Against an MP raise, the suited connectors that call stop at...', a: '76 suited', wrong: ['98 suited', '54 suited', 'JT suited'], why: 'Down to 98 suited against UTG, 76 suited against MP, 54 suited against the cutoff.' },
  { id: 'set-odds', q: 'How often does a pocket pair flop a set or better?', a: `1 time in ${SET_MINING.hitOneIn}`, wrong: ['1 time in 3', '1 time in 5', '1 time in 20'], why: `${SET_MINING.flopSetPct}% of flops: 2 in every 17.` },
  { id: 'set-even', q: 'Set mining just breaks even when one hit wins how many times the call?', a: `${SET_MINING.breakEvenMultiple} times`, wrong: ['3 times', '5 times', '15 times'], why: `The book rounds 1 hit in ${SET_MINING.hitOneIn} up to 1 in 9, so one hit has to pay for 9 calls.` },
  { id: 'set-rule', q: 'To call for a set, how much must there be to win?', a: `${SET_MINING.ruleMultiple} times the call`, wrong: ['5 times the call', '9 times the call', '50 times the call'], why: 'Call only if there is at least 15 times the call to win.' },
  { id: 'set-45', q: 'To call 3bb for a set, there must be at least how much to win?', a: '45bb', wrong: ['15bb', '27bb', '100bb'], why: '15 times 3bb.' },
  { id: 'set-eff', q: 'What is the effective stack?', a: 'The smaller of your stack and theirs', wrong: ['Your stack', 'Their stack', 'Both stacks added'], why: 'It is the most you can win from that opponent.' },
  { id: 'set-between', q: 'There is 12 times the call to win: past break-even, short of the rule. When do you still call?', a: 'Against a player who 3-bets few hands', wrong: ['Always', 'Against a player who raises a lot', 'When you are in position'], why: SET_MINING.between },
];
