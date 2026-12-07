// Simulation drivers.  node run.mjs cash|tourney [--key value ...]
import fs from 'node:fs';
import path from 'node:path';
import { Table, phhs } from './game.js';
import { makeRng, drawProfile, newPlayerState, PRESETS } from './profile.js';
import { preflopBase } from './strength.js';
const here = path.dirname(new URL(import.meta.url).pathname);
export function loadData(allocFile) {
  const tables = JSON.parse(fs.readFileSync(path.join(here, 'data/tables.json'), 'utf8'));
  const alloc = JSON.parse(fs.readFileSync(allocFile || path.join(here, 'data/alloc.json'), 'utf8'));
  const eq = JSON.parse(fs.readFileSync(path.join(here, 'data/preflop169.json'), 'utf8'));
  const opt = (f) => { const q = path.join(here, 'data', f); return fs.existsSync(q) ? JSON.parse(fs.readFileSync(q, 'utf8')) : null; };
  tables.sizes = opt('sizes.json'); const tx = opt('texture.json'); if (tx && !process.env.NO_TEX) tables.tex = tx;
  const cal = opt(process.env.CALIB || 'calib.json'); if (cal && !process.env.NO_CALIB) tables.calib = cal;
  const cp = opt('comp.json'); if (cp && !process.env.NO_COMP) tables.comp = cp; tables.compCfg = alloc.comp || null;
  if (process.env.COLLECT) tables.collect = {};
  if (process.env.TELLCOUNT) tables.tellCount = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
  return { tables, alloc, base: preflopBase(eq, alloc.blend) };
}
const args = {}; for (let i = 3; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const NMIX = [[2, 0.169], [3, 0.032], [4, 0.092], [5, 0.275], [6, 0.432]];
const money = (x) => (x / 100).toFixed(2);

function cash() {
  const { tables, alloc, base } = loadData(args.alloc); const rng = makeRng(+(args.seed || 1));
  const hands = +(args.hands || 10000), per = +(args.session || 150), focus = args.focus || null, nfocus = +(args.nfocus || 2);
  const out = args.out; fs.mkdirSync(out, { recursive: true });
  const reveal = args.reveal === '1'; let done = 0, pc = 0, file = 0, buf = '', inFile = 0, t = 86400, tb = 0; let dec = 0, ms = 0, mx = 0;
  const qstack = (rg) => { const q = tables.stacks[rg]; return Math.max(2, q[rng.int(q.length)]); };
  const t0 = Date.now();
  while (done < hands) {
    let u = rng.float(), n = 6; for (const [k, p] of NMIX) { u -= p; if (u <= 0) { n = k; break; } }
    if (args.n) n = +args.n;
    const profs = []; for (let s = 0; s < n; s++) profs.push(drawProfile(tables, alloc, rng, focus && s < nfocus ? { region: focus } : { preset: args.preset || 'data' }));
    const ids = profs.map((p) => `${p.region}_${String(pc++).padStart(7, '0')}`); const buy = profs.map((p) => Math.round(qstack(p.region) * 25));
    const order = ids.map((_, i) => i); for (let i = n - 1; i > 0; i--) { const j = rng.int(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const table = new Table({ ids: order.map((i) => ids[i]), stacks: order.map((i) => buy[i]), sb: 10, bb: 25, unit: 1, tables, alloc, base, rng, fmt: money });
    ids.forEach((id, i) => table.setAgent(id, { kind: 'bot', ps: newPlayerState(profs[i], rng) })); tb++;
    for (let h = 0; h < per && done < hands; h++) {
      ids.forEach((id, i) => { const s = table.stackOf(id); if (s < 0.5 * buy[i] || s > 2.5 * buy[i]) table.setStack(id, buy[i]); });
      const rec = table.playHand({ reveal }); t += 20 + rng.int(20);
      buf += phhs(rec, ++inFile, { t, hand: done + 1, table: 'T' + tb }, money, reveal); done++;
      if (inFile === 1000) { fs.writeFileSync(path.join(out, `SIM_0.25_${++file}.phhs`), buf); buf = ''; inFile = 0; }
    }
    dec += table.decisions; ms += table.decisionMs; mx = Math.max(mx, table.maxMs);
  }
  if (buf) fs.writeFileSync(path.join(out, `SIM_0.25_${++file}.phhs`), buf);
  if (tables.collect) fs.writeFileSync(process.env.COLLECT + '.' + (args.seed || 1) + '.json', JSON.stringify(tables.collect));
  if (tables.tellCount) console.log(JSON.stringify(tables.tellCount));
  console.log(JSON.stringify({ hands: done, players: pc, sec: (Date.now() - t0) / 1000, decisions: dec, meanMs: ms / dec, maxMs: mx }));
}

// Single-table tournament: fixed stacks, rising blinds, play to one winner.
export const LEVELS = [[10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [400, 800], [500, 1000], [750, 1500], [1000, 2000], [1500, 3000], [2000, 4000]];
export function playTourney({ tables, alloc, base }, rng, seats, { start = 1500, perLevel = 10, log = null, reveal = false, tag = 'T' } = {}) {
  const n = seats.length; const ids = seats.map((s, i) => `${s.label}_${tag}_${i}`);
  const table = new Table({ ids, stacks: ids.map(() => start), sb: LEVELS[0][0], bb: LEVELS[0][1], unit: 5, tables, alloc, base, rng, fmt: String });
  ids.forEach((id, i) => table.setAgent(id, seats[i].agent));
  const place = {}; let alive = ids.slice(), h = 0, lvl = 0, t = 0;
  while (alive.length > 1) {
    const L = Math.min(LEVELS.length - 1, Math.floor(h / perLevel)); if (L !== lvl) { lvl = L; table.setBlinds(LEVELS[L][0], LEVELS[L][1]); }
    const rec = table.playHand({ reveal }); h++; t += 30;
    if (log) log(rec, h, t);
    const out = alive.filter((id) => table.stackOf(id) <= 0);
    if (out.length) { // busted together: bigger starting stack places higher
      out.sort((a, b) => rec.stacks[rec.ids.indexOf(a)] - rec.stacks[rec.ids.indexOf(b)]);
      for (const id of out) { place[id] = alive.length; alive = alive.filter((x) => x !== id); table.remove(id); }
    }
    if (h > 3000) break;
  }
  for (const id of alive) place[id] = 1;
  return { ids, place: ids.map((id) => place[id]), hands: h, table };
}
function tourney() {
  const data = loadData(args.alloc); const rng = makeRng(+(args.seed || 1));
  const N = +(args.n || 100); const spec = (args.seats || 'LP,LP,TP,MID,TAG,LA').split(',');
  const out = args.out; if (out) fs.mkdirSync(out, { recursive: true });
  const agg = {}; let hands = 0, buf = '', inFile = 0, file = 0, no = 0;
  const pay = (n) => n >= 5 ? [0.5, 0.3, 0.2] : n === 4 ? [0.65, 0.35] : [1];
  for (let g = 0; g < N; g++) {
    const seats = spec.map((s) => { if (['raiser', 'caller', 'shover'].includes(s)) return { label: s, agent: { kind: s } }; const [b0, ...mods] = s.split('+'); const force = mods.length ? Object.fromEntries(mods.map((m) => { const [k, v] = m.split('='); return [k, v === undefined ? true : +v]; })) : null; const isP = (PRESETS[b0] || b0 === 'data') && b0 !== 'COMP'; const prof = drawProfile(data.tables, data.alloc, rng, isP ? { preset: b0, force } : { region: b0, force }); return { label: (isP && !force) ? b0 + ':' + prof.region : s, agent: { kind: 'bot', ps: newPlayerState(prof, rng) } }; });
    for (let i = seats.length - 1; i > 0; i--) { const j = rng.int(i + 1); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    const res = playTourney(data, rng, seats, { tag: 'G' + g, perLevel: +(args.perLevel || 10), log: out ? (rec, h, t) => { buf += phhs(rec, ++inFile, { t: 86400 + g * 7200 + t, hand: ++no, table: 'G' + g }, String, args.reveal === '1'); if (inFile === 1000) { fs.writeFileSync(path.join(out, `SIMT_20_${++file}.phhs`), buf); buf = ''; inFile = 0; } } : null, reveal: args.reveal === '1' });
    hands += res.hands; const P = pay(seats.length);
    seats.forEach((s, i) => { const key = s.label.split(':').pop(); const a = agg[key] || (agg[key] = { n: 0, wins: 0, place: 0, prize: 0 }); a.n++; a.wins += res.place[i] === 1; a.place += res.place[i]; a.prize += (P[res.place[i] - 1] || 0) * seats.length; });
  }
  if (out && buf) fs.writeFileSync(path.join(out, `SIMT_20_${++file}.phhs`), buf);
  const rows = Object.entries(agg).map(([k, a]) => ({ type: k, entries: a.n, winPct: +(100 * a.wins / a.n).toFixed(1), avgPlace: +(a.place / a.n).toFixed(2), roiPct: +(100 * (a.prize / a.n - 1)).toFixed(1), se: +(100 * Math.sqrt(1.28 / a.n)).toFixed(1) }));
  console.log(JSON.stringify({ seats: spec, tournaments: N, handsPerTourney: hands / N, rows }));
}
if (process.argv[2] === 'cash') cash(); else if (process.argv[2] === 'tourney') tourney();
