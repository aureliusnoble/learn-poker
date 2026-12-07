// Public-state tracker for one hand. Produces the situation key for the player to act.
// Mirrors scripts/hh.py (replay): the fitted tables are keyed by exactly these definitions.
// Players are indexed in hand-history order: 0 = small blind, 1 = big blind, ..., n-1 = button
// (heads-up: 0 = big blind, 1 = small blind/button).
const FO_EDGES = [0.18, 0.25, 0.30, 0.35, 0.40];
export function foBucket(tocall, pot) { const x = tocall / (pot + tocall); for (let i = 0; i < 5; i++) if (x < FO_EDGES[i]) return i; return 5; }
export const stackBand = (e) => e < 10 ? 0 : e < 20 ? 1 : e < 40 ? 2 : e < 80 ? 3 : 4;
export const sprBand = (s) => s < 1 ? 0 : s < 3 ? 1 : s < 8 ? 2 : 3;
const POSN = ['BTN', 'CO', 'HJ', 'UTG'];

export class HandTracker {
  // stacks: chips before blinds; sb, bb: blind amounts actually posted handled by caller via com
  constructor(n, bb, stacks, sbAmt, bbAmt) {
    this.n = n; this.bb = bb;
    this.sbi = n === 2 ? 1 : 0; this.bbi = n === 2 ? 0 : 1;
    this.com = new Array(n).fill(0); this.st = stacks.slice();
    const post = (i, a) => { const x = Math.min(a, this.st[i]); this.com[i] = x; this.st[i] -= x; };
    post(this.sbi, sbAmt); post(this.bbi, bbAmt);
    this.pos = [];
    for (let i = 0; i < n; i++) this.pos.push(i === this.sbi ? (n > 2 ? 'SB' : 'HSB') : i === this.bbi ? (n > 2 ? 'BB' : 'HBB') : POSN[Math.min(3, n - 1 - i)]);
    this.orderPost = n === 2 ? [0, 1] : Array.from({ length: n }, (_, i) => i);
    this.folded = new Array(n).fill(false); this.allin = this.st.map((s) => s <= 0);
    this.street = 0; this.cur = bb; this.R = 0; this.L = 0; this.Cc = 0; this.pa = new Array(n).fill(null);
    this.prevagg = null; this.agg = null; this.nb = 0; this.acted = new Set(); this.mybet = new Array(n).fill(false);
    this.potprev = 0; this.board = [];
    this.lines = Array.from({ length: n }, () => [[], [], [], []]);
    this.tot = this.com.slice();
  }
  pot() { let s = this.potprev; for (const c of this.com) s += c; return s; }
  nextStreet(cards) {
    for (const c of cards) this.board.push(c);
    this.street++; this.potprev = this.pot(); this.com.fill(0); this.cur = 0;
    this.prevagg = this.agg; this.agg = null; this.nb = 0; this.acted = new Set(); this.mybet.fill(false);
  }
  // situation for player i (must be the player to act)
  info(i) {
    const { n, st, com, folded, allin } = this;
    const pot = this.pot(); const tocall = Math.max(0, Math.min(this.cur - com[i], st[i]));
    let mo = -1; for (let j = 0; j < n; j++) if (j !== i && !folded[j]) mo = Math.max(mo, st[j] + com[j] - com[i]);
    const eff = Math.min(st[i], mo);
    let nact = 0; for (let j = 0; j < n; j++) if (!folded[j]) nact++;
    const cm = tocall >= 0.4 * st[i] ? 1 : 0;
    let kind, parts, fams;
    if (this.street === 0) {
      let sit;
      if (this.R === 0) sit = this.L === 0 ? 'U' : this.L === 1 ? 'L1' : 'L2';
      else if (this.R === 1 && this.pa[i] === null) sit = this.Cc === 0 ? 'R0' : 'R1';
      else if (this.R === 1 && this.pa[i] === 'l') sit = 'LR';
      else if (this.pa[i] === 'r') sit = 'R3';
      else if (this.pa[i] === null) sit = '3B';
      else sit = 'X3';
      kind = 'P'; parts = [n, this.pos[i], sit, stackBand(eff / this.bb), tocall > 0 ? foBucket(tocall, pot) : 0, cm];
      const isBB = this.pos[i] === 'BB' || this.pos[i] === 'HBB';
      if (sit === 'U') fams = [isBB ? null : 'eU', 'rU']; else if (sit === 'L1' || sit === 'L2') fams = [isBB ? null : 'eL', 'rL'];
      else if (sit === 'R0' || sit === 'R1' || sit === 'LR') fams = ['cR', 'tR']; else fams = ['c3', 'r3'];
    } else {
      const spr = pot > 0 ? sprBand(eff / pot) : 3; const n2 = nact === 2 ? 2 : 3;
      if (tocall <= 1e-9) {
        let last = -1; for (const j of this.orderPost) if (!folded[j] && !allin[j]) last = j;
        const ip = last === i ? 1 : 0; const pg = this.prevagg;
        const role = pg === i ? 'A' : pg === null ? 'N' : (this.acted.has(pg) || folded[pg] || allin[pg]) ? 'Dx' : 'D';
        kind = 'N'; parts = [this.street, n2, role, ip, spr];
        fams = [null, (this.street === 1 && role === 'A') ? 'bA' : ['bF', 'bT', 'bR'][this.street - 1]];
      } else {
        const fs = this.mybet[i] ? 'BR' : this.nb === 1 ? 'F1' : 'FR';
        kind = 'F'; parts = [this.street, n2, fs, this.prevagg === i ? 1 : 0, foBucket(tocall, pot), cm, Math.min(spr, 2)];
        fams = [['cF', 'cT', 'cV'][this.street - 1], 'rP'];
      }
    }
    return { kind, parts, fams, tocall, pot, eff, cur: this.cur, nact, facing: tocall > 1e-9 };
  }
  sizeKey(inf) {
    const p = inf.parts;
    return inf.kind === 'P' ? `P|${p[2]}|${p[3]}` : inf.kind === 'N' ? `N|${p[0]}|${p[2]}|${p[4]}` : `F|${p[0]}|${p[6]}`;
  }
  // ai: 0 fold, 1 check/call, 2 bet/raise to `to` (street total)
  apply(i, ai, to) {
    const tocall = Math.max(0, Math.min(this.cur - this.com[i], this.st[i]));
    const letter = ai === 0 ? 'f' : ai === 1 ? (tocall > 0 ? 'c' : 'x') : (this.cur === 0 || (this.street === 0 && this.R === 0)) ? 'b' : 'r';
    this.lines[i][this.street].push(letter);
    if (this.street === 0) {
      if (ai === 1 && tocall > 0) { if (this.R === 0) { this.L++; this.pa[i] = 'l'; } else { this.Cc++; if (this.pa[i] !== 'r') this.pa[i] = 'c'; } }
      else if (ai === 2) { this.R++; this.Cc = 0; this.pa[i] = 'r'; }
    }
    this.acted.add(i);
    if (ai === 0) this.folded[i] = true;
    else if (ai === 1) { this.st[i] -= tocall; this.com[i] += tocall; this.tot[i] += tocall; }
    else { const d = Math.min(to - this.com[i], this.st[i]); this.st[i] -= d; this.com[i] += d; this.tot[i] += d; this.cur = Math.max(this.cur, this.com[i]); this.agg = i; this.nb++; this.mybet[i] = true; }
    if (this.st[i] <= 0) this.allin[i] = true;
  }
}
