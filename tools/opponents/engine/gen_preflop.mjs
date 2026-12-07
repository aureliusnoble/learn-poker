// 169-class preflop equities vs 1 and vs 3 random hands (Monte Carlo, seeded). Output: data/preflop169.json
import { scoreHand, createSeededRandom } from 'holdem-core';
import fs from 'node:fs';
const R = '23456789TJQKA'; const rnd = createSeededRandom(12345);
const out = {};
function sim(c1, c2, nopp, iters) {
  const deck = []; for (let c = 0; c < 52; c++) if (c !== c1 && c !== c2) deck.push(c);
  let eq = 0; const h = new Array(7);
  for (let it = 0; it < iters; it++) {
    const need = 5 + 2 * nopp;
    for (let i = 0; i < need; i++) { const j = i + rnd.int(50 - i); const t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    for (let i = 0; i < 5; i++) h[i] = deck[i];
    h[5] = c1; h[6] = c2; const me = scoreHand(h); let best = 0, ties = 0, lose = false;
    for (let o = 0; o < nopp; o++) { h[5] = deck[5 + 2 * o]; h[6] = deck[6 + 2 * o]; const s = scoreHand(h); if (s > me) { lose = true; break; } if (s === me) ties++; }
    if (!lose) eq += 1 / (1 + ties);
  }
  return eq / iters;
}
for (let a = 12; a >= 0; a--) for (let b = a; b >= 0; b--) {
  const kinds = a === b ? [''] : ['s', 'o'];
  for (const k of kinds) {
    const c1 = a * 4 + 3, c2 = k === 's' ? b * 4 + 3 : b * 4 + 2;
    out[R[a] + R[b] + k] = [+sim(c1, c2, 1, 40000).toFixed(4), +sim(c1, c2, 3, 40000).toFixed(4)];
  }
}
fs.writeFileSync(new URL('./data/preflop169.json', import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).length, out.AA, out.AKs, out['72o'], out['76s'], out.K2o);
