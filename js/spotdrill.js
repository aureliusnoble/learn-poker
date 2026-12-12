// The spot drill: one runner for every "what do you do here?" exercise.
// It seats the spot at the table, plays the action out, takes the answer (and
// the bet size, where a raise needs one), and explains the result.
// It draws in the one frame (drillFrame in drill.js): the table never moves,
// the answer takes the place of the buttons, and nothing goes on until Next.
// A round is kept through a reload or the back button, and the next round
// opens with what this one missed.
//
// A spot is a table description (see table.js) plus:
//   key        what to record progress under (defaults to id)
//   topic, bucket   where to record it, when it differs from the drill's own
//   options    answer ids ('fold', 'call', '3bet' ...) or { id, label } objects
//   correct    the acceptable answer ids
//   question   optional wording; with no hero the spot is a plain question card
//   why        the reason, in a sentence or two
//   size       { when, key, question, options, correct, why }: asked after the
//              right raise is chosen                                 (optional)
//              With `follow: true` it is not a size but the second part of one
//              question (post-flop basics, Three questions on one flop: wet or
//              dry, how strong, how much). It is not recorded under table/sizes,
//              a miss is no 'size' leak, and the item is right only when every
//              part is. A part may carry `then`: the next part, asked once this
//              one is right. A miss ends the spot there. The ringed cards
//              (`mark`) go with the later parts: a miss on the first rings none.
//   whyAll     the reason once every part is right, where `why` serves a miss of
//              the first part alone                                  (optional)
//   terse      true when the reason itself names the right answer: a miss then
//              says only "Not quite.", wherever the spot is dealt     (optional)
//   leaks      { answerId: leakId } naming the kind of mistake       (optional)
//   note       a line for the feedback when the spot is an exception  (optional)
//   shuffle    false to keep written answers in the order given      (optional)
//   layout     'pairs' to set the answers two to a row; a part may carry its own (optional)
//   factors    [[criterionId, 'for' | 'against' | 'neutral', text]]  (optional)
//   math       { call, effective } for the set-mining sum            (optional)
//   lens       { chart, hand } to show the chart with the hand marked (optional)
//   hideSeats  true to leave seat names off the table until answered
//   hideDepth  true to keep the effective stack off the readout until answered
//   quick      true for a snap decision: its thinking time is recorded
//   labels     { answerId: 'Raise' }: the wording on a button, where it must not
//              be the chapter's own (the simulator's one answer row)          (optional)
//   easy       true for an obvious hand: it is recorded only if it is on the review
//              schedule already; a miss still counts as a leak               (optional)
//   chain      true for one decision of a hand played street by street (continuation
//              betting, Play the hand), with `next`: the spot of the street after it.
//              Whatever the answer, the hand goes on to `next` on the same table. The
//              hand is one item: it is recorded, logged and scored once, on its last
//              decision, under the first spot's key, and is right only when every
//              decision was. `recap: { play, why }` words it in a list of misses.
//              A missed hand is not asked again in the same round. `line` is the answer
//              the hand goes on with, and the next spot's `storyOther` its story for a
//              player who tapped the other one.
//   either     true when the book gives no rule here and both answers are accepted:
//              the verdict says "Either is fine."                            (optional)
import { h, shuffle } from './dom.js';
import { dealSuits, handTag } from './components.js';
import { record, recordTime, recordLeak, stat, batch, logAnswer, logOf } from './store.js';
import { noteFilter } from './nav.js';
import { roundNote } from './trend.js';
import {
  ROUND, newRound, nextItem, missesOf, score, roundOver, roundSummary, boxWeight, onKeys,
  drillFrame, promptCard, verdictText, orderAnswers, playLike, midSentence, roundKey, saveRound, loadRound, clearRound, leaveText, playoutOn,
} from './drill.js';
import { readSpot, tableView, spotLine, readsList, optionLabel, optionPhrase, storySoFar, storyLine } from './table.js';
import { factorList, setMath, rangeLens } from './feedback.js';
import { nextSteps } from './chapters.js';

const DEFAULT_QUESTION = {
  1: 'Raise or fold?',
  2: 'What is your play?',
  3: 'They 3-bet. What now?',
  4: 'They 4-bet. What now?',
};

const RAISES = new Set(['raise', 'open', 'iso', '3bet', '4bet', 'jam']);
const FLATS = new Set(['call', 'limp', 'check', 'pass']);

/** The kind of mistake a wrong answer is, when the spot does not say. */
export function inferLeak(spot, id) {
  const right = spot.correct;
  if (id === 'fold') return 'tight';
  if (right.every((x) => x === 'fold')) return RAISES.has(id) || FLATS.has(id) ? 'loose' : null;
  if (FLATS.has(id) && right.every((x) => RAISES.has(x))) return 'passive';
  if (RAISES.has(id) && right.every((x) => FLATS.has(x))) return 'wild';
  return null;
}

const keyOf = (s) => s.key || s.id;

/** The part of a question in several parts at depth `n`: 1 is the spot's `size`, 2 its `then`, and so on. */
export const partAt = (s, n = 1) => {
  let part = s.size;
  for (let i = 1; i < n && part && part.then; i++) part = part.then;
  return part;
};

/**
 * An answer to a part of a question in several parts (`size.follow`), where
 * `result` is { id, at } so far: { next } when it is right and a part comes
 * after it (asked on the same table), else { done }, the finished result. A
 * miss ends the spot at the part it was made on.
 */
export function followAnswer(spot, result, sizeId) {
  const at = result.at || 1;
  const part = partAt(spot, at);
  const ok = sizeId === part.correct;
  if (ok && part.then) return { next: { ...result, at: at + 1 } };
  return { done: { id: result.id, ok, playOk: ok, sizeId, sizeOk: ok, at, leak: null } };
}

/** Where a round kept through a reload picks up: 'done', 'size' (the part it was on) or 'ask'. */
export const resumePhase = (phase, spot, result) => (phase === 'done' && result ? 'done' : phase === 'size' && result && spot.size ? 'size' : 'ask');

/**
 * Deals from a fixed list of spots. The whole list goes round before any spot
 * comes up again, and the least settled spots come out first.
 */
export function deckOf(spots, topic, bucket) {
  return (round) => {
    const sig = spots.map(keyOf).join('|');
    if (round.deckSig !== sig || !round.deck || !round.deck.length) {
      // A weighted shuffle: the heavier a spot, the nearer the front it tends to land.
      const order = spots
        .map((s) => ({ s, at: Math.random() ** (1 / boxWeight(stat(s.topic || topic, s.bucket || bucket, keyOf(s)))) }))
        .sort((x, y) => y.at - x.at)
        .map((x) => x.s);
      // A reshuffle must not open with the spot just played.
      const last = round.recent[round.recent.length - 1];
      if (order.length > 1 && keyOf(order[0]) === last) order.push(order.shift());
      round.deck = order;
      round.deckSig = sig;
    }
    // A round picked up after a reload holds its deck as keys: turn them back into spots.
    if (round.deck.some((s) => typeof s === 'string')) {
      round.deck = round.deck.map((s) => (typeof s === 'string' ? spots.find((x) => keyOf(x) === s) : s)).filter(Boolean);
      if (!round.deck.length) return spots[0];
    }
    // Written down, the deck is just its keys (a spot may hold working parts that cannot be saved).
    round.deck.toJSON = function keys() { return this.map(keyOf); };
    return round.deck.shift();
  };
}

/** The spots named in `only` (a list of keys), or all of them. */
export const pickSpots = (spots, only) => {
  const some = only && only.length ? spots.filter((s) => only.includes(keyOf(s))) : [];
  return some.length ? some : spots;
};

/**
 * cfg: { title, back, topic, bucket, total (a number, or a function of nothing; 12 when left out),
 *        next(round), criteria?,
 *        log?: the exercise id for the history, or (spot) => ids,
 *        filter?: { options, get(), set(v), label, hint? }: chosen from the chip at the top; a
 *                 new choice is a new round. An option may be `disabled`, and may give the
 *                 chip a shorter wording than the sheet (`chip`),
 *        key?: the name the round is kept under when the address and filter are not enough
 *              (a round of chosen spots, say),
 *        depth?, onAnswer?(spot, result),
 *        banner?: a line above the first question, steps?: where to go after the round,
 *        retry?: false for a round with no second tries and no misses carried over
 *                (the simulator follows a miss with another hand of the same kind instead),
 *        seed?(round, lastRound): called on every new round, to plan it,
 *        fresh?: false when a first meeting here must not use up the day's new items,
 *        tell?({ spot, info, result }): parts of the feedback to replace ({ why, note, source, chose }),
 *        follow?(spot, result, round): the next decision of the same hand, when it goes on,
 *        playout?: true to play each hand out on the table, from the deal to the learner's
 *                  decision, before the question is asked (frame.watch in drill.js). A round
 *                  picked back up opens at the decision,
 *        summary?(round): more for the end-of-round screen ({ kinds, note, leak, carried }) }
 */
export function spotDrill(root, cfg) {
  let round;
  let spot;
  let info;
  let view;
  let choices;
  let phase; // 'ask' | 'size' | 'done' | 'summary'
  let result;
  let suits;
  let second; // true while a missed spot is having its second try
  let carried; // true for a miss brought over from the last round
  let resumed = false; // true for the first question of a round picked back up
  let follow = null; // the next decision of the hand on the table, when the action comes back
  let chained = false; // true while that next decision is being asked
  let watcher = null; // the hand being played out before its question, while it is
  let first = null; // the first decision of a hand played street by street (spot.chain)
  let slipped = false; // true once a decision of that hand has been missed
  let t0;

  const filter = cfg.filter || null;
  const key = () => cfg.key || roundKey(filter ? filter.get() : '');
  const frame = drillFrame(root, {
    back: cfg.back,
    quit: () => {
      if (phase === 'summary' || !leaveText(round)) return null;
      return {
        title: 'Leave this round?',
        text: `${Math.min(round.i, round.total)} of ${round.total} answered. Your answers so far are counted either way.`,
        end: () => clearRound(key()),
      };
    },
  });
  const main = frame.main;

  const isCustom = (id) => spot.options.some((o) => typeof o !== 'string' && o.id === id);
  const phraseIn = (s, at, id) => {
    const custom = s.options.find((o) => typeof o !== 'string' && o.id === id);
    return custom ? custom.label : optionPhrase(id, at);
  };
  const phrase = (id) => phraseIn(spot, info, id);
  // "to fold", "not to 3-bet": the choice as it reads after "You chose".
  const inf = (p) => (p.startsWith('not ') ? `not to ${p.slice(4)}` : `to ${p}`);
  // The play with its size, where it has one: "3-bet to 10.5bb".
  const playIn = (s, at, id) => {
    const p = phraseIn(s, at, id);
    const size = s.size && s.size.when === id ? s.size.options.find((o) => o.id === s.size.correct) : null;
    if (size && s.size.follow) {
      // Every part of the question, in order: "Him, then dry, then medium".
      const parts = [];
      for (let part = s.size; part; part = part.then) parts.push(midSentence(part.options.find((o) => o.id === part.correct).label));
      return [p, ...parts].join(', then ');
    }
    return size && !/\d/.test(p) ? `${p} to ${size.label}` : p;
  };
  // The part of a question in several parts that is being asked (1 is `size`, 2 its `then`).
  const part = () => partAt(spot, (result && result.at) || 1);
  const total = () => cfg.total ?? ROUND;

  function start(carry = [], last = null) {
    round = newRound(total(), { carry });
    round.leaks = {};
    round.rules = new Set();
    resumed = false;
    follow = null;
    if (cfg.seed) cfg.seed(round, last);
    ask();
  }

  const labelled = (s, at) => s.options.map((o) => (typeof o === 'string' ? { id: o, label: (s.labels || {})[o] || optionLabel(o, at) } : o));

  /** Opens the drill: the round left unfinished under this filter, or a new one. */
  function begin() {
    const saved = loadRound(key());
    const x = saved ? saved.extra : null;
    if (!saved || !x.spot || !Array.isArray(x.order) || !Array.isArray(x.spot.options)) return start();
    round = saved.round;
    round.leaks = round.leaks || {};
    round.rules = round.rules instanceof Set ? round.rules : new Set();
    spot = x.spot;
    second = !!x.second;
    carried = !!x.carried;
    follow = x.follow || null;
    chained = !!x.chained;
    first = x.root || spot;
    slipped = !!x.slipped;
    result = x.result || null;
    phase = resumePhase(x.phase, spot, result);
    resumed = phase === 'ask' && round.i > 0;
    seat(false);
    const all = labelled(spot, info);
    choices = x.order.map((id) => all.find((o) => o.id === id)).filter(Boolean);
    if (choices.length !== all.length) choices = all;
    if (phase !== 'ask' && view) {
      view.finish();
      if (phase === 'done') ring();
    }
    draw();
  }

  /** Puts the spot on the table. */
  function seat(animate, sameCards = false) {
    info = spot.hero ? readSpot(spot) : null;
    // A hand that goes on keeps the cards it was dealt.
    if (!sameCards || !suits) suits = spot.hero && spot.hero.hand ? dealSuits(spot.hero.hand) : null;
    // A hand that is watched plays from the deal; one that goes on, from your own last action.
    const playout = animate && !!cfg.playout && playoutOn() && !!spot.hero && !spot.hideSeats;
    const from = playout && sameCards ? Math.max(0, info.frames.map((f) => (f.step ? f.step.seat : null)).lastIndexOf(spot.hero.seat)) : 0;
    // Stacks are drawn only when the spot gives one: at 100bb all round they are noise.
    view = spot.hero ? tableView(spot, info, { suits, animate, hideSeats: !!spot.hideSeats, plain: !spot.stacks && !spot.hero.stack, playout, startAt: from }) : null;
    watcher = playout ? {} : null;
    t0 = performance.now();
  }

  // The cards the spot is about are ringed with the answer. In a question of several parts
  // they go with the later parts: a miss on the first part rings nothing.
  const ring = () => { if (!(spot.size && spot.size.follow && !result.sizeId)) view.reveal(); };

  const keep = () => saveRound(key(), round, {
    spot, second, carried, phase, result, follow, chained, order: choices.map((o) => o.id),
    ...(spot.chain ? { root: first, slipped } : {}),
  });

  function ask() {
    const dealt = nextItem(round, cfg.next);
    spot = dealt.item;
    second = dealt.second;
    carried = dealt.carried;
    // A spot carried over from the last round is not dealt a second time from the deck.
    if (carried && Array.isArray(round.deck)) {
      const rest = round.deck.filter((s) => (typeof s === 'string' ? s : keyOf(s)) !== keyOf(spot));
      round.deck.splice(0, round.deck.length, ...rest);
    }
    chained = false;
    first = spot;
    slipped = false;
    put(false);
  }

  /** Seats the spot and asks it. `sameHand` is the next decision of the hand already on the table. */
  function put(sameHand) {
    seat(true, sameHand);
    choices = labelled(spot, info);
    // One fixed order: fold, call, raise; seats in table order; sizes ascending.
    // Written answers have no such order, so they come out shuffled and the position is no clue.
    const fixed = spot.shuffle === false ? choices : orderAnswers(choices);
    choices = spot.shuffle === true || !fixed ? shuffle(choices) : fixed;
    result = null;
    phase = 'ask';
    keep();
    draw();
  }

  function answer(id) {
    if (phase !== 'ask' || watcher) return;
    resumed = false;
    const ok = spot.correct.includes(id);
    // The right raise still needs the right size.
    if (ok && spot.size && spot.size.when === id) {
      result = { id };
      phase = 'size';
      if (view) view.finish();
      keep();
      return draw();
    }
    // `leaks: { call: false }` says a wrong answer is no habit to name: the usual play, wrong only here.
    const named = (spot.leaks || {})[id];
    finish({ id, ok, playOk: ok, leak: ok || named === false ? null : named || inferLeak(spot, id) });
  }

  function answerSize(sizeId) {
    if (phase !== 'size') return;
    if (spot.size.follow) {
      const step = followAnswer(spot, result, sizeId);
      // A right answer with a part to come asks it, on the same table.
      if (step.next) {
        result = step.next;
        keep();
        return draw();
      }
      return finish(step.done);
    }
    const sizeOk = sizeId === spot.size.correct;
    record('table', 'sizes', spot.size.key, sizeOk, { countsToday: false });
    finish({ id: result.id, ok: sizeOk, playOk: true, sizeId, sizeOk, leak: sizeOk ? null : 'size' });
  }

  function finish(res) {
    const ms = performance.now() - t0;
    result = res;
    phase = 'done';
    if (view) {
      view.finish();
      ring();
    }
    // A hand played street by street is one item, kept under its first decision.
    const chain = !!spot.chain;
    const item = chain && first ? first : spot;
    if (chain && !res.ok) slipped = true;
    const whole = chain ? !slipped : res.ok;
    const topic = item.topic || cfg.topic;
    const bucket = item.bucket || cfg.bucket;
    // When the hand goes on (your raise is re-raised), this was its first decision, not its last.
    // A hand played street by street goes on whatever the answer.
    follow = chain ? spot.next || null : !second && res.ok && cfg.follow ? cfg.follow(spot, res, round) || null : null;
    // The next street is told as supposed ("Say you bet") when the tap was not what the hand does.
    if (chain && follow && spot.line && res.id !== spot.line && follow.storyOther) follow = { ...follow, story: follow.storyOther };
    // An obvious hand is not an item of its chapter's drill: it joins the review schedule only
    // if it is on it already. A mistake on one still counts as a leak and in the history.
    const skip = spot.easy && !stat(topic, bucket, keyOf(item));
    batch(() => {
      // The hand is marked on the play. A wrong size is kept against the size, not the hand.
      if (!skip && !(chain && follow)) record(topic, bucket, keyOf(item), chain ? whole : res.playOk, cfg.fresh === false ? { fresh: false } : {});
      if (spot.quick && !second) recordTime(topic, bucket, ms);
      // A hand is one answer in the history, however many decisions it has.
      if (cfg.log && !second && !follow) logAnswer(logIds(), whole ? 1 : 0, round.t);
    });
    if (res.leak && !second) {
      recordLeak(res.leak);
      round.leaks[res.leak] = (round.leaks[res.leak] || 0) + 1;
      const rule = res.leak === 'size' ? (spot.size || spot).rule : null;
      if (rule) round.rules.add(rule);
    }
    if (cfg.onAnswer) cfg.onAnswer(spot, res, round);
    // A hand that goes on is scored once, on its last decision.
    if (!follow) score(round, keyOf(item), whole, spot.quick ? ms : null, item, { slip: res.playOk && !res.ok });
    // With no second tries, a miss is followed by another hand of its kind (see cfg.seed and cfg.next).
    if (cfg.retry === false) round.retry = [];
    // A hand played street by street is long: a missed one is not played again in the same round.
    if (chain) round.retry = round.retry.filter((r) => r.key !== keyOf(item));
    keep();
    // Nothing moves on by itself: the feedback stays until Next is tapped.
    draw();
  }

  const logIds = () => (typeof cfg.log === 'function' ? cfg.log(spot.chain && first ? first : spot) : [cfg.log]);

  function advance() {
    if (follow) {
      // The action comes back: the same hand, the same table, the next decision.
      // A second try of a hand played street by street stays a second try to its last street.
      if (!follow.chain) second = false;
      spot = follow;
      follow = null;
      carried = false;
      chained = true;
      return put(true);
    }
    if (!roundOver(round)) return ask();
    result = null;
    phase = 'summary';
    clearRound(key());
    const log = cfg.log ? logIds()[0] : null;
    const last = round;
    roundSummary(main, round, {
      back: cfg.back,
      // The next round opens with what this one missed.
      again: () => start(cfg.retry === false ? [] : missesOf(last), last),
      ...(cfg.retry === false ? { carried: false } : {}),
      note: log ? roundNote(logOf(log), round.i, round.right) : null,
      next: cfg.steps ? cfg.steps(round) : nextSteps(log, { missed: round.misses.length > 0 }),
      ...(cfg.summary ? cfg.summary(round) : {}),
      missRow: (s, miss) => {
        const at = s.hero ? readSpot(s) : { toCall: 0, level: 2, callers: [], limpers: [] };
        const play = s.recap ? s.recap.play : s.correct.map((id) => playIn(s, at, id)).join(' or ');
        const said = play.startsWith('not ') ? `Do ${play}` : play.replace(/^./, (c) => c.toUpperCase());
        return [
          [
            s.hero && s.hero.hand ? handTag(s.hero.hand) : null,
            s.hero && s.hero.seat && !s.hideSeats ? h('span', { class: 'tag' }, s.hero.seat) : null,
            s.title ? h('span', { class: 'misses__title' }, s.title) : null,
            h('span', { class: 'misses__play' }, said),
          ],
          miss && miss.slip && s.size ? `Right play, wrong size. ${s.size.why}` : s.recap ? s.recap.why : [].concat(s.whyAll || s.why || []).join(' '),
        ];
      },
    });
  }

  /** What the frame's feedback needs to say about this answer. */
  function told() {
    const sizeMiss = result.sizeId && !result.sizeOk;
    const label = (id) => part().options.find((o) => o.id === id).label;
    const extra = (from) => (typeof from.explain === 'function' ? from.explain(result.sizeId || result.id) || '' : '');
    let head;
    let chose = null;
    if (sizeMiss && spot.size.follow) {
      const right = midSentence(label(part().correct));
      head = verdictText({ ok: false, play: right });
      chose = `You chose ${midSentence(label(result.sizeId))}.`;
    } else if (sizeMiss) {
      head = verdictText({ ok: false, size: label(spot.size.correct) });
      chose = `You chose ${label(result.sizeId)}. ${extra(spot.size)}`.trim();
    } else if (result.ok) {
      const others = spot.correct.filter((id) => id !== result.id);
      head = verdictText({ ok: true, also: others.length && !result.sizeId && !isCustom(others[0]) ? `You could also ${phrase(others[0])}.` : null });
    } else if (isCustom(spot.correct[0])) {
      // A written answer that is a play is said as one: "The play: bluff 3-bet."
      const right = spot.correct.map(phrase);
      head = right.every(playLike)
        ? verdictText({ ok: false, leak: result.leak, play: right.map(midSentence).join(' or ') })
        : verdictText({ ok: false, leak: result.leak, answer: right.map(midSentence).join(' or ') });
      // A spot that is itself a size question can say what the wrong size would have suited.
      const mine = midSentence(phrase(result.id));
      chose = `${mine.length <= 28 ? `You chose ${mine.replace(/\.$/, '')}. ` : ''}${extra(spot)}`.trim();
    } else {
      head = verdictText({ ok: false, leak: result.leak, play: spot.correct.map((id) => playIn(spot, info, id)).join(' or ') });
      chose = `You chose ${inf(phrase(result.id))}.`;
    }
    const criteria = spot.criteria || cfg.criteria;
    const tools = [
      spot.lens && spot.lens.chart ? rangeLens(spot.lens.chart, spot.lens.hand) : null,
      spot.math ? setMath(spot.math) : null,
      spot.factors && criteria ? factorList(spot.factors, criteria) : null,
    ].filter(Boolean);
    const said = {
      verdict: head,
      // On a miss, a rule that is the same as one already learned says so (spot.link).
      why: sizeMiss ? part().why
        : result.ok && spot.whyAll ? spot.whyAll
          : !result.ok && spot.link ? `${spot.why} ${spot.link}` : spot.why,
      chose: chose || null,
      note: spot.note || null,
      more: tools.length
        ? { label: spot.lens && spot.lens.chart ? 'Show chart' : spot.math ? 'Show the sum' : 'Show the reasons', node: tools }
        : null,
    };
    if (spot.terse && !result.ok) Object.assign(said, { verdict: 'Not quite.', chose: null });
    if (spot.either && result.ok) {
      said.verdict = 'Either is fine.';
      // The hand goes on one way whatever was tapped: say so when it was the other.
      if (spot.next && spot.line && result.id !== spot.line) said.why = `${said.why} The hand plays on with a ${spot.line}.`;
    }
    // A drill may word the reason by the mistake made, and say where it is taught.
    return cfg.tell ? { ...said, ...cfg.tell({ spot, info, result, said }) } : said;
  }

  function draw() {
    const sizing = phase === 'size';
    const done = phase === 'done';
    const sized = done && result.sizeId;
    const limpers = info && info.level === 1 ? info.limpers.length : 0;
    const callers = info && info.level === 2 ? info.callers.length : 0;
    const question = sizing ? part().question
      : spot.question
      || (limpers ? `${limpers === 1 ? 'A limper' : `${limpers} limpers`} in front. What is your play?`
        : callers ? `A raise and ${callers === 1 ? 'a caller' : `${callers} callers`}. What is your play?`
        : DEFAULT_QUESTION[info ? info.level : 2]);
    const banner = second ? 'You missed this one earlier. Try it again.'
      : resumed ? 'Carrying on where you left off.'
        : carried ? 'From your last round.'
          : spot.banner || (round.i === 0 && !chained ? (typeof cfg.banner === 'function' ? cfg.banner(round) : cfg.banner) : null);
    const zones = {
      round,
      chip: filter ? {
        label: filter.label,
        hint: filter.hint || null,
        value: filter.get(),
        options: filter.options,
        started: round.i > 0,
        // A new choice is a new round: the answers so far are already saved.
        onChange: (v) => { clearRound(key()); filter.set(v); noteFilter(v); begin(); },
      } : null,
      // With no table, the question itself is the picture: it sits where the table would.
      stage: spot.hero ? view.el : promptCard(h('p', { class: 'pcardbox__q' }, question)),
      facts: spot.hero ? spotLine(spot, info, {
        hideSeat: !!spot.hideSeats && !done,
        depth: !(spot.hideDepth && !done) && !!(cfg.depth || spot.math || spot.stacks || spot.hero.stack),
      }) : null,
    };
    if (watcher && phase === 'ask') {
      // The hand is played out first. The question and the answers come when the action reaches you.
      const { facts, ...scene } = zones;
      watcher = frame.watch({
        ...scene,
        view,
        line: (at) => storyLine(storySoFar(spot, info, at)),
        onDone: () => {
          watcher = null;
          t0 = performance.now();
          draw();
        },
      });
      return;
    }
    if (done) {
      frame.feedback({
        ...zones,
        answers: sized ? part().options : choices,
        picked: sized ? result.sizeId : result.id,
        correct: sized ? [part().correct] : spot.correct,
        ok: result.ok,
        ...told(),
        onNext: advance,
        nextLabel: follow ? 'Play on' : roundOver(round) ? 'See the round' : 'Next',
      });
    } else {
      frame.ask({
        ...zones,
        banner,
        ask: spot.hero ? question : null,
        notes: spot.hero && !sizing ? readsList(spot) : null,
        answers: sizing ? part().options : choices,
        onPick: sizing ? answerSize : answer,
        layout: (sizing ? part().layout : spot.layout) || null,
      });
    }
  }

  // At a desk, Enter or Space moves on, and the number keys answer.
  const next = () => (phase === 'done' ? advance() : watcher && watcher.tap ? watcher.tap() : false);
  const nth = (n) => () => {
    const opts = phase === 'size' ? part().options : phase === 'ask' && !watcher ? choices : [];
    if (!opts[n]) return false;
    return phase === 'size' ? answerSize(opts[n].id) : answer(opts[n].id);
  };
  const offKeys = onKeys({ enter: next, ' ': next, 1: nth(0), 2: nth(1), 3: nth(2), 4: nth(3), 5: nth(4), 6: nth(5) });
  begin();
  return offKeys;
}
