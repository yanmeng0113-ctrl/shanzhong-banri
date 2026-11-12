# 抠底后的 Agnes 道具 / 鱼 / NPC 图 → 按组件切开、盒式缩小、二值 alpha、外描边（与主角同色 #2b1d16）
import json,os,numpy as np
from PIL import Image
from scipy import ndimage
OUT='spr';os.makedirs(OUT,exist_ok=True)
def comps(path,minarea=300):
  a=np.array(Image.open(path));m=a[...,3]>0
  lab,n=ndimage.label(m,structure=np.ones((3,3)));res=[]
  for i,s in enumerate(ndimage.find_objects(lab)):
    area=int((lab[s]==i+1).sum())
    if area>minarea:
      sub=a[s].copy();sub[lab[s]!=i+1]=0;res.append(((s[0].start+s[0].stop)/2,(s[1].start+s[1].stop)/2,sub))
  return res
def cellof(c,rows,cols,H=1024,W=1024):return int(c[0]//(H/rows)),int(c[1]//(W/cols))
def shrink(sub,scale):
  h,w=sub.shape[:2];nw,nh=max(1,round(w*scale)),max(1,round(h*scale))
  f=sub.astype(np.float32);pm=f.copy();pm[...,:3]*=f[...,3:4]/255
  im=np.array(Image.fromarray(pm.clip(0,255).astype(np.uint8)).resize((nw,nh),Image.BOX)).astype(np.float32)
  al=im[...,3];rgb=np.where(al[...,None]>0,im[...,:3]*255/np.maximum(al[...,None],1),0)
  o=np.zeros((nh,nw,4),np.uint8);o[...,:3]=rgb.clip(0,255);o[...,3]=np.where(al>=110,255,0)
  return o
def outline(o,col=(0x2b,0x1d,0x16)):
  h,w=o.shape[:2];p=np.zeros((h+2,w+2,4),np.uint8);p[1:-1,1:-1]=o;m=p[...,3]>0
  n=np.zeros_like(m)
  for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):n|=np.roll(np.roll(m,dy,0),dx,1)
  edge=n&~m;p[edge]=(*col,255);return p
def save(name,o):Image.fromarray(o).save(f'{OUT}/{name}.png');return o.shape[1],o.shape[0]
meta={}
# 道具 3x3
names={(0,0):('bell','h',70),(0,1):('ram','w',78),(0,2):('muyu','w',44),(1,0):('mallet','h',30),(1,1):('broom','h',46),(1,2):('ginkgo','w',15),(2,0):('maple','w',15),(2,1):('brush','h',32),(2,2):('ink','w',22)}
for cy,cx,sub in comps('gen/props_key.png'):
  nm,ax,v=names[cellof((cy,cx),3,3)];s=v/(sub.shape[0] if ax=='h' else sub.shape[1])
  meta[nm]=save(nm,outline(shrink(sub,s)))
# 鱼：同一缩放比例，最大那条宽 40
fl=sorted(comps('gen/fish_key.png'),key=lambda t:(t[0]>400,t[1]))
ids=['jil','jin','ji','qing','mo'];s=40/max(t[2].shape[1] for t in fl)
for (cy,cx,sub),i in zip(fl,ids):
  o=outline(shrink(sub,s));meta['fish_'+i]=save('fish_'+i,o)
  sil=o.copy();sil[...,:3]=np.where(sil[...,3:4]>0,(38,44,40),0);save('fish_'+i+'_sil',sil)
# NPC
nl=comps('gen/npc_key.png')
nn={(0,0):('monk','h',41),(0,1):('cat_sit','h',22),(1,0):('master','h',44),(1,1):('cat_lie','h',None)}
cat_scale=None
for cy,cx,sub in sorted(nl,key=lambda t:cellof((t[0],t[1]),2,2)):
  nm,ax,v=nn[cellof((cy,cx),2,2)]
  if nm=='cat_sit':cat_scale=22/sub.shape[0]
  s=cat_scale if nm=='cat_lie' else v/sub.shape[0]
  meta[nm]=save(nm,outline(shrink(sub,s)))
json.dump(meta,open(OUT+'/sizes.json','w'),indent=0);print(meta)
