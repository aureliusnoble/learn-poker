// "Play hands": the mixed table, where the learner works out which rule
// applies. Also the game drills that cut across the chapters: finding your
// seat, sizing a raise, and quick-fire facts.
//
// Play hands owns no strategy and no list of hands. What may be dealt and in
// what order is deal.js; every hand comes from the one registry (sources.js)
// and is answered by the one answer function (advise.js), so the table always
// agrees with the chapter drills. This file is the screen: one question and
// one answer row for every hand, feedback that names the mistake and the
// lesson that teaches the hand, and the round's results by kind of hand.
import { h, fill, pick } from './dom.js';
import { shell } from './components.js';
import { SEATS_BY_COUNT, bb } from './table.js';
import { threeBetSize, fourBetSize, isoSize } from './sizing.js';
import { spotDrill, deckOf } from './spotdrill.js';
import { CHAPTERS, chapterOf, lessonDone as lessonRead, baseTicked } from './chapters.js';
import { advise, factOf, plainPlay, OPEN_CHARTS, openSpotAt } from './advise.js';
import { KINDS, seatSpotAt, factSpot, factFits, ALL_FACTS, FACT_SETS } from './sources.js';
import { lessonDone, kindsReady, chaptersReady, planRound, dealHand, oweAnother, missRates, followOf, BASE_KINDS } from './deal.js';
import { players, chapterOn, dealAt, awayTitle } from './players.js';

// Other pages take these from here, as they always have.
export { OPEN_CHARTS, openSpotAt, seatSpotAt, factSpot, ALL_FACTS };

// ---- Play hands

/** The name of the simulator, everywhere. */
export const PLAY_TITLE = 'Play hands';
export const PLAY_TEXT = 'A mixed table from what you have learned';
const HANDS = 12;

// The chapters that have hands of their own to deal, for the Focus sheet.
const FOCUS_CHAPTERS = CHAPTERS.filter((c) => KINDS.some((k) => k.chapter === c.id));
let focus = 'ALL';

const lessonOf = (id) => {
  for (const chapter of CHAPTERS) {
    const lesson = chapter.lessons.find((l) => l.id === id);
    if (lesson) return { chapter, lesson };
  }
  return null;
};

/** Where a hand is taught, as the last line of its feedback: { label, route }. */
export function sourceOf(hand, done = lessonDone) {
  const ids = (hand.source && hand.source.lessons) || [];
  const at = lessonOf(ids.find(done) || ids[0]);
  return at ? { label: `${at.chapter.title}: ${at.lesson.title}`, route: at.lesson.route } : null;
}

const DID = { fold: 'folded', check: 'checked', call: 'called', limp: 'limped', raise: 'raised', allin: 'went all-in with' };
const DOING = { check: 'Checking', call: 'Calling', limp: 'Limping' };

/**
 * The mistake in one sentence. It differs by the error: folding a hand that
 * plays, playing a hand that folds, calling where the book raises, raising
 * where it calls.
 */
export function mistakeLine(hand, picked) {
  const mine = plainPlay(picked);
  const right = hand.correct.map(plainPlay);
  const want = right[0];
  const passive = (p) => p === 'check' || p === 'call' || p === 'limp';
  if (mine === 'fold') {
    if (right.length > 1) return 'You folded a hand that is too strong to fold here.';
    if (want === 'check') return 'A check is free here. Never fold when you can check.';
    if (want === 'call') return 'You folded a hand that is good enough to call here.';
    if (want === 'limp') return 'You folded a hand that is good enough to limp behind here.';
    return 'You folded a hand that is strong enough to raise here.';
  }
  if (right.every((p) => p === 'fold')) {
    return mine === 'raise' ? 'You raised a hand that folds here.' : mine === 'allin' ? 'You went all-in with a hand that folds here.' : `You ${DID[mine]} with a hand that folds here.`;
  }
  if (passive(mine)) return `${DOING[mine]} is too passive here: the book raises this hand.`;
  if (want === 'check') return 'You raised a hand that only checks here.';
  if (want === 'limp') return 'You raised a hand that only limps behind here.';
  if (want === 'call') return 'You raised a hand that only calls here.';
  return '';
}

const sameAnswer = (a, b) => a && b && a.plays.join() === b.plays.join() && (a.sizeBb || '') === (b.sizeBb || '');

/**
 * One clause for a detail on the table that did not change the play: a read on
 * a seat that had folded, reads or stacks the rule does not turn on. The
 * answer function is asked again without the detail; only when its answer is
 * the same is the clause given.
 */
export function asideOf(hand) {
  if (hand.idle) return `The read on ${hand.idle} did not matter: ${hand.idle} had folded.`;
  if (hand.id) return null;
  const { reads, notes, stats, stacks, hero } = hand;
  const table = { players: hand.players, hero, action: hand.action, reads, notes, stats, stacks, sizeBase: hand.sizeBase };
  const now = advise(table);
  if (!now) return null;
  // A reason that turns on the stacks has already said what they did.
  if ((stacks || hero.stack) && !/\d+bb or less|stack/i.test(hand.fact || '')) {
    const { stack, ...seat } = hero;
    if (sameAnswer(now, advise({ ...table, hero: seat, stacks: undefined }))) return 'The stacks did not change the play.';
  }
  if ((reads && Object.keys(reads).length) || stats) {
    const several = Object.keys(reads || {}).length + Object.keys(stats || {}).length > 1;
    if (sameAnswer(now, advise({ ...table, reads: undefined, notes: undefined, stats: undefined }))) return several ? 'The reads did not change the play.' : 'The read did not change the play.';
  }
  return null;
}

/**
 * The feedback of one hand: the mistake made, the fact that decides it, and
 * where it is taught. It is kept to what fits under the table on a small
 * phone: the clause about a detail that did not matter joins the reason, and a
 * chapter's own side note is shown only when there is room for it.
 */
export function tell({ spot, result, said }) {
  const source = sourceOf(spot);
  const side = (room) => (said.note && said.note.length <= room ? said.note : null);
  // A wrong size is its own mistake: the size rule explains it, in its first sentence.
  if (result.sizeId && !result.sizeOk) return { why: factOf(spot.size.why) || said.why, note: null, source };
  const aside = asideOf(spot);
  // After a long reason the clause is left out: the reason must stay readable on a small phone.
  const join = (text, room = 190) => (aside && text.length <= room ? `${text} ${aside}` : text);
  if (result.ok) {
    const fact = factOf(spot.why, { room: true }) || spot.fact || said.why;
    return { why: join(fact), note: aside || fact.length > 120 ? null : side(110), source };
  }
  const fact = spot.link && spot.fact ? `${spot.fact} ${spot.link}` : spot.fact || said.why;
  const line = mistakeLine(spot, result.id);
  return { why: line ? [line, join(fact, 110)] : join(fact), chose: null, note: aside || fact.length > 90 ? null : side(90), source };
}

/** Where a kind of hand is practised on its own: the row under the weakest kind. */
function drillOf(kind) {
  const chapter = chapterOf(kind.chapter);
  const drill = chapter && chapter.drills.find((d) => d.route === kind.drill);
  if (!drill) return null;
  return { route: kind.drill, params: kind.filter ? { filter: kind.filter } : null, label: `Practise: ${drill.title}` };
}

/** The round by kind of hand, in the order the kinds are met in the book. */
export function kindResults(round) {
  const by = round.byKind || {};
  return KINDS.filter((k) => by[k.id] && by[k.id].total > 0).map((k) => ({ name: k.name, right: by[k.id].right, total: by[k.id].total, to: drillOf(k) }));
}

/** The kinds of hand the last round missed, most missed first. */
const missedKinds = (round) => {
  const by = (round && round.byKind) || {};
  return Object.keys(by).filter((id) => by[id].total > by[id].right).sort((a, b) => (by[b].total - by[b].right) - (by[a].total - by[a].right));
};

function nothingYet(root) {
  // Nothing to deal yet: say so in one sentence, and offer the next lesson.
  const next = CHAPTERS.flatMap((c) => c.lessons).find((l) => !lessonRead(l));
  const main = shell(root, { title: PLAY_TITLE, back: 'home', bar: true });
  if (players() === 2) return headsUp(main);
  fill(main,
    h('p', { class: 'lede' }, 'Play hands deals only what you have learned, and no lesson with hands is done yet.'),
    next ? h('div', { class: 'actions' }, h('a', { class: 'btn btn--primary btn--wide', href: `#${next.route}` }, `Lesson: ${next.title}`)) : null);
  return null;
}

// Heads-up the book gives no pre-flop charts (js/players.js): nothing to deal or size.
const HEADS_UP = 'The book gives no charts for two players, so there is nothing to deal heads-up. Your path keeps the table, the maths and the play after the flop.';
function headsUp(main) {
  fill(main,
    h('p', { class: 'lede' }, HEADS_UP),
    h('div', { class: 'actions' }, h('a', { class: 'btn btn--primary btn--wide', href: '#chapters' }, 'Your path')));
  return null;
}

/**
 * Play hands: every kind of hand the finished lessons teach, mixed, at one
 * table. Nothing on screen says which kind a hand is. `params.filter` (from
 * the address) is the chapter in focus.
 */
export function simulator(root, params = {}) {
  const ready = chaptersReady();
  if (!ready.length) return nothingYet(root);
  const can = (id) => id === 'ALL' || ready.some((c) => c.id === id);
  focus = params.filter && can(params.filter) ? params.filter : 'ALL';
  const ids = () => kindsReady(lessonDone, can(focus) ? focus : 'ALL').map((k) => k.id);
  return spotDrill(root, {
    title: PLAY_TITLE,
    // Its own history only: a chapter's ticks are moved by the chapter's drills.
    log: (spot) => ['sim/all', `sim/${spot.kind}`],
    steps: () => [],
    back: 'home',
    topic: 'open',
    bucket: 'hands',
    total: HANDS,
    depth: true,
    // Each hand is played out from the deal to your decision, so you see how it got there.
    playout: true,
    // No second tries: a miss is followed by another hand of its kind.
    retry: false,
    // A hand met here first does not use up the day's new items.
    fresh: false,
    filter: {
      label: 'Focus',
      hint: 'Focusing on one chapter tells you the kind of hand.',
      options: [
        { value: 'ALL', label: 'Everything you have learned', chip: 'Focus' },
        ...FOCUS_CHAPTERS.map((c) => ({ value: c.id, label: c.title, disabled: !can(c.id), note: chapterOn(c.id) ? undefined : awayTitle() })),
      ],
      get: () => focus,
      set: (v) => { focus = can(v) ? v : 'ALL'; },
    },
    seed: (round, last) => {
      const kinds = ids();
      // Until the base drills are ticked, at least half the round is the two bases.
      round.base = baseTicked() ? [] : BASE_KINDS;
      round.plan = planRound(round.total, kinds, { rates: missRates(kinds), first: missedKinds(last), base: round.base });
      round.seen = [];
      round.seats = {};
      round.byKind = {};
    },
    next: (round) => dealHand(round, ids()),
    follow: (spot, result, round) => {
      const next = followOf(spot);
      if (next) round.chain = true;
      return next;
    },
    onAnswer: (spot, result, round) => {
      // A hand that goes on is counted once, when it ends.
      if (round.chain) { round.chain = false; return; }
      const by = round.byKind || (round.byKind = {});
      const row = by[spot.kind] || (by[spot.kind] = { right: 0, total: 0 });
      row.total += 1;
      if (result.ok) row.right += 1;
      else if (!spot.chained) oweAnother(round, spot);
    },
    tell,
    summary: (round) => ({ kinds: kindResults(round) }),
  });
}

// ---- Find your seat

let seatPlayers = 0; // 0 means any table size
// The players at your table when the size above was last set: it opens on your table (js/players.js).
let seatFor = 6;

function seatSpot() {
  const n = seatPlayers || pick([6, 5, 4]);
  return seatSpotAt(n, pick(SEATS_BY_COUNT[n]));
}

export function seatDrill(root) {
  if (seatFor !== players()) {
    seatFor = players();
    seatPlayers = seatFor < 6 ? seatFor : 0;
  }
  return spotDrill(root, {
    title: 'Find your seat',
    log: 'table/seats',
    back: 'ch-table',
    topic: 'table',
    bucket: 'seats',
    total: 12,
    filter: {
      label: 'Players at the table',
      options: [{ value: 0, label: 'Any' }, ...[6, 5, 4, 3, 2].filter((c) => c >= 4 || c === seatFor).map((c) => ({ value: c, label: String(c) }))],
      get: () => seatPlayers,
      set: (v) => { seatPlayers = v; },
    },
    next: seatSpot,
  });
}

// ---- Size the raise

function asSizeSpot(spot, size, title, question) {
  return {
    ...spot,
    key: size.key,
    title,
    question,
    options: size.options,
    correct: [size.correct],
    leaks: Object.fromEntries(size.options.filter((o) => o.id !== size.correct).map((o) => [o.id, 'size'])),
    why: size.why,
    rule: size.rule,
    explain: size.explain,
    quick: true,
  };
}

const SIZE_KINDS = ['3bet', '3bet', '3bet', '4bet', '4bet', 'iso', 'iso', 'iso'];

function sizeSpot(kinds) {
  if (players() < 6) return sizeSpotAt(kinds, players());
  const kind = pick(kinds);
  if (kind === 'iso') {
    // Over limpers: in position from the button, out of position from the blinds.
    const players = pick([6, 6, 5]);
    const early = SEATS_BY_COUNT[players].filter((s) => !['BTN', 'SB', 'BB'].includes(s));
    const limpers = early.slice(0, pick([1, 2, 3]));
    const spot = { players, hero: { seat: pick(['BTN', 'SB', 'BB']), hand: pick(['AA', 'KK', 'AKs']) }, action: limpers.map((s) => [s, 'limp']) };
    return asSizeSpot(spot, isoSize(spot), `A raise over ${limpers.length === 1 ? 'a limper' : `${limpers.length} limpers`}`, 'You are raising the limpers. How big?');
  }
  const inPosition = Math.random() < 0.5;
  if (kind === '3bet') {
    // In position from the button, out of position from the blinds.
    const opener = inPosition ? pick(['MP', 'CO']) : pick(['CO', 'BTN']);
    const open = pick([2, 2.5, 3, 3, 4]);
    const spot = { players: opener === 'MP' ? pick([6, 5]) : pick([6, 5, 4]), hero: { seat: inPosition ? 'BTN' : pick(['SB', 'BB']), hand: pick(['AA', 'KK', 'AKs']) }, action: [[opener, 'raise', open]] };
    const size = threeBetSize(spot);
    return asSizeSpot(spot, { ...size, key: `${size.key}:${open}` }, `3-bet over a ${bb(open)} raise`, 'You are 3-betting. How big?');
  }
  // In position when the blinds 3-bet your button open, out of position when the button 3-bets you.
  // Their 3-bets follow the same rule as yours: bigger from the button, smaller from the blinds.
  const hero = inPosition ? 'BTN' : pick(['MP', 'CO']);
  const threeBet = inPosition ? pick([9, 10]) : pick([10.5, 11]);
  const spot = { players: hero === 'MP' ? pick([6, 5]) : pick([6, 5, 4]), hero: { seat: hero, hand: pick(['AA', 'KK']) }, action: [[hero, 'raise', 3], [inPosition ? pick(['SB', 'BB']) : 'BTN', 'raise', threeBet]] };
  return asSizeSpot(spot, fourBetSize(spot), `4-bet over a ${bb(threeBet)} 3-bet`, 'You are 4-betting. How big?');
}

/**
 * The same three sizes at a smaller table: only its seats. With nobody before
 * the button (three players) the limper is the button and you are in a blind,
 * you 3-bet the button from a blind, and you 4-bet from the button.
 */
function sizeSpotAt(kinds, n) {
  const seats = SEATS_BY_COUNT[n];
  const early = seats.filter((s) => !['BTN', 'SB', 'BB'].includes(s));
  const kind = pick(kinds);
  if (kind === 'iso') {
    const limpers = early.length ? early.slice(0, pick([1, 2, 3])) : ['BTN'];
    const spot = { players: n, hero: { seat: pick(early.length ? ['BTN', 'SB', 'BB'] : ['SB', 'BB']), hand: pick(['AA', 'KK', 'AKs']) }, action: limpers.map((s) => [s, 'limp']) };
    return asSizeSpot(spot, isoSize(spot), `A raise over ${limpers.length === 1 ? 'a limper' : `${limpers.length} limpers`}`, 'You are raising the limpers. How big?');
  }
  const inPosition = early.length ? Math.random() < 0.5 : kind === '4bet';
  if (kind === '3bet') {
    const opener = inPosition ? pick(early.filter((s) => s === 'MP' || s === 'CO')) : pick(['CO', 'BTN'].filter((s) => seats.includes(s)));
    const open = pick([2, 2.5, 3, 3, 4]);
    const spot = { players: n, hero: { seat: inPosition ? 'BTN' : pick(['SB', 'BB']), hand: pick(['AA', 'KK', 'AKs']) }, action: [[opener, 'raise', open]] };
    const size = threeBetSize(spot);
    return asSizeSpot(spot, { ...size, key: `${size.key}:${open}` }, `3-bet over a ${bb(open)} raise`, 'You are 3-betting. How big?');
  }
  const hero = inPosition ? 'BTN' : pick(early.filter((s) => s === 'MP' || s === 'CO'));
  const threeBet = inPosition ? pick([9, 10]) : pick([10.5, 11]);
  const spot = { players: n, hero: { seat: hero, hand: pick(['AA', 'KK']) }, action: [[hero, 'raise', 3], [inPosition ? pick(['SB', 'BB']) : 'BTN', 'raise', threeBet]] };
  return asSizeSpot(spot, fourBetSize(spot), `4-bet over a ${bb(threeBet)} 3-bet`, 'You are 4-betting. How big?');
}

/** `kinds` narrows the drill to one chapter's raises; `log` keeps that chapter's score. */
export const sizeDrill = ({ kinds = SIZE_KINDS, back = 'chapters', log = null } = {}) => (root) => (players() === 2
  ? headsUp(shell(root, { title: 'Size the raise', back }))
  : spotDrill(root, {
  title: 'Size the raise',
  log: () => (log ? [log, 'table/sizes'] : ['table/sizes']),
  steps: log ? null : () => [],
  back,
  topic: 'table',
  bucket: 'sizes',
  total: 12,
  next: () => sizeSpot(kinds),
}));

// ---- Quick facts

let factSet = 'ALL';

/** `set` fixes the drill to one chapter's facts and sends "back" to that chapter. */
export const factsDrill = ({ set = null, back = 'chapters' } = {}) => (root) => {
  const chosen = () => set || factSet;
  // At your table, only facts about its seats and its chapters (js/players.js); a chapter's own set off your path, as at six.
  const count = () => (set ? dealAt(set).n : players());
  const every = () => (chosen() === 'ALL' ? ALL_FACTS : ALL_FACTS.filter((f) => f.topic === chosen()));
  const pool = () => (count() >= 6 ? every() : every().filter((f) => factFits(f, count())).length ? every().filter((f) => factFits(f, count())) : every());
  return spotDrill(root, {
    title: 'Quick facts',
    log: (spot) => [`${spot.topic}/facts`, 'table/facts'],
    steps: set ? null : () => [],
    back,
    topic: 'open',
    bucket: 'facts',
    total: () => Math.min(12, pool().length),
    filter: set ? null : {
      label: 'Subject',
      options: FACT_SETS.filter(({ value }) => value === 'ALL' || value === factSet || chapterOn(value)).map(({ value, label }) => ({ value, label })),
      get: () => factSet,
      set: (v) => { factSet = v; },
    },
    next: (round) => factSpot(deckOf(pool(), 'open', 'facts')(round)),
  });
};
