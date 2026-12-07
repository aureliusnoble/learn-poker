// Round 4: what each drawn player visibly does, for fitting and checking the plain-words descriptions.
// node descstats.mjs tables seed > out.jsonl   (one line per player: its profile features and its observed counts)
import { loadData } from './run.mjs';
import { Table } from './game.js';
import { makeRng, drawProfile, newPlayerState } from './profile.js';
import { descFeatures } from './describe.js';

const TABLES = +(process.argv[2] || 200), seed = +(process.argv[3] || 1), HANDS = +(process.argv[4] || 400);
const data = loadData(); const { tables, alloc, base } = data; const rng = makeRng(seed);
const PRESETS = ['home', 'home', 'mix', 'callers', 'competent', 'random'];

function madeCat(cards) {
  const rc = new Array(13).fill(0), sc = [0, 0, 0, 0]; for (const c of cards) { rc[c >> 2]++; sc[c & 3]++; }
  let p = 0, t = 0, q = 0; for (const x of rc) { if (x === 2) p++; else if (x === 3) t++; else if (x === 4) q++; }
  let run = 0, st = false; for (let r = -1; r < 13; r++) { if (rc[(r + 13) % 13] > 0) { run++; if (run >= 5) st = true; } else run = 0; }
  if (q) return 7; if (t && (p || t > 1)) return 6; if (Math.max(...sc) >= 5) return 5; if (st) return 4; if (t) return 3; if (p >= 2) return 2; return p;
}
// a flush draw or an open-ended straight draw that uses a hole card
function bigDraw(hole, board) {
  const all = [...hole, ...board]; const sc = [0, 0, 0, 0]; for (const c of all) sc[c & 3]++;
  for (let s = 0; s < 4; s++) if (sc[s] === 4 && hole.some((c) => (c & 3) === s)) return true;
  const has = (cards, r) => cards.some((c) => (c >> 2) === r);
  for (let lo = 0; lo <= 8; lo++) {   // four in a row lo..lo+3 with both ends open (ranks 0..12 = 2..A)
    let ok = true; for (let r = lo; r < lo + 4; r++) if (!has(all, r)) { ok = false; break; }
    if (!ok || lo + 4 > 12 || lo - 1 < 0) continue;
    let mine = false; for (let r = lo; r < lo + 4; r++) if (has(hole, r) && !has(board, r)) mine = true;
    if (mine) return true;
  }
  return false;
}

const zero = () => ({ hands: 0, vpip: 0, pfr: 0, pAgg: 0, pCall: 0, facing: 0, folds: 0, drawFacing: 0, drawCont: 0, rvBets: 0, rvAir: 0, bets: 0, betFrac: 0, pairRiverFacing: 0, pairRiverCall: 0, flops: 0, sd: 0 });
let tno = 0;
for (let tb = 0; tb < TABLES; tb++) {
  const preset = PRESETS[tb % PRESETS.length]; const n = 6;
  const profs = Array.from({ length: n }, () => drawProfile(tables, alloc, rng, { preset }));
  const ids = profs.map((_, i) => `P${i}`); const S0 = 2000;
  const table = new Table({ ids, stacks: ids.map(() => S0), sb: 10, bb: 20, unit: 1, tables, alloc, base, rng });
  ids.forEach((id, i) => table.setAgent(id, { kind: 'bot', ps: newPlayerState(profs[i], rng) }));
  const st = ids.map(zero); tno++;
  for (let h = 0; h < HANDS; h++) {
    ids.forEach((id) => { const s = table.stackOf(id); if (s < 0.5 * S0 || s > 2.5 * S0) table.setStack(id, S0); });
    const rec = table.playHand({});
    const P = rec.ids.map((id) => +id.slice(1)); const m = rec.n; const bb = rec.bb;
    const stk = rec.stacks.slice(), com = new Array(m).fill(0), fold = new Array(m).fill(false); let potprev = 0, cur = bb, bc = 0, street = 0;
    const put = (i, x) => { x = Math.min(x, stk[i]); stk[i] -= x; com[i] += x; }; put(m === 2 ? 1 : 0, rec.sb); put(m === 2 ? 0 : 1, rec.bb);
    const pot = () => potprev + com.reduce((a, b) => a + b, 0);
    const vp = new Array(m).fill(false), pr = new Array(m).fill(false), sawFlop = new Array(m).fill(false), showed = new Array(m).fill(false);
    for (let i = 0; i < m; i++) st[P[i]].hands++;
    for (const a of rec.acts) {
      const x = a.split(' ');
      if (x[0] === 'd') { if (x[1] === 'db') { bc += x[2].length / 2; street = bc - 2; potprev = pot(); com.fill(0); cur = 0; if (street === 1) for (let i = 0; i < m; i++) if (!fold[i]) sawFlop[i] = true; } continue; }
      const i = +x[0].slice(1) - 1; const s = st[P[i]];
      if (x[1] === 'sm') { showed[i] = true; continue; }
      const hole = rec.holes[i]; const board = rec.board.slice(0, street === 0 ? 0 : street + 2); const tocall = Math.min(Math.max(0, cur - com[i]), stk[i]); const Pt = pot();
      const made = street > 0 ? madeCat([...board, ...hole]) > madeCat(board) : false; const onePair = made && madeCat([...board, ...hole]) === 1 + madeCat(board) && madeCat([...board, ...hole]) <= 1;
      const draw = street > 0 && street < 3 && !made && bigDraw(hole, board);
      if (street > 0 && tocall > 0) { s.facing++; if (draw) s.drawFacing++; if (street === 3 && onePair) s.pairRiverFacing++; }
      if (x[1] === 'f') { fold[i] = true; if (street > 0 && tocall > 0) s.folds++; }
      else if (x[1] === 'cc') {
        if (street === 0 && tocall > 0) vp[i] = true;
        if (street > 0 && tocall > 0) { s.pCall++; if (draw) s.drawCont++; if (street === 3 && onePair) s.pairRiverCall++; }
        put(i, tocall);
      } else {
        const to = +x[2];
        if (street === 0) { vp[i] = true; pr[i] = true; }
        else { s.pAgg++; if (tocall > 0 && draw) s.drawCont++; if (tocall > 0 && street === 3 && onePair) s.pairRiverCall++; if (street === 3) { s.rvBets++; if (!made) s.rvAir++; } if (cur === 0) { s.bets++; s.betFrac += Math.min(3, to / Math.max(1, Pt)); } }
        put(i, to - com[i]); cur = Math.max(cur, com[i]);
      }
    }
    for (let i = 0; i < m; i++) { const s = st[P[i]]; if (vp[i]) s.vpip++; if (pr[i]) s.pfr++; if (sawFlop[i]) { s.flops++; if (showed[i] || (!fold[i] && rec.board.length === 5)) s.sd++; } }
  }
  profs.forEach((prof, i) => console.log(JSON.stringify({ t: tno, preset, region: prof.region, competent: prof.competent ? 1 : 0, heavy: prof.heavy ? 1 : 0, f: descFeatures(prof, alloc, tables), s: st[i] })));
}
