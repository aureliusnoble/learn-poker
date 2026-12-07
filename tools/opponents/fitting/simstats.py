"""Per-player counters and pass-2 tables for a simulated corpus (region = id prefix). usage: python3 -I simstats.py simdir"""
import sys, os, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pstats, fit2
d = sys.argv[1]
P = pstats.run(os.path.join(d, 's*.jsonl.gz'), os.path.join(d, 'players.pkl'))
reg = {k: k.split(':')[1].split('_')[0] for k in P}
fit2.run(os.path.join(d, 's*.jsonl.gz'), reg, os.path.join(d, 'pass2.pkl'))
