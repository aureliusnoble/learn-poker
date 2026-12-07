// Scan for non-human plays: plays tournaments (home and tough tables alternating) and counts the plays listed in the round-4 brief.
// node scan.mjs hands seed
import { loadData, playTourney } from './run.mjs';
import { makeRng, drawProfile, newPlayerState } from './profile.js';
const HANDS = +(process.argv[2] || 50000), seed = +(process.argv[3] || 1); const data = loadData(); const TRACE = !!process.env.TRACE; if (TRACE) data.tables.trace = []; const D = {}; const dn = (k, t) => { const d = D[k] || (D[k] = { n: 0, war: 0, comp: 0, pF: 0, dcneg: 0, a: 0, hs: 0, pFhi: 0 }); d.n++; d.war += t.war; d.comp += t.comp; d.pF += t.pF; d.dcneg += t.dc < -0.2 ? 1 : 0; d.a += t.a; d.hs += t.hs; d.pFhi += t.pF > 0.8 ? 1 : 0; }; const rng = makeRng(seed);
export function madeCat(cards) {   // 0 high card, 1 pair, 2 two pair, 3 trips, 4 straight, 5 flush, 6 full house, 7 quads
  const rc = new Array(13).fill(0), sc = [0, 0, 0, 0]; for (const c of cards) { rc[c >> 2]++; sc[c & 3]++; }
  let p = 0, t = 0, q = 0; for (const x of rc) { if (x === 2) p++; else if (x === 3) t++; else if (x === 4) q++; }
  let run = 0, st = false; for (let r = -1; r < 13; r++) { if (rc[(r + 13) % 13] > 0) { run++; if (run >= 5) st = true; } else run = 0; }
  if (q) return 7; if (t && (p || t > 1)) return 6; if (Math.max(...sc) >= 5) return 5; if (st) return 4; if (t) return 3; if (p >= 2) return 2; return p;
}
const C = { hands: 0, decisions: 0, foldAAKK: 0, foldAAKKok: 0, foldTrips: 0, foldTripsPotOrLess: 0, foldPairCheap: 0, foldCommitted: 0, facingBets: 0, bets: 0, raises: 0, betOver3: 0, allinOver3: 0, betUnderFifth: 0, raiseOverStacks: 0 };
const ex = {};
const note = (k, s) => { (ex[k] || (ex[k] = [])).length < 3 && ex[k].push(s); };
let g = 0;
while (C.hands < HANDS) {
  const preset = g % 3 === 2 ? 'tough' : 'home'; g++;
  const seats = Array.from({ length: 6 }, (_, k) => { const prof = drawProfile(data.tables, data.alloc, rng, { preset }); return { label: prof.region, agent: { kind: 'bot', ps: newPlayerState(prof, rng) } }; });
  playTourney(data, rng, seats, { tag: 'S' + g, log: (rec, h) => {
    C.hands++; let ti = 0; const TR = TRACE ? data.tables.trace.splice(0) : null; const n = rec.n, bb = rec.bb; const st = rec.stacks.slice(), com = new Array(n).fill(0), tot = new Array(n).fill(0); const fold = new Array(n).fill(false);
    const put = (i, x) => { x = Math.min(x, st[i]); st[i] -= x; com[i] += x; tot[i] += x; }; put(n === 2 ? 1 : 0, rec.sb); put(n === 2 ? 0 : 1, rec.bb);
    let cur = rec.bb, potprev = 0, bc = 0, street = 0; const pot = () => potprev + com.reduce((a, b) => a + b, 0);
    for (const a of rec.acts) {
      const x = a.split(' ');
      if (x[0] === 'd') { if (x[1] === 'db') { bc += x[2].length / 2; street = bc - 2; potprev = pot(); com.fill(0); cur = 0; } continue; }
      if (x[1] === 'sm') continue;
      const i = +x[0].slice(1) - 1; const hole = rec.holes[i]; const board = rec.board.slice(0, street === 0 ? 0 : street + 2); const T = TR ? TR[ti++] : null; const P = pot(); const tocall = Math.min(Math.max(0, cur - com[i]), st[i]); C.decisions++;
      const where = `seed ${seed} game ${g} hand ${h}`;
      if (x[1] === 'f') {
        fold[i] = true; C.facingBets++;
        const r1 = hole[0] >> 2, r2 = hole[1] >> 2; const others = fold.filter((f) => !f).length;
        if (street === 0 && r1 === r2 && r1 >= 11) { if (tocall >= 100 * bb && others >= 2) C.foldAAKKok++; else { C.foldAAKK++; if (T) dn('foldAAKK', T); note('foldAAKK', `${where}: to call ${(tocall / bb).toFixed(1)}bb, stack ${((st[i] + com[i]) / bb).toFixed(0)}bb`); } }
        if (street >= 1) {
          const cat = madeCat([...board, ...hole]), bcat = madeCat(board);
          if (street <= 2 && cat >= 3 && cat > bcat) { C.foldTrips++; if (T) dn('foldTrips', T); if (tocall <= P - tocall + 1e-9) { C.foldTripsPotOrLess++; note('foldTrips', `${where}: street ${street}, bet ${tocall} into ${P - tocall}`); } }
          if (cat >= 1 && cat > bcat && tocall * 10 <= P) { C.foldPairCheap++; if (T) dn('foldPairCheap', T); note('foldPairCheap', `${where}: ${tocall} to win ${P}`); }
          if (cat >= 1 && cat > bcat && tot[i] >= 0.6 * (tot[i] + st[i]) && tocall <= 0.25 * P) { C.foldCommitted++; if (T) dn('foldCommitted', T); note('foldCommitted', `${where}: in for ${tot[i]}, ${tocall} more to win ${P}`); }
        }
      } else if (x[1] === 'cc') { if (tocall > 0) C.facingBets++; put(i, tocall); }
      else {
        const to = +x[2]; let opp = 0; for (let j = 0; j < n; j++) if (j !== i && !fold[j]) opp = Math.max(opp, com[j] + st[j]); const allin = to - com[i] >= st[i] - 1e-9 || to >= opp - 1e-9;
        if (to > opp + 1e-9 && to > cur) { C.raiseOverStacks++; note('raiseOverStacks', `${where}: to ${to}, biggest stack that can call ${opp}`); }
        if (street >= 1 && cur === 0) { C.bets++; const fr = to / P; if (fr > 3) { if (allin) { C.allinOver3++; note('allinOver3', `${where}: all-in ${to} into ${P}`); } else C.betOver3++; } if (fr < 0.2 - 1e-9 && !allin && to <= bb && P <= 8 * bb) C.minBetSmallPot = (C.minBetSmallPot || 0) + 1; else if (fr < 0.2 - 1e-9 && !allin) { C.betUnderFifth++; note('betUnderFifth', `${where}: ${to} into ${P}`); } }
        else { C.raises++; if (street >= 1) { const after = P + tocall; if ((to - cur) > 3 * after) { if (allin) { C.allinOver3++; note('allinOver3', `${where}: raise all-in to ${to}, pot ${P}`); } else C.betOver3++; } } }
        put(i, to - com[i]); cur = Math.max(cur, com[i]);
      }
    }
  } });
}
console.log(JSON.stringify({ C, ex, D }));
