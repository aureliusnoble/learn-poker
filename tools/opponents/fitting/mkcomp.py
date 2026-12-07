"""Competent pool: real players with a solid sample, positive results and above-median aggression for their region.
usage: python3 -I mkcomp.py fit/pool.pkl opp/data/comp.json"""
import sys, os, pickle, json, random, statistics
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pstats
d = pickle.load(open(sys.argv[1], 'rb'))['pool']; out = {}; rnd = random.Random(4)
for rg, cap in (('TAG', 600), ('MID', 200)):
    L = [v for v in d.values() if v['region'] == rg]; med = statistics.median(v['summary']['afq'] for v in L)
    S = [v for v in L if v['summary']['hands'] >= 1000 and v['summary']['bbper100'] >= 3 and v['summary']['afq'] >= med]
    if rg == 'MID': S = [v for v in S if v['summary']['pfr'] / v['summary']['vpip'] >= 0.5 and v['summary']['vpip'] <= 0.36]   # the tighter, raising half of the middle style
    rnd.shuffle(S); S = S[:cap]
    out[rg] = [[v['summary']['hands'], round(v['summary']['vpip'], 3), round(v['summary']['pfr'], 3)] + [round(v['off'][f], 2) for f in pstats.FAMS] + [round(v['sizeOff'][0], 2), round(v['sizeOff'][1], 2)] for v in S]
    print(rg, 'players in region', len(L), 'selected', len(S), 'median bb/100', round(statistics.median(v['summary']['bbper100'] for v in S), 1), 'median afq', round(statistics.median(v['summary']['afq'] for v in S), 3), 'vs region', round(med, 3),
          'mean offsets bF bT bR', [round(statistics.mean(v['off'][f] for v in S), 2) for f in ('bF', 'bT', 'bR')], 'vpip/pfr', round(statistics.mean(v['summary']['vpip'] for v in S), 3), round(statistics.mean(v['summary']['pfr'] for v in S), 3))
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':')); print('bytes', os.path.getsize(sys.argv[2]))
