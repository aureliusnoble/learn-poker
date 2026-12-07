"""Round 2 export: opp/data/sizes.json (real size atoms, all-in shares, roundness, habits, size tell), opp/data/texture.json.
usage: python3 -I fit4_export.py pass4.pkl players.pkl pass5.pkl outdir"""
import sys, os, pickle, json, math, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit2
d = pickle.load(open(sys.argv[1], 'rb')); P = pickle.load(open(sys.argv[2], 'rb')); REG = fit2.regmap_from(P); outdir = sys.argv[4]
RG = ['LP', 'LA', 'TP', 'MID', 'TAG', 'NIT']; C = collections.Counter
def atoms(cnt, K=18, minn=300):
    n = sum(cnt.values())
    if n < minn: return None
    keep = sorted(v for v, _ in cnt.most_common(K)); w = C()
    for v, c in cnt.items(): w[min(keep, key=lambda k: abs(math.log(k / v)))] += c     # tail goes to the nearest kept amount
    cum = 0; cs = []; med = None
    for v in keep:
        cum += w[v] / n; cs.append(round(cum, 4))
        if med is None and cum >= 0.5: med = v
    cs[-1] = 1; return {'v': keep, 'c': cs, 'm': med}
Z = {rg: {} for rg in RG}; agg = collections.defaultdict(C)
for k, cnt in d['H'].items():
    rg = k[0]
    if rg not in Z: continue
    if k[1] == 'P': names = ['P|%s|%d' % (k[2], k[3]), 'P|%s' % k[2]]
    elif k[1] == 'PR': names = ['PR|%s' % k[2], 'PR']
    elif k[1] == 'N': names = ['N|%d|%s|%d' % (k[2], k[3], k[4]), 'N|%d|%d' % (k[2], k[4]), 'N|%d' % k[2]]
    else: names = ['F|%d' % k[2]]
    for nm in names: agg[(rg, nm)].update(cnt)
for (rg, nm), cnt in agg.items():
    a = atoms(cnt)
    if a: Z[rg][nm] = a
ai = collections.defaultdict(lambda: [0, 0])
for k, (n, a) in d['AIN'].items():
    rg, kind, street, sit, b = k
    if rg not in Z: continue
    names = ['A|P|0|%s|%s' % (sit, b), 'A|P|0|%s' % sit] if kind == 'P' else ['A|%s|%d|%s' % (kind, street, b), 'A|%s|%d' % (kind, street)]
    for nm in names: ai[(rg, nm)][0] += n; ai[(rg, nm)][1] += a
for (rg, nm), (n, a) in ai.items():
    if n >= 200: Z[rg][nm] = round(a / n, 4)
rnd = {'N': [], 'F': []}
for kind in rnd:
    for b in range(5):
        c = d['RND'].get((kind, b), C()); n = max(1, sum(c.values())); rnd[kind].append([round(c[q] / n, 3) for q in range(3)])
# habits: how often a player's open is their own usual amount, beyond what the pool's mix would give
habit = {}; kappa = {}
for rg in RG:
    pool = C(); modal = []; 
    for pid, c in d['PO'].items():
        if REG.get(pid) != rg: continue
        n = sum(c.values())
        if n >= 40: pool.update(c); modal.append(c.most_common(1)[0][1] / n)
    n = sum(pool.values()); s2 = sum((v / n) ** 2 for v in pool.values()); ms = sum(modal) / len(modal)
    habit[rg] = round(max(0, (ms - s2) / (1 - s2)), 3)
    tn = ts = tss = 0; wss = 0
    for pid, (n_, s, ss) in d['PB'].items():
        if REG.get(pid) != rg or n_ < 30: continue
        tn += n_; ts += s; tss += ss; wss += ss - s * s / n_
    tot = tss / tn - (ts / tn) ** 2; kappa[rg] = round(math.sqrt(wss / tn / tot), 3)
    print(rg, 'open habit', habit[rg], 'mean modal share', round(ms, 3), 'pool sum p^2', round(s2, 3), '| bet-size within/total sd', kappa[rg], 'total sd log', round(math.sqrt(tot), 3))
# size tell: log size of shown bets by hand band against the mean of all shown bets on that street
BAND = {'air': 0, 'gut': 0, 'draw': 0, 'Ahi': 1, 'wp': 1, 'mp': 1, 'tp': 2, 'op': 2, '2p': 3, 'trips': 4, 'str+': 4}
tilt = {}
for rg in RG:
    tilt[rg] = []
    for st in (1, 2, 3):
        acc = [[0, 0.0] for _ in range(5)]
        for (r, s, cat), z in d['SDZ'].items():
            if r == rg and s == st: acc[BAND[cat]][0] += z[0]; acc[BAND[cat]][1] += z[1]
        N = sum(a[0] for a in acc); M = sum(a[1] for a in acc) / N
        tilt[rg].append([round(a[1] / a[0] - M, 3) if a[0] > 200 else 0 for a in acc])
    print(rg, 'size tell (log size vs street mean) air|weak pair|top pair|two pair|trips+:', tilt[rg])
sizes = dict(Z=Z, round=rnd, openHabit=habit, kappa=kappa, tilt=tilt)
# bluff spread between players
if os.path.exists(sys.argv[3]):
    B = pickle.load(open(sys.argv[3], 'rb')); bl = {}
    for rg in RG:
        rows = [(v[0], v[1]) for k, v in B.items() if REG.get(k) == rg and v[0] >= 15 and P[k]['hands'] >= 200]
        n = sum(r[0] for r in rows); p = sum(r[1] for r in rows) / n
        # method of moments: variance of observed shares minus binomial noise
        obs = sum(r[0] * (r[1] / r[0] - p) ** 2 for r in rows) / n; noise = sum(p * (1 - p) for r in rows) / n
        sd = math.sqrt(max(0, obs - noise)); big = sum(1 for r in rows if r[1] / r[0] > 2 * p) / len(rows)
        import random; random.seed(1); sim = 0
        for _ in range(20): sim += sum(1 for r in rows if sum(random.random() < p for _ in range(r[0])) / r[0] > 2 * p) / len(rows) / 20
        bl[rg] = dict(players=len(rows), air=round(p, 3), sd=round(sd, 3), sdlog=round(sd / p, 2), over2x=round(big, 3), over2x_if_all_same=round(sim, 3))
        print(rg, 'river bets shown that were air (players with 15+):', bl[rg])
    sizes['bluffSpread'] = bl
json.dump(sizes, open(os.path.join(outdir, 'sizes.json'), 'w'), separators=(',', ':'))
tex = {rg: {} for rg in RG}
for (rg, kind, st, t), (n, o, e) in d['TEX'].items():
    if rg in tex and n >= 500 and 0 < o < n and 0 < e < n:
        dl = (math.log(o / (n - o)) - math.log(e / (n - e))) * n / (n + 2000)
        if abs(dl) >= 0.02: tex[rg]['%s|%d|%d' % (kind, st, t)] = round(dl, 2)
json.dump(tex, open(os.path.join(outdir, 'texture.json'), 'w'), separators=(',', ':'))
print('bytes sizes', os.path.getsize(os.path.join(outdir, 'sizes.json')), 'texture', os.path.getsize(os.path.join(outdir, 'texture.json')))
