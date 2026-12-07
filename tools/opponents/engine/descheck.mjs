// Round 4: does each phrase hold for the players it is said of? Reads descstats.mjs output for players NOT used in the fit.
// node descheck.mjs desc.json check.jsonl
import fs from 'node:fs';
import { habitsFrom, phrases } from './describe.js';
const D = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const rows = fs.readFileSync(process.argv[3], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const r = (n, d) => (d > 0 ? n / d : null);
// phrase: [observed value, minimum sample, test the claim makes]
const CLAIM = {
  'plays almost any two cards': [(s) => r(s.vpip, s.hands), 1, (v) => v >= 0.48],
  'plays a lot of hands': [(s) => r(s.vpip, s.hands), 1, (v) => v >= 0.32 && v <= 0.62],
  'picks hands with some care': [(s) => r(s.vpip, s.hands), 1, (v) => v >= 0.19 && v <= 0.44],
  'waits for good cards': [(s) => r(s.vpip, s.hands), 1, (v) => v <= 0.28],
  'rarely raises before the flop': [(s) => r(s.pfr, s.vpip), 30, (v) => v <= 0.25],
  'raises most hands they play': [(s) => r(s.pfr, s.vpip), 30, (v) => v >= 0.55],
  'bets and raises a lot after the flop': [(s) => r(s.pAgg, s.pAgg + s.pCall), 30, (v) => v >= 0.72],
  'mostly checks and calls after the flop': [(s) => r(s.pAgg, s.pAgg + s.pCall), 30, (v) => v <= 0.52],
  'folds when bet into': [(s) => r(s.folds, s.facing), 30, (v) => v >= 0.6],
  'gives up fairly easily': [(s) => r(s.folds, s.facing), 30, (v) => v >= 0.52],
  'rarely folds to a bet': [(s) => r(s.folds, s.facing), 30, (v) => v <= 0.42],
  'hard to push off a hand': [(s) => r(s.folds, s.facing), 30, (v) => v <= 0.48],
  'chases every draw': [(s) => r(s.drawCont, s.drawFacing), 12, (v) => v >= 0.85],
  'often lets a draw go': [(s) => r(s.drawCont, s.drawFacing), 12, (v) => v <= 0.72],
  'bluffs a lot on any street': [(s) => r(s.rvAir, s.rvBets), 15, (v) => v >= 0.2],
  'rarely bluffs': [(s) => r(s.rvAir, s.rvBets), 15, (v) => v <= 0.12],
  'bets big': [(s) => r(s.betFrac, s.bets), 20, (v) => v >= 0.75],
  'bets small': [(s) => r(s.betFrac, s.bets), 20, (v) => v <= 0.55],
};
const tally = {}; let players = 0;
for (const row of rows) {
  const hb = habitsFrom(row.f, D); players++;
  for (const p of phrases(hb, { heavy: !!row.heavy })) {
    const t = tally[p] || (tally[p] = { said: 0, checked: 0, held: 0, obs: [] });
    t.said++; const c = CLAIM[p]; if (!c) continue;
    const den = { 'plays almost any two cards': row.s.hands }[p];
    const v = c[0](row.s); const n = p.startsWith('rarely raises') || p.startsWith('raises most') ? row.s.vpip : p.includes('after the flop') ? row.s.pAgg + row.s.pCall : p.includes('draw') ? row.s.drawFacing : p.includes('bluff') ? row.s.rvBets : p.startsWith('bets ') ? row.s.bets : p.includes('fold') || p.includes('push') || p.includes('gives up') ? row.s.facing : row.s.hands;
    if (v === null || n < c[1]) continue;
    t.checked++; t.obs.push(v); if (c[2](v)) t.held++;
  }
}
console.log(`${players} held-out players`);
const keys = Object.keys(CLAIM).filter((k) => tally[k]);
for (const k of keys) { const t = tally[k]; const mean = t.obs.reduce((a, b) => a + b, 0) / Math.max(1, t.obs.length); console.log(`${k.padEnd(40)} said of ${String(t.said).padStart(3)} (${(100 * t.said / players).toFixed(0).padStart(2)}%)  checked ${String(t.checked).padStart(3)}  held ${t.checked ? (100 * t.held / t.checked).toFixed(0) : '-'}%  observed mean ${mean.toFixed(2)}`); }
