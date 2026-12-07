#!/bin/bash
# tuning view: ONLY the designated fit lines (LP and TAG; preflop lines and flop lines)
R="$(cd "$(dirname "$0")/.." && pwd)"
python3 -I "$R/scripts/sdpre.py" "$R/fit/pass2.pkl" "$R/sim/$1/pass2.pkl" | grep -E "^(LP|TAG) (Uc|Ur|Lc|Rc|Rr)"
python3 -I "$R/scripts/sdpost.py" "$R/fit/pass2.pkl" "$R/sim/$1/pass2.pkl" 8000 LP,TAG | grep -A1 -E "^(LP|TAG) +F " | grep -v "^--"
