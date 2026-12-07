// Hand values. Cards are holdem-core integers (rank*4+suit, rank 0 = deuce).
import { scoreHand } from '../vendor/holdem-core/index.js';
export const RANKS = '23456789TJQKA';
export const COMBOS = []; const IDX = new Int16Array(52 * 52);
for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) { IDX[a * 52 + b] = IDX[b * 52 + a] = COMBOS.length; COMBOS.push([a, b]); }
export const comboIndex = (a, b) => IDX[a * 52 + b];
// 169 classes
export const CLASSES = []; const CLSIDX = {};
for (let a = 12; a >= 0; a--) for (let b = a; b >= 0; b--) for (const k of (a === b ? [''] : ['s', 'o'])) { CLSIDX[RANKS[a] + RANKS[b] + k] = CLASSES.length; CLASSES.push({ name: RANKS[a] + RANKS[b] + k, hi: a, lo: b, pair: a === b, suited: k === 's', mult: a === b ? 6 : k === 's' ? 4 : 12 }); }
export const COMBO_CLASS = new Uint8Array(1326);
COMBOS.forEach(([x, y], i) => { const rx = x >> 2, ry = y >> 2; const a = Math.max(rx, ry), b = Math.min(rx, ry); COMBO_CLASS[i] = CLSIDX[RANKS[a] + RANKS[b] + (a === b ? '' : (x & 3) === (y & 3) ? 's' : 'o')]; });
export const classOf = (c1, c2) => COMBO_CLASS[comboIndex(c1, c2)];

// ---- normal distribution helpers
export function phi(x) { // standard normal cdf
  const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989422804014327 * Math.exp(-x * x / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - p : p;
}
export function phiInv(p) { // Acklam
  if (p <= 1e-9) return -6; if (p >= 1 - 1e-9) return 6;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  let q, r;
  if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  q = p - 0.5; r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// ---- preflop: value of each of the 169 classes for one player's taste
// base: z-score of the class's rank by all-in equity (blend of heads-up and 4-way), taste: additive bonuses in z units
export function preflopBase(eqTable, blend = 0.5) {
  const n = CLASSES.length; const out = new Float64Array(n);
  for (const col of [0, 1]) {
    const order = CLASSES.map((c, i) => i).sort((i, j) => eqTable[CLASSES[i].name][col] - eqTable[CLASSES[j].name][col]);
    let cum = 0;
    for (const i of order) { const m = CLASSES[i].mult; out[i] += (col === 0 ? 1 - blend : blend) * phiInv((cum + m / 2) / 1326); cum += m; }
  }
  return out;
}
export function preflopValues(base, taste) {
  const v = new Float64Array(169);
  for (let i = 0; i < 169; i++) {
    const c = CLASSES[i]; let x = base[i];
    if (c.suited) x += taste.suited;
    if (c.hi === 12 && !c.pair) x += taste.ace;
    if (c.pair) x += taste.pair;
    if (!c.pair && c.hi - c.lo <= 2 && c.hi < 12) x += taste.conn * (c.hi - c.lo === 1 ? 1 : 0.5);
    if (!c.pair && c.lo >= 8) x += taste.broad;
    v[i] = x;
  }
  return v;
}

// ---- postflop: for every live combo, current strength percentile (hs) and chance to improve via a draw (pp)
const STRAIGHTS = []; for (let lo = -1; lo < 9; lo++) { let m = 0; for (let d = 0; d < 5; d++) { const r = lo + d; m |= 1 << (r < 0 ? 12 : r); } STRAIGHTS.push(m); }
function hasStraight(mask) { for (const s of STRAIGHTS) if ((mask & s) === s) return true; return false; }
export function boardStrength(board) {
  const nb = board.length; const dead = new Uint8Array(52); for (const c of board) dead[c] = 1;
  const hs = new Float32Array(1326).fill(-1), pp = new Float32Array(1326), sc = new Int32Array(1326);
  const live = []; const cards = board.slice(); cards.push(0, 0);
  const suitCnt = [0, 0, 0, 0]; let bmask = 0, bmax = 0;
  for (const c of board) { suitCnt[c & 3]++; bmask |= 1 << (c >> 2); bmax = Math.max(bmax, c >> 2); }
  for (let i = 0; i < 1326; i++) {
    const [a, b] = COMBOS[i]; if (dead[a] || dead[b]) continue;
    cards[nb] = a; cards[nb + 1] = b; const s = scoreHand(cards); sc[i] = s; live.push(i);
    if (nb < 5) {
      const cat = s >> 20; if (cat >= 4) continue;
      let outs = 0; const sa = a & 3, sb = b & 3;
      if (sa === sb) { if (suitCnt[sa] === 2) outs += 9; else if (suitCnt[sa] === 3 && false) outs += 0; }
      if (suitCnt[sa] === 3) outs = Math.max(outs, (a >> 2) >= 9 ? 9 : 5); else if (suitCnt[sb] === 3) outs = Math.max(outs, (b >> 2) >= 9 ? 9 : 5);
      const mask = bmask | (1 << (a >> 2)) | (1 << (b >> 2)); let sr = 0;
      for (let r = 0; r < 13; r++) if (!(mask & (1 << r)) && hasStraight(mask | (1 << r)) && !hasStraight(bmask | (1 << r))) sr++;
      outs += 4 * Math.min(sr, 2);
      if (cat === 0) { if ((a >> 2) > bmax) outs += 0.5; if ((b >> 2) > bmax) outs += 0.5; }
      if (outs > 15) outs = 15;
      pp[i] = nb === 3 ? 1 - ((47 - outs) / 47) * ((46 - outs) / 46) : outs / 46;
    }
  }
  live.sort((x, y) => sc[x] - sc[y]);
  const n = live.length;
  for (let k = 0; k < n;) { let j = k; while (j < n && sc[live[j]] === sc[live[k]]) j++; const h = (k + j) / 2 / n; for (let t = k; t < j; t++) hs[live[t]] = h; k = j; }
  return { hs, pp, live, sc };
}
