#!/bin/bash
# all round 2 measurements after calibration. usage: r2final.sh
R="$(cd "$(dirname "$0")/.." && pwd)"; cd "$R"
scripts/r2sims.sh 2
python3 -I scripts/fidelity.py fit/players.pkl sim/D2 > results/fidelity_data_mix_r2.txt
python3 -I scripts/fidelity.py fit/players.pkl sim/R2_LP sim/R2_LA sim/R2_TP sim/R2_MID sim/R2_TAG sim/R2_NIT > results/fidelity_focus_r2.txt
python3 -I scripts/sdpost.py fit/pass2.pkl sim/ALL2_pass2.pkl > results/showdown_postflop_r2.txt
python3 -I scripts/sdpre.py fit/pass2.pkl sim/ALL2_pass2.pkl > results/showdown_preflop_r2.txt
python3 -I scripts/fit4.py 'sim/D2/*.jsonl.gz' fit/players.pkl fit/pool.pkl sim/D2/pass4.pkl sim > /dev/null
python3 -I scripts/sizes2.py fit/pass4.pkl sim/D2/pass4.pkl > results/sizes_r2.txt
python3 -I scripts/holding.py 'sim/R2_LP/*.jsonl.gz' LP > results/holding_LP_r2.txt
for rg in LP TAG; do python3 -I scripts/nuts.py "sim/R_$rg/*.jsonl.gz" $rg > results/nuts_${rg}_r1.txt & python3 -I scripts/nuts.py "sim/R2_$rg/*.jsonl.gz" $rg > results/nuts_${rg}_r2.txt & done; wait
python3 -I scripts/detfeat.py 'sim/R2_*/s*.jsonl.gz' sim results/det_sim_r2.pkl 46000 fit/players.pkl > results/det_sim_r2.log 2>&1
PYTHONPATH= python3 -I scripts/detect.py results/det_real.pkl results/det_sim_r2.pkl > results/detector_r2.txt 2>&1
scripts/tourneys2.sh r2; python3 -I scripts/tfmt.py results/tourney_r2.jsonl > results/tourney_r2.txt
(cd opp && node distinct.mjs 250 3 data/alloc.narrow.json home > ../results/distinct_narrow.txt & node distinct.mjs 250 3 data/alloc.json home > ../results/distinct_wide.txt & node variety.mjs > ../results/variety_r2.txt; node samples.mjs 11 10 callers > ../results/sample_hands_r2.txt; node samples.mjs 11 10 callers > ../sim/samp_b.txt; wait)
cmp results/sample_hands_r2.txt sim/samp_b.txt && echo REPLAY_IDENTICAL
(cd opp && node heroes.mjs 300 1 home > ../results/heroes_home.txt & node heroes.mjs 300 1 tough > ../results/heroes_tough.txt; wait)
echo ALLDONE
