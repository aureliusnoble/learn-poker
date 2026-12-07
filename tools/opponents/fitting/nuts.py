"""Board awareness check: on the river, how often does a player facing a bet fold / call / raise, by how many of the possible
opposing hands their hand beats (60 sampled).  Also what check-raisers hold.  usage: python3 -I nuts.py 'sim glob' region [maxfiles]"""
import sys, os, gzip, json, glob, random, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hh
rnd = random.Random(5); DECK = [r + s for r in hh.RANKS for s in 'cdhs']
def beats(hole, board, k=60):
    mine = hh.best(hole + board); rest = [c for c in DECK if c not in hole and c not in board]; w = 0
    for _ in range(k):
        o = rnd.sample(rest, 2); w += mine >= hh.best(o + board)
    return w / k
BANDS = [(0.97, 'beats 97%+ (near nuts)'), (0.90, 'beats 90-97%'), (0.75, 'beats 75-90%'), (0.5, 'beats 50-75%'), (0, 'beats under 50%')]
F = collections.defaultdict(lambda: [0, 0, 0]); rg = sys.argv[2]
for f in sorted(glob.glob(sys.argv[1]))[:int(sys.argv[3]) if len(sys.argv) > 3 else 99]:
    for line in gzip.open(f, 'rt'):
        h = json.loads(line); r = hh.replay(h)
        if r is None or not r['holes']: continue
        for (i, street, key, ai, size, ain, facing) in r['dec']:
            if street != 3 or not facing or not h['p'][i].startswith(rg + '_'): continue
            b = beats(r['holes'][i], r['board'][:5]); nm = next(n for t, n in BANDS if b >= t)
            F[nm][ai] += 1
print(rg + ': river, facing a bet, by share of possible hands beaten -> fold / call / raise %')
for t, nm in BANDS:
    c = F[nm]; n = max(1, sum(c)); print('  %-24s n=%5d  fold %3d  call %3d  raise %3d' % (nm, sum(c), 100 * c[0] / n, 100 * c[1] / n, 100 * c[2] / n))
