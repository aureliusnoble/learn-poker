"""Statistic fidelity: simulated region value against the real players' quartiles. usage: python3 -I fidelity.py fit/players.pkl simdir [simdir2...]"""
import sys, os, pickle, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pstats, fit2
STATS = ['vpip', 'pfr', 'limp', 'eU', 'rU', 'eL', 'rL', 'cR', 'tR', 'c3', 'bA', 'bF', 'bT', 'bR', 'cF', 'cT', 'cV', 'rP', 'sawflop', 'wtsd', 'wsd', 'afq', 'vp_btn', 'vp_bb']
FITTED = set(pstats.FAMS)   # these are dials (fitted per player); the rest are emergent
def q(xs, p): xs = sorted(x for x in xs if x == x); return xs[int(p * (len(xs) - 1))] if xs else float('nan')
def main(real, sims, minh=200):
    P = pickle.load(open(real, 'rb')); rm = fit2.regmap_from(P)
    pool = collections.defaultdict(list)
    for k, c in P.items():
        if c['hands'] >= minh: pool[rm[k]].append(pstats.summary(c))
    S = collections.defaultdict(collections.Counter); nsp = collections.Counter()
    for d in sims:
        for k, c in pickle.load(open(os.path.join(d, 'players.pkl'), 'rb')).items():
            rg = k.split(':')[1].split('_')[0]; S[rg].update(c); nsp[rg] += 1  # ids are unique per run
    tot = collections.Counter(); rows = []
    for rg in pstats.REGIONS:
        if not S[rg]['hands']: continue
        s = pstats.summary(S[rg])
        print(f"\n{rg}: simulated player-hands {S[rg]['hands']} ({nsp[rg]} drawn players); real players {len(pool[rg])}")
        print('  stat      real p25  p50  p75 | real mean | sim   | in IQR | kind')
        for st in STATS:
            xs = [x[st] for x in pool[rg]]; a, b, c = q(xs, .25), q(xs, .5), q(xs, .75); m = sum(x for x in xs if x == x) / max(1, sum(1 for x in xs if x == x))
            ok = a <= s[st] <= c; kind = 'dial' if st in FITTED else 'emergent'
            tot[(kind, ok)] += 1; rows.append((rg, st, a, b, c, m, s[st], ok, kind))
            print(f"  {st:8s} {100*a:6.1f} {100*b:5.1f} {100*c:5.1f} | {100*m:6.1f}   | {100*s[st]:5.1f} | {'yes' if ok else 'NO '}    | {kind}")
    print('\nsummary:', {f'{k[0]} {"in" if k[1] else "out"}': v for k, v in sorted(tot.items())})
    return rows
if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])
