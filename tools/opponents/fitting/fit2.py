"""Pass 2 over hands (real or simulated): situation tables per region, sizes, showdown tables, mood windows.
usage: python3 -I fit2.py 'glob' players.pkl out.pkl [minhands_for_region]"""
import sys, os, gzip, json, collections, pickle, glob, random, math
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hh, pstats
REG = {}
def sizekey(key):
    if key[0] == 'P': return ('P', key[3], key[4])
    if key[0] == 'N': return ('N', key[1], key[3], key[5])
    return ('F', key[1], key[7])
def pfline(key, ai, facing):
    sit = key[3]; g = 'U' if sit == 'U' else 'L' if sit in ('L1', 'L2') else 'R' if sit in ('R0', 'R1', 'LR') else '3'
    return g + ('r' if ai == 2 else 'c' if facing else 'x')
LOSS = 25.0; WIN = 25.0; DEAD = 12; W = 10
def shard(f):
    rnd = random.Random(hash(f) & 0xffff)
    T = collections.defaultdict(lambda: [0, 0, 0]); SZ = collections.defaultdict(list); SZn = collections.Counter()
    AIN = collections.defaultdict(lambda: [0, 0]); PSZ = collections.defaultdict(lambda: [0, 0.0, 0, 0.0])
    SD = collections.defaultdict(collections.Counter); MISC = collections.Counter()
    seqs = collections.defaultdict(list)
    for line in gzip.open(f, 'rt'):
        h = json.loads(line); r = hh.replay(h)
        if r is None: continue
        s = h['s']; pl = h['p']; n = r['n']
        regs = [REG.get(s + ':' + x, 'MID') for x in pl]
        per = [[0, 0, 0, 0, 0, 0] for _ in range(n)]   # vp, pfr, pa, pc, pfo, px
        pfl = [None] * n
        for (i, street, key, ai, size, ain, facing) in r['dec']:
            rg = regs[i]
            T[(rg, key)][ai] += 1
            if ai == 2:
                sk = (rg,) + sizekey(key); a = AIN[sk]; a[0] += 1; a[1] += ain
                if not ain:
                    SZn[sk] += 1; L = SZ[sk]
                    if len(L) < 300: L.append(size)
                    else:
                        j = rnd.randrange(SZn[sk])
                        if j < 300: L[j] = size
                    ps = PSZ[s + ':' + pl[i]]
                    if key[0] == 'P' and key[3] in ('U', 'L1', 'L2'): ps[0] += 1; ps[1] += math.log(size)
                    elif key[0] == 'N': ps[2] += 1; ps[3] += math.log(max(size, 0.05))
            if street == 0:
                if pfl[i] is None: pfl[i] = pfline(key, ai, facing)
                if ai == 2: per[i][0] = 1; per[i][1] = 1
                elif ai == 1 and facing: per[i][0] = 1
            else:
                per[i][2 if ai == 2 else (3 if facing else 5) if ai == 1 else 4] += 1
        # showdowns
        if r['sd']:
            nsd = len(r['sd']); nsh = len(r['shown'])
            MISC[('sdsize', min(nsd, 4), min(nsh, 4))] += 1
            sm0 = next(k for k, a in enumerate(h['a']) if ' sm' in a); allin_early = any(a.startswith('d db') for a in h['a'][sm0:])
            MISC[('sd_allin_early', allin_early, nsh == nsd)] += 1
            board = r['board']
            for i, hole in r['shown'].items():
                rg = regs[i]
                if pfl[i]: SD[('pf', rg, pfl[i])][hh.cls169(hole)] += 1
                for stn in (1, 2, 3):
                    ln = ''.join(r['lines'][i][stn])[:2]
                    if ln and len(board) >= 2 + stn:
                        SD[('po', rg, stn, ln)][hh.handcat(hole, board[:2 + stn])] += 1
        if r['net']:
            t = h['t']
            for i in range(n):
                seqs[(s + ':' + pl[i], h['tb'])].append((t, r['net'][i], per[i]))
    # mood windows
    MO = collections.defaultdict(lambda: [0] * 14)      # (event, region) -> pre[hands,vp,pfr,pa,pc,pfo,px] + post[...]
    MP = collections.defaultdict(lambda: [0, 0.0, 0.0])  # (event, player) -> n, sum d_vp, sum d_vp^2
    def addw(acc, off, rows):
        for (_, _, p) in rows:
            acc[off] += 1
            for k in range(6): acc[off + 1 + k] += p[k]
    for (pid, tb), L in seqs.items():
        if len(L) < 2 * W + 1: continue
        L.sort(key=lambda x: x[0]); rg = REG.get(pid, 'MID'); run = 0
        # consistency: adjacent 20-hand blocks of the same player at the same table; squared difference in hands played vs binomial expectation
        for b in range(0, len(L) - 39, 40):
            x1 = sum(x[2][0] for x in L[b:b + 20]); x2 = sum(x[2][0] for x in L[b + 20:b + 40]); ph = (x1 + x2) / 40
            MISC[('disp_obs', rg)] += (x1 - x2) ** 2; MISC[('disp_exp', rg)] += 2 * 20 * ph * (1 - ph) * 40 / 39; MISC[('disp_n', rg)] += 1
            r1 = sum(x[2][1] for x in L[b:b + 20]); r2 = sum(x[2][1] for x in L[b + 20:b + 40]); pr = (r1 + r2) / 40
            MISC[('dispr_obs', rg)] += (r1 - r2) ** 2; MISC[('dispr_exp', rg)] += 2 * 20 * pr * (1 - pr) * 40 / 39
        for j, (t, net, p) in enumerate(L):
            run = 0 if p[0] else run + 1
            evs = []
            if net <= -LOSS: evs.append(('loss', j - W, j))
            if net >= WIN: evs.append(('win', j - W, j))
            if run == DEAD: evs.append(('dead', j - DEAD - W, j - DEAD))   # window ends before the last hand played, which is a played hand by construction
            if not evs and rnd.random() < 0.03: evs.append(('ctrl', j - W, j))
            for ev, a, b in evs:
                if a < 0 or j + W >= len(L): continue
                pre = L[a:b]; post = L[j + 1:j + 1 + W]
                acc = MO[(ev, rg)]; addw(acc, 0, pre); addw(acc, 7, post)
                d = (sum(x[2][0] for x in post) - sum(x[2][0] for x in pre)) / W
                m = MP[(ev, pid)]; m[0] += 1; m[1] += d; m[2] += d * d
    return dict(T), dict(SZ), dict(SZn), dict(AIN), dict(PSZ), dict(SD), MISC, dict(MO), dict(MP)
def run(pattern, regmap, out, procs=4):
    global REG
    REG = regmap
    files = sorted(glob.glob(pattern))
    T = collections.defaultdict(lambda: [0, 0, 0]); SZ = collections.defaultdict(list); SZn = collections.Counter()
    AIN = collections.defaultdict(lambda: [0, 0]); PSZ = collections.defaultdict(lambda: [0, 0.0, 0, 0.0])
    SD = collections.defaultdict(collections.Counter); MISC = collections.Counter()
    MO = collections.defaultdict(lambda: [0] * 14); MP = collections.defaultdict(lambda: [0, 0.0, 0.0])
    with Pool(procs) as pool:
        for (t, sz, szn, ain, psz, sd, misc, mo, mp) in pool.imap_unordered(shard, files):
            for k, v in t.items():
                a = T[k]; a[0] += v[0]; a[1] += v[1]; a[2] += v[2]
            for k, v in sz.items():
                SZ[k].extend(v); SZn[k] += szn[k]
                if len(SZ[k]) > 6000: SZ[k] = random.Random(1).sample(SZ[k], 3000)
            for k, v in ain.items(): AIN[k][0] += v[0]; AIN[k][1] += v[1]
            for k, v in psz.items():
                a = PSZ[k]
                for q in range(4): a[q] += v[q]
            for k, v in sd.items(): SD[k].update(v)
            MISC.update(misc)
            for k, v in mo.items():
                a = MO[k]
                for q in range(14): a[q] += v[q]
            for k, v in mp.items():
                a = MP[k]; a[0] += v[0]; a[1] += v[1]; a[2] += v[2]
    res = dict(T=dict(T), SZ=dict(SZ), AIN=dict(AIN), PSZ=dict(PSZ), SD=dict(SD), MISC=MISC, MO=dict(MO), MP=dict(MP))
    pickle.dump(res, open(out, 'wb'))
    return res
def regmap_from(P, m=20):
    """region per player from shrunk VPIP/PFR (shrink weight m hands toward the pooled mean)."""
    H = sum(c['hands'] for c in P.values()); V = sum(c['vpip'] for c in P.values()) / H; R = sum(c['pfr'] for c in P.values()) / H
    return {k: pstats.region({'vpip': (c['vpip'] + m * V) / (c['hands'] + m), 'pfr': (c['pfr'] + m * R) / (c['hands'] + m)}) for k, c in P.items()}
if __name__ == '__main__':
    P = pickle.load(open(sys.argv[2], 'rb'))
    res = run(sys.argv[1], regmap_from(P), sys.argv[3])
    print('keys', len(res['T']), 'sd keys', len(res['SD']), res['MISC'].most_common(12))
