import sys,json,itertools,subprocess
sys.path.insert(0,'/home/box/agent-data/workflows/generate2dsprite/scripts')
import numpy as np
from PIL import Image
import sheet_qc
src=sys.argv[1] if len(sys.argv)>1 else ''
exec(open('work/fix_m2.py').read().split('# —— 应用 ——')[0].replace("im=np.array(Image.open(SRC)","im=np.array(Image.open(SRC)"))
base=im.copy()
def frames_of(a):
  return [np.ascontiguousarray(a[r*48:(r+1)*48,c*48:(c+1)*48]) for r in range(4) for c in range(4)]
def ratios(a):
  return {x['frame']:x['head_ratio'] for x in sheet_qc.head_ratios(frames_of(a))['frames']}
print('base',ratios(base))
opts=[1.0]+[round(1.0+0.01*i,2) for i in range(2,14)]
cells=[(0,1),(1,1),(2,1),(3,1),(0,2)]
chosen={}
cur=base.copy()
for (c,r) in cells:
  idx=r*4+c;best=None
  for fx,fy in itertools.product(opts,opts):
    t=cur.copy()
    if (fx,fy)!=(1.0,1.0):scale_head(t[r*48:(r+1)*48,c*48:(c+1)*48],[fx,fy])
    rr=ratios(t);v=rr[idx]
    others_ok=all(0.95<=rr[i]<=1.05 for i in range(16) if i not in [rr2 for rr2 in []])
    cost=abs(v-1)+0.02*(abs(fx-1)+abs(fy-1))
    if best is None or cost<best[0]:best=(cost,fx,fy,v)
  chosen[f'{c},{r}']=[best[1],best[2]];t=cur.copy()
  if (best[1],best[2])!=(1.0,1.0):scale_head(t[r*48:(r+1)*48,c*48:(c+1)*48],[best[1],best[2]])
  cur=t;print((c,r),best)
print('final',ratios(cur));print(json.dumps(chosen))
