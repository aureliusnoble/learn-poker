// Plain-words description of a drawn opponent, built only from the player's dials (for the reveal after a game).
const sig = (x) => 1 / (1 + Math.exp(-x)), logit = (p) => Math.log(p / (1 - p));
export function styleNumbers(prof, alloc) {
  const v = Math.min(0.97, Math.max(0.03, prof.source.vpip)); const ratio = prof.source.pfr / Math.max(0.02, prof.source.vpip);
  const o = prof.off;
  return {
    enters: sig(logit(v) + prof.style.loose),                                   // share of pots entered, roughly
    aggr: prof.style.aggr + 3 * (ratio - 0.4) + 0.5 * ((o.bF || 0) + (o.bT || 0)) / 2,    // raising and betting against the average player
    sticky: prof.style.sticky + ((o.cF || 0) + (o.cT || 0) + (o.cV || 0)) / 3,  // continuing against bets after the flop
    chase: prof.drawW / alloc[prof.region].drawW,
    bluff: prof.bluff[2],
    size: prof.sizeOff[1],
  };
}
// Round 4: the numbers a description is built from. A player's visible habits depend on many dials at once
// (a "caller" before the flop can still bet a lot after it), so each habit is predicted from all of them by a
// linear fit to simulated play (alloc.desc, made by descfit.py from descstats.mjs). descFeatures is the input row.
const REG = ['LP', 'LA', 'TP', 'MID', 'TAG', 'NIT'];
export function descFeatures(prof, alloc, tables) {
  const cl = (p) => Math.min(0.97, Math.max(0.03, p));
  const v = cl(prof.source.vpip), ratio = cl(prof.source.pfr / Math.max(0.02, prof.source.vpip));
  const fams = tables && tables.fams ? tables.fams : Object.keys(prof.off);
  const row = [1, logit(v), logit(ratio), prof.style.loose, prof.style.aggr, prof.style.sticky];
  for (const f of fams) row.push(prof.off[f] || 0);
  row.push(Math.log(prof.drawW / alloc[prof.region].drawW), Math.log(prof.bluff[2] / alloc[prof.region].bluff[2]), prof.heavy ? 1 : 0, prof.sizeOff[0], prof.sizeOff[1], prof.competent ? 1 : 0);
  for (const r of REG.slice(1)) row.push(prof.region === r ? 1 : 0);
  return row;
}
/** Predicted visible habits: { enters, raiseShare, agg, fold, chase, air, size } (shares, size as a fraction of the pot). */
export function habitsFrom(x, D) {
  const out = {}; for (const k in D.coef) { let z = 0; D.coef[k].forEach((c, j) => { z += c * x[j]; }); out[k] = D.link[k] === 'logit' ? sig(z) : z; }
  return out;
}
export function habits(prof, alloc, tables) { return alloc.desc ? habitsFrom(descFeatures(prof, alloc, tables), alloc.desc) : null; }
// The phrases, each chosen from one predicted habit (round 4). descheck.mjs checks every phrase against what
// the player then does over many hands; the bands there are the claims these words make.
export function phrases(hb, prof) {
  const out = [];
  out.push(hb.enters >= 0.55 ? 'plays almost any two cards' : hb.enters >= 0.38 ? 'plays a lot of hands' : hb.enters >= 0.24 ? 'picks hands with some care' : 'waits for good cards');
  if (hb.raiseShare <= 0.18) out.push('rarely raises before the flop'); else if (hb.raiseShare >= 0.65) out.push('raises most hands they play');
  if (hb.agg >= 0.79) out.push('bets and raises a lot after the flop'); else if (hb.agg <= 0.45) out.push('mostly checks and calls after the flop');
  if (hb.fold >= 0.66) out.push('folds when bet into'); else if (hb.fold >= 0.59) out.push('gives up fairly easily'); else if (hb.fold <= 0.35) out.push('rarely folds to a bet'); else if (hb.fold <= 0.41) out.push('hard to push off a hand');
  if (hb.chase >= 0.95) out.push('chases every draw'); else if (hb.chase <= 0.6) out.push('often lets a draw go');
  if (prof.heavy) out.push('bluffs a lot on any street'); else if (hb.air <= 0.07) out.push('rarely bluffs');
  if (hb.size >= 0.85) out.push('bets big'); else if (hb.size <= 0.45) out.push('bets small');
  return out;
}
export function describe(prof, alloc, tables) {
  const hb = habits(prof, alloc, tables); let out;
  if (hb) out = phrases(hb, prof);
  else {   // without the fit (older data): the round-3 words, from single dials
    const s = styleNumbers(prof, alloc); out = [];
    out.push(s.enters >= 0.58 ? 'plays almost any two cards' : s.enters >= 0.40 ? 'plays a lot of hands' : s.enters >= 0.24 ? 'picks hands with some care' : 'waits for good cards');
    if (s.sticky >= 0.35) out.push('hard to push off a hand'); else if (s.sticky <= -0.35) out.push('gives up fairly easily');
    if (prof.heavy) out.push('bluffs a lot on any street');
  }
  if (prof.tell >= 2) out.push('bet size gives the hand away (big with nothing or a monster and small with a middling pair)');
  if (prof.hot) out.push('loses control after a big loss');
  if (prof.adapt) out.push('a strong player who adjusts to how you play');
  if (tables && tables.sizes) { const e = tables.sizes.Z[prof.region]['P|U|3']; if (e && prof.openHabit >= 0.5) { let k = 0; while (k < e.c.length - 1 && e.c[k] < prof.favU) k++; out.push(`usually opens for ${e.v[k]} big blinds`); } }
  return out.join(', ');
}
