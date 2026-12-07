"""Smooth the situation tables, compute each pool player's dial offsets against the tables, export opp/data/tables.json.
usage: python3 -I fit3.py 'glob' players.pkl pass2.pkl out_tables.json out_pool.pkl"""
import sys, os, gzip, json, collections, pickle, glob, random, math
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hh, pstats, fit2
M_SMOOTH = 30; MIN_L0 = 40; POOL_MIN = 200; M_DIAL = 20
def levels(key):
    if key[0] == 'P':
        _, n, pos, sit, sb, fo, cm = key
        return [f'P|{n}|{pos}|{sit}|{sb}|{fo}|{cm}', f'P|{pos}|{sit}|{sb}|{fo}|{cm}', f'P|{pos}|{sit}|{fo}|{cm}', f'P|{sit}|{fo}|{cm}', f'P|{sit}']
    if key[0] == 'N':
        _, st, n2, role, ip, spr = key
        return [f'N|{st}|{n2}|{role}|{ip}|{spr}', f'N|{st}|{n2}|{role}|{ip}', f'N|{st}|{role}', f'N|{st}']
    _, st, n2, fs, pm, fo, cm, spr = key
    return [f'F|{st}|{n2}|{fs}|{pm}|{fo}|{cm}|{spr}', f'F|{st}|{n2}|{fs}|{fo}|{cm}', f'F|{st}|{fs}|{fo}|{cm}', f'F|{st}|{fo}|{cm}', f'F|{st}']
def build_tables(T):
    """T: (region, key) -> [f,c,r] counts. returns region -> {levelkey: (pF,pC,pR)} smoothed toward coarser levels."""
    out = {}
    cnt = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0, 0])); parent = {}; lvl = {}
    for (rg, key), c in T.items():
        L = levels(key)
        for d, s in enumerate(L):
            a = cnt[rg][s]; a[0] += c[0]; a[1] += c[1]; a[2] += c[2]
            parent[s] = L[d + 1] if d + 1 < len(L) else None; lvl[s] = d
    for rg, C in cnt.items():
        P = {}
        def get(s):
            if s in P: return P[s]
            c = C[s]; n = sum(c); par = parent[s]
            if par is None: p = tuple(x / n for x in c)
            else:
                pp = get(par); p = tuple((c[k] + M_SMOOTH * pp[k]) / (n + M_SMOOTH) for k in range(3))
            P[s] = p; return p
        for s in list(C): get(s)
        out[rg] = {s: p for s, p in P.items() if lvl[s] > 0 or sum(C[s]) >= MIN_L0}
    return out
def lookup(TR, key):
    for s in levels(key):
        v = TR.get(s)
        if v: return v
    return None
def success_probs(p, key, ai_fams):
    """probability of 'success' for each family the decision belongs to, under table probs p=(pF,pC,pR)"""
    pF, pC, pR = p
    return (1 - pF), (pR / (pC + pR) if pC + pR > 0 else 0)
TAB = {}; REG = {}; POOLSET = set()
def shard(f):
    rnd = random.Random(hash(f) & 0xffff)
    E = collections.defaultdict(lambda: collections.defaultdict(float)); ST = collections.defaultdict(list)
    for line in gzip.open(f, 'rt'):
        h = json.loads(line); r = hh.replay(h)
        if r is None: continue
        s = h['s']; pl = h['p']
        if rnd.random() < 0.02:
            for i, x in enumerate(pl):
                if h['st'][i] < 1e8: ST[REG.get(s + ':' + x, 'MID')].append(round(h['st'][i] / r['bb'], 1))
        for (i, street, key, ai, size, ain, facing) in r['dec']:
            pid = s + ':' + pl[i]
            if pid not in POOLSET: continue
            p = lookup(TAB[REG[pid]], key)
            if p is None: continue
            pF, pC, pR = p
            if not facing: pC += pF; pF = 0
            fm = pstats.fams(key, ai); e = E[pid]
            for fam, ok in fm:
                if fam[0] in 'ec': e[fam] += 1 - pF          # enter / continue families
                else:
                    if key[0] == 'N': e[fam] += pR
                    else: e[fam] += pR / (pC + pR) if pC + pR > 0 else 0
    return {k: dict(v) for k, v in E.items()}, dict(ST)
def logit(p): p = min(0.999, max(0.001, p)); return math.log(p / (1 - p))
def quant(xs, ps): xs = sorted(xs); return [xs[min(len(xs) - 1, int(p * len(xs)))] for p in ps]
def export_sizes(res):
    SZ = collections.defaultdict(lambda: collections.defaultdict(list)); AI = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0]))
    for k, v in res['SZ'].items():
        rg = k[0]; parts = [str(x) for x in k[1:]]
        for d in range(len(parts), 0, -1): SZ[rg]['|'.join(parts[:d])].extend(v)
    for k, v in res['AIN'].items():
        rg = k[0]; parts = [str(x) for x in k[1:]]
        for d in range(len(parts), 0, -1):
            a = AI[rg]['|'.join(parts[:d])]; a[0] += v[0]; a[1] += v[1]
    out = {}
    for rg in AI:
        out[rg] = {}
        for s, a in AI[rg].items():
            xs = SZ[rg].get(s, [])
            if a[0] < 30 or len(xs) < 20: continue
            out[rg][s] = {'q': [round(x, 3) for x in quant(xs, [0.05 + 0.1 * j for j in range(10)])], 'ai': round(a[1] / a[0], 4)}
    return out
if __name__ == '__main__':
    pat, ppk, p2, outj, outp = sys.argv[1:6]
    P = pickle.load(open(ppk, 'rb')); res = pickle.load(open(p2, 'rb'))
    REG = fit2.regmap_from(P); TAB = build_tables(res['T'])
    POOLSET = {k for k, c in P.items() if c['hands'] >= POOL_MIN}
    E = {}; ST = collections.defaultdict(list)
    with Pool(4) as pool:
        for e, st in pool.imap_unordered(shard, sorted(glob.glob(pat))):
            for k, v in e.items():
                d = E.setdefault(k, {})
                for f, x in v.items(): d[f] = d.get(f, 0.0) + x
            for k, v in st.items(): ST[k].extend(v)
    # region mean log sizes
    RS = collections.defaultdict(lambda: [0, 0.0, 0, 0.0])
    for k, v in res['PSZ'].items():
        a = RS[REG.get(k, 'MID')]
        for q in range(4): a[q] += v[q]
    pool_out = {}; pooljs = collections.defaultdict(list)
    for pid in POOLSET:
        c = P[pid]; rg = REG[pid]; e = E.get(pid, {}); off = {}
        for f in pstats.FAMS:
            n = c['n_' + f]; k = c['k_' + f]; ex = e.get(f, 0.0)
            if n == 0 or ex <= 0: off[f] = 0.0; continue
            base = ex / n; rs = (k + M_DIAL * base) / (n + M_DIAL)
            off[f] = max(-3.0, min(3.0, logit(rs) - logit(base)))
        ps = res['PSZ'].get(pid, [0, 0, 0, 0]); rs_ = RS[rg]
        so = [(ps[0] / (ps[0] + 5)) * ((ps[1] / ps[0] if ps[0] else 0) - rs_[1] / max(1, rs_[0])) if ps[0] else 0.0,
              (ps[2] / (ps[2] + 5)) * ((ps[3] / ps[2] if ps[2] else 0) - rs_[3] / max(1, rs_[2])) if ps[2] else 0.0]
        sm = pstats.summary(c)
        pool_out[pid] = dict(region=rg, off=off, sizeOff=so, summary=sm)
        pooljs[rg].append([c['hands'], round(sm['vpip'], 3), round(sm['pfr'], 3)] + [round(off[f], 2) for f in pstats.FAMS] + [round(so[0], 2), round(so[1], 2)])
    H = sum(c['hands'] for c in P.values()); share = collections.Counter()
    for k, c in P.items(): share[REG[k]] += c['hands'] / H
    for rg in pooljs:   # cap pool size for shipping; keep a hand-weighted random sample
        L = pooljs[rg]; random.Random(3).shuffle(L); pooljs[rg] = L[:1200]
    tables = dict(regions=pstats.REGIONS, fams=pstats.FAMS,
                  T={rg: {s: [round(p[1], 3), round(p[2], 3)] for s, p in t.items()} for rg, t in TAB.items()},
                  SZ=export_sizes(res), pool=dict(pooljs), share={k: round(v, 4) for k, v in share.items()},
                  stacks={rg: quant(v, [j / 40 + 0.0125 for j in range(40)]) for rg, v in ST.items()})
    json.dump(tables, open(outj, 'w'), separators=(',', ':'))
    pickle.dump(dict(pool=pool_out, TAB=TAB, RS=dict(RS), share=dict(share)), open(outp, 'wb'))
    print('tables bytes', os.path.getsize(outj), 'pool', {k: len(v) for k, v in pooljs.items()}, 'keys', {k: len(v) for k, v in TAB.items()})
