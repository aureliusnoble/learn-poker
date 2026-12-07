// Prints hands from one seeded tournament at a loose table in readable form (all cards shown for the reader).
import { loadData, playTourney, LEVELS } from './run.mjs';
import { makeRng, drawProfile, newPlayerState } from './profile.js';
import { cardStr } from './game.js';
import { describe } from './describe.js';
import { evaluateHand } from 'holdem-core';
const seed = +(process.argv[2] || 11), want = +(process.argv[3] || 10), preset = process.argv[4] || 'callers';
const data = loadData(); const rng = makeRng(seed);
const seats = Array.from({ length: 6 }, (_, i) => { const prof = drawProfile(data.tables, data.alloc, rng, { preset }); return { label: 'Seat' + (i + 1), prof, agent: { kind: 'bot', ps: newPlayerState(prof, rng) } }; });
console.log(`Table drawn from preset "${preset}", seed ${seed}. The reveal (hidden during play):`);
seats.forEach((s) => console.log(`  ${s.label}: region ${s.prof.region}; the real player these dials came from entered ${(100 * s.prof.source.vpip).toFixed(0)}% of pots and raised ${(100 * s.prof.source.pfr).toFixed(0)}% (${s.prof.source.hands} hands); taste: suited ${s.prof.taste.suited.toFixed(2)}, ace ${s.prof.taste.ace.toFixed(2)}, pair ${s.prof.taste.pair.toFixed(2)}, connected ${s.prof.taste.conn.toFixed(2)}; draw weight ${s.prof.drawW.toFixed(1)}`));
console.log('In plain words:'); seats.forEach((s) => console.log(`  ${s.label}: ${describe(s.prof, data.alloc, data.tables)}`));
let printed = 0;
const name = (id) => id.split('_')[0];
playTourney(data, rng, seats, { tag: 'S', log: (rec, h) => {
  if (printed >= want || rec.board.length < 3) return; printed++;
  const bb = rec.bb; const f = (x) => (x / bb).toFixed(1) + 'bb'; const n = rec.n;
  const pos = rec.tr.pos; let out = `\nHand ${h} (blinds ${rec.sb}/${rec.bb}, ${n} players)\n`;
  rec.ids.forEach((id, i) => { out += `  ${name(id)} ${pos[i].replace(/^H(?=[SB]B)/, '')} ${f(rec.stacks[i])}: ${rec.holes[i].map(cardStr).join(' ')}\n`; });
  let street = 'Preflop', line = [], pot = rec.sb + rec.bb, cur = rec.bb, com = new Array(n).fill(0), bcount = 0; com[n === 2 ? 1 : 0] = rec.sb; com[n === 2 ? 0 : 1] = rec.bb;
  const flush = () => { if (line.length) out += `  ${street}: ${line.join(', ')}\n`; line = []; };
  for (const a of rec.acts) {
    const t = a.split(' ');
    if (t[0] === 'd') { flush(); const cs = t[2].match(/../g); bcount += cs.length; street = (bcount === 3 ? 'Flop' : bcount === 4 ? 'Turn' : 'River') + ` [${rec.board.slice(0, bcount).map(cardStr).join(' ')}] (pot ${f(pot)})`; com.fill(0); cur = 0; continue; }
    const i = +t[0].slice(1) - 1; const who = name(rec.ids[i]);
    if (t[1] === 'f') line.push(`${who} folds`);
    else if (t[1] === 'cc') { const d = Math.min(cur - com[i], rec.stacks[i]); if (cur - com[i] > 0) { line.push(`${who} calls ${f(cur - com[i])}`); pot += cur - com[i]; com[i] = cur; } else line.push(`${who} checks`); }
    else if (t[1] === 'cbr') { const to = +t[2]; line.push(`${who} ${cur === 0 ? 'bets' : 'raises to'} ${f(to)}`); pot += to - com[i]; com[i] = to; cur = to; }
    else if (t[1] === 'sm') { if (!line.sd) { flush(); street = 'Showdown'; line.sd = true; } const ev = evaluateHand([...rec.board, ...rec.holes[i]]); line.push(`${who} ${t[2].includes('?') ? 'mucks' : 'shows'} ${rec.holes[i].map(cardStr).join(' ')} (${ev.description})`); }
  }
  flush();
  out += `  Result: ` + rec.ids.map((id, i) => rec.net[i] !== 0 ? `${name(id)} ${rec.net[i] > 0 ? '+' : ''}${f(rec.net[i])}` : null).filter(Boolean).join(', ') + '\n';
  console.log(out);
} });
