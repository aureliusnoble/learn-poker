"""Per-player counters from replayed hands. Used identically on real and simulated histories."""
import sys, os, gzip, json, collections, pickle, glob
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hh
FAMS = ['eU', 'rU', 'eL', 'rL', 'cR', 'tR', 'c3', 'r3', 'bA', 'bF', 'bT', 'bR', 'cF', 'cT', 'cV', 'rP']
def fams(key, ai):
    """dial families a decision belongs to -> list of (family, success)"""
    if key[0] == 'P':
        sit = key[3]
        if sit == 'U': out = [('eU', ai > 0)] if key[2] not in ('BB', 'HBB') else []; r = 'rU'
        elif sit in ('L1', 'L2'): out = [('eL', ai > 0)] if key[2] not in ('BB', 'HBB') else []; r = 'rL'
        elif sit in ('R0', 'R1', 'LR'): out = [('cR', ai > 0)]; r = 'tR'
        else: out = [('c3', ai > 0)]; r = 'r3'
        if ai > 0: out.append((r, ai == 2))
        return out
    if key[0] == 'N':
        f = 'bA' if (key[1] == 1 and key[3] == 'A') else ('bF', 'bT', 'bR')[key[1] - 1]
        return [(f, ai == 2)]
    out = [(('cF', 'cT', 'cV')[key[1] - 1], ai > 0)]
    if ai > 0: out.append(('rP', ai == 2))
    return out
def add_hand(P, h, r, pid):
    """P: dict pid -> Counter"""
    n = r['n']; vp = set(); pf = set(); lim = set()
    for (i, street, key, ai, size, ain, facing) in r['dec']:
        c = P[pid(i)]
        for f, ok in fams(key, ai):
            c['n_' + f] += 1; c['k_' + f] += ok
        if street == 0:
            if ai == 2: vp.add(i); pf.add(i)
            elif ai == 1 and facing:
                vp.add(i)
                if key[3] in ('U', 'L1', 'L2'): lim.add(i)
            if ai > 0: c['vp_' + key[2]] += 0  # placeholder to keep keys stable
        else:
            if ai == 2: c['pa'] += 1; c['pa%d' % street] += 1
            elif ai == 1 and facing: c['pc'] += 1
            elif ai == 0: c['pfo'] += 1
            else: c['px'] += 1
    for i in range(n):
        c = P[pid(i)]; c['hands'] += 1; c['h_n%d' % n] += 1
        c['vpip'] += i in vp; c['pfr'] += i in pf; c['limp'] += i in lim
        pos = r['pos'][i]; c['hp_' + pos] += 1; c['vpp_' + pos] += i in vp
        if r['sawflop'] and r['sawflop'][i]:
            c['sawflop'] += 1
            if i in r['sd']:
                c['sd'] += 1
                if r['net'] and r['net'][i] > 0: c['wsd'] += 1
        if r['net']: c['net'] += r['net'][i]; c['nethands'] += 1
def do_shard(f):
    P = collections.defaultdict(collections.Counter); bad = 0; tot = 0
    for line in gzip.open(f, 'rt'):
        h = json.loads(line); r = hh.replay(h); tot += 1
        if r is None: bad += 1; continue
        s = h['s']; pl = h['p']
        add_hand(P, h, r, lambda i: s + ':' + pl[i])
    return dict(P), bad, tot
def run(pattern, out, procs=4):
    files = sorted(glob.glob(pattern)); P = collections.defaultdict(collections.Counter); bad = tot = 0
    with Pool(procs) as pool:
        for p, b, t in pool.imap_unordered(do_shard, files):
            bad += b; tot += t
            for k, c in p.items(): P[k].update(c)
    pickle.dump(dict(P), open(out, 'wb'))
    print('hands', tot, 'unusable', bad, 'players', len(P))
    return P
def rate(c, f): return c['k_' + f] / c['n_' + f] if c['n_' + f] else float('nan')
def summary(c):
    h = c['hands']
    return dict(hands=h, vpip=c['vpip'] / h, pfr=c['pfr'] / h, limp=c['limp'] / h, af=c['pa'] / c['pc'] if c['pc'] else float('nan'),
                afq=c['pa'] / (c['pa'] + c['pc'] + c['pfo']) if (c['pa'] + c['pc'] + c['pfo']) else float('nan'),
                sawflop=c['sawflop'] / h, wtsd=c['sd'] / c['sawflop'] if c['sawflop'] else float('nan'),
                wsd=c['wsd'] / c['sd'] if c['sd'] else float('nan'),
                vp_btn=c['vpp_BTN'] / c['hp_BTN'] if c['hp_BTN'] else float('nan'),
                vp_bb=c['vpp_BB'] / c['hp_BB'] if c['hp_BB'] else float('nan'),
                bbper100=100 * c['net'] / c['nethands'] if c['nethands'] else float('nan'),
                **{f: rate(c, f) for f in FAMS})
def region(s):
    """Rule-based region of the dial space from a player's summary (thresholds are definitions, not fitted)."""
    v, r = s['vpip'], s['pfr']; ratio = r / v if v > 0 else 0
    if v >= 0.40: return 'LP' if ratio < 0.33 else 'LA'
    if v < 0.16: return 'NIT'
    if ratio >= 0.60 and v <= 0.30: return 'TAG'
    if ratio < 0.40: return 'TP'
    return 'MID'
REGIONS = ['LP', 'LA', 'TP', 'MID', 'TAG', 'NIT']
if __name__ == '__main__':
    run(sys.argv[1], sys.argv[2])
