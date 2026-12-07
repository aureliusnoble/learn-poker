"""Round 2 pass: size atoms, within-hand size coherence, all-in shares by stack-to-pot, roundness, player sizing habits,
size against shown hand, board-texture effects.  usage: python3 -I fit4.py 'glob' players.pkl pool.pkl out.pkl [sim]"""
import sys, os, gzip, json, collections, pickle, glob, math
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hh, pstats, fit2, fit3
REG = {}; TAB = {}; SIM = False; POOLSET = set()
def rclass(a):
    for k, m in enumerate((1, 2, 5)):
        if abs(a * m - round(a * m)) < 1e-6: return k
    return 3
def band(a): return 0 if a < 2 else 1 if a < 5 else 2 if a < 12 else 3 if a < 30 else 4
def shard(f):
    C = collections.Counter; D = collections.defaultdict
    H = D(C); AIN = D(lambda: [0, 0]); RND = D(C); PO = D(C); PB = D(lambda: [0, 0.0, 0.0]); SDZ = D(lambda: [0, 0.0, 0]); TEX = D(lambda: [0, 0.0, 0.0]); COH = [0, 0.0, 0.0, 0.0, 0.0, 0.0]
    for line in gzip.open(f, 'rt'):
        h = json.loads(line); r = hh.replay(h)
        if r is None: continue
        s = h['s']; pl = h['p']; prev = {}
        for d, (amt, spr, potbb) in zip(r['dec'], r['aux']):
            i, street, key, ai, size, ain, facing = d
            pid = s + ':' + pl[i]; rg = pid.split(':')[1].split('_')[0] if SIM else REG.get(pid, 'MID')
            kind = key[0]
            if street > 0:
                tex = hh.texture(r['board'][:2 + street]); p = fit3.lookup(TAB[rg], key) if TAB else None
                if p:
                    pF, pC, pR = p
                    if kind == 'N': t = TEX[(rg, 'b', street, tex)]; t[0] += 1; t[1] += ai == 2; t[2] += pR
                    else:
                        t = TEX[(rg, 'c', street, tex)]; t[0] += 1; t[1] += ai > 0; t[2] += 1 - pF
                        if ai > 0: t = TEX[(rg, 'r', street, tex)]; t[0] += 1; t[1] += ai == 2; t[2] += pR / (pC + pR) if pC + pR > 0 else 0
            if ai != 2: continue
            a = AIN[(rg, kind, street, key[3] if kind == 'P' else '', hh.spr6(spr) if kind != 'P' else key[4])]; a[0] += 1; a[1] += ain
            if ain: continue
            if kind == 'P':
                if key[3] in ('U', 'L1', 'L2'):
                    H[(rg, 'P', key[3], key[4])][round(size * 20) / 20] += 1
                    if key[3] == 'U' and key[4] >= 2 and (SIM or pid in POOLSET): PO[pid][round(size * 20) / 20] += 1
                    if i in r['shown'] and key[3] == 'U': z = SDZ[(rg, 'P', hh.cls169(r['shown'][i]))]; z[0] += 1; z[1] += math.log(size)
                else: H[(rg, 'PR', key[3])][min(8.0, round(size * 10) / 10)] += 1
            elif kind == 'N':
                fr = min(3.0, max(0.05, round(size * 20) / 20)); pb = prev.get(i, 0)
                H[(rg, 'N', street, key[3], pb)][fr] += 1
                RND[('N', band(amt))][rclass(amt)] += 1
                if SIM or pid in POOLSET: q = PB[pid]; lg = math.log(max(0.05, size)); q[0] += 1; q[1] += lg; q[2] += lg * lg
                if i in r['shown']:
                    z = SDZ[(rg, street, hh.handcat(r['shown'][i], r['board'][:2 + street]))]; z[0] += 1; z[1] += math.log(max(0.05, size)); z[2] += size >= 0.75
                prev[i] = hh.fracb(size)
                pl_ = prev.get(('l', i))
                if pl_ is not None:
                    x, y = pl_, math.log(max(0.05, size)); COH[0] += 1; COH[1] += x; COH[2] += y; COH[3] += x * x; COH[4] += y * y; COH[5] += x * y
                prev[('l', i)] = math.log(max(0.05, size))
            else:
                H[(rg, 'F', street)][min(8.0, round(size * 10) / 10)] += 1
                RND[('F', band(amt))][rclass(amt)] += 1
    return dict(H), dict(AIN), dict(RND), dict(PO), dict(PB), dict(SDZ), dict(TEX), COH
def run(pat, out):
    C = collections.Counter; D = collections.defaultdict
    H = D(C); AIN = D(lambda: [0, 0]); RND = D(C); PO = D(C); PB = D(lambda: [0, 0.0, 0.0]); SDZ = D(lambda: [0, 0.0, 0]); TEX = D(lambda: [0, 0.0, 0.0]); COH = [0.0] * 6
    with Pool(4) as pool:
        for h, a, rn, po, pb, sdz, tex, coh in pool.imap_unordered(shard, sorted(glob.glob(pat))):
            for k, v in h.items(): H[k].update(v)
            for k, v in rn.items(): RND[k].update(v)
            for k, v in po.items(): PO[k].update(v)
            for src, dst in ((a, AIN), (pb, PB), (sdz, SDZ), (tex, TEX)):
                for k, v in src.items():
                    t = dst[k]
                    for q in range(len(v)): t[q] += v[q]
            for q in range(6): COH[q] += coh[q]
    res = dict(H=dict(H), AIN=dict(AIN), RND=dict(RND), PO=dict(PO), PB=dict(PB), SDZ=dict(SDZ), TEX=dict(TEX), COH=COH)
    pickle.dump(res, open(out, 'wb')); return res
if __name__ == '__main__':
    pat, ppk, poolpk, out = sys.argv[1:5]; SIM = len(sys.argv) > 5
    pool = pickle.load(open(poolpk, 'rb')); TAB = pool['TAB']
    if not SIM:
        P = pickle.load(open(ppk, 'rb')); REG = fit2.regmap_from(P); POOLSET = {k for k, c in P.items() if c['hands'] >= 200}
    res = run(pat, out); n, sx, sy, sxx, syy, sxy = res['COH']
    print('bets', sum(sum(v.values()) for v in res['H'].values()), 'consecutive-street bet pairs', n, 'corr of log sizes', (sxy / n - sx / n * sy / n) / math.sqrt((sxx / n - (sx / n) ** 2) * (syy / n - (sy / n) ** 2)))
