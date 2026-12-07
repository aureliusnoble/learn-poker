"""Showdown hands by preflop line: summary features. usage: python3 -I sdpre.py pass2.pkl [pass2_sim.pkl]"""
import sys, pickle, json, os, collections
R = '23456789TJQKA'
eq = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../opp/data/preflop169.json')))
def mult(c): return 6 if len(c) == 2 else 4 if c[2] == 's' else 12
def pct(col):
    order = sorted(eq, key=lambda c: eq[c][col]); cum = 0; out = {}
    for c in order: out[c] = (cum + mult(c) / 2) / 1326; cum += mult(c)
    return out
P1, P3 = pct(0), pct(1)
def feats(cnt):
    n = sum(cnt.values())
    if n == 0: return None
    f = lambda pred: sum(v for c, v in cnt.items() if pred(c)) / n
    hi = lambda c: R.index(c[0]); lo = lambda c: R.index(c[1])
    return dict(n=n, p1=sum(P1[c] * v for c, v in cnt.items()) / n, p3=sum(P3[c] * v for c, v in cnt.items()) / n,
                low=f(lambda c: (P1[c] + P3[c]) / 2 < 0.5), top10=f(lambda c: (P1[c] + P3[c]) / 2 >= 0.9),
                suited=f(lambda c: c.endswith('s')), ace=f(lambda c: c[0] == 'A' and c[1] != 'A'), pair=f(lambda c: len(c) == 2),
                conn=f(lambda c: len(c) == 3 and hi(c) - lo(c) == 1 and hi(c) < 12), broad=f(lambda c: len(c) == 3 and lo(c) >= 8))
if __name__ == '__main__':
    res = [pickle.load(open(a, 'rb'))['SD'] for a in sys.argv[1:]]
    print('baseline (random hand): suited .235 ace .145 pair .059 conn .145(approx) broad .121')
    for rg in ['LP', 'LA', 'TP', 'MID', 'TAG', 'NIT']:
        for line in ['Uc', 'Ur', 'Lc', 'Lr', 'Lx', 'Rc', 'Rr', '3c', '3r']:
            row = []
            for sd in res:
                f = feats(sd.get(('pf', rg, line), {}))
                row.append('  --  ' if not f or f['n'] < 50 else f"n={f['n']:6d} p1={f['p1']:.2f} p3={f['p3']:.2f} low={f['low']:.2f} top10={f['top10']:.2f} su={f['suited']:.2f} A={f['ace']:.2f} pp={f['pair']:.2f} cn={f['conn']:.2f} bw={f['broad']:.2f}")
            print(rg, line, ' || '.join(row))
