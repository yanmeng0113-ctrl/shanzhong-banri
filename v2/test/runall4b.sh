#!/bin/bash
cd /workspace/healing-temple/v2/test
B=${1:-http://localhost:18940/};T=${2:-local}
(PREFIX=v2m4b-$3 node run_m4.js $B > m4b-$T.json 2>m4b-$T.err; echo m4 $? >> m4b-$T.status)
(PREFIX=v2m4b-${3}regress-m1- QUICK=1 node run.js $B > m4b-$T-regress-m1.json 2>&1; echo m1 $? >> m4b-$T.status) &
(PREFIX=v2m4b-${3}regress-m2- node run_m2.js $B > m4b-$T-regress-m2.json 2>&1; echo m2 $? >> m4b-$T.status) &
(PREFIX=v2m4b-${3}regress-m3- node run_m3.js $B > m4b-$T-regress-m3.json 2>&1; echo m3 $? >> m4b-$T.status) &
wait;echo done >> m4b-$T.status
