// Plays hands between agents on @hivetech/poker-engine and renders HandHQ-shaped hand histories (.phhs text).
import { createTable, transition, getLegalActions } from '@hivetech/poker-engine';
import { scoreHand } from 'holdem-core';
import { HandTracker } from './tracker.js';
import { boardStrength, RANKS } from './strength.js';
import { decide, newHandState } from './policy.js';
import { moodAfterHand } from './profile.js';
const SUITS = 'cdhs';
const toEng = (c) => ({ rank: RANKS[c >> 2], suit: SUITS[c & 3] });
const fromEng = (c) => RANKS.indexOf(c.rank) * 4 + SUITS.indexOf(c.suit);
export const cardStr = (c) => RANKS[c >> 2] + SUITS[c & 3];
function must(r) { if (!r.ok) throw new Error(r.error.code + ': ' + r.error.message); return r; }

// agent kinds: {kind:'bot', ps} | {kind:'raiser'} | {kind:'caller'} | {kind:'shover'}
export class Table {
  constructor({ ids, stacks, sb, bb, unit = 1, tables, alloc, base, rng, fmt = (x) => String(x) }) {
    this.cfg = { sb, bb, unit }; this.tables = tables; this.alloc = alloc; this.base = base; this.rng = rng; this.fmt = fmt;
    this.state = createTable({ smallBlind: sb, bigBlind: bb, maxSeats: ids.length, minBuyIn: 1 });
    ids.forEach((id, s) => { this.state = must(transition(this.state, { type: 'seat-player', playerId: id, stack: stacks[s], seat: s })).state; });
    this.agents = {}; this.book = {}; this.handNo = 0; this.decisions = 0; this.decisionMs = 0; this.maxMs = 0;
  }
  setAgent(id, agent) { this.agents[id] = agent; }
  setBlinds(sb, bb) { this.cfg.sb = sb; this.cfg.bb = bb; this.state = must(transition(this.state, { type: 'set-forced-bets', smallBlind: sb, bigBlind: bb })).state; }
  stackOf(id) { const s = this.state.seats.find((x) => x && x.playerId === id); return s ? s.stack : 0; }
  setStack(id, target) { const cur = this.stackOf(id); if (target > cur) this.state = must(transition(this.state, { type: 'add-chips', playerId: id, amount: target - cur })).state; else if (target < cur) { const seat = this.state.seats.findIndex((x) => x && x.playerId === id); this.state = must(transition(this.state, { type: 'leave-player', playerId: id })).state; this.state = must(transition(this.state, { type: 'seat-player', playerId: id, stack: target, seat })).state; } }
  remove(id) { this.state = must(transition(this.state, { type: 'leave-player', playerId: id })).state; }
  // plays one hand; returns a record {ids (history order), stacks, actions, board, holes, net, shown, events}
  playHand(opts = {}) {
    const { rng } = this; const { sb, bb, unit } = this.cfg;
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = rng.int(i + 1); const t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    const before = {}; for (const s of this.state.seats) if (s) before[s.playerId] = s.stack;
    let r = must(transition(this.state, { type: 'start-hand', deck: deck.map(toEng) })); this.state = r.state; this.handNo++;
    const hand = this.state.hand; const parts = hand.players.slice();
    const n = parts.length; const seats = parts.map((p) => p.seat).sort((a, b) => a - b);
    // history order: SB, BB, ... button (heads-up: BB, SB)
    const startSeat = n === 2 ? hand.bigBlindSeat : hand.smallBlindSeat; const k0 = seats.indexOf(startSeat);
    const order = seats.map((_, k) => seats[(k0 + k) % n]); const bySeat = {}; parts.forEach((p) => { bySeat[p.seat] = p; });
    const ids = order.map((s) => bySeat[s].playerId); const idx = {}; ids.forEach((id, i) => { idx[id] = i; });
    const stacks = ids.map((id) => before[id]); const holes = ids.map((id) => bySeat[order[idx[id]]].holeCards.map(fromEng));
    const tr = new HandTracker(n, bb, stacks, sb, bb);
    // what everyone at the table has seen each player do in this game (public actions only); competent players use it
    tr.book = ids.map((id) => this.book[id] || (this.book[id] = { pfN: 0, vp: 0, pfr: 0, lp: 0, rf: 0, rff: 0, fb: 0, ff: 0, pa: 0, pagg: 0, runF: 0, runC: 0 })); const pr = new Array(n).fill(false); const lp = new Array(n).fill(false);
    const acts = []; const agents = ids.map((id) => this.agents[id]);
    for (const a of agents) if (a.kind === 'bot') newHandState(a.ps, this.base);
    let bs = null; const vp = new Array(n).fill(false); let lastStreet = 0;
    const handleEvents = (events) => { for (const e of events) if (e.type === 'street-dealt') { const cs = e.cards.map(fromEng); tr.nextStreet(cs); acts.push('d db ' + cs.map(cardStr).join('')); bs = null; } };
    handleEvents(r.events);
    while (this.state.hand.stage !== 'complete') {
      const seat = this.state.hand.currentActorSeat; const id = bySeat[seat].playerId; const i = idx[id];
      const la = getLegalActions(this.state, id); const rz = la.find((l) => l.kind === 'raise-to' || l.kind === 'bet-to');
      const canCheck = la.some((l) => l.kind === 'check');
      const legal = { canRaise: !!rz, minTo: rz ? rz.minAmount : 0, maxTo: rz ? rz.maxAmount : 0, unit };
      const ag = agents[i]; let action, to = 0;
      if (ag.kind === 'bot') {
        const t0 = performance.now();
        if (tr.street > 0 && !bs) bs = boardStrength(tr.board);
        const d = decide(this.tables, ag.ps, tr, i, holes[i], bs, legal, rng); action = d.action; to = d.to;
        const dt = performance.now() - t0; this.decisions++; this.decisionMs += dt; if (dt > this.maxMs) this.maxMs = dt;
      } else if (ag.kind === 'caller') action = 1;
      else if (ag.kind === 'raiser') { if (rz) { action = 2; const pot = tr.pot(); to = Math.min(rz.maxAmount, Math.max(rz.minAmount, Math.round((tr.cur + pot + (tr.cur - tr.com[i])) / unit) * unit)); } else action = 1; }
      else if (ag.kind === 'shover') { if (rz) { action = 2; to = rz.maxAmount; } else action = 1; }
      else if (ag.kind === 'human') { if (tr.street > 0 && !bs) bs = boardStrength(tr.board); const d = ag.act(tr, i, holes[i], legal, bs); action = d.action; to = d.to; }
      if (action === 0 && canCheck) action = 1;
      const inf = tr.info(i);
      if (tr.street === 0 && (action === 2 || (action === 1 && inf.facing))) vp[i] = true;
      if (tr.street === 0) { if (tr.R > 0 && inf.facing) { tr.book[i].rf++; if (action === 0) tr.book[i].rff++; } if (action === 2) pr[i] = true; else if (action === 1 && inf.facing && tr.R === 0) lp[i] = true; } else { const b = tr.book[i]; b.pa++; if (action === 2) b.pagg++; if (inf.facing) { b.fb++; if (action === 0) { b.ff++; b.runF++; b.runC = 0; } else { b.runC++; b.runF = 0; } } }
      let ea;
      if (action === 0) { ea = { kind: 'fold' }; acts.push(`p${i + 1} f`); }
      else if (action === 1) { ea = { kind: canCheck ? 'check' : 'call' }; acts.push(`p${i + 1} cc`); }
      else { ea = { kind: rz.kind, amount: to }; acts.push(`p${i + 1} cbr ${this.fmt(to)}`); }
      lastStreet = tr.street; tr.apply(i, action, to);
      r = must(transition(this.state, { type: 'act', playerId: id, action: ea })); this.state = r.state; handleEvents(r.events);
    }
    // results
    const after = {}; for (const s of this.state.seats) if (s) after[s.playerId] = s.stack;
    const net = ids.map((id) => (after[id] ?? 0) - before[id]);
    const live = []; for (let i = 0; i < n; i++) if (!tr.folded[i]) live.push(i);
    const shown = {};
    if (live.length > 1) {
      // who shows: all-in before the river -> everyone; else last aggressor (or first to act) first, later players muck losers
      // who shows (mimics the data): last aggressor (or first to act) first, later players muck losers;
      // when the betting ended all-in before the river everyone is shown in 61% of real hands, so the same share here
      const allinEarly = lastStreet < 3 && live.filter((i) => !tr.allin[i]).length <= 1;
      const showAll = allinEarly && rng.float() < 0.61;
      const ord = tr.orderPost.filter((i) => !tr.folded[i]); const first = tr.agg !== null && !tr.folded[tr.agg] ? ord.indexOf(tr.agg) : 0;
      let bestSc = -1; const sm = [];
      for (let k = 0; k < ord.length; k++) { const i = ord[(first + k) % ord.length]; const sc = scoreHand([...tr.board, ...holes[i]]); if (showAll || sc >= bestSc) { shown[i] = true; if (sc > bestSc) bestSc = sc; } else shown[i] = false; }
      for (const i of ord) sm.push(`p${i + 1} sm ${shown[i] ? holes[i].map(cardStr).join('') : '????'}`);
      if (allinEarly) { let k = acts.length; while (k > 0 && acts[k - 1].startsWith('d db')) k--; acts.splice(k, 0, ...sm); } else acts.push(...sm);
    }
    for (let i = 0; i < n; i++) { const b = tr.book[i]; b.pfN++; if (vp[i]) b.vp++; if (pr[i]) b.pfr++; if (lp[i] && !pr[i]) b.lp++; }
    for (let i = 0; i < n; i++) { const a = agents[i]; if (a.kind === 'bot') moodAfterHand(a.ps, this.alloc.mood, { netBB: net[i] / bb, stackBefore: stacks[i], bb, vpip: vp[i] }); }
    return { ids, stacks, holes, acts, net, board: tr.board.slice(), n, sb, bb, live, tr };
  }
}
// HandHQ-shaped text for one hand
export function phhs(rec, no, meta, fmt, reveal = false) {
  const { ids, n } = rec; const z = new Array(n).fill(0);
  const bl = z.slice(); if (n === 2) { bl[0] = fmt(rec.bb); bl[1] = fmt(rec.sb); } else { bl[0] = fmt(rec.sb); bl[1] = fmt(rec.bb); }
  const deals = ids.map((_, i) => `'d dh p${i + 1} ${reveal ? rec.holes[i].map(cardStr).join('') : '????'}'`);
  const t = meta.t; const hh = String(Math.floor(t / 3600) % 24).padStart(2, '0'), mm = String(Math.floor(t / 60) % 60).padStart(2, '0'), ss = String(t % 60).padStart(2, '0');
  return `[${no}]\nvariant = 'NT'\nante_trimming_status = false\nantes = [${z.join(', ')}]\nblinds_or_straddles = [${bl.join(', ')}]\nmin_bet = ${fmt(rec.bb)}\nstarting_stacks = [${rec.stacks.map(fmt).join(', ')}]\nactions = [${deals.concat(rec.acts.map((a) => `'${a}'`)).join(', ')}]\nvenue = 'SIM'\ntime = ${hh}:${mm}:${ss}\nday = ${1 + Math.floor(t / 86400)}\nmonth = 7\nyear = 2009\nhand = ${meta.hand}\nseats = [${ids.map((_, i) => i + 1).join(', ')}]\ntable = '${meta.table}'\nplayers = [${ids.map((x) => `'${x}'`).join(', ')}]\nwinnings = [${rec.net.map((x, i) => fmt(Math.max(0, x + rec.tr.tot[i]))).join(', ')}]\ncurrency_symbol = '$'\n\n`;
}
