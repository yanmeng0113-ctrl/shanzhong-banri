# 道长 M4b：各帧换成同一个头（取第 4 帧"马步冲拳"那张：发髻、露脸、八字胡加短须），保证脸和胡须一致。
# 做法：按每帧发髻顶端对齐，清掉原头部，贴上统一头部；举起的手臂（第 2、3 帧）再盖回头部两侧。
import numpy as np
from PIL import Image
src=np.asarray(Image.open('v2-art/m4b/daozhang_before.png').convert('RGBA')).copy();FW=56
a=src.copy()
def fr(arr,i):return arr[:,i*FW:(i+1)*FW]
H0=fr(src,3)[8:25,17:38].copy()          # 统一头部：第 3 号帧 y8–24、x17–37
HC,HT=27,8                               # 头部模板的发髻中心 x、顶 y
def knot(f):
  ys=np.nonzero(f[...,3].any(1))[0];t=ys.min()
  xs=np.nonzero(f[t,:,3])[0]
  # 第 2 帧顶行同时有两只手，只取靠中间的那段
  segs=np.split(xs,np.where(np.diff(xs)>1)[0]+1);seg=min(segs,key=lambda s:abs(s.mean()-27.5))
  return t,int(round(seg.mean()))
ARM={1:lambda y,x:(x<23 or x>33) and y<=24, 2:lambda y,x:x>=33 and y<=24}
for k in range(5):
  f=fr(a,k);o=fr(src,k);t,c=knot(o)
  if k==3:continue
  # 顶行若是手（第 2 帧顶行在 y8 有头发和手），以头发段为准
  dx,dy=c-HC,t-HT
  for y in range(t,t+16):
    for x in range(c-10,c+10):
      if 0<=x<FW and not (k in ARM and ARM[k](y,x)):f[y,x]=0
  hh,hw=H0.shape[:2]
  for yy in range(hh):
    for xx in range(hw):
      p=H0[yy,xx]
      if p[3]==0:continue
      y,x=yy+8+dy,xx+17+dx
      if 0<=y<56 and 0<=x<FW:f[y,x]=p
  if k in ARM:
    for y in range(0,26):
      for x in range(FW):
        if ARM[k](y,x) and o[y,x,3]>0:f[y,x]=o[y,x]
  print('frame',k,'knot',t,c)
Image.fromarray(a).save('v2/assets/spr/daozhang.png')
# 地图上的站立 NPC 图 = 第 0 帧裁剪（与原 daozhang_npc 同尺寸 19×46、同裁剪框）
f0=fr(a,0);ys,xs=np.nonzero(f0[...,3]);print('f0 bbox',xs.min(),ys.min(),xs.max(),ys.max())
