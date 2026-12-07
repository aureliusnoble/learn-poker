// Drawing opponents: a player is a vector of dials taken from one real player (plus jitter), a personal taste, and a mood.
import { createSeededRandom } from '../vendor/holdem-core/index.js';
export function makeRng(seed) {
  const r = createSeededRandom(seed); let spare = null;
  const float = () => (r.int(1073741824) + 0.5) / 1073741824;
  return { int: (n) => r.int(n), float, normal() { if (spare !== null) { const s = spare; spare = null; return s; } const u = Math.sqrt(-2 * Math.log(float())), a = 2 * Math.PI * float(); spare = u * Math.sin(a); return u * Math.cos(a); } };
}
// Presets: weights over regions of the dial space. 'data' = the real mix of the 2009 online pool (by hands played).
export const PRESETS = {
  home: { LP: 0.40, LA: 0.15, TP: 0.20, MID: 0.10, TAG: 0.10, NIT: 0.05 },      // default: weighted to the loose end
  callers: { LP: 0.65, LA: 0.10, TP: 0.20, MID: 0.05, TAG: 0, NIT: 0 },
  mix: { LP: 0.25, LA: 0.15, TP: 0.20, MID: 0.15, TAG: 0.20, NIT: 0.05 },
  tough: { COMP: 0.80, TAG: 0.08, MID: 0.06, LA: 0.06 },                       // four of five seats competent on average (COMP = winning real regulars)
  competent: { COMP: 1 },
  random: { LP: 1, LA: 1, TP: 1, MID: 1, TAG: 1, NIT: 1 },
};
function pick(weights, rng) { let t = 0; for (const k in weights) t += weights[k]; let u = rng.float() * t; for (const k in weights) { u -= weights[k]; if (u <= 0) return k; } return Object.keys(weights)[0]; }

// A style dial: most players near the middle, an occasional one far out (skewed tails make distinct characters).
function dial(rng, d, on) { let x = d.sd * rng.normal(); const u = rng.float(), w = rng.float(), t = rng.float(); if (on && u < d.share) x += (w < d.up ? 1 : -1) * d.tail * (0.7 + 0.6 * t); return on ? x : 0; }
export function drawProfile(tables, alloc, rng, { preset = 'home', region = null, looseBias = 0, force = null } = {}) {
  let rg = region || pick(preset === 'data' ? tables.share : PRESETS[preset], rng); let compDraw = false, pool;
  if (rg === 'COMP') {   // a competent seat: dials of a real winning regular (solid sample, positive result, above-median aggression), tight-aggressive or the better middle style
    compDraw = true; const cp = tables.comp;
    if (cp) { const nT = cp.TAG.length, nM = cp.MID.length; rg = rng.int(nT + nM) < nT ? 'TAG' : 'MID'; pool = cp[rg]; } else { rg = 'TAG'; pool = tables.pool.TAG; }
  } else pool = tables.pool[rg];
  let row = pool[rng.int(pool.length)];
  // looseBias > 0: prefer the looser of several candidates (stays inside real players' dials)
  for (let k = 0; k < looseBias; k++) { const alt = pool[rng.int(pool.length)]; if (alt[1] > row[1]) row = alt; }
  const off = {}; tables.fams.forEach((f, j) => { off[f] = row[3 + j] + 0.10 * rng.normal(); });
  const nf = tables.fams.length; const A = alloc[rg]; const J = alloc.jitter; const Y = alloc.style; const on = Y.on && !(force && force.plain);
  const taste = {}, rtaste = {}; for (const k of ['suited', 'ace', 'pair', 'conn', 'broad']) { taste[k] = A.taste[k] + J.taste * rng.normal(); rtaste[k] = A.rtaste[k] + J.taste * rng.normal(); }
  // --- character draws (always the same number of random numbers, so a seed gives the same table whatever is switched on)
  const style = { loose: dial(rng, Y.loose, on), sticky: dial(rng, Y.sticky, on), aggr: dial(rng, Y.aggr, on) };
  const chase = dial(rng, Y.chase, on), sizeD = dial(rng, Y.size, on);
  const bl = Math.exp(J.bluff * rng.normal()); let heavy = on && rng.float() < Y.bluffer.share; const tellU = rng.float(); let hot = rng.float() < alloc.mood.hotShare && on; const favU = rng.float(); const trapF = Math.exp(J.bluff * rng.normal());
  if (force) { if (force.bluffer) heavy = true; if (force.hot) hot = true; for (const k of ['loose', 'sticky', 'aggr']) if (force[k] !== undefined) style[k] = force[k]; }
  const comp = !!A.competent || compDraw;   // competent players: no wild character, no size tell, no hot temper; they adapt to opponents instead
  if (comp && on) { for (const k of ['loose', 'sticky', 'aggr']) style[k] = Math.max(-0.25, Math.min(0.25, style[k])); heavy = false; hot = false; style.aggr += Y.comp.aggr; }
  else if (on) style.sticky += Y.sticky.centre || 0;
  const chaseC = comp ? Math.max(-0.3, Math.min(0.3, chase)) : chase, sizeC = comp ? Math.max(-0.15, Math.min(0.15, sizeD)) : sizeD;
  const bluff = A.bluff.map((b) => heavy ? Math.max(Y.bluffer.min, Math.min(0.6, b * Y.bluffer.factor)) : Math.min(0.9, b * bl * (comp && on ? Y.comp.bluff : 1)));
  const tell = comp && on ? 0 : !on ? 1 : tellU < Y.tell.none ? 0 : tellU > 1 - Y.tell.strong ? Y.tell.factor : 1;
  return {
    region: rg, source: { hands: row[0], vpip: row[1], pfr: row[2] }, off, style, heavy, hot, chase: chaseC, tell, adapt: comp && on && !(force && force.noadapt), competent: comp,
    sizeOff: [row[3 + nf], (force && force.size !== undefined ? force.size : row[4 + nf] + sizeC)], favU, openHabit: tables.sizes ? tables.sizes.openHabit[rg] : 0.5, taste, rtaste,
    drawW: A.drawW * Math.exp(J.drawW * rng.normal() + (force && force.chase !== undefined ? force.chase : chaseC)),
    sigPre: A.sigPre * Math.exp(J.sigma * rng.normal()), sigPost: A.sigPost * Math.exp(J.sigma * rng.normal()),
    bluff, bluffAdd: A.bluff.map((b, k) => heavy ? (bluff[k] - b) / (1 - bluff[k]) : 0), bluffPre: heavy ? Y.bluffer.pre : 0,
    trap: A.trap.map((r) => r.map((x) => Math.min(0.85, x * trapF))), lambda: A.lambda, bluffRaise: heavy ? Math.min(1, A.bluffRaise * 2) : A.bluffRaise,
    drawTurn: A.drawTurn, drawBet: A.drawBet, drawRaise: A.drawRaise, sigRaise: A.sigRaise * Math.exp(J.sigma * rng.normal()),
    // how hard this player's mood moves; an occasional hothead moves several times harder (hand-written; the data shows no such spread)
    swing: Math.exp(alloc.mood.swingSD * rng.normal() - alloc.mood.swingSD ** 2 / 2) * (hot ? alloc.mood.hotFactor : 1),
  };
}
export function newPlayerState(prof, rng) { return { prof, rng, mood: { loose: 0, aggr: 0, dl: 0, da: 0 }, dead: 0, vpre: null, wc: null, w: null }; }

// Mood: two hidden numbers added to the player's dials (log-odds): `loose` to entering/continuing, `aggr` to betting/raising.
// Sizes of the kicks come from measured before/after shifts in the real data (alloc.mood); they fade by `decay` per hand.
export function moodAfterHand(ps, M, { netBB, stackBefore, bb, vpip }) {
  const m = ps.mood; m.loose *= M.decay; m.aggr *= M.decay;
  // slow drift (not tied to events): the player wanders around their own baseline
  if (M.driftSD > 0) { const k = Math.sqrt(1 - M.driftRho * M.driftRho) * M.driftSD * ps.prof.swing; m.dl = M.driftRho * (m.dl || 0) + k * ps.rng.normal(); m.da = M.driftRho * (m.da || 0) + k * ps.rng.normal(); }
  const sw = ps.prof.swing; let ev = null;
  const big = Math.min(M.bigBB, Math.max(8, 0.5 * stackBefore / bb));       // tournaments: half a stack counts as a big pot (hand-written scaling)
  if (netBB <= -big) ev = 'loss'; else if (netBB >= big) ev = 'win';
  ps.dead = vpip ? 0 : ps.dead + 1;
  if (!ev && ps.dead === M.deadRun) ev = 'dead';
  if (ev) { m.loose += sw * M.scale * M[ev][0]; m.aggr += sw * M.scale * M[ev][1]; }
  return ev;
}
