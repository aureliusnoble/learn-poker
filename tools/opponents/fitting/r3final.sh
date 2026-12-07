#!/bin/bash
# round 3 measurements. usage: r3final.sh
R="$(cd "$(dirname "$0")/.." && pwd)"; cd "$R"
scripts/r2sims.sh 3
python3 -I scripts/fidelity.py fit/players.pkl sim/D3 > results/fidelity_data_mix_r3.txt
python3 -I scripts/sdpost.py fit/pass2.pkl sim/ALL3_pass2.pkl > results/showdown_postflop_r3.txt
python3 -I scripts/fit4.py 'sim/D3/*.jsonl.gz' fit/players.pkl fit/pool.pkl sim/D3/pass4.pkl sim > /dev/null
python3 -I scripts/sizes2.py fit/pass4.pkl sim/D3/pass4.pkl > results/sizes_r3.txt
python3 -I scripts/nuts.py "sim/R3_LP/*.jsonl.gz" LP > results/nuts_LP_r3.txt
(cd opp; for t in home tough competent; do node heroes.mjs 600 1 $t > ../results/heroes_${t}_r3.txt & done; node distinct.mjs 250 3 data/alloc.json home > ../results/distinct_r3.txt; wait)
out="$R/results/tourney_r3.jsonl"; : > "$out"
cfgs=("800 LP,LP,TP,MID,TAG,LA 11")
for X in LA TP MID TAG NIT; do cfgs+=("500 LP,LP,LP,$X,$X,$X 21"); done
for Rg in LP LA TP MID TAG NIT; do for T in shover raiser caller; do cfgs+=("200 $Rg,$Rg,$Rg,$Rg,$Rg,$T 31"); done; done
for T in shover raiser caller; do cfgs+=("200 COMP,COMP,COMP,COMP,COMP,$T 32"); done
cfgs+=("800 COMP,home,home,home,home,home 41" "800 home+bluffer,home,home,home,home,home 42" "500 COMP,COMP,COMP,TAG+plain,TAG+plain,TAG+plain 45")
for X in LP+loose=0.9 LP+sticky=1 LA+aggr=0.9 LP+chase=0.9 home+bluffer TP+sticky=-1 MID+aggr=0.9+bluffer LP+loose=0.9+sticky=1+chase=0.9 LA+bluffer NIT+sticky=-1; do cfgs+=("300 COMP,COMP,COMP,$X,$X,$X 51"); done
printf '%s\n' "${cfgs[@]}" | xargs -P 4 -L 1 bash -c 'cd "'"$R"'/opp" && node run.mjs tourney --n $0 --seats $1 --seed $2 >> "'"$out"'" 2>&1'
python3 -I scripts/tfmt.py results/tourney_r3.jsonl > results/tourney_r3.txt
(cd opp; node variety.mjs > ../results/variety_r3.txt; node samples.mjs 11 10 callers > ../results/sample_hands_r3.txt; node samples.mjs 11 10 callers > ../sim/samp_b.txt)
cmp results/sample_hands_r3.txt sim/samp_b.txt && echo REPLAY_IDENTICAL
echo ALLDONE
