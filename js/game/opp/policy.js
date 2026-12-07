// Decision: situation -> action frequencies (fitted table + the player's dials + mood) -> which hands take which action.
import { phi, phiInv, CLASSES, COMBO_CLASS, comboIndex, classOf, preflopValues } from './strength.js';
const logit = (p) => Math.log(p / (1 - p)); const sig = (x) => 1 / (1 + Math.exp(-x));
const clampP = (p) => Math.min(0.999, Math.max(0.001, p));

export function tableProbs(T, inf) {
  const p = inf.parts; let keys;
  if (inf.kind === 'P') keys = [`P|${p[0]}|${p[1]}|${p[2]}|${p[3]}|${p[4]}|${p[5]}`, `P|${p[1]}|${p[2]}|${p[3]}|${p[4]}|${p[5]}`, `P|${p[1]}|${p[2]}|${p[4]}|${p[5]}`, `P|${p[2]}|${p[4]}|${p[5]}`, `P|${p[2]}`];
  else if (inf.kind === 'N') keys = [`N|${p[0]}|${p[1]}|${p[2]}|${p[3]}|${p[4]}`, `N|${p[0]}|${p[1]}|${p[2]}|${p[3]}`, `N|${p[0]}|${p[2]}`, `N|${p[0]}`];
  else keys = [`F|${p[0]}|${p[1]}|${p[2]}|${p[3]}|${p[4]}|${p[5]}|${p[6]}`, `F|${p[0]}|${p[1]}|${p[2]}|${p[4]}|${p[5]}`, `F|${p[0]}|${p[2]}|${p[4]}|${p[5]}`, `F|${p[0]}|${p[4]}|${p[5]}`, `F|${p[0]}`];
  for (const k of keys) { const v = T[k]; if (v) return [1 - v[0] - v[1], v[0], v[1]]; }
  return inf.facing ? [0.5, 0.4, 0.1] : [0, 0.7, 0.3];
}

// frequencies for this player in this spot: [fold, call/check, raise/bet]
export function boardTexture(board) { const sc = [0, 0, 0, 0]; let seen = 0, paired = 0, top = 0; for (const c of board) { sc[c & 3]++; const r = c >> 2; if (seen & (1 << r)) paired = 1; seen |= 1 << r; if (r > top) top = r; } return (Math.max(...sc) >= 3 ? 1 : 0) | (paired ? 2 : 0) | (top >= 10 ? 4 : 0); }
// Opponent memory (competent players only; hand-written): shifts from what each opponent has been seen to do this game.
// Counts are shrunk toward an average player, so nothing moves until there is evidence.
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const COMP_DEFAULT = { fast: true, runs: true, limp: true, stab: 0.6 };
export function adaptShifts(tr, i, inf, C) {
  const B = tr.book; const ad = { dc: 0, dr: 0, bm: 1, big: 0 }; if (!B) return ad;
  const wF = C.fast ? 3 : 8, wA = C.fast ? 5 : 10, wP = C.fast ? 8 : 12;      // how many imagined average observations the counts start from
  const foldRate = (b) => { let f = (b.ff + wF / 2) / (b.fb + wF); if (C.runs) { if (b.runF >= 3) f = Math.max(f, 0.74 + 0.04 * Math.min(b.runF, 6)); else if (b.runC >= 2) f = Math.min(f, 0.36 - 0.04 * Math.min(b.runC, 6)); } return f; };
  const aggRate = (b) => (b.pagg + 0.3 * wA) / (b.pa + wA), pfrRate = (b) => (b.pfr + 0.125 * wP) / (b.pfN + wP);
  if (tr.street === 0) {
    if (tr.R > 0 && tr.agg !== null && tr.agg !== i) {
      ad.dc = clamp(0.5 * (logit(pfrRate(B[tr.agg])) - logit(0.125)), -0.7, 0.5);   // a raise from someone who rarely raises means more
      if (C.runs && tr.R === 1) ad.dc += clamp(0.8 * logit(foldRate(B[tr.agg])), 0, 1.2);   // call the raise of a player who gives up after the flop: the pot can be taken there
    }
    else if (tr.R === 0 && tr.L > 0) {   // raise over limps: more against loose players, and (limp rule) against habitual limpers who rarely raise and fold after the flop
      let z = 0, k = 0; for (let j = 0; j < tr.n; j++) if (tr.pa[j] === 'l') { const b = B[j]; z += logit((b.vp + wP / 3) / (b.pfN + wP)) - logit(1 / 3); if (C.limp) z += 0.6 * (logit(0.125) - logit(pfrRate(b))) + 0.5 * logit(foldRate(b)) + (b.lp >= 3 ? 0.4 : 0); k++; }
      if (k) ad.dr = clamp(0.5 * z / k, -0.3, C.limp ? 1.2 : 0.6);
    }
    else if (C.limp && tr.R === 0 && tr.L === 0) {   // first in: open more hands when the players still to act give up their blinds to raises
      let z = 0, k = 0; for (let j = 0; j < tr.n; j++) if (j !== i && !tr.folded[j] && !tr.acted.has(j)) { const b = B[j]; z += logit((b.rff + 0.75 * 6) / (b.rf + 6)) - logit(0.75); k++; }
      if (k) { ad.dc = clamp(0.8 * z / k, -0.4, 1.0); ad.dr = clamp(0.5 * z / k, 0, 0.6); }
    }
    return ad;
  }
  if (inf.facing) { if (tr.agg !== null && tr.agg !== i) ad.dc = clamp(0.8 * (logit(aggRate(B[tr.agg])) - logit(0.3)), -1.0, 0.6); return ad; }   // believe the passive player's bet, look up the wild one
  let x = 0, g = 0, k = 0; for (let j = 0; j < tr.n; j++) if (j !== i && !tr.folded[j] && !tr.allin[j]) { const b = B[j]; x += logit(foldRate(b)); g += logit(0.3) - logit(aggRate(b)); k++; }
  if (k) {
    x /= k; g /= k;
    ad.bm = clamp(Math.exp(1.5 * x), 0.15, 4);                                   // bluff more into players who fold, hardly at all into players who call
    ad.dr = x > 0 ? clamp(1.0 * x, 0, 1.6) : clamp((tr.street === 1 ? 0.6 : 1.3) * x, tr.street === 1 ? -0.5 : -1.3, 0);            // bet more often into folders; into callers bet only the better part of the range (no bluffs) and bet it bigger
    ad.big = x < -0.3 ? clamp(-0.5 * x, 0, 0.45) : 0;
    if (C.limp) ad.dr += clamp(0.4 * g, 0, 0.4);
    if (C.stab && k === 1 && x > -0.3) ad.dr += C.stab;                          // heads-up and checked to, or first to act: a competent player bets more often than the 2009 median (hand-written)                                 // players who never raise cannot punish a thin bet
  }
  return ad;
}
export function playerProbs(tables, ps, inf, canRaise, tex = -1, ad = null) {
  let [pF, pC, pR] = tableProbs(tables.T[ps.prof.region], inf);
  const off = ps.prof.off, mood = ps.mood; const [fe, fr] = inf.fams;
  if (!inf.facing) { pC += pF; pF = 0; }
  let cont = 1 - pF, rc = cont > 0 ? pR / (pC + pR) : 0;
  let tc = 0, trr = 0;   // board-texture shifts measured on real hands
  if (tex >= 0 && tables.tex) { const X = tables.tex[ps.prof.region]; const st = inf.parts[0]; if (inf.facing) { tc = X[`c|${st}|${tex}`] || 0; trr = X[`r|${st}|${tex}`] || 0; } else trr = X[`b|${st}|${tex}`] || 0; }
  const sty = ps.prof.style;   // the player's character: looser or tighter before the flop, stickier or quicker to fold after it, more or less aggressive
  if (inf.facing && fe) cont = sig(logit(clampP(cont)) + (off[fe] || 0) + mood.loose + mood.dl + tc + (inf.kind === 'P' ? sty.loose : sty.sticky) + (ad ? ad.dc : 0));
  rc = sig(logit(clampP(rc)) + (off[fr] || 0) + mood.aggr + mood.da + trr + sty.aggr + (ad ? ad.dr : 0));
  if (!canRaise) rc = 0;
  return [1 - cont, cont * (1 - rc), cont * rc];
}

// Allocation. items have value v[k] and mass m[k] (range weight x multiplicity). Higher value = better.
// The player's range is cut by percentile: worst hands fold, middle call, best raise, with a share `bluff`
// of raises taken from the very bottom. Noise sigma blurs the cut so the same hand is not always played the same way.
// Returns { action, like: Float64Array } where like[k] = P(action | item k) to update the range.
export function allocate(v, m, n, own, probs, sigma, bluff, trap, rng, out, ab = null) {
  const ord = Array.from({ length: n }, (_, k) => k).sort((a, b) => v[a] - v[b]);
  let tot = 0; for (let k = 0; k < n; k++) tot += m[k];
  const z = out.z; let cum = 0;
  for (let t = 0; t < n;) { // ties share a percentile
    let j = t, mm = 0; while (j < n && v[ord[j]] === v[ord[t]]) { mm += m[ord[j]]; j++; }
    const q = tot > 0 ? (cum + mm / 2) / tot : 0.5; const zz = phiInv(Math.min(1 - 1e-6, Math.max(1e-6, q)));
    for (let u = t; u < j; u++) z[ord[u]] = zz; cum += mm; t = j;
  }
  if (ab) { // board awareness: blend the place in the player's own range with an absolute strength on this board
    const b = out.b, lam = ab.lambda, a = ab.a;
    for (let k = 0; k < n; k++) b[k] = (1 - lam) * z[k] + lam * phiInv(Math.min(1 - 1e-6, Math.max(1e-6, a[k])));
    if (ab.collect) { let u = rng.float() * tot; for (let k = 0; k < n; k++) { u -= m[k]; if (u <= 0) { ab.collect.push(b[k]); break; } } }
    const cal = ab.cal;
    if (cal) { // fitted map from the blend to a percentile, so frequencies are right on average but move with the board
      const L = cal.length - 1;
      for (let k = 0; k < n; k++) { const x = b[k]; let q; if (x <= cal[0]) q = 0.5 / (L + 1) * Math.exp(x - cal[0]); else if (x >= cal[L]) q = 1 - 0.5 / (L + 1) * Math.exp(cal[L] - x); else { let lo = 0, hi = L; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cal[mid] <= x) lo = mid; else hi = mid; } q = (lo + (x - cal[lo]) / Math.max(1e-9, cal[hi] - cal[lo])) / L; q = Math.min(1 - 0.5 / (L + 1), Math.max(0.5 / (L + 1), q)); } z[k] = phiInv(q); }
    } else { // no map yet: rank the blend inside the range
      const o2 = Array.from({ length: n }, (_, k) => k).sort((x, y) => b[x] - b[y]); let c2 = 0;
      for (const k of o2) { z[k] = phiInv(Math.min(1 - 1e-6, Math.max(1e-6, (c2 + m[k] / 2) / tot))); c2 += m[k]; }
    }
  }
  const [pF, pC, pR] = probs; const bl = bluff * pR; const val = pR - bl;
  // trap: a share of the best hands takes the passive action; the value region is widened so the raise frequency is unchanged
  const tau = val > 0 ? Math.min(trap, 0.8 * pC / (pC + val)) : 0; const V = val / (1 - tau);
  // cut points on the noisy percentile, bottom to top: bluff-raise | fold | call | value-raise (or trap)
  const cuts = [bl, bl + pF, 1 - V];
  const s = Math.sqrt(1 + sigma * sigma); const zc = cuts.map((c) => c <= 1e-9 ? -Infinity : c >= 1 - 1e-9 ? Infinity : phiInv(c) * s);
  const nz = (a) => { const t = 2 * a - 1; return Math.max(0.25, 1 - t * t); };   // a player misjudges a near-nut hand, or plain nothing, much less than a middling hand
  const sgo = ab ? sigma * nz(ab.a[own]) : sigma;
  const zo = z[own] + sgo * rng.normal();
  let seg = 0; while (seg < 3 && zo >= zc[seg]) seg++;
  let action = [2, 0, 1, 2][seg]; if (seg === 3 && tau > 0 && rng.float() < tau) action = 1;
  const like = out.like; let sgk = Math.max(sigma, 1e-3);
  const cdf = (c, zz) => c === -Infinity ? 0 : c === Infinity ? 1 : phi((c - zz) / sgk);
  for (let k = 0; k < n; k++) {
    const zz = z[k]; if (ab) sgk = Math.max(sigma * nz(ab.a[k]), 1e-3); const c0 = cdf(zc[0], zz), c1 = cdf(zc[1], zz), c2 = cdf(zc[2], zz);
    like[k] = action === 2 ? c0 + (1 - tau) * (1 - c2) : action === 0 ? c1 - c0 : (c2 - c1) + tau * (1 - c2);
  }
  return action;
}

const TELL_MIX = [[0.17, 0.34, 0.20, 0.17, 0.12], [0.18, 0.30, 0.24, 0.16, 0.12], [0.16, 0.36, 0.25, 0.12, 0.11]];   // measured in simulation (home mix): share of bets by hand band
const scratch = { a: new Float64Array(1326), b: new Float64Array(1326), order: new Int32Array(1326), z: new Float64Array(1326), like: new Float64Array(1326), v: new Float64Array(1326), m: new Float64Array(1326), idx: new Int32Array(1326) };

// Fold floors (round 4, hand-written): spots where no person folds, whatever the frequencies say. The fold cut is skipped,
// so the player's tracked range is left as it was.
const PRICE_REF = 0.11;
function madeCat(cards) {   // 0 nothing, 1 pair, 2 two pair, 3 three of a kind, 4 straight, 5 flush, 6 full house, 7 four of a kind
  const rc = new Array(13).fill(0), sc = [0, 0, 0, 0]; for (const c of cards) { rc[c >> 2]++; sc[c & 3]++; }
  let p = 0, t = 0, q = 0; for (const x of rc) { if (x === 2) p++; else if (x === 3) t++; else if (x === 4) q++; }
  let run = 0, st = false; for (let r = -1; r < 13; r++) { if (rc[(r + 13) % 13] > 0) { run++; if (run >= 5) st = true; } else run = 0; }
  if (q) return 7; if (t && (p || t > 1)) return 6; if (Math.max(...sc) >= 5) return 5; if (st) return 4; if (t) return 3; if (p >= 2) return 2; return p;
}
function scaryBoard(board) {   // three of a suit, or four cards inside a five-rank span
  const sc = [0, 0, 0, 0]; let seen = 0; for (const c of board) { sc[c & 3]++; seen |= 1 << (c >> 2); } if (Math.max(...sc) >= 3) return true;
  const s2 = (seen << 1) | (seen >> 12 & 1); for (let lo = 0; lo <= 9; lo++) { let k = 0; for (let r = lo; r < lo + 5; r++) if (s2 >> r & 1) k++; if (k >= 4) return true; }
  return false;
}
function foldFloor(tr, i, inf, hole, bs, price) {
  const mine = tr.tot[i], left = tr.st[i]; const committed = mine >= 0.6 * (mine + left) && inf.tocall * 3 <= inf.pot;   // most of the stack is in and the rest is cheap
  if (tr.street === 0) {
    const r1 = hole[0] >> 2, r2 = hole[1] >> 2;
    if (r1 === r2 && r1 >= 11) return !(inf.tocall >= 100 * tr.bb && inf.nact >= 3);   // aces and kings: only an all-in of 100 big blinds or more with two others in is ever folded to
    return price <= 1 / 11 || committed;                                              // any two cards at 10 to 1
  }
  const cat = madeCat([...tr.board, ...hole]), made = cat >= 1 && cat > madeCat(tr.board); const oc = comboIndex(hole[0], hole[1]); const h = bs.hs[oc], d = bs.pp[oc];
  if ((price <= 1 / 11 || committed) && (made || d >= 0.12 || h * h >= price)) return true;   // any pair, a draw, or a hand that wins often enough for the price
  if (tr.street <= 2 && made && cat >= 3) {   // three of a kind or better on the flop or turn: folded only on a frightening board under heavy action
    const heavy = tr.nb >= 2 || inf.tocall >= 0.75 * (inf.pot - inf.tocall);
    if (cat >= 5) return tr.nb < 3;
    return !(scaryBoard(tr.board) && heavy);
  }
  return false;
}
// per-hand state of one player
export function newHandState(ps, base) {
  ps.wc = new Float64Array(169).fill(1); ps.w = null; ps.wStreet = 0; ps.hand = { prevBet: 0, sizeTilt: 0 }; if (!ps.fav) ps.fav = {};
  if (!ps.vpre) { ps.vpre = preflopValues(base, ps.prof.taste); const t = ps.prof.taste, r = ps.prof.rtaste; const t2 = {}, t3 = {}; for (const k in t) { t2[k] = t[k] + r[k]; t3[k] = t[k] + 0.5 * r[k]; } ps.vraise = preflopValues(base, t2); ps.vraiseU = preflopValues(base, t3); }
}

// Decide. hole: [c1, c2]; bs: boardStrength(board) for the current street (null preflop); legal: {canRaise, minTo, maxTo}
export function decide(tables, ps, tr, i, hole, bs, legal, rng) {
  const inf = tr.info(i); const prof = ps.prof;
  const ad = prof.adapt ? adaptShifts(tr, i, inf, tables.compCfg || COMP_DEFAULT) : null;
  // a raise is only worth what an opponent still in the hand can call: cap it at the largest such stack (round 4)
  let oppMax = 0; for (let j = 0; j < tr.n; j++) if (j !== i && !tr.folded[j]) oppMax = Math.max(oppMax, tr.st[j] + tr.com[j]);
  const lg = { canRaise: legal.canRaise && oppMax >= legal.minTo, minTo: legal.minTo, maxTo: Math.min(legal.maxTo, oppMax), unit: legal.unit };
  const probs = playerProbs(tables, ps, inf, lg.canRaise, tr.street > 0 ? boardTexture(tr.board) : -1, ad);
  // Price (round 4, hand-written). The fitted tables put every bet below about a quarter of the pot in one bucket, so a call
  // at 40 to 1 was folded as often as one at 5 to 1. Below a ninth of the final pot the fold share now falls with the price.
  const price = inf.facing ? inf.tocall / (inf.pot + inf.tocall) : 1;
  if (inf.facing && price < PRICE_REF && probs[0] > 0) { const c = sig(logit(clampP(1 - probs[0])) + 1.5 * Math.log(PRICE_REF / Math.max(price, 0.004))); const k = c / (1 - probs[0]); probs[0] = 1 - c; probs[1] *= k; probs[2] *= k; }
  const noFold = inf.facing && foldFloor(tr, i, inf, hole, bs, price);
  let action; let TRW = 0, TRO = 0;
  if (tr.street === 0) {
    // two cuts: first continue or fold (by the hand's value to this player), then raise or call (by a second, "raising" value)
    const m = scratch.m; const own = classOf(hole[0], hole[1]); const [pF, pC, pR] = probs; action = 1;
    if (pF > 1e-9 && !noFold) {
      for (let k = 0; k < 169; k++) m[k] = ps.wc[k] * CLASSES[k].mult;
      action = allocate(ps.vpre, m, 169, own, [pF, 1 - pF, 0], prof.sigPre, 0, 0, rng, scratch);
      for (let k = 0; k < 169; k++) ps.wc[k] *= scratch.like[k];
    }
    if (action !== 0 && pR > 1e-9) {
      for (let k = 0; k < 169; k++) m[k] = ps.wc[k] * CLASSES[k].mult;
      action = allocate(tr.R === 0 ? ps.vraiseU : ps.vraise, m, 169, own, [0, pC / (pC + pR), pR / (pC + pR)], prof.sigRaise, prof.bluffPre, 0, rng, scratch);
      for (let k = 0; k < 169; k++) ps.wc[k] *= scratch.like[k];
    }
  } else {
    if (!ps.w) { ps.w = new Float64Array(1326); for (let c = 0; c < 1326; c++) ps.w[c] = ps.wc[COMBO_CLASS[c]]; }
    const live = bs.live, n = live.length, v = scratch.v, m = scratch.m; let own = -1; const oi = comboIndex(hole[0], hole[1]);
    const tm = tr.street === 2 ? prof.drawTurn : 1; const [pF, pC, pR] = probs; const a = scratch.a; const st = tr.street - 1;
    // absolute strength: chance to be ahead of `g` hands (opponents still in, plus one per bet or raise faced this street)
    const g = Math.min(4, inf.nact - 1 + (inf.facing ? tr.nb : 0));
    const fill = (dw) => { for (let k = 0; k < n; k++) { const c = live[k]; const h = bs.hs[c]; const d = dw * tm * bs.pp[c]; v[k] = Math.min(1.5, h + d * (1 - h)); const hg = Math.pow(h, g); a[k] = Math.min(0.9999, hg + Math.min(1, d) * (1 - hg)); m[k] = ps.w[c]; if (c === oi) own = k; } TRO = own; };
    const upd = () => { for (let k = 0; k < n; k++) ps.w[live[k]] *= scratch.like[k]; };
    const ctx = (stage) => { if (!(prof.lambda > 0)) return null; const key = `${prof.region}|${stage}|${tr.street}|${inf.parts[1]}|${inf.parts[2]}`; const col = tables.collect ? (tables.collect[key] || (tables.collect[key] = [])) : null; return { a, lambda: prof.lambda, cal: tables.calib ? tables.calib[key] : null, collect: col }; };
    if (!inf.facing) {       // bet or check: one cut, draws count with weight drawBet; a share of the best hands checks (trap)
      fill(prof.drawBet); let pb = probs;
      let bsh = prof.bluff[st];
      if (prof.bluffAdd[st] > 0) { const r = Math.min(0.92, pR * (1 + prof.bluffAdd[st])); pb = [0, 1 - r, r]; }   // a heavy bluffer's extra bluffs come on top of the usual bets
      if (ad && ad.bm !== 1) bsh = Math.min(0.6, bsh * ad.bm);
      action = allocate(v, m, n, own, pb, prof.sigPost, bsh, inf.parts[2] === 'D' ? prof.trap[1][st] : prof.trap[0][st], rng, scratch, ctx('b')); upd();
    } else {                 // facing a bet: continue or fold by value with draws at full weight, then raise or call mostly by made hand
      action = 1;
      if (pF > 1e-9 && !noFold) { fill(prof.drawW); action = allocate(v, m, n, own, [pF, 1 - pF, 0], prof.sigPost, 0, 0, rng, scratch, ctx('c')); upd(); }
      if (action !== 0 && pR > 1e-9) { fill(prof.drawRaise); action = allocate(v, m, n, own, [0, pC / (pC + pR), pR / (pC + pR)], prof.sigPost, prof.bluff[st] * prof.bluffRaise, prof.trap[2][st], rng, scratch, ctx('r')); upd(); }
    }
  }
  if (action === 2 && tr.street > 0 && !inf.facing && tables.sizes) { // size tell: measured dependence of bet size on the hand, times the player's own tell
    const c = comboIndex(hole[0], hole[1]); const h = bs.hs[c]; const band = h < 0.4 ? 0 : h < 0.75 ? 1 : h < 0.88 ? 2 : h < 0.95 ? 3 : 4;
    const tl = tables.sizes.tilt[prof.region][tr.street - 1]; const W = TELL_MIX[tr.street - 1]; let mu = 0; for (let k = 0; k < 5; k++) mu += W[k] * tl[k];
    ps.hand.sizeTilt = prof.tell * (tl[band] - mu);   // centred on the mix of hands these players bet, so the tell does not move the average size
    if (tables.tellCount) tables.tellCount[tr.street - 1][band]++;
  }
  if (tr.street > 0 && inf.facing && action !== 0) {   // raising wars (hand-written): after the third bet or raise on a street only very strong hands and big draws go on, and a third raise needs one too
    const strong = (c) => bs.hs[c] >= 0.92 || bs.pp[c] >= 0.3; const oc = comboIndex(hole[0], hole[1]);
    const deep = tr.nb >= 3 && inf.tocall > 0.3 * inf.pot, third = action === 2 && tr.nb >= 2;
    if (deep || third) {
      const keep = 0.15; if (!strong(oc) && rng.float() >= keep) { action = deep && !noFold ? 0 : 1; TRW = 1; }
      if (action !== 0 && (deep || action === 2)) { const live = bs.live; for (let k = 0; k < live.length; k++) if (!strong(live[k])) ps.w[live[k]] *= keep; }
    }
  }
  if (ad && ad.big && action === 2 && !inf.facing) ps.hand.sizeTilt = (ps.hand.sizeTilt || 0) + ad.big;
  let to = 0;
  if (action === 2) to = chooseSize(tables, ps, tr, inf, i, lg, rng);
  if (tables.trace) tables.trace.push({ rg: prof.region, comp: prof.competent ? 1 : 0, pF: probs[0], dc: ad ? ad.dc : 0, war: TRW, a: tr.street > 0 ? scratch.a[TRO] : -1, hs: tr.street > 0 ? bs.hs[comboIndex(hole[0], hole[1])] : -1, action });
  return { action, to, inf, probs };
}

function pickAtom(e, rng, u0) { const u = u0 === undefined ? rng.float() : u0; const c = e.c; let k = 0; while (k < c.length - 1 && c[k] < u) k++; return e.v[k]; }
function findSize(Z, keys) { for (const k of keys) if (Z[k]) return Z[k]; return null; }
// Sizes come from the real amounts players used (atoms), the player's own habit, and how they sized the street before.
function chooseSize(tables, ps, tr, inf, i, legal, rng, depth = 0, noAin = false) {
  const S = tables.sizes, Z = S.Z[ps.prof.region], p = inf.parts, st = tr.street; const hs = ps.hand;
  const sprb = inf.kind === 'P' ? p[3] : (() => { const x = inf.pot > 0 ? inf.eff / inf.pot : 99; return x < 0.5 ? 0 : x < 1 ? 1 : x < 2 ? 2 : x < 4 ? 3 : x < 8 ? 4 : 5; })();
  const ak = inf.kind === 'P' ? [`A|P|0|${p[2]}|${sprb}`, `A|P|0|${p[2]}`] : [`A|${inf.kind}|${st}|${sprb}`];
  let pai = 0.03; for (const k of ak) if (Z[k] !== undefined) { pai = Z[k]; break; }
  // round 4: an all-in is only a real choice when it is not a wild overbet: within three pots (four before the flop), or with under 40 big blinds before the flop
  const potAfter = inf.pot + inf.tocall, by = legal.maxTo - inf.cur; const ainOk = by <= (st === 0 ? 4 : 3) * potAfter || (st === 0 && inf.eff <= 40 * tr.bb);
  if (!noAin && rng.float() < pai && ainOk) return legal.maxTo;
  let to; const bb = tr.bb;
  if (inf.kind === 'P' && tr.R === 0) {           // open or raise over limpers: mostly the player's usual amount
    const key = `P|${p[2]}|${p[3]}`; const e = findSize(Z, [key, `P|${p[2]}`, 'P|U']);
    to = (rng.float() < ps.prof.openHabit ? pickAtom(e, rng, ps.prof.favU) : pickAtom(e, rng)) * bb;   // the usual amount sits at the same place of every situation's real distribution
  } else if (inf.kind === 'N') {
    const pb = hs.prevBet || 0; const e = findSize(Z, [`N|${st}|${p[2]}|${pb}`, `N|${st}|${pb}`, `N|${st}|${p[2]}|0`, `N|${st}`]);
    const x = pickAtom(e, rng); const kap = S.kappa[ps.prof.region];
    let fr = (pb ? x : e.m * Math.exp(kap * Math.log(x / e.m))) * Math.exp(ps.prof.sizeOff[1] + (hs.sizeTilt || 0));   // later bets follow the real mix given the size of the bet before
    hs.prevBet = fr < 0.4 ? 1 : fr < 0.6 ? 2 : fr < 0.85 ? 3 : 4;
    to = snap(S, 'N', fr * inf.pot / bb, rng) * bb;
    if (to < 0.2 * inf.pot) {   // round 4: no bet under a fifth of the pot, except the one-big-blind bet into a small pot that loose players really make
      if (inf.pot <= 8 * bb && to <= 1.5 * bb) to = legal.minTo; else to = Math.ceil((0.2 + 0.13 * rng.float()) * inf.pot / legal.unit) * legal.unit;
    }
  } else {
    const e = inf.kind === 'P' ? findSize(Z, [`PR|${p[2]}`, 'PR']) : findSize(Z, [`F|${st}`]);
    to = snap(S, 'F', pickAtom(e, rng) * inf.cur / bb, rng) * bb;
  }
  to = Math.round(to / legal.unit) * legal.unit;
  if (st > 0) { const capN = Math.floor((inf.cur + 3 * potAfter) / legal.unit) * legal.unit; if (to > capN) to = capN; }   // round 4: nothing over three pots after the flop
  if (!ainOk && to >= legal.maxTo) to = Math.min(st > 0 ? Math.floor((inf.cur + 3 * potAfter) / legal.unit) * legal.unit : Math.round(4 * potAfter / legal.unit) * legal.unit + inf.cur, legal.maxTo - legal.unit);
  if (to >= legal.maxTo && depth < 4) return chooseSize(tables, ps, tr, inf, i, legal, rng, depth + 1, true);   // the all-in share was drawn above; draw another amount that fits
  if (to >= legal.maxTo && inf.kind === 'N') { const e = findSize(Z, [`N|${st}|${p[2]}|0`, `N|${st}`]); let best = 0; if (e) for (const x of e.v) { const t = Math.round(x * inf.pot / legal.unit) * legal.unit; if (t < legal.maxTo && t > best) best = t; } if (best >= legal.minTo) to = best; }
  if (to < legal.minTo) to = legal.minTo; if (to > legal.maxTo) to = legal.maxTo;
  return to;
}
// real players round amounts: to whole big blinds, halves or fifths, more often the larger the amount
function snap(S, kind, a, rng) {
  const band = a < 2 ? 0 : a < 5 ? 1 : a < 12 ? 2 : a < 30 ? 3 : 4; const pr = S.round[kind][band]; let u = rng.float();
  for (let k = 0; k < 3; k++) { u -= pr[k]; if (u <= 0) { const g = [1, 0.5, 0.2][k]; return Math.max(g, Math.round(a / g) * g); } }
  return a;
}
