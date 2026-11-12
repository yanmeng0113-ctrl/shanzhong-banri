#!/bin/bash
cd /workspace/healing-temple/v2/test;rm -f m5-local.status
SHORT=1 PREFIX=v2m5-local- timeout 400 node run_m4.js > m5-local.json 2>m5-local.err; echo m4 $? >> m5-local.status
PREFIX=v2m5-local-regress-m1- QUICK=1 timeout 300 node run.js > m5-local-regress-m1.json 2>&1; echo m1 $? >> m5-local.status
PREFIX=v2m5-local-regress-m2- timeout 300 node run_m2.js > m5-local-regress-m2.json 2>&1; echo m2 $? >> m5-local.status
PREFIX=v2m5-local-regress-m3- QUICKSIT=1 timeout 300 node run_m3.js > m5-local-regress-m3.json 2>&1; echo m3 $? >> m5-local.status
echo done >> m5-local.status
