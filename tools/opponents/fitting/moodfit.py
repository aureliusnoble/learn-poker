"""Before/after shifts around events. usage: python3 -I moodfit.py pass2.pkl [more.pkl ...]"""
import sys, pickle, math, collections
def logit(p): p = min(0.999, max(0.001, p)); return math.log(p / (1 - p))
def rates(a):
    h, vp, pfr, pa, pc, pfo, px = a
    return dict(vpip=vp / h, pfr=pfr / h, agg=pa / max(1, pa + pc + pfo + px), foldvbet=pfo / max(1, pfo + pc), n=h)
def analyse(res, label):
    MO, MP = res['MO'], res['MP']; out = {}
    print(f'== {label}: windows of 10 hands before / after the event, same player, same table')
    for ev in ['loss', 'win', 'dead', 'ctrl']:
        tot = [0] * 14
        for rg in ['LP', 'LA', 'TP', 'MID', 'TAG', 'NIT', 'ALL']:
            if rg == 'ALL': a = tot
            else:
                a = MO.get((ev, rg))
                if not a: continue
                tot = [x + y for x, y in zip(tot, a)]
            pre, post = rates(a[:7]), rates(a[7:])
            d = {k: logit(post[k]) - logit(pre[k]) for k in ('vpip', 'pfr', 'agg', 'foldvbet')}
            se = math.sqrt(2 / max(1.0, pre['n'] * pre['vpip'] * (1 - pre['vpip'])))
            print(f"{ev:5s} {rg:4s} events={a[0] // 10:7d} vpip {100*pre['vpip']:.1f}->{100*post['vpip']:.1f} (dlogit {d['vpip']:+.3f} se {se:.3f})  pfr {100*pre['pfr']:.1f}->{100*post['pfr']:.1f} ({d['pfr']:+.3f})  agg {100*pre['agg']:.1f}->{100*post['agg']:.1f} ({d['agg']:+.3f})  fold-v-bet {100*pre['foldvbet']:.1f}->{100*post['foldvbet']:.1f} ({d['foldvbet']:+.3f})")
            out[(ev, rg)] = d
        # between-player spread of the vpip shift: players with >= 4 events
        xs = [(m[0], m[1] / m[0], (m[2] / m[0] - (m[1] / m[0]) ** 2)) for (e, pid), m in MP.items() if e == ev and m[0] >= 4]
        if len(xs) > 30:
            means = [x[1] for x in xs]; mu = sum(means) / len(means)
            var_obs = sum((x - mu) ** 2 for x in means) / (len(means) - 1)
            var_noise = sum(x[2] * x[0] / (x[0] - 1) / x[0] for x in xs) / len(xs)
            print(f"      players with >=4 '{ev}' events: {len(xs)}; mean shift {100*mu:+.2f} pts; SD of player means {100*math.sqrt(var_obs):.2f} pts; expected from noise alone {100*math.sqrt(max(0,var_noise)):.2f} pts; excess SD {100*math.sqrt(max(0, var_obs - var_noise)):.2f} pts")
    M = res['MISC']
    for rg in ['LP', 'LA', 'TP', 'MID', 'TAG', 'NIT']:
        if M.get(('disp_n', rg)): print(f"consistency {rg}: block pairs {M[('disp_n', rg)]}; variance ratio (1 = as steady as coin flips) hands played {M[('disp_obs', rg)] / M[('disp_exp', rg)]:.3f}, raised {M[('dispr_obs', rg)] / M[('dispr_exp', rg)]:.3f}")
    return out
if __name__ == '__main__':
    for f in sys.argv[1:]: analyse(pickle.load(open(f, 'rb')), f)
