# 木鱼 M4b：口缝收窄变暗、漆色改深枣红、木纹和鳞纹减淡。全部本地像素处理，不调 Agnes。
import numpy as np
from PIL import Image
from scipy import ndimage
base=np.asarray(Image.open('v2-art/m4/muyu_noscale.png').convert('RGBA')).astype(float)
bef=np.asarray(Image.open('v2-art/m4b/muyu_before.png').convert('RGBA')).astype(float)
H,W=base.shape[:2]
# 鳞纹位置 = M4 版相对无鳞纹底图被压暗的像素
scale=(np.abs(bef[...,:3]-base[...,:3]).sum(-1)>6)&(bef[...,3]>0)
a=base.copy()
yy,xx=np.mgrid[0:H,0:W]
ball=((xx-24.5)**2+(yy-24)**2<=21.5**2)&(a[...,3]>0)&(yy<40)
# 1) 收窄口缝：原缝 y24-31，用上下的漆面竖向插值填平，再画 3px 高的暗缝
slot=(a[...,:3].sum(-1)<40)&ball&(yy>=23)&(yy<=32)
cols=np.where(slot.any(0))[0];x0,x1=cols.min(),cols.max()
# 缝连同描边、下沿亮唇一起（x0-2..x1+2, y22..34）用 y21 和 y36 两行竖向插值重铺
R0,R1=21,36
for x in range(x0-2,x1+3):
  if not ball[R0,x] or not ball[R1,x]:continue
  r0=R0
  while r0>14 and a[r0,x,:3].sum()<a[r0-1,x,:3].sum()*.8:r0-=1   # 缝描边往上延伸的列，取更上面的干净漆面
  c0,c1=a[r0,x,:3].copy(),a[R1,x,:3].copy()
  for y in range(r0+1,R1):
    f=(y-r0)/(R1-r0);a[y,x,:3]=c0*(1-f)+c1*f
# 插值后的区域再横向平滑一次，去掉竖向残线
fx0,fx1=x0-2,x1+3;blk=a[16:R1,fx0:fx1,:3].copy()
for c in range(3):a[16:R1,fx0:fx1,c]=ndimage.uniform_filter1d(blk[...,c],3,axis=1)*.6+blk[...,c]*.4
sx0,sx1=x0+3,x1-3;cy=28
for x in range(sx0,sx1+1):
  e=min(x-sx0,sx1-x)
  ys=[cy] if e<2 else [cy-1,cy,cy+1]
  for y in ys:a[y,x,:3]=(22,8,8) if y==cy else (40,14,13)
  a[cy-2,x,:3]=a[cy-2,x,:3]*.82   # 上沿一线阴影
  if e>=2:a[cy+2,x,:3]=a[cy+2,x,:3]*.9+np.array([150,80,60])*.1  # 下沿极淡反光
# 2) 木纹减淡：漆面横向平滑（竖条纹是高频，球面明暗是低频）
lac=ball&(a[...,0]>a[...,1]*1.5)&(a[...,:3].sum(-1)>90)&~((yy>=cy-2)&(yy<=cy+2)&(xx>=sx0)&(xx<=sx1))
sm=a.copy()
for c in range(3):sm[...,c]=ndimage.uniform_filter1d(a[...,c],5,axis=1)
a[lac,:3]=a[lac,:3]*.4+sm[lac,:3]*.6
# 3) 深枣红：降亮度、略降饱和、往紫红偏一点
r,g,b=a[...,0].copy(),a[...,1].copy(),a[...,2].copy()
a[lac,0]=r[lac]*.72+6;a[lac,1]=g[lac]*.62+4;a[lac,2]=b[lac]*.62+5
# 顶面边缘那圈橙色高光也收一点
hl=ball&(a[...,0]>150)
a[hl,:3]=a[hl,:3]*.85
# 4) 鳞纹：在新漆色上只压暗到 0.86
sc=scale&ball&~((yy>=cy-2)&(yy<=cy+2)&(xx>=sx0)&(xx<=sx1))
a[sc,:3]=a[sc,:3]*.86
Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save('v2/assets/spr/muyu.png');print('slot x',x0,x1,'->',sx0,sx1,'scale px',int(sc.sum()))
