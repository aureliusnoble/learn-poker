"""Round 2 size comparison, real vs simulated (both from fit4 passes). usage: python3 -I sizes2.py real_pass4.pkl sim_pass4.pkl"""
import sys, pickle, math, collections
A = pickle.load(open(sys.argv[1], 'rb')); B = pickle.load(open(sys.argv[2], 'rb')); RG = ['LP', 'LA', 'TP', 'MID', 'TAG', 'NIT']; C = collections.Counter
def coh(d): n, sx, sy, sxx, syy, sxy = d['COH']; return (sxy / n - sx / n * sy / n) / math.sqrt((sxx / n - (sx / n) ** 2) * (syy / n - (sy / n) ** 2))
print('same player, bets on consecutive streets, correlation of log size: real %.2f  sim %.2f' % (coh(A), coh(B)))
def agg(d, f):
    out = collections.defaultdict(C)
    for k, c in d['H'].items():
        nm = f(k)
        if nm: out[(k[0], nm)].update(c)
    return out
def q(c, p):
    n = sum(c.values()); t = 0
    for v in sorted(c):
        t += c[v]
        if t >= p * n: return v
def ain(d, rg, kind, street):
    n = a = 0
    for k, (x, y) in d['AIN'].items():
        if k[0] == rg and k[1] == kind and k[2] == street and (kind != 'P' or k[3] in ('U', 'L1', 'L2')): n += x; a += y
    return 100 * a / max(1, n)
def ainbig(d, rg):   # all-in bets (first in after the flop) with more than two pots behind
    n = a = 0
    for k, (x, y) in d['AIN'].items():
        if k[0] == rg and k[1] == 'N' and k[4] >= 3: n += x; a += y
    return 100 * a / max(1, n)
OA = agg(A, lambda k: 'open' if k[1] == 'P' and k[2] == 'U' and k[3] >= 2 else None); OB = agg(B, lambda k: 'open' if k[1] == 'P' and k[2] == 'U' and k[3] >= 2 else None)
print('\nOpen raise (bb, stacks 40bb+): three most used amounts with shares; share that is a whole number of big blinds')
for rg in RG:
    row = []
    for O in (OA, OB):
        c = O[(rg, 'open')]; n = sum(c.values()); row.append(' '.join('%g:%d%%' % (v, 100 * x / n) for v, x in c.most_common(3)) + '  whole %d%%  min-raise(2bb) %d%%' % (100 * sum(x for v, x in c.items() if abs(v - round(v)) < 1e-6) / n, 100 * c[2.0] / n))
    print('  %-4s real %s | sim %s' % (rg, row[0], row[1]))
print('\nBets after the flop (share of pot): quartiles; share over 1.5 pots (not all-in); all-in share; all-in share when more than two pots were behind')
for st, nm in ((1, 'flop'), (2, 'turn'), (3, 'river')):
    NA = agg(A, lambda k: 'b' if k[1] == 'N' and k[2] == st else None); NB = agg(B, lambda k: 'b' if k[1] == 'N' and k[2] == st else None)
    for rg in RG:
        row = []
        for d, N in ((A, NA), (B, NB)):
            c = N[(rg, 'b')]; n = sum(c.values()); row.append('%.2f/%.2f/%.2f over1.5 %.1f%% all-in %.1f%%' % (q(c, .25), q(c, .5), q(c, .75), 100 * sum(x for v, x in c.items() if v > 1.5) / n, ain(d, rg, 'N', st)))
        print('  %-4s %-5s real %s | sim %s' % (rg, nm, row[0], row[1]))
print('\nAll-in share of first-in bets after the flop when more than two pots were behind (the "60bb into 16bb" kind):')
print('  ' + '  '.join('%s real %.2f%% sim %.2f%%' % (rg, ainbig(A, rg), ainbig(B, rg)) for rg in RG))
print('\nRaises after the flop (multiple of the bet faced, not all-in): share that is a minimum raise (2.0x or less); median')
for rg in RG:
    row = []
    for d in (A, B):
        c = C()
        for k, x in d['H'].items():
            if k[0] == rg and k[1] == 'F': c.update(x)
        n = sum(c.values()); row.append('min %d%% median %.1f' % (100 * sum(x for v, x in c.items() if v <= 2.0) / n, q(c, .5)))
    print('  %-4s real %s | sim %s' % (rg, row[0], row[1]))
print('\nRe-raises before the flop (multiple of the raise faced): share 2.0x or less; median')
for rg in RG:
    row = []
    for d in (A, B):
        c = C()
        for k, x in d['H'].items():
            if k[0] == rg and k[1] == 'PR': c.update(x)
        n = sum(c.values()); row.append('min %d%% median %.1f' % (100 * sum(x for v, x in c.items() if v <= 2.0) / n, q(c, .5)))
    print('  %-4s real %s | sim %s' % (rg, row[0], row[1]))
BAND = {'air': 0, 'gut': 0, 'draw': 0, 'Ahi': 1, 'wp': 1, 'mp': 1, 'tp': 2, 'op': 2, '2p': 3, 'trips': 4, 'str+': 4}
print('\nSize tell: river bets shown down, typical size (share of pot) by hand: nothing | weak or middle pair | top pair | two pair | trips or better')
for rg in RG:
    row = []
    for d in (A, B):
        acc = [[0, 0.0] for _ in range(5)]
        for (r, s, cat), z in d['SDZ'].items():
            if r == rg and s == 3: acc[BAND[cat]][0] += z[0]; acc[BAND[cat]][1] += z[1]
        row.append(' '.join('%.2f' % math.exp(a[1] / a[0]) if a[0] > 30 else '  - ' for a in acc))
    print('  %-4s real %s | sim %s' % (rg, row[0], row[1]))
print('\nRound amounts (bets after the flop, by size of the bet in big blinds: under 2, 2-5, 5-12, 12-30, 30+): share that is a whole number of big blinds')
for d, nm in ((A, 'real'), (B, 'sim')):
    print('  ' + nm + ' ' + ' '.join('%d%%' % (100 * d['RND'].get(('N', b), C())[0] / max(1, sum(d['RND'].get(('N', b), C()).values()))) for b in range(5)))
