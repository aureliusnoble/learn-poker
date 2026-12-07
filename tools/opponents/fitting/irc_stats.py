import sys, glob, os, collections, statistics
root = sys.argv[1]; C = collections.Counter
ts = C(); P = collections.defaultdict(C); pooled = C(); bad = 0; shown = 0; rows_n = 0
for hdb in glob.glob(os.path.join(root, '*', 'hdb')):
    for line in open(hdb, errors='replace'):
        t = line.split()
        if len(t) > 3 and t[3].isdigit(): ts[int(t[3])] += 1
for f in glob.glob(os.path.join(root, '*', 'pdb', 'pdb.*')):
    for line in open(f, errors='replace'):
        t = line.split()
        if len(t) < 11: bad += 1; continue
        nick, n, pre = t[0], t[2], t[4]
        if not n.isdigit(): bad += 1; continue
        n = int(n); rows_n += 1
        if len(t) >= 13: shown += 1
        if not 4 <= n <= 6: continue
        vol = pre.replace('B', '')
        c = P[nick]; c['hands'] += 1
        v = any(x in vol for x in 'cbrA'); r = any(x in vol for x in 'br')
        c['vpip'] += v; c['pfr'] += r; c['allin_pre'] += 'A' in vol
        c['callfirst'] += vol[:1] == 'c'
        post = ''.join(t[5:8])
        c['p_agg'] += sum(post.count(x) for x in 'br'); c['p_call'] += post.count('c'); c['p_fold'] += post.count('f')
        try:
            bank = int(t[8]); c['short'] += 0
        except: pass
T = sum(ts.values())
print('hands', T, 'player-hand rows', rows_n, 'bad rows', bad, 'rows with hole cards shown', shown, f'({100*shown/max(1,rows_n):.1f}%)', 'distinct nicks (4-6 handed)', len(P))
print('table size: ' + ' '.join(f'{n}p:{100*c/T:.1f}%' for n, c in sorted(ts.items()) if c / T > 0.004))
tot = C()
for c in P.values(): tot.update(c)
h = tot['hands']
print(f"pooled 4-6 handed: player-hands={h} VPIP={100*tot['vpip']/h:.1f} PFR={100*tot['pfr']/h:.1f} first-voluntary-action-is-call={100*tot['callfirst']/h:.1f} preflop all-in={100*tot['allin_pre']/h:.1f} postflop AF={tot['p_agg']/tot['p_call']:.2f} call-vs-fold={100*tot['p_call']/(tot['p_call']+tot['p_fold']):.0f}%")
for MIN in (200, 1000):
    rows = [(c['vpip']/c['hands'], c['pfr']/c['hands'], c['callfirst']/c['hands'], c['p_agg']/max(1,c['p_call']), c['hands']) for c in P.values() if c['hands'] >= MIN]
    N = len(rows); vs = sorted(x[0] for x in rows); q = [vs[int(p*(N-1))] for p in (.1,.25,.5,.75,.9)]
    print(f">= {MIN} hands: players={N} VPIP p10/25/50/75/90=" + '/'.join(f'{100*x:.0f}' for x in q) +
          f" | VPIP>40: {100*sum(x[0]>.4 for x in rows)/N:.0f}% VPIP>60: {100*sum(x[0]>.6 for x in rows)/N:.0f}% | passive fish (VPIP>40,PFR<10): {100*sum(x[0]>.4 and x[1]<.1 for x in rows)/N:.0f}% | station (VPIP>40, AF<1): {100*sum(x[0]>.4 and x[3]<1 for x in rows)/N:.0f}% | nit VPIP<15: {100*sum(x[0]<.15 for x in rows)/N:.0f}% | TAG: {100*sum(.15<=x[0]<=.28 and x[1]>=.6*x[0] for x in rows)/N:.0f}%")
    ps = sorted(x[1] for x in rows); print('   PFR p10/50/90=', '/'.join(f'{100*ps[int(p*(N-1))]:.0f}' for p in (.1,.5,.9)), ' hands covered', sum(x[4] for x in rows))
with open(sys.argv[2], 'w') as o:
    for k, c in P.items():
        if c['hands'] >= 300:
            o.write(f"{c['hands']},{c['vpip']/c['hands']:.4f},{c['pfr']/c['hands']:.4f},{c['callfirst']/c['hands']:.4f},{c['p_agg']},{c['p_call']},{c['p_fold']},irc\n")
