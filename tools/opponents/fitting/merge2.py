"""merge pass2 pickles of several sims: python3 -I merge2.py out.pkl in1 in2 ..."""
import sys, pickle, collections
out = None
for f in sys.argv[2:]:
    r = pickle.load(open(f, 'rb'))
    if out is None: out = r; out['SD'] = {k: collections.Counter(v) for k, v in r['SD'].items()}; out['MISC'] = collections.Counter(r['MISC']); continue
    for k, v in r['SD'].items(): out['SD'].setdefault(k, collections.Counter()).update(v)
    out['MISC'].update(r['MISC'])
    for k, v in r['MO'].items():
        a = out['MO'].setdefault(k, [0] * 14)
        for q in range(14): a[q] += v[q]
    for k, v in r['MP'].items(): out['MP'][k] = v
    for k, v in r['SZ'].items(): out['SZ'].setdefault(k, []).extend(v)
    for k, v in r['AIN'].items():
        a = out['AIN'].setdefault(k, [0, 0]); a[0] += v[0]; a[1] += v[1]
pickle.dump(out, open(sys.argv[1], 'wb'))
