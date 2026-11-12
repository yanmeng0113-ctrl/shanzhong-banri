# 里程碑 3：抠底（与背景色距离）→ 分块 → 盒式缩小 → 二值 alpha → 1px 描边
import json,os,sys,numpy as np
from PIL import Image
from scipy import ndimage
OUT='spr';os.makedirs(OUT,exist_ok=True);os.makedirs('gen/key',exist_ok=True)
def key(src,out,tol=95):
  a=np.asarray(Image.open(src).convert('RGB')).astype(int);bg=np.median(np.concatenate([a[:8].reshape(-1,3),a[-8:].reshape(-1,3)]),0)
  d=np.sqrt(((a-bg)**2).sum(-1));al=np.where(d>tol,255,0).astype(np.uint8)
  lab,n=ndimage.label(al>0,structure=np.ones((3,3)));sz=ndimage.sum(al>0,lab,range(1,n+1))
  for i,s in enumerate(sz):
    if s<60:al[lab==i+1]=0
  rgba=np.dstack([a.astype(np.uint8),al]);rgba[al==0,:3]=0;Image.fromarray(rgba).save(out);print(src,'bg',bg);return rgba
def cell_crop(rgba,r,c,rows,cols):
  H,W=rgba.shape[:2];sub=rgba[int(r*H/rows):int((r+1)*H/rows),int(c*W/cols):int((c+1)*W/cols)].copy()
  m=sub[...,3]>0;lab,n=ndimage.label(m,structure=np.ones((3,3)))
  if n:
    sz=ndimage.sum(m,lab,range(1,n+1));keep=[i+1 for i,s in enumerate(sz) if s>=max(150,0.02*sz.max())];sub[~np.isin(lab,keep)]=0
  ys,xs=np.nonzero(sub[...,3]);return sub[ys.min():ys.max()+1,xs.min():xs.max()+1]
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
def save(nm,o,meta):Image.fromarray(o).save(f'{OUT}/{nm}.png');meta[nm]=[o.shape[1],o.shape[0]]
