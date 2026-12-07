#!/bin/bash
R="$(cd "$(dirname "$0")/.." && pwd)"
for rg in LP LA TP MID TAG NIT; do "$R/scripts/simpipe.sh" R_$rg 52000 "--focus $rg --reveal 1"; done
