#!/bin/bash
# remaining round 2 runs (the first pipeline hit the session's background time limit after the one-trick tournaments)
R="$(cd "$(dirname "$0")/.." && pwd)"; cd "$R"; out="$R/results/tourney_r2.jsonl"
cfgs=("800 TAG,home,home,home,home,home 41" "800 home+bluffer,home,home,home,home,home 42" "800 home+hot,home,home,home,home,home 43" "800 TAG+plain,home,home,home,home,home 44" "500 TAG,TAG,TAG,TAG+plain,TAG+plain,TAG+plain 45")
for X in LP+loose=0.9 LP+sticky=1 LA+aggr=0.9 LP+chase=0.9 home+bluffer TP+sticky=-1 MID+aggr=0.9+bluffer LP+loose=0.9+sticky=1+chase=0.9 LA+bluffer NIT+sticky=-1; do cfgs+=("300 TAG,TAG,TAG,$X,$X,$X 51"); done
printf '%s\n' "${cfgs[@]}" | xargs -P 4 -L 1 bash -c 'cd "'"$R"'/opp" && node run.mjs tourney --n $0 --seats $1 --seed $2 >> "'"$out"'" 2>&1'
python3 -I scripts/tfmt.py results/tourney_r2.jsonl > results/tourney_r2.txt
(cd opp; node heroes.mjs 300 1 home > ../results/heroes_home.txt & node heroes.mjs 300 1 tough > ../results/heroes_tough.txt & node distinct.mjs 250 3 data/alloc.narrow.json home > ../results/distinct_narrow.txt & node distinct.mjs 250 3 data/alloc.json home > ../results/distinct_wide.txt; wait)
(cd opp && node variety.mjs > ../results/variety_r2.txt; node samples.mjs 11 10 callers > ../results/sample_hands_r2.txt; node samples.mjs 11 10 callers > ../sim/samp_b.txt)
cmp results/sample_hands_r2.txt sim/samp_b.txt && echo REPLAY_IDENTICAL
echo ALLDONE
