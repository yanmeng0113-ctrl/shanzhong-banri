# 道长动作帧修补：补胡子（从站立帧拷贝）、去掉第 2 帧误画的挎包带
import numpy as np
from PIL import Image
a=np.asarray(Image.open('spr/daozhang.png').convert('RGBA')).copy();FW=56
def fr(i):return a[:,i*FW:(i+1)*FW]
def headinfo(f):
  hair=(f[...,3]>0)&(f[...,:3].astype(int).sum(-1)<200)
  # 头顶：最上面一行深色像素；头中心：最上 14 行深色像素的列中位
  ys,xs=np.nonzero(hair);top=ys.min();sel=ys<top+14;return top,int(np.median(xs[sel]))
f0=fr(0);t0,c0=headinfo(f0)
lum=f0[...,:3].astype(int).sum(-1)
skin=lambda f:(f[...,0].astype(int)>200)&(f[...,1].astype(int)>150)&(f[...,3]>0)
for k in (1,2,4):
  f=fr(k);t,c=headinfo(f)
  for y in range(t0+11,t0+20):
    for x in range(c0-6,c0+7):
      if f0[y,x,3]>0 and lum[y,x]<260 and not skin(f0)[y,x]:
        yy,xx=y-t0+t,x-c0+c
        if 0<=yy<56 and 0<=xx<FW and skin(f)[yy,xx]:f[yy,xx]=f0[y,x]
# 第 2 帧（index1）挎包带/包：棕色像素 → 最近的袍色
f=fr(1);pal0=np.unique(f0[f0[...,3]>0][:,:3],axis=0).astype(int)
px=f[...,:3].astype(int);brown=(f[...,3]>0)&(px[...,0]>px[...,2]+25)&(px[...,0]<200)&(px[...,1]<150)
t,c=headinfo(f);brown[:t+18]=False
blue=pal0[(pal0[:,2]>pal0[:,0]+10)];
for y,x in zip(*np.nonzero(brown)):
  l=px[y,x].sum();b=blue[np.abs(blue.sum(1)-l*1.1).argmin()];f[y,x,:3]=b
Image.fromarray(a).save('spr/daozhang.png');print('ok',brown.sum())
