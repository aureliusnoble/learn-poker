#!/bin/bash
# usage: simpipe.sh name hands_total "extra args for run.mjs cash"   -> sim/name/{raw,*.jsonl.gz,players.pkl,pass2.pkl}
R="$(cd "$(dirname "$0")/.." && pwd)"; name=$1; hands=$2; extra=$3; per=$((hands/4))
mkdir -p "$R/sim/$name"
for k in 1 2 3 4; do (cd "$R/opp" && node run.mjs cash --hands $per --seed $((k*1000+${SEED:-7})) --out "$R/sim/$name/raw$k" $extra > "$R/sim/$name/run$k.log" 2>&1) & done; wait
cat "$R/sim/$name"/run*.log | tail -4
for k in 1 2 3 4; do python3 -I "$R/scripts/conv.py" "$R/sim/$name/raw$k" "$R/sim/$name/s$k" SIM$k > /dev/null; done
python3 -I "$R/scripts/simstats.py" "$R/sim/$name"
