#!/bin/bash
cd /workspace/healing-temple/v2/test
B=${1:-http://localhost:18940/};T=${2:-local}
SHORT=1 PREFIX=v2m4c-$3 node run_m4.js $B > m4c-$T.json 2>m4c-$T.err; echo m4 $? >> m4c-$T.status
(PREFIX=v2m4c-${3}regress-m1- QUICK=1 node run.js $B > m4c-$T-regress-m1.json 2>&1; echo m1 $? >> m4c-$T.status) &
(PREFIX=v2m4c-${3}regress-m2- node run_m2.js $B > m4c-$T-regress-m2.json 2>&1; echo m2 $? >> m4c-$T.status) &
wait
PREFIX=v2m4c-${3}regress-m3- node run_m3.js $B > m4c-$T-regress-m3.json 2>&1; echo m3 $? >> m4c-$T.status
echo done >> m4c-$T.status
