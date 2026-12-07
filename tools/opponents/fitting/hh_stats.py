import sys, glob, os, tomllib, collections, statistics, math
d = sys.argv[1]
C = collections.Counter
ntab = collections.defaultdict(C)          # stake -> nplayers -> hands
P = collections.defaultdict(lambda: C())   # (site,player) -> counters
pstake = collections.defaultdict(C)
agg = collections.defaultdict(C)
stackbb = collections.defaultdict(list)
files_of = collections.defaultdict(set)
tot = bad = 0; shown = 0; seatcount = C()
for f in sorted(glob.glob(os.path.join(d, '*.phhs'))):
    site, stake, _ = os.path.basename(f).split('_')
    try: data = tomllib.loads(open(f, encoding='utf-8').read())
    except Exception as e:
        print('PARSE FAIL', f, e); bad += 1; continue
    for h in data.values():
        tot += 1
        pl = h['players']; n = len(pl); bl = h['blinds_or_straddles']; bb = max(bl)
        ntab[stake][n] += 1; seatcount[h.get('seat_count', '?')] += 1
        for s in h['starting_stacks']:
            if s != math.inf: stackbb[stake].append(s / bb)
        contrib = list(bl); cur = bb; street = 0; raised = False; acted = set()
        vp = set(); pf = set(); limp = set(); sawflop = False
        if any('sm' in a.split()[1:2] and '?' not in a for a in h['actions']): shown += 1
        active = set(range(n))
        for a in h['actions']:
            t = a.split()
            if t[0] == 'd':
                if t[1] == 'db':
                    street += 1; contrib = [0] * n; cur = 0
                    if street == 1:
                        for i in active: P[(site, pl[i])]['sawflop'] += 1
                continue
            i = int(t[0][1:]) - 1; k = (site, pl[i]); act = t[1]
            if act == 'sm':
                P[k]['sd'] += 1; continue
            if street == 0:
                if act == 'f':
                    active.discard(i)
                elif act == 'cc':
                    if contrib[i] < cur:
                        vp.add(i)
                        if not raised: limp.add(i)
                        else: P[k]['coldcall'] += 1
                        contrib[i] = cur
                elif act == 'cbr':
                    vp.add(i); pf.add(i); raised = True; cur = float(t[2]); contrib[i] = cur
                if i not in acted:
                    acted.add(i)
                    if not raised or (act == 'cbr' and i in pf and len(pf) == 1):
                        P[k]['unopened_opp'] += 1   # first to act with no raise before
                        if act == 'cc' and i in limp: P[k]['limp_first'] += 1
                        if act == 'cbr': P[k]['raise_first'] += 1
            else:
                if act == 'f':
                    active.discard(i); P[k]['post_fold'] += 1
                elif act == 'cc':
                    if contrib[i] < cur: P[k]['post_call'] += 1; contrib[i] = cur
                    else: P[k]['post_check'] += 1
                elif act == 'cbr':
                    P[k]['post_agg'] += 1; cur = float(t[2]); contrib[i] = cur
        for i in range(n):
            k = (site, pl[i]); P[k]['hands'] += 1; pstake[k][stake] += 1; files_of[k].add(f)
            P[k]['vpip'] += i in vp; P[k]['pfr'] += i in pf; P[k]['limp'] += i in limp
            agg[stake]['hands'] += 1; agg[stake]['vpip'] += i in vp; agg[stake]['pfr'] += i in pf; agg[stake]['limp'] += i in limp
print('hands', tot, 'files failed', bad, 'hands with shown cards', shown, 'players', len(P))
print('seat_count field', dict(seatcount))
print('\nTable size (players dealt in) by stake (BB $):')
for s in sorted(ntab, key=float):
    t = sum(ntab[s].values())
    print(f'  BB={s:>5} hands={t:6d} ' + ' '.join(f'{n}p:{100*c/t:.0f}%' for n, c in sorted(ntab[s].items())))
alln = C()
for s in ntab: alln.update(ntab[s])
T = sum(alln.values()); print('  ALL ' + ' '.join(f'{n}p:{c} ({100*c/T:.1f}%)' for n, c in sorted(alln.items())))
print('\nPopulation stats by stake (per player-hand):')
for s in sorted(agg, key=float):
    a = agg[s]; sb = stackbb[s]
    q = statistics.quantiles(sb, n=10) if len(sb) > 20 else [float('nan')] * 9
    print(f'  BB={s:>5} VPIP={100*a["vpip"]/a["hands"]:.1f} PFR={100*a["pfr"]/a["hands"]:.1f} limp={100*a["limp"]/a["hands"]:.1f}  stack bb p10/p50/p90={q[0]:.0f}/{q[4]:.0f}/{q[8]:.0f} share<=40bb={100*sum(x<=40 for x in sb)/max(1,len(sb)):.0f}% (known stacks {len(sb)})')
hs = sorted((c['hands'] for c in P.values()), reverse=True)
print('\nHands per player id: max', hs[:5], 'median', statistics.median(hs), '>=50:', sum(h >= 50 for h in hs), '>=200:', sum(h >= 200 for h in hs))
print('players seen in >1 sampled file:', sum(len(v) > 1 for v in files_of.values()), ' at >1 stake:', sum(len(v) > 1 for v in pstake.values()))
for MIN in (50, 100):
    print(f'\nPer-player distributions, players with >={MIN} hands, by stake group:')
    for name, lo, hi in (('25NL-50NL', 0, 0.5), ('100-200NL', 1, 2), ('400-1000NL', 4, 10), ('all', 0, 10)):
        rows = []
        for k, c in P.items():
            st = float(pstake[k].most_common(1)[0][0])
            if c['hands'] >= MIN and lo <= st <= hi:
                v = c['vpip'] / c['hands']; r = c['pfr'] / c['hands']; l = c['limp'] / c['hands']
                pa = c['post_agg']; pc = c['post_call']; pfold = c['post_fold']
                af = pa / pc if pc else float('inf')
                callshare = pc / (pc + pfold) if pc + pfold else float('nan')   # when facing bet and not raising: call vs fold
                rows.append((v, r, l, af, callshare, c['hands']))
        if not rows: continue
        N = len(rows); vs = sorted(x[0] for x in rows)
        qs = [vs[int(p * (N - 1))] for p in (0.1, 0.25, 0.5, 0.75, 0.9)]
        print(f'  {name:11s} n={N:4d} VPIP p10/25/50/75/90=' + '/'.join(f'{100*x:.0f}' for x in qs) +
              f' | VPIP>40%: {100*sum(x[0]>0.4 for x in rows)/N:.0f}%  VPIP>60%: {100*sum(x[0]>0.6 for x in rows)/N:.0f}%' +
              f' | limp>15% of hands: {100*sum(x[2]>0.15 for x in rows)/N:.0f}% | passive fish (VPIP>40,PFR<10): {100*sum(x[0]>0.4 and x[1]<0.10 for x in rows)/N:.0f}%' +
              f' | station (VPIP>40, postflop AF<1): {100*sum(x[0]>0.4 and x[3]<1 for x in rows)/N:.0f}% | nit (VPIP<15): {100*sum(x[0]<0.15 for x in rows)/N:.0f}% | TAG (VPIP 15-28, PFR>=0.6*VPIP): {100*sum(0.15<=x[0]<=0.28 and x[1]>=0.6*x[0] for x in rows)/N:.0f}%')
        hw = sum(x[5] for x in rows); 
        print(f'              share of those players'' hands played by VPIP>40 players: {100*sum(x[5] for x in rows if x[0]>0.4)/hw:.0f}%')
