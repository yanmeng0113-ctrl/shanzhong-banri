#!/bin/bash
# 用法：GEN_MODEL=... bash tools/gen_all.sh  —— 规格存于 tools/gen/specs/*.txt
cd "$(dirname "$0")/.."
for f in ${SPECS:-tools/gen/specs/*.txt}; do id=$(basename $f .txt); python3 tools/gen.py $id "$(cat $f)" > tools/gen/$id.log 2>&1 & done; wait; tail -n 3 tools/gen/*.log
