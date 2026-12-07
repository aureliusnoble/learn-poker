"""Fetch HandHQ files one at a time from the dataset's git history, convert to compact shards, delete raw.
usage: python3 -I fetch_hhq.py listfile worker nworkers outdir tmpdir"""
import sys, os, subprocess, gzip, json, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from phhs2c import parse_text
lst, w, nw, outdir, tmp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5]
paths = [l.rstrip('\n') for l in open(lst)][w::nw]
BASE = 'https://raw.githubusercontent.com/uoftcprg/phh-dataset/e47fbd5/'
shard = 0; nin = 0; out = None; bad = 0; fails = 0; hands = 0
for i, p in enumerate(paths):
    if i % 150 == 0:
        if out: out.close()
        out = gzip.open(os.path.join(outdir, f'w{w}_{shard:03d}.jsonl.gz'), 'wt', compresslevel=5); shard += 1
    parts = p.split('/'); site = parts[2].split('-')[0]; stake = parts[3]
    raw = os.path.join(tmp, f'w{w}.phhs')
    ok = False
    for attempt in range(3):
        r = subprocess.run(['curl', '-sS', '--fail', '--max-time', '120', '-o', raw, BASE + urllib.parse.quote(p)], capture_output=True)
        if r.returncode == 0: ok = True; break
    if not ok: fails += 1; print('FAIL', p, r.stderr[-200:], flush=True); continue
    txt = open(raw, encoding='utf-8', errors='replace').read(); os.remove(raw)
    for h in parse_text(txt, site, stake):
        if h is None: bad += 1; continue
        out.write(json.dumps(h, separators=(',', ':')) + '\n'); hands += 1
    if i % 50 == 0: print(w, i, len(paths), hands, bad, fails, flush=True)
if out: out.close()
print('DONE', w, hands, bad, fails, flush=True)
