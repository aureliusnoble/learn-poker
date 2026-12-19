// The advisor for a full game, before the flop: what the lessons say about
// each move the hero makes, worked out from the game's own events. No page is
// drawn here and nothing is stored: the table page, the hand review and the
// game summary all ask these functions, and so do the tests.
//
// THE ONE SOURCE. The advisor owns no strategy. It turns the table into the
// `spot` the lessons' drills use (table.js) and asks the one answer function,
// advise() (js/advise.js). Whatever a chapter's drill accepts, the advisor
// accepts; where advise() has no answer, neither has the advisor.
//
//   decisionsOf(events)     every move the hero made before the flop in one hand,
//                           each with its spot, the book's advice and a verdict
//   currentDecision(events) the last of them, while it is still the hero's latest move
//   pendingSpot(events)     the spot the hero is looking at now (for the tests and the bet control)
//   translate(state)        THE TRANSLATOR: a table before a hero move -> { spot, none, note, situation }
//   judge(advice, move)     THE JUDGE: the advice and the move made -> a verdict
//   gameCounts(records)     a whole game: [by the book, mistakes, either, no rule, guides] and the mistakes
//
// FIVE VERDICTS (verdict.verdict):
//   'correct'   the move is the one play the book accepts (and, for a raise, its size)
//   'mistake'   the book decides this table and the move is not a play it accepts
//               (kind 'play'), or the play is accepted and the raise is the wrong
//               size (kind 'size': its reason is the size rule)
//   'either'    the book accepts two plays here and the move is one of them
//   'guide'     the lessons say something, but not a firm rule for this move. Never
//               marked right or wrong, never counted, never recorded. `guide.kind`:
//                 'table'    under SHORT_NOTE_BB to win or lose: the chart still
//                            has a play, made for 100bb stacks
//                 'read'     the move is not the play with no read, and is the
//                            lessons' play with a read the game cannot show (`guide.when`)
//                 'reraise'  facing a 3-bet or a 4-bet with a hand the lessons give
//                            no hard rule for: it depends on who re-raised
//   'none'      no rule yet: advise() has no answer, or the table is one the
//               lessons' drills never deal (see WHAT IS JUDGED)
//
// NO READ. The game shows the hero no read on anyone, so every table is
// judged as the lessons judge it with none. Where the lessons leave a squeeze
// open "only when the raiser opens many hands and the caller calls a lot",
// the play with no read is the other one. A move the lessons make only with a
// read is found by asking advise() the same table with that read (READS
// below): if it is the play there, the verdict is a guide, not a mistake.
//
// WHAT IS JUDGED. Only tables of the shapes the lessons' own drills deal:
//   unopened      everyone before the hero folded (the hero is not the big blind)
//   limped        one or more limpers from seats that are not the blinds, no raise
//   raised        one raise of at most MAX_OPEN_BB, nobody else in
//   squeeze       one such raise and one or more callers
//   facing 3-bet  the hero opened, one player re-raised, nobody else is in:
//                 KK+ 4-bets, whoever 3-bet (the lesson's "Always"); any other
//                 hand is a guide
//   facing 4-bet  one player opened, the hero 3-bet, the opener raised again: a guide
// and in each the hero's move is the first the hero makes (or, facing a 3-bet
// or 4-bet, the first since the hero's raise). Everything else is 'none', with
// the reason in `none`:
//   'allin'   somebody is all-in already: the charts do not price an all-in
//   'short'   the most the hero can win or lose is under SHORT_NO_RULE_BB
//   'two'     two players: every seat's rule in the lessons rests on position at a fuller table
//   'sblimp'  the small blind completed: the lessons' limpers are the seats before the blinds
//   'limpraise' a limper, then a raise      'bigraise' a raise above MAX_OPEN_BB
//   '3betpot' two raises before the hero has acted
//   'again'   the hero has already called or raised in this hand, in a way the lessons do not follow
//   'book'    the shape is one of those above and advise() still has no answer
//
// TABLE SIZE AND STACKS. Seats are counted from the button, as the lessons
// teach, so three to six players use the charts as they are. Three players sit
// as the last three seats of a four-handed table (button and blinds): the
// six-player table folded to the button, judged as firmly as any other (owner's
// decision). The one spot with no chart there, the big blind against a
// small-blind raise, is 'book': no rule yet. Stacks
// are passed on in big blinds, as they stood before the blinds went in,
// whenever a stack is not 100bb: the lessons' own rules for stacks (set
// mining, a short limper) then decide. A calling hand the lessons leave open
// under 100bb is judged by its chart from 50bb. What the hero can win or lose
// is the hero's stack against the biggest stack still in, and against the
// raiser's when somebody has raised (the lessons' "effective stack").
//
// A RAISE'S SIZE. The book's size is the one the chapter's size question
// marks right (3bb to open; 3bb plus 1bb a limper, plus 1bb out of position;
// 3 or 3.5 times a raise, plus 3bb a caller; a 4-bet is the range the lesson
// gives, worked from the 3-bet at this table). The bet control moves in half
// big blinds, so every one of them can be made, and the hero's raise is that
// size when it is within a quarter of a big blind of it (or half a chip, where
// half a big blind is not a whole chip). When the hero's stack is smaller than
// the book's size, or the book's size would leave under 2bb behind, all-in is the size.
import { HERO, replay } from './hand.js';
import { advise, asHand, plainPlay, factOf } from '../advise.js';
import { readSpot, SEATS_BY_COUNT } from '../table.js';
import { FOUR_BET } from '../data/threebet.js';
import { SMALL_STEAL } from '../data/blinds.js';
import { MIN_RAISE } from '../data/squeeze.js';
import { OPEN_SIZE_BB } from '../ranges.js';
import { threeBetSize, fourBetSize, isoSize } from '../sizing.js';
import { READS as RAISER_READS, FACING_SPOTS } from '../threebet/model.js';

/** Under this many big blinds to win or lose, the charts cannot speak: no rule yet. */
export const SHORT_NO_RULE_BB = 20;
/** Under this many, the chart's play is a guide: the charts assume 100bb. */
export const SHORT_NOTE_BB = 50;
/** A first raise bigger than this is not one the charts were made for: no rule yet. */
export const MAX_OPEN_BB = 5;
/** The stack the charts assume. A table where every stack is this passes no stacks on. */
export const FULL_STACK_BB = 100;

const RANKS = '23456789TJQKA';
const round1 = (x) => Math.round(x * 10) / 10;
const round2 = (x) => Math.round(x * 100) / 100;

/** Two cards as the charts name them: ['Kc', 'Th'] -> 'KTo', ['7d', '7s'] -> '77'. */
export function handCode(cards) {
  const [a, b] = [...cards].sort((x, y) => RANKS.indexOf(y[0]) - RANKS.indexOf(x[0]));
  if (a[0] === b[0]) return a[0] + b[0];
  return a[0] + b[0] + (a[1] === b[1] ? 's' : 'o');
}

/**
 * The seat names of a hand's players, who are listed in the order of the
 * blinds (small blind, big blind, ..., button; heads-up: big blind, then the
 * small blind, who has the button): { players, names }. `players` is the table
 * size the spot is given: three players sit at a four-handed table. (Two are
 * named too, but the lessons have no rule for them: see 'two'.)
 */
export function seatNames(n) {
  if (n === 2) return { players: 4, names: ['BB', 'SB'] };
  if (n === 3) return { players: 4, names: ['SB', 'BB', 'BTN'] };
  const order = SEATS_BY_COUNT[n];
  return { players: n, names: ['SB', 'BB', ...order.slice(0, n - 2)] };
}

// ---- The translator

/**
 * A table before one move of the hero's, as a spot for advise().
 *   state: { n, bb, hand, hero, seats: { id: seat }, stacks: { id: chips }, acts, allIn }
 *     acts   what each player has done since the blinds, in order:
 *            [{ id, kind: 'fold' | 'check' | 'call' | 'raise', to }] (`to` in chips)
 *     allIn  true when anyone is all-in already (a blind included)
 *   extra: { reads, notes, stats } for a caller that knows something about the
 *     players. The game shows the hero no read, so the game passes none; the
 *     tests pass a drill's own reads to check the translation against it.
 * Returns { spot, none, note, situation, effective }: `spot` is null when
 * `none` says why the lessons do not cover the table.
 */
export function translate(state, extra = {}) {
  const { n, bb, acts } = state;
  const seat = (id) => state.seats[id];
  const hero = seat(HERO);
  const { players } = seatNames(n);
  const inBb = (chips) => chips / bb;
  const folded = new Set(acts.filter((a) => a.kind === 'fold').map((a) => a.id));
  const others = Object.keys(state.seats).filter((id) => id !== HERO && !folded.has(id));
  const raises = acts.filter((a) => a.kind === 'raise');
  // The most the hero can win or lose: the hero's stack, or the biggest stack still against it.
  // Against a raise it is the raiser's stack that can be won: the lessons' effective stack.
  const raiser = [...raises].reverse().find((a) => a.id !== HERO);
  const effective = round1(Math.min(inBb(state.stacks[HERO]), Math.max(0, ...others.map((id) => inBb(state.stacks[id]))), raiser ? inBb(state.stacks[raiser.id]) : Infinity));
  // Only short stacks make the chart a guide; three players are judged like four to six.
  const note = effective < SHORT_NOTE_BB ? { short: effective } : null;
  const no = (none, situation) => ({ spot: null, none, note: null, situation, effective });

  const calls = acts.filter((a) => a.kind === 'call');
  const mine = acts.filter((a) => a.id === HERO);
  const at = (a) => acts.indexOf(a);
  let situation;
  if (!mine.length) {
    if (!raises.length) situation = calls.length ? 'limped' : 'unopened';
    else if (raises.length === 1) situation = calls.some((c) => at(c) < at(raises[0])) ? 'limp, then a raise' : calls.length ? 'raise and callers' : 'raised';
    else situation = 'two raises in front';
  } else if (mine.length === 1 && mine[0].kind === 'raise' && raises[0] === mine[0] && raises.length === 2 && !calls.length) situation = 'facing a 3-bet';
  else if (mine.length === 1 && mine[0].kind === 'raise' && raises[1] === mine[0] && raises.length === 3 && raises[2].id === raises[0].id && !calls.length) situation = 'facing a 4-bet';
  else situation = 'acted before';

  if (n === 2) return no('two', situation);
  if (state.allIn) return no('allin', situation);
  if (effective < SHORT_NO_RULE_BB) return no('short', situation);
  if (situation === 'limp, then a raise') return no('limpraise', situation);
  if (situation === 'two raises in front') return no('3betpot', situation);
  if (situation === 'acted before') return no('again', situation);
  if (situation === 'limped' && calls.some((c) => seat(c.id) === 'SB')) return no('sblimp', 'limped, the small blind completes');
  if ((situation === 'raised' || situation === 'raise and callers') && inBb(raises[0].to) > MAX_OPEN_BB) return no('bigraise', situation);

  const action = [];
  let level = 1;
  for (const a of acts) {
    if (a.kind === 'raise') { level += 1; action.push([seat(a.id), 'raise', round2(inBb(a.to))]); }
    else if (a.kind === 'call') action.push([seat(a.id), level === 1 ? 'limp' : 'call']);
  }
  const spot = { players, hero: { seat: hero, hand: state.hand }, action };
  // Stacks as the lessons give them: only when a stack is not the 100bb the charts assume.
  const stackOf = (id) => round1(inBb(state.stacks[id]));
  if (Object.keys(state.seats).some((id) => stackOf(id) !== FULL_STACK_BB)) {
    spot.hero.stack = stackOf(HERO);
    spot.stacks = Object.fromEntries(Object.keys(state.seats).filter((id) => id !== HERO).map((id) => [seat(id), stackOf(id)]));
  }
  // A squeeze over a min-raise is sized from a normal raise (the squeeze chapter's rule).
  if (situation === 'raise and callers' && inBb(raises[0].to) <= MIN_RAISE.size) spot.sizeBase = MIN_RAISE.sizeAs;
  for (const key of ['reads', 'notes', 'stats']) if (extra[key]) spot[key] = extra[key];
  return { spot, none: null, note, situation, effective };
}

// ---- The judge

// A size is the book's within a quarter of a big blind: the bet control moves in
// halves, so that is the one position on it. Where half a big blind is not a whole
// chip the control rounds it, and half a chip either way counts.
const near = (bb) => Math.max(0.25 - 1e-9, bb ? 0.5 / bb + 1e-9 : 0);
/** With less than this left behind after the book's size, all-in is that size. */
export const ALL_IN_WITHIN_BB = 2;

/**
 * The book's size for the raise in `advice`, in big blinds: { lo, hi, text }.
 * One size for every raise but a 4-bet (and a small steal), which the lessons
 * give as a range. Null when the advice has no raise to size.
 */
export function bookSize(advice, spot) {
  const size = advice && advice.size;
  if (!size) return null;
  const right = size.options.find((o) => o.id === size.correct);
  const one = parseFloat(right.label);
  if (size.key.startsWith('4bet:')) {
    const [lo, hi] = size.key.endsWith(':ip') ? FOUR_BET.sizeInPosition : FOUR_BET.sizeOutOfPosition;
    const high = readSpot(spot).high;
    // `one` is the whole number the lesson rounds the top of its range to
    return { lo: lo * high, hi: Math.max(hi * high, one), text: right.label };
  }
  if (size.key === 'steal:small') return { lo: SMALL_STEAL[0], hi: SMALL_STEAL[SMALL_STEAL.length - 1], text: right.label };
  return { lo: one, hi: one, text: right.label };
}

/**
 * Whether a raise to `to` big blinds is the book's size, for a hero who can
 * raise to `max` at most, at a table whose big blind is `bb` chips.
 */
export function sizeIsBook(to, book, max = Infinity, bb = 0) {
  const allIn = to >= max - 1e-9;
  if (book.lo > max) return allIn;
  if (allIn && max - book.hi < ALL_IN_WITHIN_BB) return true;
  return to >= book.lo - near(bb) && to <= book.hi + near(bb);
}

/**
 * The verdict on one move. `advice` is advise(spot), or null; `move` is
 *   { type: 'fold' | 'check' | 'call' | 'raise', to, max, bb }
 * with `to` (a raise's total) and `max` (the most the hero could raise to) in
 * big blinds, and `bb` the big blind in chips. Returns
 *   { verdict: 'correct' | 'mistake' | 'either' | 'none', kind: 'play' | 'size' | null,
 *     play, picked, size, sizeOk }
 * `play` is the move in the plain words advise() uses ('fold', 'check', 'call',
 * 'limp', 'raise', 'allin'); `picked` the same move under the chapter's own
 * name for it, as the simulator's answer row has it; `size` the book's size.
 * (A guide is decided by what the table is, not by the move: see decide().)
 */
export function judge(advice, spot, move) {
  if (!advice) return { verdict: 'none', kind: null, play: null, picked: null, size: null, sizeOk: null };
  const level = readSpot(spot).level;
  const raised = move.type === 'raise' || move.type === 'bet';
  let play = raised ? 'raise' : move.type === 'call' ? (level === 1 ? 'limp' : 'call') : move.type;
  // Only where the book itself names all-in as a play is an all-in a play of its own.
  if (raised && advice.plays.includes('allin') && move.to >= move.max - 1e-9) play = 'allin';
  const row = asHand(spot, advice).options;
  const picked = row.find((id) => typeof id === 'string' && plainPlay(id) === play) || play;
  const accepted = advice.plays.includes(play);
  if (!accepted) return { verdict: 'mistake', kind: 'play', play, picked, size: null, sizeOk: null };
  const size = play === 'raise' && advice.size && plainPlay(advice.size.when) === 'raise' ? bookSize(advice, spot) : null;
  if (size && !sizeIsBook(move.to, size, move.max, move.bb)) return { verdict: 'mistake', kind: 'size', play, picked, size, sizeOk: false };
  return { verdict: advice.plays.length > 1 ? 'either' : 'correct', kind: null, play, picked, size, sizeOk: size ? true : null };
}

/**
 * The lessons' size for a raise at this table, whatever the hand, in big
 * blinds: 3bb to open, the limpers sum, the 3-bet or squeeze, the 4-bet. Null
 * where the lessons size no raise. The bet control offers it as its usual size.
 */
export function usualSize(spot) {
  const info = readSpot(spot);
  if (info.level === 1 && !info.limpers.length) return OPEN_SIZE_BB;
  const size = info.level === 1 ? isoSize(spot) : info.level === 2 ? threeBetSize(spot) : info.level === 3 ? fourBetSize(spot) : null;
  return size ? parseFloat(size.options.find((o) => o.id === size.correct).label) : null;
}

// ---- What the lessons say with no read, and with one

// The hands that always 4-bet a 3-bet (the lesson's "Always: KK+"), each with the worked hand it is practised as.
const ALWAYS_4BET = { AA: '4b-aa-ip', KK: '4b-kk' };

const sized = (advice, size) => ({ ...advice, size, sizeBb: size ? size.options.find((o) => o.id === size.correct).label : null });

/**
 * The lessons' answer for a table with no read on anyone, or null.
 *   - KK+ facing a 3-bet 4-bets from every seat, whoever 3-bet: where no worked
 *     hand sits on this side of position, the one for the hand answers, sized
 *     from this table's 3-bet.
 *   - An optional squeeze is a squeeze "only when the raiser opens many hands
 *     and the caller calls a lot": with no read the play is the other one.
 *   - A calling hand the charts leave open when a stack is under 100bb is
 *     judged by its chart (decide() makes it a guide under SHORT_NOTE_BB).
 */
export function noReadAdvice(spot) {
  const info = readSpot(spot);
  if (info.level >= 3) {
    const id = info.level === 3 ? ALWAYS_4BET[spot.hero.hand] : null;
    if (!id) return null;
    const found = advise(spot) || advise({ ...spot, id });
    return found && sized(found, fourBetSize(spot));
  }
  let advice = advise(spot);
  if (!advice && (spot.stacks || spot.hero.stack)) {
    const { stacks, ...bare } = spot;
    advice = advise({ ...bare, hero: { seat: spot.hero.seat, hand: spot.hero.hand } });
  }
  if (advice && advice.kind === 'squeeze' && !advice.source.written && advice.correct.length === 2 && advice.correct[0] === '3bet') {
    const other = advice.correct[1];
    const why = advice.why.replace(/ A squeeze is fine too\.$/, '');
    advice = sized({ ...advice, correct: [other], plays: [plainPlay(other)], play: plainPlay(other), leaks: { ...advice.leaks, '3bet': 'wild' }, why, reason: why, fact: factOf(why) }, null);
  }
  return advice;
}

/**
 * The reads a table could carry that the game cannot show, each as
 * { when, reads, notes }: `when` is the lesson's condition in words.
 */
function readsFor(spot, info) {
  const hero = spot.hero.seat;
  const last = info.frames[info.frames.length - 1].seats;
  const toAct = info.order.filter((s) => s !== hero && last[s].status === 'toact');
  const all = (seats, type) => Object.fromEntries(seats.map((s) => [s, type]));
  const out = [];
  if (info.level === 1 && !info.limpers.length) {
    const blinds = info.order.filter((s) => (s === 'SB' || s === 'BB') && s !== hero);
    const who = blinds.length === 2 ? 'both blinds' : 'the big blind';
    const s = blinds.length === 2 ? '' : 's';
    out.push({ when: `${who} fold${s} a lot`, reads: all(blinds, 'weaktight') }, { when: `${who} 3-bet${s} a lot`, reads: all(blinds, 'aggro3b') });
  } else if (info.level === 1) {
    const one = info.limpers.length === 1;
    if (one) out.push({ when: 'the limper folds a lot', reads: all(info.limpers, 'weaktight') });
    out.push({ when: one ? 'the limper calls a lot' : 'the limpers call a lot', reads: all(info.limpers, 'station') },
      { when: 'a player still to act raises limpers', reads: all(toAct, 'isoraiser') });
  } else if (info.level === 2) {
    const v = info.villain;
    // With callers in, the lesson asks for both reads at once: that one is tried first.
    out.push(info.callers.length
      ? { when: `the raiser opens many hands and the ${info.callers.length === 1 ? 'caller calls' : 'callers call'} a lot`, reads: { [v]: 'lag', ...all(info.callers, 'station') } }
      : { when: 'the raiser opens many hands', reads: { [v]: 'lag' } },
    { when: 'the raiser folds to 3-bets', reads: { [v]: RAISER_READS.folds.type }, notes: { [v]: RAISER_READS.folds.note } },
    { when: 'a player still to act 3-bets a lot', reads: all(toAct, 'aggro3b') });
  }
  return out.filter((p) => Object.keys(p.reads).length);
}

/**
 * For a move that is not the play with no read: the read with which the
 * lessons make it, as { when }, or null when no read makes it right.
 */
export function readFor(spot, move, verdict) {
  const info = readSpot(spot);
  // The limpers lesson: raise more once this limper has been seen to call it.
  if (verdict.kind === 'size' && info.level === 1 && info.limpers.length && move.to > verdict.size.hi) return { when: 'you have seen the limper call that much' };
  for (const probe of readsFor(spot, info)) {
    const at = { ...spot, reads: probe.reads, ...(probe.notes ? { notes: probe.notes } : {}) };
    const advice = advise(at);
    if (!advice) continue;
    const with_ = judge(advice, at, move);
    // A play that is right with the read is no mistake of play, whatever its size; a size must be the read's size.
    if (with_.verdict === 'correct' || with_.verdict === 'either' || (verdict.kind === 'play' && with_.kind === 'size')) return { when: probe.when };
  }
  return null;
}

// Who re-raised, as the lesson's worked hands tag them: a player who does it with few hands, and one who does it a lot.
const FEW = ['nit', 'tag'];
const LOT = { 3: ['aggro3b'], 4: ['lag'] };

/**
 * Facing a 3-bet or a 4-bet with no hard rule: what the lesson's worked hands
 * and tables play with this hand against each kind of player, and nothing
 * more: { kind: 'reraise', level, few, lot }, each a list of plays or null
 * where the lesson gives none for the hand.
 */
function reraiseGuide(spot, info) {
  const level = info.level;
  const who = (s) => (s.reads || {})[readSpot(s).villain];
  const mine = FACING_SPOTS.filter((s) => s.hero.hand === spot.hero.hand && readSpot(s).level === level);
  const playOf = (types) => { const s = mine.find((x) => types.includes(who(x))); return s ? s.correct : null; };
  let lot = playOf(LOT[level] || []);
  // "Add against players who raise a lot or call a lot: AK, QQ, JJ."
  if (!lot && level === 3 && FOUR_BET.versusLoose.includes(spot.hero.hand)) lot = ['4bet'];
  return { kind: 'reraise', level, few: playOf(FEW), lot };
}

// ---- A hand's events

// Reads a hand's events up to the flop. `onMove(state, event)` is called for
// each move the hero makes before the flop, with the table as it stood before
// it. Returns the table as it stands at the end of the events read, and
// whether the hero's latest move in the whole list was made before the flop.
function walk(events, onMove = () => {}) {
  const deal = events.find((e) => e.type === 'deal');
  if (!deal || !deal.cards || !deal.cards[HERO] || !deal.players.some((p) => p.id === HERO)) return null;
  const n = deal.players.length;
  if (n < 2 || n > 6) return null;
  const { names } = seatNames(n);
  const state = {
    n, bb: deal.bb, hand: handCode(deal.cards[HERO]), hero: names[deal.players.findIndex((p) => p.id === HERO)],
    seats: Object.fromEntries(deal.players.map((p, k) => [p.id, names[k]])),
    stacks: Object.fromEntries(deal.players.map((p) => [p.id, p.stack])),
    acts: [], allIn: false,
  };
  let before = true; // still before the flop
  let latest = false; // the hero's latest move was made before the flop
  for (let k = events.indexOf(deal) + 1; k < events.length; k++) {
    const e = events[k];
    if (e.type === 'deal') break;
    if (e.type === 'street' || e.type === 'showdown' || e.type === 'handEnd') before = false;
    if (e.type === 'post' && e.allIn) state.allIn = true;
    if (e.type !== 'action') continue;
    if (!before || e.street !== 0) { before = false; if (e.id === HERO) latest = false; continue; }
    if (e.id === HERO) { onMove(state, e, k); latest = true; }
    state.acts.push({ id: e.id, kind: e.action === 'bet' ? 'raise' : e.action, to: e.to });
    if (e.allIn) state.allIn = true;
  }
  return { state, before, latest };
}

/** One move of the hero's, judged: the spot, the advice (or why there is none) and the verdict. */
function decide(state, e, at, k) {
  const seen = translate({ ...state, acts: [...state.acts] });
  const spot = seen.spot;
  const move = { type: e.action, to: e.to / state.bb, max: state.stacks[HERO] / state.bb, bb: state.bb };
  let advice = null;
  let none = seen.none;
  let guide = null;
  let verdict = judge(null, null, move);
  if (spot) {
    const info = readSpot(spot);
    advice = noReadAdvice(spot);
    verdict = judge(advice, spot, move);
    if (!advice && info.level >= 3) guide = reraiseGuide(spot, info);
    else if (!advice) none = 'book';
    // Stacks the charts were not made for: the chart's play is a guide, whatever the move.
    // (Not where the set-mining sum answers: that is the lessons' own rule for these stacks.)
    else if (seen.note && !advice.math) guide = { kind: 'table', ...seen.note };
    // A move the lessons make only with a read is not a mistake.
    else if (verdict.verdict === 'mistake') { const read = readFor(spot, move, verdict); if (read) guide = { kind: 'read', ...read }; }
  }
  const known = !!(advice || guide);
  return {
    k, at, hand: state.hand, seat: state.hero, players: state.n, bb: state.bb,
    situation: seen.situation, effective: seen.effective,
    spot: known ? spot : null, advice, none: known ? null : none, note: known ? seen.note : null,
    move: { type: e.action, to: e.to, toBb: round2(move.to) },
    ...verdict,
    ...(guide ? { verdict: 'guide', guide } : {}),
  };
}

/**
 * Every move the hero made before the flop in one hand, in order, from the
 * hand's events (a live hand's so far, or a recorded hand's replayed):
 *   { k, at, hand, seat, players, bb, situation, spot, advice, none, note, guide, move, verdict, kind, play, picked, size, sizeOk }
 * `k` counts the hero's moves from 0; `at` is the index of the move's event in `events`.
 */
export function decisionsOf(events) {
  const out = [];
  walk(events, (state, e, at) => out.push(decide(state, e, at, out.length)));
  return out;
}

/**
 * The hero's latest move in the hand, judged, while it is one made before the
 * flop; null once the hero has moved after the flop (or has not moved at all).
 */
export function currentDecision(events) {
  const out = [];
  const seen = walk(events, (state, e, at) => out.push(decide(state, e, at, out.length)));
  return seen && seen.latest && out.length ? out[out.length - 1] : null;
}

/**
 * The spot the hero would be looking at after these events, before the flop:
 * translate()'s answer for the table as it stands. For the tests, which build
 * a table with the real engine and ask what the advisor makes of it.
 */
export function pendingSpot(events, extra = {}) {
  const seen = walk(events);
  return seen && seen.before ? translate(seen.state, extra) : null;
}

// ---- A whole game

/** Accuracy: by the book, of the moves the book decides. Null with none. */
export const accuracy = (counts) => (counts && counts[0] + counts[1] > 0 ? counts[0] / (counts[0] + counts[1]) : null);

/** Counts as kept on a game's line: whole numbers [by the book, mistakes, either, no rule, guides], or null. */
export const goodCounts = (x) => (Array.isArray(x) && x.length === 5 && x.every((v) => Number.isInteger(v) && v >= 0) ? x : null);

const SLOT = { correct: 0, mistake: 1, either: 2, none: 3, guide: 4 };

/**
 * A game's hands, judged: { counts: [by the book, mistakes, either, no rule, guides], mistakes: [decision + n] }.
 * `n` is the hand's number. A hand kept by an older version that no longer replays is left out.
 */
export function gameCounts(records) {
  const counts = [0, 0, 0, 0, 0];
  const mistakes = [];
  for (const record of records || []) {
    let list;
    try { list = decisionsOf(replay(record)); } catch { continue; }
    for (const d of list) {
      counts[SLOT[d.verdict]] += 1;
      if (d.verdict === 'mistake') mistakes.push({ ...d, n: record.hand });
    }
  }
  return { counts, mistakes };
}
