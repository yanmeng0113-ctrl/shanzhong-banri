#!/bin/bash
cd /workspace/healing-temple/v2/test;B=https://yunqi-shanzhong-v2.vercel.app/
SHORT=1 PREFIX=v2m4c-live- node run_m4.js $B > m4c-live.json 2>m4c-live.err; echo m4 $? >> m4c-live.status
PREFIX=v2m4c-live-regress-m1- QUICK=1 node run.js $B > m4c-live-regress-m1.json 2>&1; echo m1 $? >> m4c-live.status
PREFIX=v2m4c-live-regress-m2- node run_m2.js $B > m4c-live-regress-m2.json 2>&1; echo m2 $? >> m4c-live.status
PREFIX=v2m4c-live-regress-m3- node run_m3.js $B > m4c-live-regress-m3.json 2>&1; echo m3 $? >> m4c-live.status
echo done >> m4c-live.status
