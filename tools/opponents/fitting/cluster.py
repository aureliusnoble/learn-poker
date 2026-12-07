import sys, random, math
random.seed(7)
def load(f, flt=None):
    rows = []
    for l in open(f):
        t = l.strip().split(','); h = int(t[0]); v, r, l2 = map(float, t[1:4]); a, c, fo = map(int, t[4:7])
        if flt and not flt(t[7]): continue
        tot = a + c + fo
        if tot < 10: continue
        rows.append((h, v, r, l2, a / tot, c / (c + fo) if c + fo else 0.5))
    return rows
def kmeans(X, k, it=60):
    best = None
    for rs in range(8):
        cen = random.sample(X, k)
        for _ in range(it):
            g = [[] for _ in range(k)]
            for x in X: g[min(range(k), key=lambda j: sum((a - b) ** 2 for a, b in zip(x, cen[j])))].append(x)
            cen = [tuple(sum(c) / len(c) for c in zip(*gg)) if gg else random.choice(X) for gg in g]
        sse = sum(min(sum((a - b) ** 2 for a, b in zip(x, c)) for c in cen) for x in X)
        if best is None or sse < best[0]: best = (sse, cen)
    return best
for name, f, flt in (('HandHQ 25-200NL (>=50 hands, 4-6 handed)', sys.argv[1], lambda s: float(s) <= 2), ('HandHQ all stakes', sys.argv[1], None), ('IRC play-money tournaments (>=300 hands, 4-6 handed)', sys.argv[2], None)):
    rows = load(f, flt)
    X = [(v, r, ag, cf) for h, v, r, l, ag, cf in rows]   # VPIP, PFR, postflop aggression freq, call-vs-fold
    print(f'\n{name}: players={len(rows)}')
    print('  SSE by k: ' + ' '.join(f'k={k}:{kmeans(X, k)[0]:.1f}' for k in (2, 3, 4, 5, 6, 8)))
    sse, cen = kmeans(X, 5)
    asg = [min(range(5), key=lambda j: sum((a - b) ** 2 for a, b in zip(x, cen[j]))) for x in X]
    H = sum(r[0] for r in rows)
    for j in sorted(range(5), key=lambda j: cen[j][0]):
        mem = [rows[i] for i in range(len(rows)) if asg[i] == j]
        if not mem: continue
        sd = lambda idx: (sum((m[idx] - sum(mm[idx] for mm in mem) / len(mem)) ** 2 for m in mem) / len(mem)) ** .5
        print(f'  VPIP={100*cen[j][0]:.0f}(sd {100*sd(1):.0f}) PFR={100*cen[j][1]:.0f}(sd {100*sd(2):.0f}) limp/call-first={100*sum(m[3] for m in mem)/len(mem):.0f} postflop agg%={100*cen[j][2]:.0f} call-not-fold%={100*cen[j][3]:.0f} | players {100*len(mem)/len(rows):.0f}%  hands {100*sum(m[0] for m in mem)/H:.0f}%')
