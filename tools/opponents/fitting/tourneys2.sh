#!/bin/bash
# round 2 tournament batches -> results/tourney_<name>.jsonl ; usage: tourneys2.sh name
R="$(cd "$(dirname "$0")/.." && pwd)"; out="$R/results/tourney_$1.jsonl"; : > "$out"
cfgs=("800 LP,LP,TP,MID,TAG,LA 11")
for X in LA TP MID TAG NIT; do cfgs+=("500 LP,LP,LP,$X,$X,$X 21"); done
for Rg in LP LA TP MID TAG NIT; do for T in shover raiser caller; do cfgs+=("200 $Rg,$Rg,$Rg,$Rg,$Rg,$T 31"); done; done
# widened characters: a sound player, a heavy bluffer and a hothead, each against the home mix; then extreme characters against plain TAG
cfgs+=("1000 TAG,home,home,home,home,home 41" "1000 home+bluffer,home,home,home,home,home 42" "1000 home+hot,home,home,home,home,home 43" "1000 TAG+plain,home,home,home,home,home 44" "500 TAG,TAG,TAG,TAG+plain,TAG+plain,TAG+plain 45")
for X in LP+loose=0.9 LP+sticky=1 LA+aggr=0.9 LP+chase=0.9 home+bluffer TP+sticky=-1 MID+aggr=0.9+bluffer LP+loose=0.9+sticky=1+chase=0.9 LA+bluffer NIT+sticky=-1; do cfgs+=("300 TAG,TAG,TAG,$X,$X,$X 51"); done
printf '%s\n' "${cfgs[@]}" | xargs -P 4 -L 1 bash -c 'cd "'"$R"'/opp" && node run.mjs tourney --n $0 --seats $1 --seed $2 >> "'"$out"'" 2>&1'
