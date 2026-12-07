#!/bin/bash
# round 2 simulations: data-mix D2 (160k) and six focus sims R2_<region> (52k each, all cards recorded)
R="$(cd "$(dirname "$0")/.." && pwd)"; tag=${1:-2}
"$R/scripts/simpipe.sh" D$tag 160000 "" > "$R/sim/D$tag.log" 2>&1
for rg in LP LA TP MID TAG NIT; do "$R/scripts/simpipe.sh" R${tag}_$rg 52000 "--focus $rg --reveal 1"; done > "$R/sim/regions$tag.log" 2>&1
python3 -I "$R/scripts/merge2.py" "$R/sim/ALL${tag}_pass2.pkl" "$R"/sim/R${tag}_*/pass2.pkl
