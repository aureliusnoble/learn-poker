import sys, json, glob, collections
T = collections.Counter(); EX = {}
for f in sorted(glob.glob(sys.argv[1])):
    d = json.loads(open(f).read().strip().split('\n')[-1]); T.update(d['C'])
    for k, v in d['ex'].items(): EX.setdefault(k, []).extend(v[:1])
print('hands', T['hands'], 'decisions', T['decisions'])
for k in ['foldAAKK', 'foldAAKKok', 'foldTrips', 'foldTripsPotOrLess', 'foldPairCheap', 'foldCommitted', 'betOver3', 'allinOver3', 'betUnderFifth', 'minBetSmallPot', 'raiseOverStacks']: print('  %-20s %6d   per 3,000 hands %.2f   %s' % (k, T[k], 3000 * T[k] / T['hands'], (EX.get(k) or [''])[0]))
print('  bets', T['bets'], 'raises', T['raises'])
