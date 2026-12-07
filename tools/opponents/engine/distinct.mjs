// Style distinctness: visible statistics of drawn opponents over 50-hand blocks.  node distinct.mjs tables seed [allocFile] [preset]
import path from 'node:path';
import { loadData } from './run.mjs';
import { Table } from './game.js';
import { makeRng, drawProfile, newPlayerState } from './profile.js';
import { evaluateHand } from 'holdem-core';
const NT = +(process.argv[2] || 200), seed = +(process.argv[3] || 1), preset = process.argv[5] || 'home';
const { tables, alloc, base } = loadData(process.argv[4] ? path.resolve(process.argv[4]) : undefined); const rng = makeRng(seed);
const STATS = ['enters pot', 'raises before flop', 'bets flop when first in', 'folds to a bet after flop', 'goes to showdown', 'bluffs shown per 100 hands', 'typical bet (share of pot)'];
const NB = 4, BL = 50;   // four 50-hand blocks per table
const rows = [];         // per player: [block][stat]
for (let t = 0; t < NT; t++) {
  const profs = Array.from({ length: 6 }, () => drawProfile(tables, alloc, rng, { preset }));
  const ids = profs.map((p, i) => `${p.region}_${t}_${i}`);
  const table = new Table({ ids, stacks: ids.map(() => 2500), sb: 10, bb: 25, unit: 5, tables, alloc, base, rng, fmt: String });
  ids.forEach((id, i) => table.setAgent(id, { kind: 'bot', ps: newPlayerState(profs[i], rng) }));
  const C = ids.map(() => Array.from({ length: NB }, () => ({ h: 0, vp: 0, pfr: 0, fopp: 0, fbet: 0, face: 0, fold: 0, saw: 0, sd: 0, bluff: 0, bn: 0, bs: 0 })));
  for (let h = 0; h < NB * BL; h++) {
    ids.forEach((id) => { const s = table.stackOf(id); if (s < 1000 || s > 6000) table.setStack(id, 2500); });
    const rec = table.playHand({ reveal: true }); const b = Math.floor(h / BL); const n = rec.n; const k = rec.ids.map((id) => ids.indexOf(id));
    const c = (i) => C[k[i]][b]; for (let i = 0; i < n; i++) c(i).h++;
    let street = 0, cur = rec.bb, pot = rec.sb + rec.bb, bc = 0; const com = new Array(n).fill(0); com[n === 2 ? 1 : 0] = rec.sb; com[n === 2 ? 0 : 1] = rec.bb;
    const vp = new Set(), pr = new Set(), inh = new Set(rec.ids.map((_, i) => i)), agg = new Set(), fo = new Set();
    for (const a of rec.acts) {
      const x = a.split(' ');
      if (x[0] === 'd') { if (x[1] !== 'db') continue; bc += x[2].length / 2; street = bc - 2; com.fill(0); cur = 0; if (street === 1) for (const i of inh) c(i).saw++; continue; }
      const i = +x[0].slice(1) - 1;
      if (x[1] === 'f') { inh.delete(i); if (street > 0) { c(i).face++; c(i).fold++; } }
      else if (x[1] === 'cc') { const d = Math.min(cur - com[i], 1e12); if (d > 0) { if (street === 0) vp.add(i); else c(i).face++; pot += d; com[i] = cur; } else if (street === 1 && !fo.has(i) && cur === 0) { fo.add(i); c(i).fopp++; } }
      else if (x[1] === 'cbr') { const to = +x[2]; if (street === 0) { vp.add(i); pr.add(i); } else { agg.add(i); if (cur === 0) { c(i).bn++; c(i).bs += Math.min(3, to / pot); if (street === 1 && !fo.has(i)) { fo.add(i); c(i).fopp++; c(i).fbet++; } } else c(i).face++; } pot += to - com[i]; com[i] = to; cur = to; }
      else if (x[1] === 'sm') { c(i).sd++; if (agg.has(i) && !x[2].includes('?')) { const ev = evaluateHand([...rec.board, ...rec.holes[i]]); if (/high/i.test(ev.description)) c(i).bluff++; } }
    }
    for (const i of vp) c(i).vp++; for (const i of pr) c(i).pfr++;
  }
  for (const pc of C) rows.push(pc.map((q) => [q.vp / q.h, q.pfr / q.h, q.fopp ? q.fbet / q.fopp : NaN, q.face ? q.fold / q.face : NaN, q.saw ? q.sd / q.saw : NaN, 100 * q.bluff / q.h, q.bn ? q.bs / q.bn : NaN]));
}
const NS = STATS.length; const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// true spread across a table: covariance between two halves (100 hands each) of the deviation from the table mean; noise cancels
console.log(`${NT} ${preset} tables x 6 players x ${NB * BL} hands (seed ${seed})`);
console.log('stat'.padEnd(30) + 'mean   spread across one table (sd, noise removed)   range seen at a typical table over 200 hands (median max-min)');
const pooledSD = [];
for (let s = 0; s < NS; s++) {
  let cov = 0, cnt = 0, all = []; const ranges = [];
  for (let t = 0; t < NT; t++) {
    const P = rows.slice(6 * t, 6 * t + 6); const h1 = P.map((p) => (p[0][s] + p[1][s]) / 2), h2 = P.map((p) => (p[2][s] + p[3][s]) / 2);
    if ([...h1, ...h2].some(Number.isNaN)) continue;
    const m1 = mean(h1), m2 = mean(h2); for (let i = 0; i < 6; i++) { cov += (h1[i] - m1) * (h2[i] - m2); cnt++; }
    const full = P.map((p, i) => (h1[i] + h2[i]) / 2); ranges.push(Math.max(...full) - Math.min(...full)); all.push(...full);
  }
  ranges.sort((a, b) => a - b); const sd = Math.sqrt(Math.max(0, cov / (cnt * 5 / 6)));
  const blocks = rows.flatMap((p) => p.map((b) => b[s])).filter((x) => !Number.isNaN(x)); const mb = mean(blocks); pooledSD.push(Math.sqrt(mean(blocks.map((x) => (x - mb) ** 2))));
  console.log(STATS[s].padEnd(30) + mean(all).toFixed(3) + '  ' + sd.toFixed(3).padEnd(49) + ranges[ranges.length >> 1].toFixed(3));
}
// telling two opponents apart from 50 hands: is a fresh 50-hand block of player A closer to A's earlier 50 hands than to B's (same table)?
for (const use of [[0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5, 6]]) {
  let ok = 0, tot = 0; const d = (x, y) => { let q = 0; for (const s of use) { const a = Number.isNaN(x[s]) ? 0 : x[s], b = Number.isNaN(y[s]) ? 0 : y[s]; q += ((a - b) / pooledSD[s]) ** 2; } return q; };
  for (let t = 0; t < NT; t++) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (i !== j) {
    const A = rows[6 * t + i], B = rows[6 * t + j];
    for (const [r, q] of [[0, 1], [2, 3], [1, 2]]) { const da = d(A[q], A[r]), db = d(A[q], B[r]); ok += da < db ? 1 : da === db ? 0.5 : 0; tot++; }
  }
  console.log(`tell two table-mates apart from 50 hands each (${use.length} stats, nearest match; 50% = cannot): ${(100 * ok / tot).toFixed(1)}%`);
}
