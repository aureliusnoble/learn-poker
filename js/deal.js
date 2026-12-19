// What "Play hands" deals, and in what order. No page is drawn here: the
// simulator (play.js) asks this module for a round's plan and for each hand,
// and the tests ask it the same way.
//
// Every hand comes from the one registry (sources.js) and is answered by the
// one answer function (advise.js). A hand is dealt only when every lesson that
// teaches it is done; `done(lessonId)` says so.
//
// A round is planned before its first hand (planRound): how many hands of
// each kind, which are plain folds and plain plays, and the kinds missed last
// round first. Everything kept on the round is plain data, so a round
// survives a reload.
import { pick, shuffle, weightedPick } from './dom.js';
import { stat, logOf } from './store.js';
import { recent } from './trend.js';
import { readSpot, bb } from './table.js';
import { OPEN_SIZE_BB } from './ranges.js';
import { advise, asHand, WRITTEN } from './advise.js';
import { KINDS, kindOf, sourceFor } from './sources.js';
import { players, chapterOn, spotFits, spotAtTable } from './players.js';
import { CHAPTERS } from './chapters.js';

/** Whether a lesson has been finished: the unit the chapter paths use. */
export const lessonDone = (id) => !!stat('guide', 'done', id);

// The sources each kind of hand is dealt from. The first is the kind's own
// drill; the plain folds and plain plays are made from its tables.
const ROUTES = {
  open: ['open-drill'],
  steal: ['bl-steal', 'bl-spots'],
  limp: ['limp-drill', 'limp-spots'],
  raised: ['call-drill', 'call-sets', 'call-spots'],
  squeeze: ['sq-drill', 'sq-spots'],
  defend: ['bl-defend', 'bl-spots'],
  threebet: ['tb-spots'],
  fourbet: ['tb-spots'],
};
const isDeck = (route) => route.endsWith('-spots');
const deckHas = (route, kind, done) => {
  const src = sourceFor(route);
  return [...WRITTEN.values()].some((w) => w.deck.topic === src.topic && w.deck.bucket === src.bucket && w.deck.kind(w.spot) === kind && w.deck.needs(w.spot).every(done) && spotFits(w.spot));
};
// A kind whose chapter has no path at your table (js/players.js) is not dealt.
const usable = (kind, done) => (!chapterOn(kindOf(kind).chapter) ? [] : ROUTES[kind]).filter((route) => {
  const src = sourceFor(route);
  if (!src || !src.sim || !src.sim.ready(done)) return false;
  return !isDeck(route) || deckHas(route, kind, done);
});

/** The kinds of hand that can be dealt now, of one chapter (`focus`) or of all. */
export function kindsReady(done = lessonDone, focus = 'ALL') {
  return KINDS.filter((k) => (focus === 'ALL' || k.chapter === focus) && usable(k.id, done).length > 0);
}

/** The chapters that have hands to play, in book order. */
export const chaptersReady = (done = lessonDone) => CHAPTERS.filter((c) => kindsReady(done, c.id).length > 0);

// ---- The plan

// BASE FIRST (round 4). The two bases as kinds of hand: nobody is in (opening)
// and a raise in front. Until the base drills are ticked (baseTicked in
// chapters.js) the simulator passes these as `base`, and at least half of a
// round is theirs when either can be dealt. This floor comes before the cap
// on one kind (MOST): with one base kind to deal, it takes the half.
export const BASE_KINDS = ['open', 'raised'];
export const BASE_SHARE = 1 / 2;

// No kind is over this share of a round, or under half its fair share.
export const MOST = 0.4;
const FOLD_SHARE = 1 / 4; // plain folds
const CLEAR_SHARE = 1 / 6; // plain plays

/** The most hands of one kind a round of `total` may hold, with `kinds` kinds to deal. */
export const mostOf = (total, kinds) => (kinds * MOST > 1 ? Math.floor(total * MOST) : total);

/** How often each kind was missed lately in Play hands: 0 to 1, 0 until there are a few answers. */
export function missRates(ids) {
  const rates = {};
  for (const id of ids) {
    const r = recent(logOf(`sim/${id}`));
    rates[id] = r.n >= 4 ? 1 - r.right / r.n : 0;
  }
  return rates;
}

/**
 * Each kind's share of a round. A kind missed more gets more, within bounds:
 * none over MOST of the round (when there are enough kinds for that to be
 * possible), none under half its fair share.
 */
export function sharesOf(ids, rates = {}) {
  const base = ids.map((id) => kindOf(id).weight);
  const sum = base.reduce((a, b) => a + b, 0);
  const fair = base.map((w) => w / sum);
  let share = ids.map((id, i) => fair[i] * (1 + (rates[id] || 0)));
  const total = share.reduce((a, b) => a + b, 0);
  share = share.map((s) => s / total);
  const capped = ids.length * MOST > 1;
  // Clamp, hand what was cut to the kinds still free, and go round until it settles.
  for (let pass = 0; pass < 8; pass++) {
    const lo = fair.map((f) => f / 2);
    const fixed = share.map((s, i) => (capped && s > MOST ? MOST : s < lo[i] ? lo[i] : null));
    if (fixed.every((f) => f == null)) break;
    const held = fixed.reduce((a, f) => a + (f || 0), 0);
    const free = share.reduce((a, s, i) => a + (fixed[i] == null ? s : 0), 0);
    share = share.map((s, i) => (fixed[i] != null ? fixed[i] : free ? (s / free) * (1 - held) : s));
  }
  return Object.fromEntries(ids.map((id, i) => [id, share[i]]));
}

/**
 * A round's plan: one slot a hand, { kind, mode }. `mode` is 'fold' for a
 * plain fold, 'clear' for a plain play, 'edge' for a hand from the kind's own
 * drill, which leans to the borderline. The kinds in `first` (missed last
 * round) lead the round. `base`: the kinds that get at least half the round
 * between them (see BASE FIRST above).
 */
export function planRound(total, ids, { rates = {}, first = [], base = [] } = {}) {
  if (!ids.length) return [];
  const share = sharesOf(ids, rates);
  // Evenly spaced picks through the shares: each kind gets its share, rounded up or down.
  const at = Math.random();
  const slots = [];
  let from = 0;
  for (const id of shuffle(ids)) {
    const to = from + share[id] * total;
    for (let j = Math.ceil(from - at); j + at < to - 1e-9; j++) if (j >= 0 && slots.length < total) slots.push({ kind: id, mode: 'edge' });
    from = to;
  }
  while (slots.length < total) slots.push({ kind: weightedPick(ids, (id) => share[id]), mode: 'edge' });
  // Rounding must not carry a kind over the most a round may hold.
  const count = (list, k) => list.filter((s) => s.kind === k).length;
  const most = mostOf(total, ids.length);
  for (const id of ids) {
    while (count(slots, id) > most) {
      const to = ids.filter((k) => k !== id && count(slots, k) < most).sort((a, b) => count(slots, a) / share[a] - count(slots, b) / share[b])[0];
      if (!to) break;
      slots.find((s) => s.kind === id).kind = to;
    }
  }
  // Base first: hands move from the other kind with the most to the base kind with the fewest.
  const favoured = base.filter((id) => ids.includes(id));
  const based = (list) => list.filter((s) => favoured.includes(s.kind)).length;
  while (favoured.length && based(slots) < Math.ceil(total * BASE_SHARE)) {
    const from = ids.filter((k) => !favoured.includes(k) && count(slots, k) > 0).sort((a, b) => count(slots, b) - count(slots, a))[0];
    if (!from) break;
    const to = favoured.slice().sort((a, b) => count(slots, a) - count(slots, b))[0];
    slots.find((s) => s.kind === from).kind = to;
  }
  let plan = shuffle(slots);
  // New hands of the kinds missed last round come first.
  const lead = [];
  for (const kind of first) {
    const i = plan.findIndex((s) => s.kind === kind);
    if (i >= 0) lead.push(...plan.splice(i, 1));
    else if (ids.includes(kind)) {
      // The plan gave it no hand this round: it takes one from the kind with the most.
      // (Not from a base kind, while the bases are favoured.)
      const top = ids.filter((k) => !favoured.includes(k) || favoured.includes(kind)).sort((a, b) => count(plan, b) - count(plan, a))[0];
      const j = plan.findIndex((s) => s.kind === top);
      if (j >= 0 && count(plan, top) > 1) { plan.splice(j, 1); lead.push({ kind, mode: 'edge' }); }
    }
  }
  // Plain folds and plain plays are made from a drill's tables, so only kinds with a drill have them.
  const plainable = shuffle(plan.filter((s) => !isDeck(ROUTES[s.kind][0])));
  const folds = Math.round(total * FOLD_SHARE);
  const clears = Math.round(total * CLEAR_SHARE);
  plainable.slice(0, folds).forEach((s) => { s.mode = 'fold'; });
  plainable.slice(folds, folds + clears).forEach((s) => { s.mode = 'clear'; });
  plan = [...lead, ...plan];
  return plan;
}

/**
 * After a miss: a later hand of the round becomes another of the same kind,
 * near the same edge (the same seat against the same raiser, where there is
 * one). Returns true when a slot was found. A kind already at MOST of the
 * round is left as it is.
 */
export function oweAnother(round, hand) {
  const plan = round.plan || [];
  const kind = hand.kind;
  if (plan.filter((s) => s.kind === kind).length >= mostOf(plan.length, new Set(plan.map((s) => s.kind)).size)) return false;
  // Not the very next hand: one or two others come between.
  const from = round.i + 2;
  // While the bases are favoured, a miss of another kind does not take a base hand's place below their half.
  const base = round.base || [];
  const floor = base.length && !base.includes(kind) && plan.filter((s) => base.includes(s.kind)).length <= Math.ceil(plan.length * BASE_SHARE);
  const open = (s) => !s.owed && s.kind !== kind && !(floor && base.includes(s.kind));
  let at = -1;
  for (let i = from; i < plan.length; i++) if (open(plan[i])) { at = i; break; }
  if (at < 0) {
    const same = plan.findIndex((s, i) => i >= from - 1 && !s.owed && s.kind === kind);
    if (same < 0) return false;
    at = same;
  }
  const info = readSpot(hand);
  plan[at] = { kind, mode: 'edge', owed: true, near: { seat: hand.hero.seat, villain: info.villain || null } };
  return true;
}

// ---- One hand

// Hands nobody plays, and hands everybody plays. What to do with them is still
// asked of the answer function: these lists only say which cards to deal.
const TRASH = ['72o', '82o', '83o', '92o', '93o', '94o', 'T2o', 'T3o', 'J2o', 'J3o', 'Q2o', '62o', '73o', '84o', '32o', '42o', '52o', '63o'];
const PREMIUM = ['AA', 'KK', 'QQ', 'AKs', 'AA', 'KK'];
// The types a seat that has folded may carry: the ones the reads lesson names.
const IDLE_TYPES = ['nit', 'tag', 'lag', 'rec'];
const IDLE_LESSON = 'tb-reads';
const IDLE_SHARE = 0.3;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const verdict = (a) => ({ kind: a.kind, key: a.key, correct: a.correct, size: a.size ? a.size.correct : null, needs: a.source.needs });

/**
 * A read on a seat that has already folded: something to see that changes
 * nothing, as at a real table. It is kept only when the answer function gives
 * the same answer with it as without.
 */
function withIdleRead(table, advice, done) {
  if (table.id || !done(IDLE_LESSON) || Math.random() > IDLE_SHARE) return null;
  const info = readSpot(table);
  const reads = table.reads || {};
  const last = info.frames[info.frames.length - 1].seats;
  const gone = info.order.filter((s) => s !== table.hero.seat && last[s].status === 'folded' && !reads[s] && !(table.notes || {})[s]);
  if (!gone.length) return null;
  const seat = pick(gone);
  const dressed = { ...table, reads: { ...reads, [seat]: pick(IDLE_TYPES) } };
  const again = advise(dressed);
  if (!again || !same(verdict(again), verdict(advice))) return null;
  return { table: dressed, advice: again, idle: seat };
}

/** The mark of one dealt hand, to tell it from every other in the round: the cards, the seat and the action. */
export const markOf = (hand) => `${hand.hero.seat}|${hand.hero.hand}|${JSON.stringify(hand.action || [])}`;

/** One try at a hand of `kind`: null when the table drawn is not one that may be dealt. */
function draw(kind, mode, round, done) {
  const routes = usable(kind, done);
  const plainHand = mode !== 'edge';
  const from = plainHand ? routes.filter((r) => !isDeck(r)).slice(0, 1) : routes;
  if (!from.length) return null;
  const src = sourceFor(weightedPick(from, (r) => sourceFor(r).sim.weight));
  let table = src.sim.deal(round, done);
  if (!table || !table.hero) return null;
  // At a smaller table, only hands whose seats all sit there, dealt there.
  const count = players();
  if (count < 6) {
    if (!spotFits(table, count)) return null;
    table = spotAtTable(table, count);
  }
  if (plainHand) table = { ...table, hero: { ...table.hero, hand: pick(mode === 'fold' ? TRASH : PREMIUM) } };
  let advice = advise(table);
  if (!advice || advice.kind !== kind) return null;
  // Nothing untaught: every lesson the hand needs is done, and short tables wait for chapter 1.
  if (!advice.source.needs.every(done)) return null;
  if ((table.players || 6) !== 6 && !done('table-seats')) return null;
  const folds = advice.correct.every((id) => id === 'fold');
  if (mode === 'fold' && !folds) return null;
  if (mode === 'clear' && advice.correct.includes('fold')) return null;
  const idle = withIdleRead(table, advice, done);
  if (idle) ({ table, advice } = idle);
  const hand = asHand(table, advice);
  if (idle) hand.idle = idle.idle;
  if (plainHand) hand.easy = true;
  hand.mode = mode;
  return hand;
}

// ---- A hand that goes on
//
// The worked hands where your raise is re-raised begin after you have raised.
// Now and then one is dealt from its beginning instead: first the raise (the
// opening ranges decide it, or the steal rule), and when that is played right,
// the re-raise comes back as the second decision of the same hand.
export const CHAIN_SHARE = 0.85;

/**
 * The first decision of a written hand in which the hero opens and is 3-bet:
 * the same table before anyone has acted, with `then` naming the written hand
 * that follows. Null unless the book raises the hand there to the size the
 * written hand shows, and the lessons for that raise are done.
 */
export function openingOf(hand, done = lessonDone) {
  const w = hand.id ? WRITTEN.get(hand.id) : null;
  if (!w) return null;
  const spot = w.spot;
  const [seat, act, to] = (spot.action || [])[0] || [];
  if (readSpot(spot).level !== 3 || seat !== spot.hero.seat || act !== 'raise') return null;
  // At a smaller table the hand was dealt there, so its first decision is too.
  const table = { players: players() < 6 ? players() : spot.players || 6, hero: spot.hero, action: [] };
  if (spot.reads) table.reads = spot.reads;
  if (spot.notes) table.notes = spot.notes;
  const advice = advise(table);
  if (!advice || (advice.kind !== 'open' && advice.kind !== 'steal')) return null;
  if (advice.correct.length !== 1 || advice.play !== 'raise' || advice.sizeBb !== bb(to) || to !== OPEN_SIZE_BB) return null;
  if (!advice.source.needs.every(done)) return null;
  if (table.players !== 6 && !done('table-seats')) return null;
  const first = asHand(table, advice);
  first.then = hand.id;
  first.mode = 'edge';
  return first;
}

/**
 * The second decision of a hand dealt by openingOf: the written hand itself,
 * on the same table. Null for any other hand.
 */
export function followOf(hand) {
  const w = hand.then ? WRITTEN.get(hand.then) : null;
  if (!w) return null;
  const { id, players: size, hero, action, reads, notes, stacks, sizeBase } = w.spot;
  const table = { id, players: players() < 6 ? players() : size || 6, hero, action };
  if (reads) table.reads = reads;
  if (notes) table.notes = notes;
  if (stacks) table.stacks = stacks;
  if (sizeBase) table.sizeBase = sizeBase;
  const next = asHand(table);
  if (!next) return null;
  next.chained = true;
  next.banner = 'The hand goes on.';
  return next;
}

/**
 * The next hand of the round. `ids` are the kinds that may be dealt. The slot
 * of the plan says which kind; of a few candidates the one that keeps the
 * hero's seats even (or, after a miss, sits nearest the hand missed) is dealt.
 * No hand is dealt twice in a round.
 */
export function dealHand(round, ids, done = lessonDone) {
  const seen = new Set(round.seen || []);
  const seats = round.seats || {};
  const plan = round.plan || [];
  const slot = plan[round.i] && ids.includes(plan[round.i].kind) ? plan[round.i] : { kind: weightedPick(ids, (id) => kindOf(id).weight), mode: 'edge' };
  const near = slot.near || null;
  const fit = (hand) => {
    let cost = (seats[hand.hero.seat] || 0) * 1.5 + Math.random();
    if (near) {
      if (hand.hero.seat === near.seat) cost -= 4;
      if (near.villain && readSpot(hand).villain === near.villain) cost -= 2;
    }
    return cost;
  };
  const gather = (kind, mode, tries, want) => {
    const found = [];
    for (let i = 0; i < tries && found.length < want; i++) {
      const hand = draw(kind, mode, round, done);
      if (hand && !seen.has(markOf(hand)) && !found.some((f) => markOf(f) === markOf(hand))) found.push(hand);
    }
    return found;
  };
  let found = gather(slot.kind, slot.mode, 40, near ? 6 : 4);
  if (!found.length && slot.mode !== 'edge') found = gather(slot.kind, 'edge', 40, 4);
  // A kind with nothing new left to deal gives its place to another.
  for (const other of shuffle(ids.filter((id) => id !== slot.kind))) {
    if (found.length) break;
    found = gather(other, 'edge', 30, 3);
  }
  if (!found.length) {
    // Every hand there is has been dealt this round (a focus on a few written hands): one comes round again.
    for (let i = 0; i < 200 && !found.length; i++) {
      const hand = draw(pick(ids), 'edge', round, done);
      if (hand) found.push(hand);
    }
  }
  if (!found.length) return null;
  let hand = found.sort((a, b) => fit(a) - fit(b))[0];
  const marks = [markOf(hand)];
  // Sometimes a hand where your raise is re-raised starts a step earlier, with the raise itself.
  if (hand.kind === 'threebet' && !slot.owed && Math.random() < CHAIN_SHARE) {
    const first = openingOf(hand, done);
    // Only where raises of that kind are being dealt too: a focus on one chapter stays on it.
    if (first && ids.includes(first.kind) && !seen.has(markOf(first))) {
      hand = first;
      marks.push(markOf(first));
    }
  }
  round.seen = [...seen, ...marks];
  round.seats = { ...seats, [hand.hero.seat]: (seats[hand.hero.seat] || 0) + 1 };
  return hand;
}
