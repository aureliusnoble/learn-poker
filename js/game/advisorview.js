// The advisor on screen: the one quiet line under the table, the card for a
// mistake, and "the why" (the chart for that table with the hand marked, the
// sentence that decides it, the lesson that teaches it). Also how a move is
// recorded for practice. What the advisor says is js/game/advisor.js; the
// words and the chart are those of "Play hands" (js/play.js, js/feedback.js,
// feedbackBody in js/drill.js), so a hand reads the same here as in a drill.
import { h } from '../dom.js';
import { ICON } from '../components.js';
import { feedbackBody, verdictText, sourceLink } from '../drill.js';
import { rangeLens, setMath } from '../feedback.js';
import { asHand } from '../advise.js';
import { tell, sourceOf } from '../play.js';
import { inferLeak } from '../spotdrill.js';
import { readSpot, optionPhrase, bb as bbWords } from '../table.js';
import { record, stat, batch } from '../store.js';
import { lessonDone } from '../deal.js';
import { SOURCES } from '../sources.js';
import { LIMP_CHART } from '../limp/model.js';
import { chartFor as callChart } from '../coldcall/model.js';
import THREEBET_LESSONS from '../data/lessons/threebet.js';
import { accuracy } from './advisor.js';
import { chips } from './results.js';

/** What the option says in the game's options. */
export const ADVISOR_OPTION = {
  label: 'Advisor',
  note: 'After each move before the flop: what the lessons play, and why. It assumes you have no read on anyone. Not covered yet: play after the flop, and stacks under 20bb.',
};

// Why there is no rule, in a sentence.
const NONE = {
  allin: 'No rule yet: the lessons do not cover a pot with a player all-in.',
  short: 'No rule yet: under 20bb to play for, the charts do not apply.',
  two: 'No rule yet: the lessons do not cover two players.',
  sblimp: 'No rule yet: the lessons do not cover a small blind who just calls.',
  limpraise: 'No rule yet: the lessons do not cover a limp and then a raise.',
  bigraise: 'No rule yet: the charts are not made for a raise this big.',
  '3betpot': 'No rule yet: the lessons do not cover two raises in front of you.',
  again: 'No rule yet: the lessons judge only your first move in a hand.',
  book: 'No rule yet: the lessons do not decide this spot.',
};

/** The line that says the charts were not made for this table, or null. */
export function contextNote(note) {
  if (!note) return null;
  const few = note.players ? `${note.players === 2 ? 'two' : 'three'} players` : null;
  const short = note.short != null ? `${Math.round(note.short)}bb to win or lose` : null;
  return `The charts are made for four to six players with 100bb each. Here: ${[few, short].filter(Boolean).join(', ')}. Take this as a guide.`;
}

// The lesson that teaches each size rule: a wrong size links there, not to the lesson of the hand.
const SIZE_LESSON = { squeeze: 'sq-size', iso: 'limp-raise', '3bet': 'tb-threebet', '4bet': 'tb-fourbet', steal: 'bl-size' };
const lessonLink = (id) => sourceOf({ source: { lessons: [id] } }, () => true);

// ---- Facing a 3-bet or a 4-bet with no hard rule: the lesson's own plays, and no more

const RERAISE_PLAY = { fold: 'fold', call: 'call', '4bet': '4-bet', jam: 'go all-in' };
/** The lesson's table "Three answers to a 3-bet": [[when, play]]. */
export const THREE_ANSWERS = THREEBET_LESSONS.find((l) => l.id === 'tb-facing').steps.find((x) => x.head === 'Three answers to a 3-bet');

function reraiseWords(d) {
  const g = d.guide;
  const three = g.level === 3;
  const bet = three ? '3-bet' : '4-bet';
  const say = (plays) => plays.map((id) => RERAISE_PLAY[id] || id).join(' or ');
  const few = three ? 'a player who 3-bets few hands' : 'a player who 4-bets only KK+';
  const lot = three ? 'who 3-bets a lot' : 'who 4-bets with bluffs too';
  const why = [`No hard rule: it depends on who ${bet}.`];
  const plays = [g.few ? `Against ${few}, ${say(g.few)}.` : null, g.lot ? `Against ${g.few ? 'one' : 'a player'} ${lot}, ${say(g.lot)}.` : null].filter(Boolean);
  if (plays.length) why.push(plays.join(' '));
  if (three && plays.length < 2) why.push(`${plays.length ? 'Against anyone else, the' : 'The'} lesson's test: ahead of their range, 4-bet. Behind it, fold. Ahead often enough, call, most of all in position.`);
  if (!three && !plays.length) why.push('The lesson gives plays here only for JJ and QQ.');
  const short = three
    ? [g.few ? `against few 3-bets, ${say(g.few)}` : null, g.lot ? `against a lot${g.few ? '' : ' of 3-bets'}, ${say(g.lot)}` : null]
    : [g.few ? `against KK+ only, ${say(g.few)}` : null, g.lot ? `against bluffs too, ${say(g.lot)}` : null];
  const said = short.filter(Boolean).map((x, i) => (i ? x.charAt(0).toUpperCase() + x.slice(1) : x));
  const line = said.length === 2 ? `Guide: ${said[0]}. ${said[1]}.`
    : said.length ? `Guide: ${said[0]}. It depends on who ${bet}.`
      : `Guide: no hard rule. It depends on who ${bet}.`;
  const rows = three ? THREE_ANSWERS : null;
  return {
    tone: 'guide', ok: null, head: 'A guide only.', line, why, note: null, first: null,
    source: lessonLink(three ? 'tb-facing' : 'tb-fourbet'),
    tools: () => (rows ? [h('div', { class: 'gwhy__rows' },
      h('p', { class: 'gwhy__rowshead' }, rows.head),
      h('dl', { class: 'cheat__rows cheat__rows--hug' }, rows.rows.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))))] : []),
  };
}

/**
 * Everything the screen says about one judged move (a decision of advisor.js):
 *   { tone, ok, head, line, why, note, source, tools, first }
 * `head` is the verdict in the drills' grammar, `line` the quiet line, `why`
 * the reason as Play hands words it, `tools()` the chart (and the sum) for the
 * why, drawn when asked for, `first` the one sentence a mistake card shows:
 * the rule that decides the hand. `tone` is 'good', 'bad', 'lean', 'guide' or
 * 'none'. A size is given in chips, as the table shows it, and in big blinds.
 */
export function wordsOf(d) {
  if (d.verdict === 'none') return { tone: 'none', ok: null, head: 'No rule yet.', line: NONE[d.none] || NONE.book, why: null, note: null, source: null, tools: () => [], first: null };
  if (d.verdict === 'guide' && d.guide.kind === 'reraise') return reraiseWords(d);
  const hand = asHand(d.spot, d.advice);
  const info = readSpot(d.spot);
  const inChips = (sizeBb) => (d.bb ? `${chips(Math.round(parseFloat(sizeBb) * d.bb))} (${sizeBb})` : sizeBb);
  // The play with its size, where it has one: "raise to 80 (4bb)", "3-bet to 210 (10.5bb)", "limp behind", "call 40".
  const playIn = (id) => {
    if (id === 'call' && d.bb) return `call ${chips(Math.round(info.toCall * d.bb))}`;
    const p = optionPhrase(id, info);
    const size = hand.size && hand.size.when === id ? hand.size.options.find((o) => o.id === hand.size.correct) : null;
    return size ? `${p.replace(/ to [\d.]+bb$/, '')} to ${inChips(size.label)}` : p;
  };
  const guide = d.verdict === 'guide' ? d.guide : null;
  const ok = d.verdict !== 'mistake' && !(guide && guide.kind === 'read');
  const sizeMiss = d.kind === 'size';
  const named = (hand.leaks || {})[d.picked];
  const leak = ok || sizeMiss || named === false ? null : named || inferLeak(hand, d.picked);
  const plays = hand.correct.map(playIn).join(' or ');
  // The reason, worded as Play hands words it. The stacks are left off the copy it reads:
  // here every table has stacks, and a clause that they changed nothing would be on every hand.
  const { stacks, ...bare } = hand;
  bare.hero = { seat: hand.hero.seat, hand: hand.hero.hand };
  // A guide for the table names the chart's play, whatever the move was: the reason is the right play's.
  const result = guide && guide.kind === 'table' ? { ok: true, id: hand.correct[0], playOk: true }
    : { ok, id: d.picked, playOk: !sizeMiss && ok, ...(sizeMiss ? { sizeId: 'x', sizeOk: false } : {}) };
  const told = tell({ spot: bare, result, said: { why: hand.why, note: hand.note || null } });
  const why = [].concat(told.why || []).filter(Boolean);
  const lean = hand.correct.length > 1 ? `The default is to ${playIn(hand.correct[0])}.` : null;
  if (lean && d.verdict === 'either' && !why.some((w) => /default/i.test(w))) why.push(lean);
  // The sum is the lessons' own answer for these stacks, and its chart says so: the table's note would say it twice.
  const context = d.advice.math ? null : contextNote(d.note);
  const note = [context, told.note].filter(Boolean).join(' ') || null;
  const tools = () => toolsOf(d, hand, info);
  const source = sizeMiss && SIZE_LESSON[hand.size.key.split(':')[0]] ? lessonLink(SIZE_LESSON[hand.size.key.split(':')[0]]) || told.source : told.source;
  if (guide && guide.kind === 'table') {
    const assumes = [guide.players ? 'four to six players' : null, guide.short != null ? 'full stacks' : null].filter(Boolean).join(' and ');
    return { tone: 'guide', ok: null, head: 'A guide only.', line: `Guide: the chart's play is ${plays}. It assumes ${assumes}.`, why, note, source, tools, first: null };
  }
  if (guide) {
    const none = sizeMiss ? `the size is ${inChips(d.size.text)}` : `the play is ${plays}`;
    const full = `Only with a read: ${guide.when}. With none, ${none}.`;
    // the sentence about the mistake is left out: this is not one
    const rule = why.length > 1 ? why.slice(1) : why;
    return { tone: 'guide', ok: null, head: 'A guide only.', line: `Guide: only with a read. With none, ${none}.`, why: [full, ...rule], note, source, tools, first: null };
  }
  const head = d.verdict === 'correct' ? 'Correct.'
    : d.verdict === 'either' ? `Either is fine: ${plays}.`
      : sizeMiss ? verdictText({ ok: false, size: inChips(d.size.text) })
        : verdictText({ ok: false, leak, play: plays });
  const line = d.verdict === 'correct' ? `Correct: ${playIn(d.picked)}.` : head;
  return {
    tone: d.verdict === 'correct' ? 'good' : d.verdict === 'either' ? 'lean' : 'bad',
    // the card shows the rule that decides the hand, not the restatement of the mistake before it
    ok, head, line, why, note, source, tools, first: why[1] || why[0] || null,
  };
}

// What the limpers chart alone would play, to say when the table overrules it.
const LIMP_DEFAULT = { value: 'raise', merged: 'limp', weaker: 'limp' };

/** The chart for the table with the hand marked, and the sum where a sum decides. */
function toolsOf(d, hand, info) {
  const a = d.advice;
  const code = d.spot.hero.hand;
  const tools = [];
  if (a.math) tools.push(setMath(a.math));
  if (a.lens && a.lens.chart) tools.push(rangeLens(a.lens.chart, a.lens.hand));
  else if (a.kind === 'limp') {
    // One chart serves every limped pot. Where this table's default is not the chart's, it says so.
    const byChart = LIMP_DEFAULT[LIMP_CHART.categoryOf(code)] || 'fold';
    // In the big blind a limp or a fold is a check.
    const chartPlay = d.spot.hero.seat === 'BB' && byChart !== 'raise' ? 'check' : byChart;
    const same = a.play === chartPlay;
    tools.push(rangeLens(LIMP_CHART, code, { note: same ? null : 'The chart is for one limper with no read. This table changes the play: see the reason.' }));
  } else if (a.math && info.villain && callChart(info.villain)) {
    tools.push(rangeLens(callChart(info.villain), code, { note: 'The chart assumes 100bb stacks. With these stacks the sum decides.' }));
  }
  return tools;
}

const DOT = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>';
const MARK = { good: ICON.check, bad: ICON.cross, lean: ICON.check, guide: DOT, none: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 12h10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>' };

/**
 * The quiet line: the verdict in a few words, and one tap to the why. With no
 * rule there is nothing to open, so it is words alone. `d` null gives the
 * empty place the line stands in, so the table above never changes size.
 */
export function advisorLine(d, { onWhy } = {}) {
  if (!d) return h('div', { class: 'gadv', 'aria-hidden': 'true' });
  const w = wordsOf(d);
  const inner = [
    h('span', { class: 'gadv__mark', html: MARK[w.tone] }),
    h('span', { class: 'gadv__text' }, h('span', { class: 'sr' }, 'Advisor: '), w.line),
  ];
  return h('div', { class: 'gadv', dataset: { tone: w.tone }, role: 'status' },
    w.tone === 'none'
      ? h('p', { class: 'gadv__line' }, inner)
      : h('button', { type: 'button', class: 'gadv__line gadv__line--open', onclick: onWhy }, inner, h('span', { class: 'gadv__why' }, 'Why')));
}

/** The card for a mistake: it takes the place of the buttons and stays until Carry on. */
export function mistakeCard(d, { onWhy, onDone }) {
  const w = wordsOf(d);
  return [
    h('div', { class: 'gadvcard', role: 'alert', tabindex: '0' },
      h('p', { class: 'verdict verdict--bad' }, h('span', { class: 'verdict__icon', html: ICON.cross }), h('span', null, w.head)),
      w.first ? h('p', { class: 'gadvcard__why' }, w.first) : null),
    h('div', { class: 'actions gslots' },
      h('button', { type: 'button', class: 'btn btn--quiet gadvcard__open', onclick: onWhy }, 'Why'),
      h('span', { class: 'gslots__gap', 'aria-hidden': 'true' }),
      h('button', { type: 'button', class: 'btn btn--primary', onclick: onDone }, 'Carry on')),
  ];
}

/**
 * The why, as the inside of a sheet: the verdict, the sentence that decides
 * it, the chart for this table with the hand marked, and the lesson.
 */
export function whyPanel(d, { onClose }) {
  const w = wordsOf(d);
  const tools = w.tools();
  // A guide is not marked right or wrong: its heading carries no tick and no cross.
  const body = w.tone === 'guide'
    ? h('div', { class: 'feedback feedback--open' },
      h('p', { class: 'verdict verdict--guide' }, w.head),
      w.why.map((line, i) => h('p', { class: i ? 'feedback__rule feedback__rule--also' : 'feedback__rule' }, line)),
      w.note ? h('p', { class: 'feedback__note' }, w.note) : null,
      w.source ? h('div', { class: 'feedback__last' }, sourceLink(w.source)) : null)
    : feedbackBody({ ok: w.ok, verdict: w.head, why: w.why, note: w.note, source: w.source });
  return h('div', { class: 'gsheet__panel gwhy', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Why', tabindex: '-1' },
    body,
    tools.length ? h('div', { class: 'gwhy__tools' }, tools) : null,
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn btn--primary', onclick: onClose }, 'Done')));
}

/** A mistake in a list (the game's summary): the verdict in the drills' words. */
export const mistakeHead = (d) => wordsOf(d).head;

// ---- Practice

// Whether today's practice could ever deal this item back: its drill names it and can find it.
const dealable = (a) => SOURCES.some((src) => src.topic === a.topic && src.bucket === a.bucket && src.has(a.key) && src.find(a.key));

/**
 * Records one judged move the way Play hands records a hand, under the
 * advice's own practice item. Returns what was recorded: 'miss', 'right' or null.
 *   - Only a firm verdict: a guide and "no rule yet" record nothing.
 *   - Only a table Play hands could deal: every lesson the hand needs is done
 *     (and "Find your seat" for a table that is not six-handed).
 *   - A wrong play is a miss, due today: the item comes back in today's
 *     practice. An item not met before is filed only when its drill can deal
 *     it back; a miss on a hand no drill deals would be counted as "to review"
 *     for ever and never asked.
 *   - A right play is a right answer only for an item already on the review
 *     schedule. Play hands keeps that rule for the plain hands it deals, and
 *     the hands of a game are plain hands: without it every fold of seven-two
 *     would become an item to review.
 *   - A raise of the right hand is marked on the play; its size is kept under
 *     the size's own item, right or wrong, as the size step of Play hands does.
 *   - A move in a game is not an answer in today's practice: it adds nothing
 *     to "answers today" and earns no day of the streak.
 */
export function recordDecision(d, done = lessonDone) {
  const a = d.advice;
  if (!a || d.note || d.verdict === 'guide' || d.verdict === 'none') return null;
  if (!a.source.needs.every(done)) return null;
  if (d.players !== 6 && !done('table-seats')) return null;
  const met = !!stat(a.topic, a.bucket, a.key);
  const miss = d.verdict === 'mistake' && d.kind === 'play' && (met || dealable(a));
  const quiet = { fresh: false, countsToday: false };
  let did = null;
  batch(() => {
    if (miss) { record(a.topic, a.bucket, a.key, false, { ...quiet, dueToday: true }); did = 'miss'; }
    else if (met) { record(a.topic, a.bucket, a.key, true, quiet); did = 'right'; }
    if (d.size && a.size) record('table', 'sizes', a.size.key, !!d.sizeOk, { countsToday: false });
  });
  return did;
}

// ---- A game's summary

/** "31 of 36 moves by the book", or null when the book decided none. */
export function countsLine(counts) {
  if (accuracy(counts) == null) return null;
  const judged = counts[0] + counts[1];
  return `${counts[0]} of ${judged} ${judged === 1 ? 'move' : 'moves'} by the book`;
}
/** The rest of the count: what was not counted, in words. */
export function countsRest(counts) {
  const parts = [];
  if (counts[4]) parts.push(`${counts[4]} with a guide only`);
  if (counts[3]) parts.push(`${counts[3]} with no rule yet`);
  if (counts[2]) parts.push(`${counts[2]} where either play is fine`);
  return `Moves before the flop that the lessons decide.${parts.length ? ` Not counted: ${parts.join(', ')}.` : ''}`;
}
/** The share by the book as a whole percentage: "86%". */
export const accuracyText = (counts) => (accuracy(counts) == null ? '' : `${Math.round(accuracy(counts) * 100)}%`);
