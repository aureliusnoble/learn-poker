"""Convert a directory of .phhs files (e.g. simulator output) to compact shards. usage: python3 -I conv.py dir outprefix [site]"""
import sys, os, glob, gzip, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from phhs2c import parse_text
d, outp = sys.argv[1], sys.argv[2]; site = sys.argv[3] if len(sys.argv) > 3 else 'SIM'
files = sorted(glob.glob(os.path.join(d, '*.phhs'))); n = bad = 0; out = None
for k, f in enumerate(files):
    if k % 100 == 0:
        if out: out.close()
        out = gzip.open(f'{outp}_{k // 100:03d}.jsonl.gz', 'wt', compresslevel=4)
    for h in parse_text(open(f).read(), site, None):
        if h is None: bad += 1; continue
        h['bb'] = str(max(h['bl'])); out.write(json.dumps(h, separators=(',', ':')) + '\n'); n += 1
if out: out.close()
print('converted', n, 'bad', bad)
