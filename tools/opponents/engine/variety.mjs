// Variety: draw 200 tables of 5 opponents per preset; spread of dials; how much two draws of one preset differ.
import { loadData } from './run.mjs';
import { makeRng, drawProfile, PRESETS } from './profile.js';
const { tables, alloc } = loadData(); const q = (xs, p) => xs.slice().sort((a, b) => a - b)[Math.floor(p * (xs.length - 1))];
for (const preset of ['home', 'callers', 'mix', 'tough', 'random']) {
  const rng = makeRng(2026); const T = [];
  for (let t = 0; t < 200; t++) T.push(Array.from({ length: 5 }, () => drawProfile(tables, alloc, rng, { preset })));
  const all = T.flat(); const comp = new Set(T.map((t) => t.map((p) => p.region).sort().join(','))); const reg = {};
  for (const p of all) reg[p.region] = (reg[p.region] || 0) + 1;
  const avg = T.map((t) => t.reduce((s, p) => s + p.source.vpip, 0) / 5);
  let diff = 0, same = 0; for (let t = 0; t + 1 < 200; t += 2) { diff += Math.abs(avg[t] - avg[t + 1]); if (T[t].map((p) => p.region).sort().join() === T[t + 1].map((p) => p.region).sort().join()) same++; }
  const f = (x) => (100 * x).toFixed(0);
  console.log(`\npreset ${preset}: 200 tables x 5 opponents`);
  console.log(`  regions drawn: ${Object.entries(reg).map(([k, v]) => `${k} ${(100 * v / 1000).toFixed(0)}%`).join(', ')}; distinct table make-ups: ${comp.size} of 200`);
  console.log(`  per-player dials, 10th / 50th / 90th percentile: enters pot ${f(q(all.map((p) => p.source.vpip), 0.1))}/${f(q(all.map((p) => p.source.vpip), 0.5))}/${f(q(all.map((p) => p.source.vpip), 0.9))}%, raises preflop ${f(q(all.map((p) => p.source.pfr), 0.1))}/${f(q(all.map((p) => p.source.pfr), 0.5))}/${f(q(all.map((p) => p.source.pfr), 0.9))}%`);
  for (const k of ['cF', 'bA', 'rP']) console.log(`    dial offset ${k} (log-odds vs region table): ${q(all.map((p) => p.off[k]), 0.1).toFixed(2)} / ${q(all.map((p) => p.off[k]), 0.5).toFixed(2)} / ${q(all.map((p) => p.off[k]), 0.9).toFixed(2)}`);
  console.log(`    taste for suited cards: ${q(all.map((p) => p.taste.suited), 0.1).toFixed(2)} / ${q(all.map((p) => p.taste.suited), 0.9).toFixed(2)}; draw weight: ${q(all.map((p) => p.drawW), 0.1).toFixed(2)} / ${q(all.map((p) => p.drawW), 0.9).toFixed(2)}`);
  console.log(`  table-average "enters pot": 10th / 50th / 90th percentile ${f(q(avg, 0.1))}/${f(q(avg, 0.5))}/${f(q(avg, 0.9))}%; consecutive pairs of tables: mean difference ${(100 * diff / 100).toFixed(1)} points; pairs with the same region make-up: ${same} of 100`);
  if (preset === 'home') for (let t = 0; t < 3; t++) console.log(`  example table ${t + 1}: ` + T[t].map((p) => `${p.region} ${f(p.source.vpip)}/${f(p.source.pfr)}`).join(' | '));
}
// Round 2: characters in plain words (home preset), and how often each trait turns up
{
  const { describe } = await import('./describe.js'); const rng = makeRng(2026); const T = [];
  for (let t = 0; t < 400; t++) T.push(Array.from({ length: 5 }, () => drawProfile(tables, alloc, rng, { preset: 'home' })));
  console.log('\nhome preset, three example tables in plain words:');
  for (let t = 0; t < 3; t++) { console.log(`  table ${t + 1}`); for (const p of T[t]) console.log(`    ${p.region}: ${describe(p, alloc, tables)}`); }
  const cnt = {}; let distinct = 0; const seen = new Set();
  for (const p of T.flat()) { const d = describe(p, alloc, tables).replace(/, usually opens for .*$/, ''); if (!seen.has(d)) { seen.add(d); distinct++; } for (const ph of d.split(', ')) cnt[ph] = (cnt[ph] || 0) + 1; }
  console.log(`  2000 drawn players: ${distinct} different descriptions (ignoring the opening amount). Share of players with each phrase:`);
  for (const [k, v] of Object.entries(cnt).sort((a, b) => b[1] - a[1])) console.log(`    ${(100 * v / 2000).toFixed(0).padStart(3)}%  ${k}`);
}
