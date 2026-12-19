// How many players sit at the learner's table: one setting, 2 to 6, kept on
// this device. Six is the book's table and the default.
//
// The setting changes what you are asked, never what you are taught: seat
// names stay the book's at every count, so one name is always one chart. A
// smaller table is the six-player table with its earliest seats empty. Drills
// and today's practice deal only seats that sit at your table; steps whose
// situation cannot happen there leave your path (js/chapters.js).
//
// This module imports nothing, so any other may read it.

export const PLAYERS_KEY = 'learn-poker:players';
export const COUNTS = [2, 3, 4, 5, 6];

/** The seats at each count, from the first to act. Heads-up the button posts the small blind. */
export const SEATS_AT = {
  6: ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'],
  5: ['MP', 'CO', 'BTN', 'SB', 'BB'],
  4: ['CO', 'BTN', 'SB', 'BB'],
  3: ['BTN', 'SB', 'BB'],
  2: ['BTN', 'BB'],
};

/** The count the learner chose, or null when none is kept (or storage cannot be read). */
export function chosenPlayers() {
  try {
    const n = Number(localStorage.getItem(PLAYERS_KEY));
    return COUNTS.includes(n) ? n : null;
  } catch {
    return null;
  }
}

/** Players at the learner's table: the count chosen, else six. */
export const players = () => chosenPlayers() || 6;

/**
 * Keeps a new count. A drill round saved part-way was dealt for the old table,
 * so the saved rounds go; nothing else is touched.
 */
export function setPlayers(n) {
  if (!COUNTS.includes(n)) return;
  try { localStorage.setItem(PLAYERS_KEY, String(n)); } catch { /* not kept: six stays */ }
  try {
    const old = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith('lp.round.')) old.push(key);
    }
    for (const key of old) sessionStorage.removeItem(key);
  } catch { /* nothing saved */ }
}

/** Whether a seat sits at a table of n. */
export const seatAt = (seat, n = players()) => (SEATS_AT[n] || SEATS_AT[6]).includes(seat);

// The pre-flop chapters need a seat before the button to have anything to
// teach at your table: none at two players, and only blinds can call a raise
// at three. A chapter not listed is on at every count.
const CHAPTER_FROM = { open: 3, threebet: 3, coldcall: 4, limp: 3, squeeze: 3, blinds: 3 };

/** Whether a chapter has a path at a table of n. */
export const chapterOn = (id, n = players()) => n >= (CHAPTER_FROM[id] || 2);

/** Every seat a written spot names: the hero, those who act, and those with a read, a note, a stack or a stat. */
export function spotSeats(spot) {
  if (!spot || !spot.hero || !spot.hero.seat) return [];
  const out = new Set([spot.hero.seat]);
  for (const a of spot.action || []) out.add(a[0]);
  for (const k of ['reads', 'notes', 'stacks', 'stats']) for (const seat of Object.keys(spot[k] || {})) out.add(seat);
  return [...out];
}

/** Whether a written spot can be dealt at a table of n: every seat it names sits there. */
export const spotFits = (spot, n = players()) => n >= 6 || spotSeats(spot).every((seat) => seatAt(seat, n));

/** A written spot as dealt at a table of n: the same hand, at your table. At six it is as written. */
export const spotAtTable = (spot, n = players()) => (n >= 6 || !spot || !spot.hero ? spot : { ...spot, players: n });

/**
 * The table a chapter's drill deals at, and the seats it may deal from those
 * asked for: your table when the chapter is on there and one of the seats sits
 * there, else six with all of them (a drill opened on an empty seat plays as at
 * six). At six the seats come back as they were given.
 */
export function dealAt(chapterId, seats = null) {
  const n = players();
  if (n >= 6 || !chapterOn(chapterId, n)) return { n: 6, seats };
  if (!seats) return { n, seats };
  const here = seats.filter((seat) => seatAt(seat, n));
  return here.length ? { n, seats: here } : { n: 6, seats };
}

/**
 * A drill's filter options at your table: a seat that is empty there is left
 * out, unless the drill is open on it. Where the drill deals as at six, all stay.
 */
export function optionsAt(chapterId, options, current = null) {
  const { n } = dealAt(chapterId);
  if (n >= 6) return options;
  return options.filter((o) => o.value === current || !SEATS_AT[6].includes(o.value) || seatAt(o.value, n));
}

/**
 * A chapter's written hands as its drills deal them at your table: those whose
 * seats all sit there, each at your table. Where the chapter deals as at six
 * (or none would be left), all of them as written.
 */
export function deckAt(chapterId, spots) {
  const { n } = dealAt(chapterId);
  if (n >= 6) return spots;
  const here = spots.filter((s) => !s.hero || spotFits(s, n)).map((s) => spotAtTable(s, n));
  return here.length ? here : spots;
}

const SEAT = '(?:UTG|MP|CO|BTN|SB|BB)';
const LEADING = new RegExp(`^(${SEAT}(?:(?: or |, )${SEAT})*)(.*)$`, 's');

/**
 * A label that starts with seats ("CO or BTN raises", "CO, BTN"), at a table of
 * n: only the seats that sit there, joined as written. Null when none sit
 * there. A label that starts with no seat comes back as it is.
 */
export function labelAt(label, n = players()) {
  const m = n >= 6 ? null : String(label).match(LEADING);
  if (!m) return label;
  const seats = m[1].split(/ or |, /);
  const here = seats.filter((seat) => seatAt(seat, n));
  if (!here.length) return null;
  return here.length === seats.length ? label : `${here.join(m[1].includes(' or ') ? ' or ' : ', ')}${m[2]}`;
}

/** A cheat sheet's rows ([label, value]) at a table of n: rows for raisers not there go. */
export const rowsAt = (rows, n = players()) => rows
  .map((row) => (Array.isArray(row) ? [labelAt(row[0], n), ...row.slice(1)] : row))
  .filter((row) => !Array.isArray(row) || row[0] !== null);

/** The heading for steps that cannot happen at your table. */
export const awayTitle = (n = players()) => `Not at a table of ${n}`;

/** The chip in the header, and its sheet: one sentence for what changes at each count. */
export const SHEET_LINES = {
  6: 'Six players: the book\'s table. Every seat is on your path.',
  5: 'Five players: nobody sits under the gun, so middle position acts first. Under-the-gun drills leave your path. The lessons and charts stay the same. Nothing you have done is lost.',
  4: 'Four players: the cutoff, the button and the two blinds. Under the gun and middle position are empty, so their drills leave your path. The lessons and charts stay the same. Nothing you have done is lost.',
  3: 'Three players: the button and the two blinds. You use the six-player charts for those seats. Calling a raise leaves your path: only a blind can call.',
  2: 'Two players: the book gives no charts for heads-up. Your path keeps the table, the maths and the play after the flop.',
};
