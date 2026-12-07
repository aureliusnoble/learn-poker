# Round 4: fit each visible habit on the profile features (descstats.mjs output), weighted by its count.
# python3 -I descfit.py train.jsonl... > desc.json
import sys, json, math
import numpy as np
rows = [json.loads(l) for f in sys.argv[1:] for l in open(f)]
X = np.array([r['f'] for r in rows], float)
def lg(p): p = min(0.98, max(0.02, p)); return math.log(p / (1 - p))
T = {   # habit: (numerator, denominator, link)
  'enters': (lambda s: s['vpip'], lambda s: s['hands'], 'logit'),
  'raiseShare': (lambda s: s['pfr'], lambda s: s['vpip'], 'logit'),
  'agg': (lambda s: s['pAgg'], lambda s: s['pAgg'] + s['pCall'], 'logit'),
  'fold': (lambda s: s['folds'], lambda s: s['facing'], 'logit'),
  'chase': (lambda s: s['drawCont'], lambda s: s['drawFacing'], 'logit'),
  'air': (lambda s: s['rvAir'], lambda s: s['rvBets'], 'logit'),
  'size': (lambda s: s['betFrac'], lambda s: s['bets'], 'identity'),
}
out = {'coef': {}, 'link': {}, 'r2': {}}
for k, (num, den, link) in T.items():
  y, w = [], []
  for r in rows:
    d = den(r['s']); n = num(r['s'])
    if d <= 0: y.append(0.0); w.append(0.0); continue
    p = n / d; y.append(lg((n + 0.5) / (d + 1)) if link == 'logit' else p); w.append(d)
  y, w = np.array(y), np.array(w); W = np.sqrt(w)
  lam = 2.0 * np.eye(X.shape[1]); lam[0, 0] = 0
  A = (X * W[:, None]); b = y * W
  beta = np.linalg.solve(A.T @ A + lam * w.mean(), A.T @ b)
  pred = X @ beta; m = np.average(y, weights=w)
  r2 = 1 - np.average((y - pred) ** 2, weights=w) / np.average((y - m) ** 2, weights=w)
  out['coef'][k] = [round(float(c), 4) for c in beta]; out['link'][k] = link; out['r2'][k] = round(float(r2), 3)
print(json.dumps(out))
