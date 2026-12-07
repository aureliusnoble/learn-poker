import { loadData, playTourney } from './run.mjs';
import { makeRng, drawProfile, newPlayerState } from './profile.js';
import { makeHero } from './heroes.mjs';
const data = loadData(); const leak = process.argv[2] || 'folder'; const rng = makeRng(5);
let T = { g: 0, hands: 0, fb: 0, ff: 0, pa: 0, pagg: 0, vp: 0, pfr: 0, flops: 0, chk: 0, betAt: 0, lost: 0, hu: 0, huBet: 0 };
for (let g = 0; g < 80; g++) {
  const seats = [{ label: 'HERO', agent: { kind: 'human', act: makeHero(leak, rng) } }];
  for (let k = 0; k < 5; k++) { const prof = drawProfile(data.tables, data.alloc, rng, { region: 'COMP' }); seats.push({ label: 'comp', agent: { kind: 'bot', ps: newPlayerState(prof, rng) } }); }
  let last = null;
  const res = playTourney(data, rng, seats, { tag: 'D' + g, log: (rec) => {
    const hi = rec.ids.findIndex((id) => id.startsWith('HERO')); if (hi < 0) return; T.hands++; last = rec.tr.book[hi];
    // after the hero checks on the flop heads-up, does the opponent bet?
    let street = 0, bc = 0, heroChecked = false, inh = new Set(rec.ids.map((_, i) => i)), cur = 0;
    for (const a of rec.acts) { const x = a.split(' '); if (x[0] === 'd') { if (x[1] === 'db') { bc += x[2].length / 2; street = bc - 2; cur = 0; heroChecked = false; if (street === 1 && inh.has(hi)) T.flops++; } continue; }
      const i = +x[0].slice(1) - 1; if (x[1] === 'f') inh.delete(i);
      if (street >= 1 && inh.has(hi) && inh.size === 2) { if (i === hi && x[1] === 'cc' && cur === 0) heroChecked = true; else if (i !== hi && cur === 0 && heroChecked) { T.hu++; if (x[1] === 'cbr') T.huBet++; heroChecked = false; } }
      if (x[1] === 'cbr') cur = 1; }
  } });
  if (last) { T.g++; for (const k of ['fb', 'ff', 'pa', 'pagg', 'vp', 'pfr']) T[k] += last[k]; }
}
console.log(leak, JSON.stringify(T), 'per game: hands', (T.hands / T.g).toFixed(0), 'flops', (T.flops / T.g).toFixed(1), 'bets faced', (T.fb / T.g).toFixed(1), 'folded', (T.ff / T.g).toFixed(1), 'heads-up after hero checks: opponent bets', (100 * T.huBet / T.hu).toFixed(0) + '%', 'of', T.hu);
