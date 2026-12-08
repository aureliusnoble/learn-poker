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
//
// After the flop the first read is "Who raised last before the flop?"
// (post-flop basics, chapter 9). Each row's `flop` lists the plays it teaches,
// each with the role it leads to: [play, 'aggressor' | 'caller' | 'nobody'].
// Lesson f-role draws its rows from these; nothing else draws them.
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
    chapter: 'open', flop: [['Open', 'aggressor']],
  },
  {
    id: 'steal', answer: 'nobody', under: 'open', relation: 'same',
    title: 'Stealing the blinds', change: 'Your opening chart and size. A read on the blinds can change both.',
    chapter: 'blinds', lesson: 'bl-who', flop: [['Steal', 'aggressor']],
  },
  {
    id: 'limp', answer: 'limped', under: 'open', relation: 'instead',
    title: 'Raise, limp behind or fold', change: 'One list for every seat replaces your chart. The raise grows 1bb per limper.',
    chapter: 'limp', flop: [['Raise the limpers', 'aggressor'], ['Limp behind', 'nobody'], ['Check in the big blind', 'nobody']],
  },
  {
    id: 'raise', answer: 'raised', under: null, relation: 'base',
    title: '3-bet the top', change: 'The K-Q-J ladder, by who raised.',
    chapter: 'threebet', flop: [['3-bet', 'aggressor']],
  },
  {
    id: 'call', answer: 'raised', under: 'raise', relation: 'base',
    title: 'Call the middle, fold the rest', change: 'One chart for each raiser.',
    chapter: 'coldcall', flop: [['Cold call', 'caller']],
  },
  {
    id: 'squeeze', answer: 'raised', under: 'raise', relation: 'plus',
    title: 'And someone called: squeeze', change: 'Your 3-bet, plus 3bb for each caller.',
    chapter: 'squeeze', flop: [['Squeeze', 'aggressor']],
  },
  {
    id: 'overcall', answer: 'raised', under: 'raise', relation: 'instead',
    title: 'And someone called: over-call', change: 'One calling list for every raiser.',
    chapter: 'squeeze', lesson: 'sq-overcall', flop: [['Over-call', 'caller']],
  },
  {
    id: 'defend', answer: 'raised', under: 'raise', relation: 'instead',
    title: 'You are in a blind', change: 'A calling list for each blind. The 3-bets stay the same.',
    chapter: 'blinds', lesson: 'bl-defend', flop: [['3-bet', 'aggressor'], ['Call in a blind', 'caller']],
  },
  {
    id: 'facing', answer: 'reraised', under: null, relation: 'instead',
    title: '4-bet, call or fold', change: 'Your chart no longer decides: who re-raised does.',
    chapter: 'threebet', lesson: 'tb-facing', flop: [['4-bet', 'aggressor'], ['Call a 3-bet', 'caller'], ['Call a 4-bet', 'caller']],
  },
];

/** What each role is called, for the rows built from `flop`. */
export const FLOP_ROLES = {
  aggressor: 'You are the aggressor',
  caller: 'You are a caller',
  nobody: 'Nobody raised',
};

/** The line under the map once the path drills of chapters 1 to 4 are ticked. */
export const MAP_READY = 'You know enough to sit at a table. The rest sharpens it.';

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
    hint: 'What to read on every flop. The book\'s later chapters decide with it.',
    chapters: ['flop'],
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
  flop: 'Your play before the flop made you the aggressor or a caller. Now read the board and your hand.',
};
