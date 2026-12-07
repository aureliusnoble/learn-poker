"""format tournament jsonl: python3 -I tfmt.py results/tourney_x.jsonl"""
import sys, json
rows = [json.loads(l) for l in open(sys.argv[1]) if l.startswith('{')]
for r in sorted(rows, key=lambda r: ','.join(r['seats'])):
    print(','.join(r['seats']), r['tournaments'], round(r['handsPerTourney']), ' | '.join('%s roi %+d%% (se %d) win %s%% place %s' % (x['type'], round(x['roiPct']), round(x['se']), x['winPct'], x['avgPlace']) for x in sorted(r['rows'], key=lambda x: -x['roiPct'])))
