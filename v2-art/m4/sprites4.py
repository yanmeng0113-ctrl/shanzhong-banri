# 里程碑 4：道具表 C（圆木鱼、经幢、香炉、药圃、草药、成品）+ 道长 / 主角动作帧
import json,numpy as np
from PIL import Image
from spritelib import *
meta={}
C=key('gen/propsC_t1.png','gen/key/propsC.png',tol=95)
T={(0,0):('muyu','w',48),(0,1):('jingchuang','h',44),(0,2):('xianglu','w',26),(0,3):('stove','w',30),
   (1,0):('plot','w',40),(1,1):('h_seed','h',11),(1,2):('h_young','h',16),(1,3):('h_mint','w',22),
   (2,0):('h_ju','w',22),(2,1):('h_ai','w',22),(2,2):('h_jyh','h',26),(2,3):('p_tea','w',20),
   (3,0):('p_sachet','h',20),(3,1):('p_herb','w',20),(3,2):('p_seed','w',16),(3,3):('p_basket','w',22)}
for (r,c),(nm,ax,v) in T.items():
  sub=cell_crop(C,r,c,4,4);s=v/(sub.shape[0] if ax=='h' else sub.shape[1]);save(nm,outline(shrink(sub,s)),meta)
hero=np.asarray(Image.open('../v2m2/hero_sheet.png').convert('RGBA'));pal=np.unique(hero[hero[...,3]>0][:,:3],axis=0).astype(int)
ROBE=np.array([[187,154,113],[201,166,121],[213,181,134],[227,192,143],[236,204,155],[244,219,169]])
def frames(src,name,quant,mask=False,FW=56,FH=56):
  K=key(src,'gen/key/'+name+'.png')
  cells=[cell_crop(K,r,c,2,3) for r in range(2) for c in range(3)]
  use=[0,1,3,4,5]  # 跳过第 3 格（拉弓姿势带了弓箭道具，不用）
  # 统一比例：以站立帧（第 1 格）高度定比例 → 44 px
  sc=44/cells[0].shape[0];sheet=np.zeros((FH,FW*len(use),4),np.uint8);msk=np.zeros((FH,FW*len(use),4),np.uint8)
  for i,k in enumerate(use):
    o=shrink(cells[k],sc)
    if quant:
      px=o[...,:3].astype(int);d=((px[:,:,None,:]-pal[None,None])**2).sum(-1);o[...,:3]=np.where(o[...,3:4]>0,pal[d.argmin(-1)],0)
    o=outline(o);h,w=o.shape[:2]
    if w>FW:o=o[:,(w-FW)//2:(w-FW)//2+FW];w=FW
    x0=i*FW+(FW-w)//2;y0=FH-2-h;sheet[y0:y0+h,x0:x0+w]=np.where(o[...,3:4]>0,o,sheet[y0:y0+h,x0:x0+w])
    if mask:
      # 头部框：头发最高点往下 18 行、头发列 ±1 内的不换色
      hair=np.all(np.abs(o[...,:3].astype(int)-[75,51,40])<4,-1)|np.all(np.abs(o[...,:3].astype(int)-[57,37,28])<4,-1)
      ys,xs=np.nonzero(hair);top=ys.min();hx0,hx1=xs.min()-1,xs.max()+1
      rob=(o[...,3]>0)&np.isin(o[...,:3].astype(int)@np.array([65536,256,1]),ROBE@np.array([65536,256,1]))
      rob[top:top+18,hx0:hx1+1]=False
      mm=np.zeros_like(o);mm[rob]=[255,255,255,255]
      msk[y0:y0+h,x0:x0+w]=np.where(mm[...,3:4]>0,mm,msk[y0:y0+h,x0:x0+w])
  Image.fromarray(sheet).save(f'spr/{name}.png');meta[name]=[FW,FH,len(use)]
  if mask:Image.fromarray(msk).save(f'spr/{name}_mask.png');print(name,'mask px',(msk[...,3]>0).sum())
frames('gen/npc_dao_t1.png','daozhang',False)
frames('gen/poses_t1.png','hero_lian',True,mask=True)
json.dump(meta,open('spr/sizes.json','w'),indent=0);print(meta)
