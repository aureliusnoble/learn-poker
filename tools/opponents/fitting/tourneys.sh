#!/bin/bash
# tournament batches -> results/tourney_<name>.jsonl ; usage: tourneys.sh name
R="$(cd "$(dirname "$0")/.." && pwd)"; out="$R/results/tourney_$1.jsonl"; : > "$out"
run() { (cd "$R/opp" && node run.mjs tourney --n $1 --seats $2 --seed $3 >> "$out" 2>&1); }
cfgs=("800 LP,LP,TP,MID,TAG,LA 11")
for X in LA TP MID TAG NIT; do cfgs+=("500 LP,LP,LP,$X,$X,$X 21"); done
for Rg in LP LA TP MID TAG NIT; do for T in shover raiser caller; do cfgs+=("300 $Rg,$Rg,$Rg,$Rg,$Rg,$T 31"); done; done
printf '%s\n' "${cfgs[@]}" | xargs -P 4 -L 1 bash -c 'cd "'"$R"'/opp" && node run.mjs tourney --n $0 --seats $1 --seed $2 >> "'"$out"'" 2>&1'
