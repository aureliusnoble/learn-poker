// The one answer function: what does the book say to do at this table?
//
// advise(spot) reads a table (see table.js for a spot), works out which
// chapter's rule governs it, asks that chapter's engine, and returns
//   { play, plays, size, sizeBb, reason, key, topic, bucket, kind,
//     source: { chapter, lessons, needs }, options, correct, leaks, why, fact,
//     note, lens, math, factors, criteria, title }
// or null where the book does not decide the table.
//   play     the default play in plain words: 'fold' | 'check' | 'call' | 'limp' | 'raise' | 'allin'
//   plays    every play the book accepts, the default first
//   size     the size question for the raise, when the play is (or may be) a raise
//   sizeBb   the right size as text: '10.5bb'
//   reason   the rule that decides the hand, in the chapter's own words (also `why`)
//   fact     the one sentence of it that decides the hand
//   key, topic, bucket   the practice item it is recorded under: the chapter drill's own
//   kind     which kind of hand it is, for results: 'open' | 'steal' | 'limp' |
//            'raised' | 'squeeze' | 'defend' | 'threebet' | 'fourbet'
//   source   the chapter that teaches it; `lessons`, the lesson that teaches it
//            first; `needs`, every lesson that must be done before it is dealt
// The simulator deals nothing it has not put through this function, and the
// tests check it against every chapter's own drill. A full-hand simulator can
// call it at each decision.
//
// A spot with the `id` of a written practice hand is answered by that hand.
// Otherwise the table decides:
//   nobody in, you are not the big blind     opening ranges; in a stealing seat
//                                            with a read on a blind, the steal rule
//   limpers, no raise                        the limpers rule
//   one raise, nobody else in                a blind against a late raise: the
//                                            defending charts; otherwise the
//                                            calling charts (and the set-mining
//                                            rule, when the stacks are given)
//   one raise and callers                    the squeeze rule
//   your raise was re-raised                 the worked hands of chapter 3
import { explain as explainOpen, POS, OPEN_SIZE_BB } from './ranges.js';
import { POSITIONS as OPEN_RANGES } from './data/preflop-ranges.js';
import { SPOTS as TB_SPOTS } from './data/threebet.js';
import { CALL_SPOTS, SET_SPOTS, CRITERIA, SET_CRITERIA } from './data/coldcall.js';
import { SPOTS as LIMP_SPOTS, SHORT_STACK } from './data/limpers.js';
import { SPOTS as SQUEEZE_SPOTS } from './data/squeeze.js';
import { SPOTS as BLIND_SPOTS, STEAL_SEATS } from './data/blinds.js';
import { makeChart } from './charts.js';
import { readSpot, SEATS_BY_COUNT, bb } from './table.js';
import { threeBetSize, fourBetSize, openSize } from './sizing.js';
import { adviseFacing, GROUPS as TB_GROUPS } from './threebet/model.js';
import { adviseCall } from './coldcall/model.js';
import { adviseLimped, sizeFor as limpSize, limperKind, LIMP_CHART } from './limp/model.js';
import { adviseSqueeze, squeezeKey, chartFor as squeezeChart } from './squeeze/model.js';
import { adviseSteal, adviseDefend, stealSizeFor, stealChart, defendChart } from './blinds/model.js';
import { behindThreat } from './opponents.js';

// ---- Opening

// Each seat's opening range as a chart, so feedback can show it with the hand marked.
const byId = Object.fromEntries(OPEN_RANGES.map((p) => [p.id, p]));
export const OPEN_CHARTS = Object.fromEntries(OPEN_RANGES.map((p) => {
  const src = p.sameAs ? byId[p.sameAs] : p;
  return [p.id, makeChart({
    id: p.id,
    name: p.id,
    title: `${p.name} opening range`,
    categories: [{ id: 'value', label: 'Open', tokens: [...src.pairs, ...src.suited, ...src.offsuit] }],
  })];
}));

/** The lesson that teaches each seat's opening range. */
export const OPEN_LESSON = { UTG: 'open-first', MP: 'open-mp', CO: 'open-co', BTN: 'open-btn', SB: 'open-sb' };

/** The opening decision for one hand in one seat, at a table of `n`: the spot "Raise or fold" asks. */
export function openSpotAt(seat, hand, n = 6) {
  const info = explainOpen(seat, hand);
  return {
    topic: 'open',
    bucket: 'hands',
    key: `${seat}:${hand}`,
    // With no seat in front of you, nobody has folded.
    title: SEATS_BY_COUNT[n][0] === seat ? 'First to act' : 'Folded to you',
    players: n,
    hero: { seat, hand },
    options: ['fold', 'raise'],
    correct: [info.inRange ? 'raise' : 'fold'],
    leaks: info.inRange ? { fold: 'tight' } : { raise: 'loose' },
    why: info.rule,
    lens: { chart: OPEN_CHARTS[seat], hand },
    quick: true,
  };
}

// ---- The written practice hands

const plain = (s) => s.hero && s.hero.hand && s.options.every((o) => typeof o === 'string') && !s.options.includes('pass');
const tbLessons = (s) => (TB_GROUPS.find((g) => g.value === 'four').lessons.includes(s.lesson) ? ['tb-fourbet'] : ['tb-facing']);

// Each deck of written hands: where it is recorded, which kind of hand it is,
// and the lessons its chapter path puts before it.
const WRITTEN_DECKS = [
  { list: TB_SPOTS, topic: 'threebet', bucket: 'spots', kind: (s) => (readSpot(s).level >= 4 ? 'fourbet' : 'threebet'), lessons: tbLessons, needs: (s) => (tbLessons(s)[0] === 'tb-fourbet' ? ['tb-facing', 'tb-fourbet'] : ['tb-facing']) },
  { list: CALL_SPOTS.filter((s) => !s.walked), topic: 'coldcall', bucket: 'spots', kind: () => 'raised', lessons: () => ['call-reads'], needs: () => ['call-gap', 'call-later', 'call-reads'], extra: { criteria: CRITERIA } },
  { list: SET_SPOTS, topic: 'coldcall', bucket: 'sets', kind: () => 'raised', lessons: () => ['call-setmine'], needs: () => ['call-gap', 'call-later', 'call-setmine'], extra: { criteria: SET_CRITERIA }, quiet: true },
  { list: LIMP_SPOTS, topic: 'limp', bucket: 'spots', kind: () => 'limp', lessons: () => ['limp-reads'], needs: () => ['limp-raise', 'limp-behind', 'limp-reads'] },
  { list: SQUEEZE_SPOTS, topic: 'squeeze', bucket: 'spots', kind: () => 'squeeze', lessons: (s) => (s.correct.includes('3bet') ? ['sq-squeeze'] : ['sq-overcall']), needs: () => ['sq-squeeze', 'sq-size', 'sq-overcall'] },
  { list: BLIND_SPOTS, topic: 'blinds', bucket: 'spots', kind: (s) => (s.options.includes('open') ? 'steal' : 'defend'), lessons: (s) => (s.options.includes('open') ? ['bl-who'] : ['bl-defend']), needs: () => ['bl-who', 'bl-size', 'bl-defend'] },
];

/** Every written practice hand the answer function knows, by id: { spot, deck }. */
export const WRITTEN = new Map();
for (const deck of WRITTEN_DECKS) {
  for (const s of deck.list) {
    if (!plain(s)) continue;
    // A hand where the raise has already come back is chapter 3's ground alone.
    if (deck.topic !== 'threebet' && readSpot(s).level >= 3) continue;
    WRITTEN.set(s.id, { spot: s, deck });
  }
}

const CHAPTER_OF = { open: 'open', steal: 'blinds', defend: 'blinds', limp: 'limp', raised: 'coldcall', squeeze: 'squeeze', threebet: 'threebet', fourbet: 'threebet' };

// ---- Words

// The plays in plain words, whatever a chapter calls them.
const PLAIN = { fold: 'fold', check: 'check', call: 'call', limp: 'limp', raise: 'raise', open: 'raise', iso: 'raise', '3bet': 'raise', '4bet': 'raise', jam: 'allin' };
export const RAISES = new Set(['raise', 'open', 'iso', '3bet', '4bet', 'jam']);
export const PASSIVES = new Set(['check', 'call', 'limp']);
/** A chapter's own name for a play, as the plain word. */
export const plainPlay = (id) => PLAIN[id] || id;

const sentences = (text) => String(text || '').split(/(?<=[.?!])\s+(?=[A-Z0-9"'(])/).map((x) => x.trim()).filter(Boolean);

/**
 * The one sentence of a reason that decides the hand. Most reasons open with
 * it. Where a chapter's reason opens with something else (what the hand is
 * not, a read spelled out), the sentence that names the line is taken instead.
 */
export function factOf(why, { room = false } = {}) {
  const all = sentences(why);
  if (all.length <= 1) return all[0] || '';
  // A general rule first, then this table's case of it: the case is the fact.
  if (/^The size goes by the blinds/.test(all[0])) return all[1];
  // Some openings only set the scene: the sentence after them is the one that decides.
  const scene = /is one of the (?:[\w-]+(?:'s)? )*optional (?:hands|steals|raises|squeezes|3-bets)\.$|^A [\d.]+bb call needs/.test(all[0]);
  // With room for two sentences (a right answer has no mistake to name), a short opening takes the next with it.
  if (scene || (room && all[0].length <= 64)) {
    const two = `${all[0]} ${all[1]}`;
    if (two.length <= 190) return two;
    if (scene) return all[1];
  }
  const line = all.find((s) => /^(The weakest|No suited hand below|No offsuit hand below|Against (?:the |an? )?\w+ the 3-bets are)|is the lowest suited connector that calls|are the smallest pair that calls|^Against \d+bb or less/.test(s));
  if (line) return line;
  // "A player who plays 50% of hands calls a lot." spells a read out: the rule follows it.
  const first = /^A player who plays \d+% of hands/.test(all[0]) ? 1 : 0;
  return all[first];
}

// ---- The engines

const out = (kind, topic, bucket, key, advice, source, extra = {}) => ({
  kind, topic, bucket, key, ...advice, ...extra,
  source: { chapter: CHAPTER_OF[kind], ...source },
});

function folded(spot, info) {
  const { seat, hand } = spot.hero;
  if (seat === 'BB' || !POS[seat]) return null;
  const reads = spot.reads || {};
  const blinds = info.order.filter((s) => (s === 'SB' || s === 'BB') && s !== seat);
  // With something known about a blind, a late seat's open is a steal: the blinds chapter decides it.
  if (STEAL_SEATS.includes(seat) && blinds.some((s) => reads[s] && reads[s] !== 'unknown')) {
    const advice = adviseSteal(spot, info);
    // The first lesson has the button and no blind who 3-bets a lot; the second has the rest.
    const first = seat === 'BTN' && advice.mood !== 'aggro';
    return out('steal', 'blinds', 'steal', `${seat}:${advice.mood}:${hand}`, advice, {
      lessons: [first ? 'bl-who' : 'bl-size'],
      needs: first ? ['bl-who'] : ['bl-who', 'bl-size'],
    }, { lens: { chart: stealChart(seat), hand }, size: advice.correct.includes('open') ? stealSizeFor(spot, advice) : null });
  }
  const at = openSpotAt(seat, hand, spot.players || 6);
  const advice = { options: at.options, correct: at.correct, leaks: at.leaks, why: at.why, lens: at.lens, title: at.title };
  return out('open', 'open', 'hands', at.key, advice, { lessons: [OPEN_LESSON[seat]], needs: [OPEN_LESSON[seat]] },
    { size: at.correct.includes('raise') ? openSize(spot) : null });
}

function limped(spot, info) {
  const advice = adviseLimped(spot, info);
  const reads = spot.reads || {};
  const hand = spot.hero.hand;
  // Lesson 3 is about who limped, the stacks and who is still to act. Lesson 2 is the hands that limp behind.
  // Stacks are a read only when they change the play: a limper with a short stack.
  const read = info.limpers.some((s) => limperKind(spot, s)) || info.limpers.some((s) => info.stackOf(s) <= SHORT_STACK.max)
    || info.order.some((s) => behindThreat(reads[s]));
  const cat = LIMP_CHART.categoryOf(hand);
  const spec = cat === 'merged' || cat === 'weaker';
  const lesson = read ? 'limp-reads' : spec ? 'limp-behind' : 'limp-raise';
  const needs = read ? ['limp-raise', 'limp-behind', 'limp-reads'] : spec ? ['limp-raise', 'limp-behind'] : ['limp-raise'];
  return out('limp', 'limp', 'hands', `limped:${hand}`, advice, { lessons: [lesson], needs },
    { size: advice.correct.includes('iso') ? limpSize(spot, info) : null });
}

function raised(spot, info) {
  const { seat, hand } = spot.hero;
  const opener = info.villain;
  if (info.callers.length) {
    if (!squeezeChart(opener)) return null;
    const advice = adviseSqueeze(spot, info);
    const key = squeezeKey(spot, info);
    const chart = squeezeChart(opener);
    // The chart shows the default. Where the table overrules it (a 3-bettor behind), it is left out.
    const cat = chart.categoryOf(hand);
    const byChart = cat === 'value3bet' ? '3bet' : cat === 'gap' ? 'call' : cat === 'merged' ? null : 'fold';
    const agrees = !byChart || advice.correct.includes(byChart);
    return out('squeeze', 'squeeze', 'hands', key, advice, {
      lessons: [advice.correct.includes('3bet') ? 'sq-squeeze' : 'sq-overcall', 'sq-squeeze'],
      needs: ['sq-squeeze', 'sq-size'],
    }, { lens: agrees ? { chart, hand } : null, size: advice.correct.includes('3bet') ? threeBetSize(spot) : null });
  }
  const blind = seat === 'SB' || seat === 'BB';
  if (blind) {
    if (opener !== 'CO' && opener !== 'BTN') return null;
    const { key: readKey, ...advice } = adviseDefend(spot);
    // A read on the raiser brings in chapter 3's optional 3-bets and bluffs: its lesson explains the answer.
    if (advice.read) {
      return out('defend', 'threebet', 'hands', readKey, advice, { lessons: ['tb-reads', 'bl-defend'], needs: ['bl-defend', 'tb-threebet', 'tb-reads'] },
        { size: threeBetSize(spot) });
    }
    return out('defend', 'blinds', 'defend', `${seat}:${hand}`, advice, { lessons: ['bl-defend'], needs: ['bl-defend', 'tb-threebet'] },
      { lens: { chart: defendChart(seat), hand }, size: advice.correct.includes('3bet') ? threeBetSize(spot) : null });
  }
  const advice = adviseCall(spot, info, { sim: true });
  if (!advice) return null;
  const sets = advice.bucket === 'sets';
  const lesson = sets ? 'call-setmine' : opener === 'UTG' ? 'call-gap' : 'call-later';
  const needs = sets ? ['call-gap', 'call-later', 'call-setmine', 'tb-threebet'] : opener === 'UTG' ? ['call-gap', 'tb-threebet'] : ['call-gap', 'call-later', 'tb-threebet'];
  const { key, bucket, ...rest } = advice;
  if (advice.read) {
    return out('raised', 'threebet', 'hands', key, rest, { lessons: ['tb-reads', lesson], needs: [...needs, 'tb-reads'] }, { size: threeBetSize(spot) });
  }
  return out('raised', 'coldcall', bucket, key, rest, { lessons: [lesson], needs },
    { size: advice.correct.includes('3bet') ? threeBetSize(spot) : null });
}

function written({ spot, deck }) {
  const info = readSpot(spot);
  const one = spot.correct.length === 1 ? spot.correct[0] : null;
  let size = null;
  let lens = null;
  if (deck.topic === 'limp') {
    if (spot.correct.includes('iso')) size = limpSize(spot, info);
  } else if (spot.options.includes('open')) {
    lens = { chart: stealChart(spot.hero.seat), hand: spot.hero.hand };
    if (spot.correct.includes('open')) size = stealSizeFor(spot);
  } else {
    if (deck.topic === 'blinds') lens = { chart: defendChart(spot.hero.seat), hand: spot.hero.hand };
    if (spot.correct.includes('3bet')) size = threeBetSize(spot);
    if (spot.correct.includes('4bet')) size = fourBetSize(spot);
  }
  const advice = {
    options: spot.options,
    correct: spot.correct,
    // A wrong fold or call in a set-mining hand is a slip in the sum, not a habit.
    leaks: deck.quiet ? Object.fromEntries(spot.options.filter((o) => !spot.correct.includes(o)).map((o) => [o, false])) : spot.leaks || {},
    why: spot.why,
    note: spot.note || null,
    title: spot.title,
    math: spot.math || null,
    factors: spot.factors || null,
    lens,
    size,
    ...(deck.extra || {}),
  };
  if (spot.wrong) advice.explain = (id) => spot.wrong[id] || '';
  return out(deck.kind(spot), deck.topic, deck.bucket, spot.id, advice, { lessons: deck.lessons(spot), needs: deck.needs(spot), written: true, single: one });
}

function facing(spot, info) {
  const match = adviseFacing(spot, info);
  if (!match || !WRITTEN.has(match.id)) return null;
  const found = written(WRITTEN.get(match.id));
  // The play is the worked hand's; the size is worked from the 3-bet at this table, which may not be the worked hand's.
  return found.size && found.size.when === '4bet' ? { ...found, size: fourBetSize(spot) } : found;
}

/** What the book says to do at this table, or null where it does not say. See the top of this file. */
export function advise(spot) {
  if (!spot || !spot.hero || !spot.hero.hand) return null;
  let found = null;
  if (spot.id && WRITTEN.has(spot.id)) found = written(WRITTEN.get(spot.id));
  else {
    const info = readSpot(spot);
    if (info.level === 1) found = info.limpers.length ? limped(spot, info) : folded(spot, info);
    else if (info.level === 2) found = raised(spot, info);
    else found = facing(spot, info);
  }
  if (!found) return null;
  const size = found.size || null;
  const right = size ? size.options.find((o) => o.id === size.correct) : null;
  return {
    ...found,
    title: found.title || spot.title || '',
    size,
    sizeBb: right ? right.label : null,
    plays: found.correct.map(plainPlay),
    play: plainPlay(found.correct[0]),
    reason: found.why,
    fact: factOf(found.why),
  };
}

// ---- One answer row
//
// In the simulator every hand shows the same row, in the same order: Fold, the
// passive play when there is one (Check, Call, Limp), Raise. Nothing on a
// button says which chapter the hand comes from, and the raise always leads to
// its size. A play a chapter's own drill does not offer (folding the big blind
// when a check is free, re-raising with a set-mining pair) is on the row all
// the same, and is wrong.

export const SIZE_QUESTION = 'Raise to how much?';

/**
 * The spot as the simulator asks it: the table, the answer from advise(), and
 * the one answer row. Null where the book does not decide the table.
 */
export function asHand(spot, advice = advise(spot)) {
  if (!advice) return null;
  const info = readSpot(spot);
  const options = [...advice.options];
  const leaks = { ...(advice.leaks || {}) };
  const added = [];
  if (!options.includes('fold')) {
    options.unshift('fold');
    leaks.fold = false;
    added.push('fold');
  }
  if (!options.some((o) => RAISES.has(o))) {
    const id = info.level >= 3 ? '4bet' : info.level === 2 ? '3bet' : info.limpers.length ? 'iso' : 'raise';
    options.push(id);
    leaks[id] = false;
    added.push(id);
  }
  // A chapter's sum may name a leak for either answer: only a wrong one has a leak.
  for (const id of advice.correct) delete leaks[id];
  const labels = {};
  for (const id of options) if (RAISES.has(id) && id !== 'jam') labels[id] = 'Raise';
  const table = {};
  for (const k of ['id', 'players', 'hero', 'action', 'reads', 'notes', 'stacks', 'stats', 'sizeBase']) if (spot[k] !== undefined) table[k] = spot[k];
  const { source, plays, play, reason, sizeBb, ...rest } = advice;
  // The size step asks the same thing whatever the raise is called.
  if (rest.size) rest.size = { ...rest.size, question: SIZE_QUESTION };
  return {
    ...table,
    ...rest,
    options,
    leaks,
    labels,
    added,
    question: 'Your move.',
    kind: advice.kind,
    source,
    quick: true,
  };
}

/** The opening raise in words, for a table that shows it: '3bb'. */
export const OPEN_BB = bb(OPEN_SIZE_BB);
