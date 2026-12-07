"""Convert .phhs (TOML, HandHQ shape) text into compact JSON lines. Pure text parsing; nothing is executed."""
import json, re, math
KEYS = ('blinds_or_straddles', 'starting_stacks', 'actions', 'time', 'day', 'month', 'players', 'winnings', 'table', 'antes', 'hand')
def parse_text(txt, site, stake, maxn=6):
    out = []
    for blk in re.split(r'^\[\d+\]\s*$', txt, flags=re.M)[1:]:
        d = {}
        for line in blk.split('\n'):
            k, sep, v = line.partition(' = ')
            if sep and k in KEYS: d[k] = v
        try:
            pl = json.loads(d['players'].replace("'", '"'))
            n = len(pl)
            if n > maxn or n < 2: continue
            st = [1e9 if x.strip() == 'inf' else float(x) for x in d['starting_stacks'].strip('[]').split(',')]
            bl = json.loads(d['blinds_or_straddles']); acts = json.loads(d['actions'].replace("'", '"'))
            w = json.loads(d['winnings']) if 'winnings' in d else 0
            an = json.loads(d.get('antes', '[]'))
            hh, mm, ss = d.get('time', '0:0:0').split(':')
            t = int(d.get('day', 0)) * 86400 + int(hh) * 3600 + int(mm) * 60 + int(float(ss))
            a2 = [a for a in acts if not a.startswith('d dh') or '?' not in a]
            out.append({'s': site, 'bb': stake, 't': t, 'tb': d.get('table', '').strip("'"), 'p': [x[:10] for x in pl],
                        'st': st, 'bl': bl, 'a': a2, 'w': w, 'an': an if any(an) else 0})
        except Exception as e:
            out.append(None)
    return out
