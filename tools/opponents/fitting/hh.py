"""Replay a compact hand (see phhs2c.py) into decision records with situation keys.
The same key definitions are implemented in opp/keys.js; keep the two in step."""
from itertools import combinations
RANKS = '23456789TJQKA'
FO_EDGES = (0.18, 0.25, 0.30, 0.35, 0.40)
def fo_bucket(tocall, pot):
    x = tocall / (pot + tocall)
    for i, e in enumerate(FO_EDGES):
        if x < e: return i
    return 5
def stack_band(eff_bb):
    return 0 if eff_bb < 10 else 1 if eff_bb < 20 else 2 if eff_bb < 40 else 3 if eff_bb < 80 else 4
def spr_band(spr):
    return 0 if spr < 1 else 1 if spr < 3 else 2 if spr < 8 else 3
POSN = {0: 'BTN', 1: 'CO', 2: 'HJ', 3: 'UTG'}

def ev5(rs, ss):
    """rs: 5 rank ints, ss: 5 suits -> comparable tuple"""
    r = sorted(rs, reverse=True)
    flush = ss[0] == ss[1] == ss[2] == ss[3] == ss[4]
    u = sorted(set(r), reverse=True)
    straight = 0
    if len(u) == 5:
        if u[0] - u[4] == 4: straight = u[0]
        elif u == [12, 3, 2, 1, 0]: straight = 3
    if straight: return (8 if flush else 4, straight)
    cnt = {}
    for x in r: cnt[x] = cnt.get(x, 0) + 1
    g = sorted(cnt.items(), key=lambda t: (-t[1], -t[0]))
    sig = tuple(c for _, c in g); order = tuple(x for x, _ in g)
    if sig[0] == 4: return (7,) + order
    if sig == (3, 2): return (6,) + order
    if flush: return (5,) + tuple(r)
    if sig[0] == 3: return (3,) + order
    if sig == (2, 2, 1): return (2,) + order
    if sig[0] == 2: return (1,) + order
    return (0,) + tuple(r)
def best(cards):
    """cards: list of 'As' strings (5..7)"""
    rs = [RANKS.index(c[0]) for c in cards]; ss = [c[1] for c in cards]
    b = None
    for idx in combinations(range(len(cards)), 5):
        v = ev5([rs[i] for i in idx], [ss[i] for i in idx])
        if b is None or v > b: b = v
    return b
def split_cards(s): return [s[i:i + 2] for i in range(0, len(s), 2)]

def replay(h):
    p = h['p']; n = len(p); bl = h['bl']; bb = float(h['bb']); acts = h['a']
    if n < 2 or bl[0] <= 0 or bl[1] <= 0 or any(b != 0 for b in bl[2:]) or h['an']: return None
    first = None
    for a in acts:
        if a[0] == 'p': first = int(a[1:a.index(' ')]) - 1; break
    if first is None: return None
    if n == 2:
        sbi = first; bbi = 1 - first      # heads-up: the first actor is the small blind / button, whatever the blinds array says
        com = [0.0, 0.0]; com[sbi] = min(bl); com[bbi] = max(bl)
        if abs(max(bl) - bb) > 1e-6: return None
        order_post = [bbi, sbi]
    else:
        if not (bl[0] < bl[1] and abs(bl[1] - bb) < 1e-6) or first != 2 % n: return None
        sbi, bbi = 0, 1
        com = [float(b) for b in bl]
        order_post = list(range(n))
    pos = [None] * n
    for i in range(n):
        if i == sbi: pos[i] = 'SB' if n > 2 else 'HSB'
        elif i == bbi: pos[i] = 'BB' if n > 2 else 'HBB'
        else: pos[i] = POSN[min(3, n - 1 - i)]
    st = [s - c for s, c in zip(h['st'], com)]
    if min(st) < 0: return None
    tot = com[:]                        # total contributed in hand
    folded = [False] * n; allin = [s <= 1e-9 for s in st]
    street = 0; cur = bb; R = 0; L = 0; Cc = 0; pa = [None] * n
    prevagg = None; agg = None; nb = 0; acted = set(); mybet = [False] * n
    board = []; dec = []; aux = []; shown = {}; sd = set()
    sawflop = None; holes = {}
    potprev = 0.0  # pot from previous streets
    lines = [[[], [], [], []] for _ in range(n)]   # per player per street: action letters
    for a in acts:
        t = a.split()
        if t[0] == 'd':
            if t[1] == 'db':
                board += split_cards(t[2]); street += 1
                if street == 1: sawflop = [not x for x in folded]
                potprev += sum(com); com = [0.0] * n; cur = 0.0
                prevagg = agg; agg = None; nb = 0; acted = set(); mybet = [False] * n
            elif t[1] == 'dh' and len(t) > 3: holes[int(t[2][1:]) - 1] = split_cards(t[3])
            continue
        i = int(t[0][1:]) - 1; act = t[1]
        if act == 'sm':
            sd.add(i)
            if len(t) > 2 and '?' not in t[2]: shown[i] = split_cards(t[2])
            continue
        if folded[i] or street > 3: return None
        pot = potprev + sum(com); tocall = min(cur - com[i], st[i])
        if tocall < -1e-9: return None
        tocall = max(0.0, tocall)
        others = [st[j] + com[j] - com[i] for j in range(n) if j != i and not folded[j]]
        if not others: return None
        eff = min(st[i], max(others))
        nact = n - sum(folded)
        cm = 1 if tocall >= 0.4 * st[i] else 0
        if act == 'f': ai = 0
        elif act == 'cc': ai = 1
        elif act == 'cbr': ai = 2
        else: return None
        size = None; ain = 0
        if ai == 2:
            to = float(t[2])
            if to <= cur + 1e-9 or to - com[i] > st[i] + 0.011: return None
            ain = 1 if to - com[i] >= st[i] - 0.011 else 0
        if street == 0:
            if R == 0: sit = 'U' if L == 0 else 'L1' if L == 1 else 'L2'
            elif R == 1 and pa[i] is None: sit = 'R0' if Cc == 0 else 'R1'
            elif R == 1 and pa[i] == 'l': sit = 'LR'
            elif pa[i] == 'r': sit = 'R3'
            elif pa[i] is None: sit = '3B'
            else: sit = 'X3'
            key = ('P', n, pos[i], sit, stack_band(eff / bb), fo_bucket(tocall, pot) if tocall > 0 else 0, cm)
            if ai == 2: size = (to / bb) if R == 0 else (to / cur)
            dec.append((i, 0, key, ai, size, ain, tocall > 0)); aux.append((to / bb if ai == 2 else None, eff / pot, pot / bb))
            if ai == 1:
                if tocall > 0:
                    if R == 0: L += 1; pa[i] = 'l'
                    else: Cc += 1; pa[i] = pa[i] or 'c'
                    if pa[i] == 'l' and R > 0: pa[i] = 'c'
            elif ai == 2: R += 1; Cc = 0; pa[i] = 'r'
        else:
            spr = spr_band(eff / pot) if pot > 0 else 3
            n2 = 2 if nact == 2 else 3
            if tocall <= 1e-9:
                can = [j for j in order_post if not folded[j] and not allin[j]]
                ip = 1 if can and can[-1] == i else 0
                if prevagg == i: role = 'A'
                elif prevagg is None: role = 'N'
                elif prevagg in acted or folded[prevagg] or allin[prevagg]: role = 'Dx'
                else: role = 'D'
                key = ('N', street, n2, role, ip, spr)
                if ai == 2: size = to / pot
            else:
                fs = 'BR' if mybet[i] else 'F1' if nb == 1 else 'FR'
                key = ('F', street, n2, fs, 1 if prevagg == i else 0, fo_bucket(tocall, pot), cm, min(spr, 2))
                if ai == 2: size = to / cur
            dec.append((i, street, key, ai, size, ain, tocall > 0)); aux.append((to / bb if ai == 2 else None, eff / pot if pot > 0 else 99, pot / bb))
        lines[i][street].append('f' if ai == 0 else ('c' if tocall > 0 else 'x') if ai == 1 else ('b' if cur == 0 or (street == 0 and R == 0) else 'r'))
        acted.add(i)
        if ai == 0: folded[i] = True
        elif ai == 1:
            st[i] -= tocall; com[i] += tocall; tot[i] += tocall
        else:
            d = to - com[i]; d = min(d, st[i]); st[i] -= d; com[i] += d; tot[i] += d; cur = max(cur, com[i]); agg = i; nb += 1; mybet[i] = True
        if st[i] <= 0.011: allin[i] = True
    # results: refund uncalled, find winners
    live = [i for i in range(n) if not folded[i]]
    srt = sorted(tot, reverse=True)
    top = tot.index(srt[0])
    if srt[0] > srt[1]: tot[top] = srt[1]
    # net result per player in big blinds, derived from the action (the 'winnings' field is missing or inconsistent across sites); rake and side pots ignored
    net = None; pot = sum(tot)
    if len(live) == 1: wi = live
    elif len(shown) == 1: wi = list(shown)
    elif len(shown) > 1 and len(board) == 5:
        sc = {i: best(c + board) for i, c in shown.items()}; m = max(sc.values()); wi = [i for i in sc if sc[i] == m]
    else: wi = None
    if wi: net = [((pot / len(wi) if i in wi else 0) - tot[i]) / bb for i in range(n)]
    return {'dec': dec, 'aux': aux, 'holes': holes, 'shown': shown, 'sd': sd, 'board': board, 'net': net, 'pos': pos, 'lines': lines, 'n': n,
            'sawflop': sawflop, 'tot': tot, 'bb': bb, 'streets': street, 'live': live}

CATS = ['air', 'Ahi', 'gut', 'draw', 'wp', 'mp', 'tp', 'op', '2p', 'trips', 'str+']
def handcat(hole, board):
    """Coarse made-hand / draw category of two hole cards on a 3-5 card board (what the hole cards contribute)."""
    hr = [RANKS.index(c[0]) for c in hole]; br = [RANKS.index(c[0]) for c in board]
    full = best(hole + board)
    if full[0] >= 4:
        if len(board) < 5 or best(board)[0] < full[0] or best(board) < full: return 'str+'
    bset = sorted(set(br), reverse=True)
    pp = hr[0] == hr[1]
    hits = [r for r in hr if r in br]
    if pp and hr[0] in br: return 'trips'
    if any(br.count(r) >= 2 for r in hits): return 'trips'
    if not pp and len(hits) == 2: return '2p'
    if pp or hits:
        pr = hr[0] if pp else hits[0]
        if pp: return 'op' if pr > bset[0] else 'mp' if (len(bset) > 1 and pr > bset[1]) else 'wp'
        return 'tp' if pr == bset[0] else 'mp' if (len(bset) > 1 and pr == bset[1]) else 'wp'
    if len(board) < 5:
        ss = [c[1] for c in hole + board]
        for su in set(c[1] for c in hole):
            if ss.count(su) == 4: return 'draw'
        rs = set(hr + br)
        if 12 in rs: rs = rs | {-1}
        outs = 0
        for x in range(13):
            if x in rs: continue
            r2 = rs | {x}
            if x == 12: r2 = r2 | {-1}
            if any(all((lo + d) in r2 for d in range(5)) for lo in range(-1, 9)): outs += 1
        if outs >= 2: return 'draw'
        if outs == 1: return 'gut'
    return 'Ahi' if 12 in hr else 'air'
def cls169(hole):
    a, b = sorted((RANKS.index(hole[0][0]), RANKS.index(hole[1][0])), reverse=True)
    return RANKS[a] + RANKS[b] + ('' if a == b else 's' if hole[0][1] == hole[1][1] else 'o')

def texture(board):
    """board texture class 0..7: bit0 = three or more of one suit, bit1 = paired, bit2 = top card queen or higher"""
    ss = [c[1] for c in board]; rs = [RANKS.index(c[0]) for c in board]
    return (1 if max(ss.count(x) for x in set(ss)) >= 3 else 0) | (2 if len(set(rs)) < len(rs) else 0) | (4 if max(rs) >= 10 else 0)
def spr6(x): return 0 if x < 0.5 else 1 if x < 1 else 2 if x < 2 else 3 if x < 4 else 4 if x < 8 else 5
def fracb(x): return 1 if x < 0.4 else 2 if x < 0.6 else 3 if x < 0.85 else 4
