"""Showdown check after the flop: hand category shown, per street and betting line, real vs simulated.
usage: python3 -I sdpost.py real_pass2.pkl sim_pass2.pkl [minreal] [regions]"""
import sys, pickle, os, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hh
def dist(c): n = sum(c.values()); return {k: c.get(k, 0) / n for k in hh.CATS}, n
def compare(real, sim, minreal=1500, minsim=150, regions=('LP', 'LA', 'TP', 'MID', 'TAG', 'NIT'), verbose=True):
    rows = []
    for rg in regions:
        keys = sorted(k for k in real if k[0] == 'po' and k[1] == rg and sum(real[k].values()) >= minreal)
        for k in keys:
            dr, nr = dist(real[k]); 
            if k not in sim or sum(sim[k].values()) < minsim: rows.append((rg, k[2], k[3], nr, 0, None, dr, None)); continue
            ds, ns = dist(sim[k]); tv = 0.5 * sum(abs(dr[c] - ds[c]) for c in hh.CATS)
            rows.append((rg, k[2], k[3], nr, ns, tv, dr, ds))
    if verbose:
        print('cats: ' + ' '.join(hh.CATS))
        for rg, st, ln, nr, ns, tv, dr, ds in rows:
            print(f"{rg:3s} {'FTR'[st-1]} {ln:2s} real n={nr:6d} " + ' '.join(f'{100*dr[c]:3.0f}' for c in hh.CATS))
            if ds: print(f"          sim  n={ns:6d} " + ' '.join(f'{100*ds[c]:3.0f}' for c in hh.CATS) + f'   TV={tv:.2f}')
            else: print('          sim  too few')
    return rows
if __name__ == '__main__':
    real = pickle.load(open(sys.argv[1], 'rb'))['SD']; sim = pickle.load(open(sys.argv[2], 'rb'))['SD']
    regs = sys.argv[4].split(',') if len(sys.argv) > 4 else ('LP', 'LA', 'TP', 'MID', 'TAG', 'NIT')
    rows = compare(real, sim, int(sys.argv[3]) if len(sys.argv) > 3 else 1500, regions=regs)
    tvs = [r[5] for r in rows if r[5] is not None]
    print(f'lines compared {len(tvs)}; mean TV {sum(tvs)/len(tvs):.3f}; lines with TV<=0.10: {sum(t<=0.10 for t in tvs)}, <=0.15: {sum(t<=0.15 for t in tvs)}, >0.20: {sum(t>0.20 for t in tvs)}')
