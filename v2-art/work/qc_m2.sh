#!/bin/bash
# usage: qc_m2.sh sheet.png outtag
python3 - "$1" <<'PY'
import sys
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGBA');o=Image.new('RGBA',(192,192),(0,0,0,0))
for r in range(4):
  for c in range(4):o.paste(im.crop((c*48,r*48,c*48+48,r*48+48)),(c*48,r*48))
o.save('/workspace/healing-temple/v2-art/work/walk_m2_4x4.png')
PY
cd /workspace/healing-temple/v2-art/work && rm -rf qc/$2-frames qc/$2-spill
python3 /home/box/agent-data/workflows/generate2dsprite/scripts/sheet_qc.py frames --sheet walk_m2_4x4.png --rows 4 --cols 4 --cycle walk --facing right --game-pixel 1 --output-dir qc/$2-frames >/dev/null 2>&1
python3 /home/box/agent-data/workflows/generate2dsprite/scripts/sheet_qc.py spill --input walk_m2_4x4.png --rows 4 --cols 4 --output-dir qc/$2-spill >/dev/null 2>&1
python3 -c "
import json
for k in ['frames','spill']:
  d=json.load(open('qc/$2-'+k+'/sheet-qc.json'));print(k,d['status'])
  for c in d['checks']:
    if c['status']!='pass':print('  ',c['id'],c['status'],json.dumps(c.get('value'))[:200],'thr',c.get('threshold'))
"
