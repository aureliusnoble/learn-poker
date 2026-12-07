"""Per player-hand public features for the real-vs-simulated detector.
usage: python3 -I detfeat.py 'glob' mode(real|sim) out.pkl target_per_region [players.pkl]"""
import sys, os, gzip, json, glob, random, pickle, collections
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hh, fit2
NAMES = ['n_players', 'position', 'stack_bb', 'pf_first_action', 'pf_n_decisions', 'pf_raise_size_bb', 'pf_raises_in_hand', 'pf_limpers', 'saw_flop', 'n_on_flop',
         'f_bets', 'f_raises', 'f_calls', 'f_checks', 'f_fold', 't_bets', 't_raises', 't_calls', 't_checks', 't_fold', 'r_bets', 'r_raises', 'r_calls', 'r_checks', 'r_fold',
         'f_bet_frac_pot', 't_bet_frac_pot', 'r_bet_frac_pot', 'pot_bb', 'last_street', 'showdown', 'at_showdown', 'net_bb', 'total_put_in_bb', 'went_allin', 'bet_cents_mod5', 'pf_raise_is_round']
POSI = {'SB': 0, 'BB': 1, 'UTG': 2, 'HJ': 3, 'CO': 4, 'BTN': 5, 'HSB': 6, 'HBB': 7}
REG = {}; MODE = 'real'; PROB = {}
def feats(h, r, i):
    n = r['n']; bb = r['bb']; f = [0.0] * len(NAMES)
    f[0] = n; f[1] = POSI[r['pos'][i]]; f[2] = min(h['st'][i] / bb, 400)
    first = True; cents = -1
    for (j, street, key, ai, size, ain, facing) in r['dec']:
        if street == 0:
            if j == i:
                if first: f[3] = ai if ai != 1 else (1 if facing else 3); first = False
                f[4] += 1
                if ai == 2 and key[3] in ('U', 'L1', 'L2'): f[5] = min(size, 60); f[36] = 1.0 if abs(size * 2 - round(size * 2)) < 1e-6 else 0.0
            if ai == 2: f[6] += 1
            elif ai == 1 and facing and key[3] in ('U', 'L1', 'L2'): f[7] += 1
        elif j == i:
            b = 10 + 5 * (street - 1)
            if ai == 2:
                f[b + (0 if not facing else 1)] += 1
                if not facing and f[25 + street - 1] == 0: f[25 + street - 1] = min(size, 5)
            elif ai == 1: f[b + (2 if facing else 3)] += 1
            else: f[b + 4] = 1
            if ain: f[34] = 1
    if r['sawflop']: f[8] = 1.0 if r['sawflop'][i] else 0.0; f[9] = sum(r['sawflop'])
    f[28] = min(sum(r['tot']) / bb, 500); f[29] = r['streets']; f[30] = 1.0 if r['sd'] else 0.0; f[31] = 1.0 if i in r['sd'] else 0.0
    f[32] = max(-300, min(300, r['net'][i])) if r['net'] else 0.0; f[33] = min(r['tot'][i] / bb, 400)
    return f
def shard(f):
    rnd = random.Random(hash(f) & 0xffff); out = collections.defaultdict(list)
    for line in gzip.open(f, 'rt'):
        h = json.loads(line); r = hh.replay(h)
        if r is None: continue
        for i, x in enumerate(h['p']):
            if MODE == 'real':
                rg = REG.get(h['s'] + ':' + x)
                if rg is None: continue
            else: rg = x.split('_')[0]
            if rnd.random() < PROB.get(rg, 0): out[rg].append(feats(h, r, i))
    return dict(out)
if __name__ == '__main__':
    pat, MODE, outp, target = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
    P = pickle.load(open(sys.argv[5], 'rb'))
    cnt = collections.Counter()
    if MODE == 'real':
        rm = fit2.regmap_from(P); REG = {k: rm[k] for k, c in P.items() if c['hands'] >= 200}
        for k in REG: cnt[REG[k]] += P[k]['hands']
    else:
        for k, c in P.items(): cnt[k.split(':')[1].split('_')[0]] += c['hands']
    PROB = {rg: min(1.0, 1.15 * target / v) for rg, v in cnt.items()}
    out = collections.defaultdict(list)
    with Pool(4) as pool:
        for d in pool.imap_unordered(shard, sorted(glob.glob(pat))):
            for k, v in d.items(): out[k].extend(v)
    pickle.dump({k: v[:target] for k, v in out.items()}, open(outp, 'wb'))
    print({k: len(v) for k, v in out.items()})
