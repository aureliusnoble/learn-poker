"""Detector: can a classifier tell real from simulated player-hands of the same region?
usage: python3 -I detect.py real_feats.pkl sim_feats.pkl"""
import sys, os, pickle
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../pylib'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import cross_val_predict, StratifiedKFold
from sklearn.metrics import roc_auc_score, accuracy_score
from sklearn.inspection import permutation_importance
import detfeat
N = detfeat.NAMES
real = pickle.load(open(sys.argv[1], 'rb')); sim = pickle.load(open(sys.argv[2], 'rb'))
SETS = {'all features': [i for i in range(len(N)) if N[i] != 'bet_cents_mod5'],
        'without stack and size features': [i for i, n in enumerate(N) if n not in ('bet_cents_mod5', 'stack_bb', 'pf_raise_size_bb', 'pf_raise_is_round', 'f_bet_frac_pot', 't_bet_frac_pot', 'r_bet_frac_pot', 'pot_bb', 'net_bb', 'total_put_in_bb', 'went_allin')]}
for rg in ['LP', 'LA', 'TP', 'MID', 'TAG', 'NIT']:
    if rg not in real or rg not in sim: continue
    m = min(len(real[rg]), len(sim[rg]), 40000)
    X = np.array(real[rg][:m] + sim[rg][:m]); y = np.array([1] * m + [0] * m)
    cv = StratifiedKFold(5, shuffle=True, random_state=0)
    print(f'\n{rg}: {m} real + {m} simulated player-hands')
    for name, cols in SETS.items():
        Xs = X[:, cols]
        p = cross_val_predict(HistGradientBoostingClassifier(max_iter=150, random_state=0), Xs, y, cv=cv, method='predict_proba')[:, 1]
        pl = cross_val_predict(make_pipeline(StandardScaler(), LogisticRegression(max_iter=300)), Xs, y, cv=cv, method='predict_proba')[:, 1]
        print(f'  {name}: boosted trees accuracy {accuracy_score(y, p > 0.5):.3f} (AUC {roc_auc_score(y, p):.3f}); logistic regression accuracy {accuracy_score(y, pl > 0.5):.3f}')
        played = X[:, N.index('pf_first_action')] != 0
        print(f'     same model, only hands the player did not fold first action: accuracy {accuracy_score(y[played], p[played] > 0.5):.3f} ({played.sum()} hands)')
        idx = np.random.RandomState(0).permutation(len(y)); tr, te = idx[: len(y) * 3 // 4], idx[len(y) * 3 // 4:]
        clf = HistGradientBoostingClassifier(max_iter=150, random_state=0).fit(Xs[tr], y[tr])
        imp = permutation_importance(clf, Xs[te][:8000], y[te][:8000], n_repeats=3, random_state=0)
        top = sorted(zip(imp.importances_mean, [N[c] for c in cols]), reverse=True)[:6]
        print('     gives it away most (drop in accuracy when shuffled): ' + ', '.join(f'{n} {v:.3f}' for v, n in top))
