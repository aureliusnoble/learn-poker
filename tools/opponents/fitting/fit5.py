"""Per-player bluffing: among a player's bets (first in on a street) that were shown down, how many were air.
usage: python3 -I fit5.py 'glob' players.pkl out.pkl"""
import sys, os, gzip, json, collections, pickle, glob
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hh, fit2
def shard(f):
    B = collections.defaultdict(lambda: [0] * 6)   # per player: river n, river air, flop+turn n, flop+turn air(air only), raises n, raises air
    for line in gzip.open(f, 'rt'):
        h = json.loads(line); r = hh.replay(h)
        if r is None or not r['shown']: continue
        s = h['s']; pl = h['p']
        for (i, street, key, ai, size, ain, facing) in r['dec']:
            if street == 0 or ai != 2 or i not in r['shown']: continue
            cat = hh.handcat(r['shown'][i], r['board'][:2 + street]); b = B[s + ':' + pl[i]]
            air = cat == 'air' or (street == 3 and cat in ('Ahi',))
            k = 4 if key[0] != 'N' else 0 if street == 3 else 2
            b[k] += 1; b[k + 1] += air
    return dict(B)
if __name__ == '__main__':
    B = collections.defaultdict(lambda: [0] * 6)
    with Pool(4) as pool:
        for part in pool.imap_unordered(shard, sorted(glob.glob(sys.argv[1]))):
            for k, v in part.items():
                t = B[k]
                for q in range(6): t[q] += v[q]
    pickle.dump(dict(B), open(sys.argv[3], 'wb')); print('players', len(B))
