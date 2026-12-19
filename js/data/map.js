// The map of the course: "Who is in the pot before you act?"
//
// There are two bases. Nobody is in: open (chapter 2). Someone raised: 3-bet
// the top, call the middle, fold the rest (chapters 3 and 4 together). Every
// other topic relates to a base in one of three ways, and the app uses these
// three words for it and no others:
//   same     the rule is identical to one already learned
//   plus     an earlier rule with one stated change
//   instead  a new table replaces the earlier one in this situation
// A relation is 'same' or 'plus' only where it holds hand for hand and number
// for number (test/r4-content.test.mjs computes each one from the chapters'
// data); everything else is 'instead'.
//
// A row is
//   { id, answer, under, relation, title, change, chapter, lesson? }
//   answer    which answer to the question the row belongs to:
//             'nobody' | 'limped' | 'raised' | 'reraised'
//   under     the base it hangs from: 'open' | 'raise' | null (null: a base, or
//             a topic that stands by itself)
//   relation  'base' | 'same' | 'plus' | 'instead'
//   title     the situation, in the learner's words
//   change    a few words: what the base says, or what changes from it
//   chapter   the chapter id it opens (see js/chapters.js)
//   lesson    the lesson it opens, when the row is one lesson of a chapter
// The rows are in the order to draw them. The second base is two rows, one
// for each of its chapters: 'raise' (chapter 3) and 'call' (chapter 4, marked
// under: 'raise' and relation: 'base').
export const MAP_QUESTION = 'Who is in the pot before you act?';

export const MAP_ANSWERS = [
  { id: 'nobody', title: 'Nobody' },
  { id: 'limped', title: 'Someone limped' },
  { id: 'raised', title: 'Someone raised' },
  { id: 'reraised', title: 'You raised and were re-raised' },
];

export const MAP = [
  {
    id: 'open', answer: 'nobody', under: null, relation: 'base',
    title: 'Open', change: 'Raise to 3bb or fold, by your seat\'s chart.',
    chapter: 'open',
  },
  {
    id: 'steal', answer: 'nobody', under: 'open', relation: 'same',
    title: 'Stealing the blinds', change: 'Your opening chart and size. A read on the blinds can change both.',
    chapter: 'blinds', lesson: 'bl-who',
  },
  {
    id: 'limp', answer: 'limped', under: 'open', relation: 'instead',
    title: 'Raise, limp behind or fold', change: 'One list for every seat replaces your chart. The raise grows 1bb per limper.',
    chapter: 'limp',
  },
  {
    id: 'raise', answer: 'raised', under: null, relation: 'base',
    title: '3-bet the top', change: 'The K-Q-J ladder, by who raised.',
    chapter: 'threebet',
  },
  {
    id: 'call', answer: 'raised', under: 'raise', relation: 'base',
    title: 'Call the middle, fold the rest', change: 'One chart for each raiser.',
    chapter: 'coldcall',
  },
  {
    id: 'squeeze', answer: 'raised', under: 'raise', relation: 'plus',
    title: 'And someone called: squeeze', change: 'Your 3-bet, plus 3bb for each caller.',
    chapter: 'squeeze',
  },
  {
    id: 'overcall', answer: 'raised', under: 'raise', relation: 'instead',
    title: 'And someone called: over-call', change: 'One calling list for every raiser.',
    chapter: 'squeeze', lesson: 'sq-overcall',
  },
  {
    id: 'defend', answer: 'raised', under: 'raise', relation: 'instead',
    title: 'You are in a blind', change: 'A calling list for each blind. The 3-bets stay the same.',
    chapter: 'blinds', lesson: 'bl-defend',
  },
  {
    id: 'facing', answer: 'reraised', under: null, relation: 'instead',
    title: '4-bet, call or fold', change: 'Your chart no longer decides: who re-raised does.',
    chapter: 'threebet', lesson: 'tb-facing',
  },
];

/** The line under the map once the path drills of chapters 1 to 4 are ticked. */
export const MAP_READY = 'You know enough to sit at a table. The rest sharpens it.';

/** Which table the charts show, and how they carry to any other: on the map and on the opening cheat sheet. */
export const ANY_TABLE = 'The charts are drawn for six players. At any table, count your seat from the button.';

/** The same line for the players at your table (js/players.js): which seats are left. */
export const TABLE_LINES = {
  6: ANY_TABLE,
  5: 'The charts are drawn for six players. Count your seat from the button: at five, the first to act is middle position.',
  4: 'The charts are drawn for six players. Count your seat from the button: at four, the first to act is the cutoff.',
  3: 'The charts are drawn for six players. At three, only the button and the blinds are left: use their charts, as if everyone before the button had folded.',
  2: 'The book gives no charts for two players. Heads-up the button posts the small blind: it acts first before the flop and last after it.',
};
export const tableLine = (n) => TABLE_LINES[n] || ANY_TABLE;

// Heads-up the book has no pre-flop charts: what each pre-flop chapter says instead.
const NEAREST = 'Heads-up the book gives no chart. The nearest are drawn at six players for the button against the big blind, with the small blind folded.';

/**
 * A pre-flop chapter's line at a smaller table, under its own line on its
 * page. Where a count has none, the table line above says it.
 */
export const CHAPTER_AT = {
  open: {
    3: 'At three players you open from the button (2-2-2-7) or the small blind (the cutoff\'s chart, 2-2-9-9).',
    2: 'Heads-up the book gives no chart. You have the button and post the small blind: you act first now and last after the flop. The nearest chart is the button\'s, 2-2-2-7. The small blind\'s chart is for a player who acts first after the flop.',
  },
  threebet: { 2: NEAREST },
  coldcall: {
    3: 'Only a blind can call a raise at three players. Chapter 7 has those calls.',
    2: 'Heads-up nobody else can call a raise.',
  },
  limp: {
    3: 'At three players only the button acts before the blinds: you face its limp from a blind.',
    2: 'Heads-up a limp is the button completing the small blind. The book has no rule for it.',
  },
  squeeze: {
    3: 'At three players the only squeeze is from the big blind: the button raises and the small blind calls.',
    2: 'Heads-up there can be no raise and a caller.',
  },
  blinds: { 2: NEAREST },
};

/** On Your path, a chapter with nothing at your table says why instead of how far you are. */
export const OFF_LINE = {
  3: { coldcall: 'Only a blind can call a raise at three players. Chapter 7 has those calls.' },
};

/** The base stage's words where fewer than four of its chapters are on your path. */
export const BASE_AT = {
  3: { hint: 'Learn these three first. They cover most hands you will play.', done: 'When these three are done, you know enough to sit at a table.' },
  2: { hint: 'Learn the table, then the maths and the play after the flop.', done: null },
};

/** The blinds at three players: the one spot the book gives no chart for. */
export const SB_RAISE_GAP = 'At three players the small blind can raise into your big blind. The book gives no chart for the big blind against a small-blind raise.';

/** The chapters whose path drills make up the two bases. */
export const BASE_CHAPTERS = ['table', 'open', 'threebet', 'coldcall'];

/**
 * The learning path, as the Chapters screen draws it: the book's order in two
 * stages. `lines` is each chapter's one sentence there and at the top of its
 * own page: for the base, the situation; after it, what the chapter builds on.
 */
export const PATH = [
  {
    title: 'The base',
    hint: 'Learn these four first. They cover most hands you will play.',
    chapters: ['table', 'open', 'threebet', 'coldcall'],
    done: 'You know enough to sit at a table. The rest sharpens it.',
  },
  {
    title: 'Building on the base',
    hint: 'Each chapter starts from something you know and says what changes.',
    chapters: ['limp', 'squeeze', 'blinds'],
  },
  {
    title: 'The maths',
    hint: 'Two numbers and one comparison. Everything after the flop uses them.',
    chapters: ['maths'],
  },
  {
    title: 'After the flop',
    hint: 'First what you have and what it usually does. Then when the raiser bets again.',
    chapters: ['flop', 'cbet'],
  },
];

/** Each chapter's one line, on the path and at the top of its page. */
export const CHAPTER_LINE = {
  table: 'The seats, the blinds and position. Everything else uses them.',
  open: 'Nobody is in the pot before you: raise or fold, by your seat.',
  threebet: 'Someone raised before you: re-raise your best hands.',
  coldcall: 'Someone raised before you: call the middle hands, fold the rest.',
  limp: 'Builds on opening. Someone limped: one list replaces your seat\'s chart, and the raise grows 1bb per limper.',
  squeeze: 'Builds on 3-betting and calling. Someone called the raise: your 3-bet grows 3bb per caller, and one new list says when to call.',
  blinds: 'Builds on all three. A steal is your open; a blind 3-bets the same hands as chapter 3, and calls from its own list.',
  maths: 'After the flop. He bets and your hand is not made yet: the price, your chance, and which is greater.',
  flop: 'You raised or you called. Now the flop comes: look at the board, then at your hand.',
  cbet: 'You raised before the flop. Do you bet again?',
};
