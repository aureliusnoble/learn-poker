"""Build the map from blended strength to percentile (opp/data/calib.json) from samples collected in simulation.
usage: python3 -I mkcalib.py out.json collect1.json collect2.json ..."""
import sys, json, collections
S = collections.defaultdict(list)
for f in sys.argv[2:]:
    for k, v in json.load(open(f)).items(): S[k].extend(v)
Q = 32; out = {}
for k, v in S.items():
    if len(v) < 400: continue
    v.sort(); n = len(v); out[k] = [round(v[min(n - 1, int(q * (n - 1) / Q))], 2) for q in range(Q + 1)]
json.dump(out, open(sys.argv[1], 'w'), separators=(',', ':'))
print('keys', len(out), 'of', len(S), 'samples', sum(len(v) for v in S.values()))
