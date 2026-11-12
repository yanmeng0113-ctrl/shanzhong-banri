# 里程碑2 主角修正：左向头部放大、右向补胸前背带、背面加大迈步
import sys
from PIL import Image
import numpy as np
SRC='v2m1/hero_sheet.png';OUT='v2m2/hero_sheet.png'
im=np.array(Image.open(SRC).convert('RGBA'))
ROBE={'f4dba9','eccc9b','e3c08f','d5b586','c9a679','bb9a71','f8d3a1'}
SASH={'3f5645','486451','2e4033'}
hexof=lambda p:'%02x%02x%02x'%tuple(p[:3])
def cell(c,r):return im[r*48:(r+1)*48,c*48:(c+1)*48]
def neck_y(f):
  # 头部下沿：头顶以下 10–24 行里最窄的一行（脖子收窄处），取第一处最小值
  ys=np.nonzero(f[:,:,3].max(1)>127)[0];top=ys.min()
  best=None
  for y in range(top+10,min(top+22,47)):
    w=int((f[y,:,3]>127).sum())
    if best is None or w<best[1]:best=(y,w)
  return best[0]
def scale_head(f,fac):
  ny=neck_y(f);ys,xs=np.nonzero(f[:ny,:,3]>127)
  y0,x0,x1=ys.min(),xs.min(),xs.max()+1
  head=f[y0:ny,x0:x1].copy();h,w=head.shape[:2]
  fx,fy=(fac,fac) if not isinstance(fac,list) else fac
  nh,nw=round(h*fy),round(w*fx)
  big=np.array(Image.fromarray(head).resize((nw,nh),Image.NEAREST))
  cx=(x0+x1)/2;nx0=int(round(cx-nw/2));ny0=ny-nh
  f[:ny,:]=0                                    # 清掉旧头
  for yy in range(nh):
    for xx in range(nw):
      Y,X=ny0+yy,nx0+xx
      if 0<=Y<48 and 0<=X<48 and big[yy,xx,3]>127:f[Y,X]=big[yy,xx]
  # 头与身体衔接：脖子行里原来被清掉的像素无须恢复（ny 行以下未动）
  return ny0
def strap(f):
  # 右向：从后肩到前腰画 1px 深棕背带 + 下方 1px 高光，只画在袍色像素上
  ny=neck_y(f)
  sy=[y for y in range(48) if any(hexof(f[y,x]) in SASH for x in range(48) if f[y,x,3]>127)]
  if not sy:return
  st=sy[0];sx=[x for x in range(48) if hexof(f[st,x]) in SASH]
  rob=[x for x in range(48) if f[ny+1,x,3]>127 and hexof(f[ny+1,x]) in ROBE]
  ax,ay=min(rob)+1,ny+1; bx,by=max(sx)-1,st-1
  n=max(abs(bx-ax),abs(by-ay))
  for i in range(n+1):
    x=round(ax+(bx-ax)*i/n);y=round(ay+(by-ay)*i/n)
    for dy,col in((0,(0x6b,0x46,0x2d,255)),(1,(0x88,0x66,0x48,255))):
      if 0<=y+dy<48 and f[y+dy,x,3]>127 and hexof(f[y+dy,x]) in ROBE:f[y+dy,x]=col
def hem_y(f):
  ws=[(y,int((f[y,:,3]>127).sum())) for y in range(48)]
  mw=max(w for _,w in ws)
  rows=[y for y,w in ws if w>=max(4,0.28*mw) and y>24]
  # 下摆：从下往上找袍色最后出现的行
  for y in range(47,20,-1):
    if sum(1 for x in range(48) if f[y,x,3]>127 and hexof(f[y,x]) in ROBE-{'f8d3a1'})>=4:return y
  return 36
UPPX=4
def stride(f,side):
  # 背面：把一条腿整体上提 3px（离镜头更远=迈出），另一条腿下伸 1px 并补脚底
  hy=hem_y(f)+1;ys,xs=np.nonzero(f[hy:,:,3]>127)
  if len(xs)==0:return
  cx=(xs.min()+xs.max()+1)//2
  legs=f[hy:].copy();f[hy:]=0
  L=legs.copy();R=legs.copy();L[:,cx:]=0;R[:,:cx]=0
  up,dn=(L,R) if side=='L' else (R,L)
  H=legs.shape[0]
  # 上提的腿：向上平移 3px，压在袍子下摆下面（只画透明处）
  for y in range(H):
    for x in range(48):
      if up[y,x,3]>127:
        Y=hy+y-UPPX
        if 0<=Y<48 and (Y>=hy or f[Y,x,3]<128):f[Y,x]=up[y,x]
  for y in range(H):
    for x in range(48):
      if dn[y,x,3]>127 and hy+y<48:f[hy+y,x]=dn[y,x]
def head_px(f):
  ny=neck_y(f);ys,xs=np.nonzero(f[:ny,:,3]>127);return ny,(xs.min()+xs.max()+1)/2
def copy_head(dst,src):
  sny,scx=head_px(src);dny,dcx=head_px(dst);dx=int(round(dcx-scx));dy=dny-sny
  dst[:dny]=0
  for y in range(sny):
    for x in range(48):
      if src[y,x,3]>127:
        Y,X=y+dy,x+dx
        if 0<=Y<dny and 0<=X<48:dst[Y,X]=src[y,x]
# —— 应用 ——
import json
FAC=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
for k,fac in FAC.items():
  c,r=map(int,k.split(','))
  if fac!=1.0:scale_head(cell(c,r),fac)
COPY=json.loads(sys.argv[2]) if len(sys.argv)>2 else {}
for k,v in COPY.items():
  c,r=map(int,k.split(','));sc,sr=map(int,v.split(','));copy_head(cell(c,r),cell(sc,sr).copy())
for c in range(6):strap(cell(c,2))
stride(cell(1,3),'L');stride(cell(3,3),'R')
Image.fromarray(im).save(OUT);print('ok')
