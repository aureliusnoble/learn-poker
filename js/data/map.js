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

/** The chapters whose path drills make up the two bases. */
export const BASE_CHAPTERS = ['table', 'open', 'threebet', 'coldcall'];

/** Each chapter's one line from the map, shown at the top of its page. */
export const CHAPTER_LINE = {
  table: 'Under both bases: the seats, the blinds and position.',
  open: 'Base. Nobody is in the pot before you: open.',
  threebet: 'Base, with chapter 4. Someone raised before you: 3-bet the top.',
  coldcall: 'Base, with chapter 3. Someone raised before you: call the middle, fold the rest.',
  limp: 'Instead of your opening chart: one list for every seat. The raise is your open plus 1bb per limper.',
  squeeze: 'Plus: a squeeze is your 3-bet plus 3bb per caller. Instead of the calling charts: one over-calling list.',
  blinds: 'Same: a steal is your open, a blind 3-bets the hands of chapter 3. Instead of the calling charts: one list per blind.',
};
