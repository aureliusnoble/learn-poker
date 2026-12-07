// "Learner leak" test: a scripted hero with one typical beginner's leak sits at a drawn table for many tournaments.
// node heroes.mjs tournaments seed   -> hero return per leak and table, and where the hero's chips went.
import path from 'node:path';
import { loadData, playTourney } from './run.mjs';
import { makeRng, drawProfile, newPlayerState } from './profile.js';
import { CLASSES, classOf, comboIndex, preflopValues } from './strength.js';
const N = +(process.argv[2] || 300), seed0 = +(process.argv[3] || 1);
const data = loadData(process.argv[6] ? path.resolve(process.argv[6]) : undefined);
// share of starting hands that are worse than each of the 169 kinds (plain value, no personal taste)
const val = preflopValues(data.base, { suited: 0.5, ace: 0.15, pair: 0.4, conn: 0.3, broad: 0.1 });
const ord = Array.from({ length: 169 }, (_, k) => k).sort((a, b) => val[a] - val[b]); const PCT = new Float64Array(169); { let c = 0; for (const k of ord) { PCT[k] = (c + CLASSES[k].mult / 2) / 1326; c += CLASSES[k].mult; } }
export function makeHero(leak, rng) {
  return function act(tr, i, hole, legal, bs) {
    const inf = tr.info(i); const bb = tr.bb, unit = legal.unit; const pos = tr.pos[i]; const effbb = inf.eff / bb;
    const fit = (to) => { to = Math.round(to / unit) * unit; return { action: 2, to: Math.min(legal.maxTo, Math.max(legal.minTo, to)) }; };
    const raise = (to) => legal.canRaise ? fit(to) : { action: 1, to: 0 }; const shove = () => legal.canRaise ? { action: 2, to: legal.maxTo } : { action: 1, to: 0 };
    const CALL = { action: 1, to: 0 }, FOLD = { action: inf.facing ? 0 : 1, to: 0 };
    if (tr.street === 0) {
      const top = 1 - PCT[classOf(hole[0], hole[1])];        // 0.05 = a top-5% hand
      const late = pos === 'BTN' || pos === 'HSB' ? 0.12 : pos === 'CO' || pos === 'SB' ? 0.05 : 0; const open = 0.15 + 0.05 * (6 - tr.n) + late;
      if (leak === 'loose' || leak === 'beginner') {                                 // plays too many hands and limps
        if (top <= 0.04) return raise(tr.R === 0 ? 3 * bb : 3 * inf.cur);
        if (tr.R === 0) return top <= 0.70 ? CALL : FOLD;
        return top <= 0.45 && inf.tocall <= 5 * bb ? CALL : top <= 0.10 ? CALL : FOLD;
      }
      const noRaise = leak === 'passive';
      if (leak === 'folder2' && tr.R >= 1) return top <= 0.06 ? (effbb <= 25 ? shove() : raise(3 * inf.cur)) : FOLD;   // also gives up before the flop to any raise without a premium hand
      if (tr.R === 0) {
        if (!inf.facing) return top <= 0.15 && !noRaise ? raise((3 + tr.L) * bb) : CALL;       // big blind, nobody raised
        if (effbb <= 12) return top <= open * 0.9 ? (noRaise ? CALL : shove()) : FOLD;
        if (tr.L === 0) return top <= open ? (noRaise ? CALL : raise((effbb < 30 ? 2.5 : 3) * bb)) : FOLD;
        if (top <= 0.12 + late) return noRaise ? CALL : raise((3 + tr.L) * bb);
        return top <= 0.25 + late ? CALL : FOLD;
      }
      if (tr.R === 1) {
        if (effbb <= 15) return top <= 0.09 ? (noRaise ? CALL : shove()) : FOLD;
        if (top <= 0.04) return noRaise ? CALL : (effbb <= 25 ? shove() : raise(3 * inf.cur));
        if (top <= 0.12 && inf.tocall <= 0.12 * inf.eff) return CALL;
        if ((pos === 'BB' || pos === 'HBB') && top <= 0.28 && inf.tocall <= 2.5 * bb) return CALL;
        return FOLD;
      }
      return top <= 0.025 ? (noRaise ? CALL : shove()) : FOLD;
    }
    const c = comboIndex(hole[0], hole[1]); const h = bs.hs[c], d = bs.pp[c]; const st = tr.street;
    if (!inf.facing) {
      if (leak === 'passive') return CALL;                    // never bets or raises, even with strong hands
      if (h >= 0.82) return raise(0.66 * inf.pot);
      if ((leak === 'folder' || leak === 'folder2')) return CALL;                     // never bluffs
      if (d >= 0.25 && st < 3 && rng.float() < 0.5) return raise(0.6 * inf.pot);
      if (st === 1 && tr.prevagg === i && inf.nact <= 2 && rng.float() < 0.55) return raise(0.55 * inf.pot);
      return CALL;
    }
    const odds = inf.tocall / (inf.pot + inf.tocall); const frac = inf.tocall / Math.max(1, inf.pot - inf.tocall);
    if (h >= 0.95 && tr.nb < 3 && leak !== 'passive') return inf.tocall > 0.4 * inf.eff ? shove() : raise(3 * inf.cur);
    if ((leak === 'folder' || leak === 'folder2')) return h >= 0.92 ? CALL : FOLD;    // folds to nearly every bet without a strong hand
    let need = [0, 0.62, 0.70, 0.74][st] + (frac >= 0.8 ? 0.10 : 0) + (tr.nb >= 2 ? 0.08 : 0) + (inf.nact > 2 ? 0.05 : 0);
    if (h >= need) return CALL;
    if (st < 3 && d * (st === 1 ? 1.6 : 1) >= odds) return CALL;
    if ((leak === 'station' || leak === 'beginner') && (h >= 0.5 || d >= 0.08)) return CALL;   // never folds a pair or a draw
    return FOLD;
  };
}
const LEAKS = [['sensible', 'sensible tight-aggressive hero (baseline)'], ['loose', 'plays too many hands and limps'], ['station', 'calls too much after the flop (never folds a pair or draw)'], ['folder', 'folds to nearly every bet without a strong hand'], ['passive', 'passive with strong hands (never bets or raises)'], ['folder2', 'new in round 3: folds to nearly every bet or raise, before the flop too'], ['beginner', 'new in round 3: plays too many hands, limps, and calls too much after the flop']];
const TABLES = { home: ['TAG', 'home', 'home', 'home', 'home'], tough: ['tough', 'tough', 'tough', 'tough', 'tough'], competent: ['COMP', 'COMP', 'COMP', 'COMP', 'COMP'] };
const PAY = [3, 1.8, 1.2];   // prize for 1st/2nd/3rd in buy-ins (six players)
if (process.argv[1].endsWith('heroes.mjs')) for (const tname of Object.keys(TABLES).filter((t) => !process.argv[4] || t === process.argv[4])) {
  console.log(`\n${tname} table (${tname === 'home' ? 'one competent seat + four drawn from the home mix' : tname === 'tough' ? 'five drawn from the tough preset (four of five competent on average)' : 'five competent seats'}), ${N} tournaments per hero`);
  for (const [leak, words] of LEAKS.filter((l) => !process.argv[5] || process.argv[5] === 'all' || process.argv[5].split(',').includes(l[0]))) {
    const rng = makeRng(seed0 * 1000 + 7); let prize = 0, wins = 0, hbb = 0, hh = 0; const flow = { comp: 0, weak: 0 }, seatsN = { comp: 0, weak: 0 }, roi = { comp: 0, weak: 0 };
    for (let g = 0; g < N; g++) {
      const seats = [{ label: 'HERO', agent: { kind: 'human', act: makeHero(leak, rng) } }];
      for (const s of TABLES[tname]) { const prof = drawProfile(data.tables, data.alloc, rng, data.alloc[s] || s === 'COMP' ? { region: s } : { preset: s }); seats.push({ label: prof.adapt ? 'comp' : 'weak', agent: { kind: 'bot', ps: newPlayerState(prof, rng) } }); }
      for (let i = seats.length - 1; i > 0; i--) { const j = rng.int(i + 1); [seats[i], seats[j]] = [seats[j], seats[i]]; }
      for (const s of seats) if (s.label !== 'HERO') seatsN[s.label]++;
      const res = playTourney(data, rng, seats, { tag: 'H' + g, log: (rec) => {
        const hi = rec.ids.findIndex((id) => id.startsWith('HERO')); if (hi < 0) return; hh++; hbb += rec.net[hi] / rec.bb; if (rec.net[hi] === 0) return; const x = rec.net[hi];
        // the hero's result in this hand, shared among the players on the other side of it in proportion to their own results
        let tot = 0; rec.ids.forEach((id, j) => { if (j !== hi && rec.net[j] * x < 0) tot += Math.abs(rec.net[j]); }); if (!tot) return;
        rec.ids.forEach((id, j) => { if (j !== hi && rec.net[j] * x < 0) flow[id.split('_')[0]] += -x * Math.abs(rec.net[j]) / tot; });
      } });
      seats.forEach((s, i) => { const p = PAY[res.place[i] - 1] || 0; if (s.label === 'HERO') { prize += p; wins += res.place[i] === 1; } else roi[s.label] += p; });
    }
    const f = (x) => (x >= 0 ? '+' : '') + x.toFixed(0);
    console.log(`  ${words}\n     hero return ${f(100 * (prize / N - 1))}% (se ${(100 * Math.sqrt(1.28 / N)).toFixed(0)}), wins ${(100 * wins / N).toFixed(0)}%, ${f(100 * hbb / hh)} big blinds per 100 hands | chips taken from the hero per seat per tournament: competent ${f(flow.comp / Math.max(1, seatsN.comp))}, weak ${f(flow.weak / Math.max(1, seatsN.weak))} (of 1500) | seat return: competent ${f(100 * (roi.comp / Math.max(1, seatsN.comp) - 1))}%, weak ${f(100 * (roi.weak / Math.max(1, seatsN.weak) - 1))}%  [seats: ${seatsN.comp} competent, ${seatsN.weak} weak]`);
  }
}
