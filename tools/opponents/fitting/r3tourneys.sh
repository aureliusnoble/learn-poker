#!/bin/bash
R="$(cd "$(dirname "$0")/.." && pwd)"; cd "$R"
out="$R/results/tourney_r3b.jsonl"; : > "$out"
cfgs=("800 LP,LP,TP,MID,TAG,LA 11")
for X in LA TP MID TAG NIT; do cfgs+=("500 LP,LP,LP,$X,$X,$X 21"); done
for Rg in LP LA TP MID TAG NIT; do for T in shover raiser caller; do cfgs+=("200 $Rg,$Rg,$Rg,$Rg,$Rg,$T 31"); done; done
for T in shover raiser caller; do cfgs+=("200 COMP,COMP,COMP,COMP,COMP,$T 32"); done
cfgs+=("800 COMP,home,home,home,home,home 41" "800 home+bluffer,home,home,home,home,home 42" "500 COMP,COMP,COMP,TAG+plain,TAG+plain,TAG+plain 45")
for X in LP+loose=0.9 LP+sticky=1 LA+aggr=0.9 LP+chase=0.9 home+bluffer TP+sticky=-1 MID+aggr=0.9+bluffer LP+loose=0.9+sticky=1+chase=0.9 LA+bluffer NIT+sticky=-1; do cfgs+=("300 COMP,COMP,COMP,$X,$X,$X 51"); done
printf '%s\n' "${cfgs[@]}" | xargs -P ${NP:-2} -L 1 bash -c 'cd "'"$R"'/opp" && node run.mjs tourney --n $0 --seats $1 --seed $2 >> "'"$out"'" 2>&1'
python3 -I scripts/tfmt.py results/tourney_r3b.jsonl > results/tourney_r3b.txt
