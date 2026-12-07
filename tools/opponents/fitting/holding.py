"""Loose is not random: action rates by what the player holds, from simulated hands with all cards recorded.
usage: python3 -I holding.py 'sim shards glob' region"""
import sys, os, gzip, json, glob, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hh
pat, rg = sys.argv[1], sys.argv[2]
F = collections.defaultdict(lambda: [0, 0, 0]); B = collections.defaultdict(lambda: [0, 0]); PF = collections.defaultdict(lambda: [0, 0, 0])
R = '23456789TJQKA'
def pfgroup(c):
    hi, lo = R.index(c[0]), R.index(c[1]); s = c.endswith('s')
    if len(c) == 2: return 'pair 99+' if hi >= 7 else 'pair 22-88'
    if hi == 12: return 'ace, big kicker (AT+)' if lo >= 8 else ('ace, small kicker suited' if s else 'ace, small kicker offsuit')
    if lo >= 8: return 'two face cards / tens'
    if s and hi - lo <= 2: return 'suited connector'
    if s: return 'other suited'
    if hi - lo <= 1: return 'offsuit connector'
    return 'other offsuit (junk)'
for f in sorted(glob.glob(pat)):
    for line in gzip.open(f, 'rt'):
        h = json.loads(line); r = hh.replay(h)
        if r is None or not r['holes']: continue
        for (i, street, key, ai, size, ain, facing) in r['dec']:
            if not h['p'][i].startswith(rg + '_'): continue
            hole = r['holes'][i]
            if street == 0:
                if key[3] in ('U', 'L1', 'L2') and key[2] not in ('BB', 'HBB'): PF[pfgroup(hh.cls169(hole))][ai] += 1
                continue
            cat = hh.handcat(hole, r['board'][:2 + street])
            if facing: F[(street, cat)][ai] += 1
            else: B[(street, cat)][0 if ai == 1 else 1] += 1
print(f'{rg}: preflop, no raise yet (not in the big blind): what the hand is -> fold / limp / raise %')
for g, c in sorted(PF.items(), key=lambda t: -(t[1][1] + t[1][2]) / sum(t[1])):
    n = sum(c); print(f'  {g:28s} n={n:6d}  fold {100*c[0]/n:3.0f}  limp {100*c[1]/n:3.0f}  raise {100*c[2]/n:3.0f}')
for street in (1, 2, 3):
    print(f"{rg}: {'flop turn river'.split()[street-1]}, facing a bet: holding -> fold / call / raise %      | checked to: bet %")
    for cat in hh.CATS:
        c = F.get((street, cat)); b = B.get((street, cat))
        if not c or sum(c) < 30: continue
        n = sum(c); print(f'  {cat:6s} n={n:6d}  fold {100*c[0]/n:3.0f}  call {100*c[1]/n:3.0f}  raise {100*c[2]/n:3.0f}      | ' + (f'n={sum(b):6d} bet {100*b[1]/sum(b):3.0f}' if b else ''))
