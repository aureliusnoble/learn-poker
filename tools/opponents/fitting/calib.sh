#!/bin/bash
# one calibration round: calib.sh tag hands_per_run [env assignments]  -> opp/data/calib.json
R="$(cd "$(dirname "$0")/.." && pwd)"; tag=$1; per=$2; shift 2; mkdir -p "$R/sim/cal"
k=0; for pr in data home data home; do k=$((k+1)); (cd "$R/opp" && env "$@" COLLECT="$R/sim/cal/$tag" node run.mjs cash --hands $per --seed $((k*100+3)) --out "$R/sim/cal/raw_$tag$k" --preset $pr > "$R/sim/cal/$tag$k.log" 2>&1) & done; wait
python3 -I "$R/scripts/mkcalib.py" "$R/opp/data/calib.json" "$R/sim/cal/$tag".*.json
for k in 1 2 3 4; do rm -r "$R/sim/cal/raw_$tag$k"; done; rm "$R/sim/cal/$tag".*.json
