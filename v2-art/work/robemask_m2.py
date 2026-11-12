import numpy as np
from PIL import Image
from scipy import ndimage
a=np.asarray(Image.open('../v2m2/hero_sheet.png').convert('RGBA')).astype(int)
F=48; op=a[...,3]>0
key=lambda p:(p[0]<<16)|(p[1]<<8)|p[2]
K=(a[...,0]<<16)|(a[...,1]<<8)|a[...,2]
r,g,b=a[...,0],a[...,1],a[...,2]; l=0.3*r+0.59*g+0.11*b
# skin colours: colours found in face rows of the front frames and in the leg rows (below hem) of the side stride frames
skin=set()
for c in range(6):
    sl=a[0:48,c*48:c*48+48]; o=sl[...,3]>0; ys=np.nonzero(o.any(1))[0]; t=ys.min()
    reg=sl[t+10:t+17,12:36]; m=(reg[...,3]>0)&((0.3*reg[...,0]+0.59*reg[...,1]+0.11*reg[...,2])>110)
    for p in reg[m]: skin.add(key(p))
ROBE=['f4dba9','eccc9b','e3c08f','d5b586','c9a679','bb9a71']
robe_cand=op&np.isin(K,[int(h,16) for h in ROBE])
ske=np.isin(K,list(skin))
mask=np.zeros_like(op)
for R in range(4):
  for C in range(6):
    sl=(slice(R*F,R*F+F),slice(C*F,C*F+F))
    o=op[sl]; ys=np.nonzero(o.any(1))[0]; top,bot=ys.min(),ys.max(); h=bot-top
    mm=robe_cand[sl].copy()
    mm[:top+int(h*0.42)]=False
    # 再按脖子（头顶以下 10–22 行内最窄行）切掉头部，避免下巴高光色被误收
    wid=[(y,int(o[y].sum())) for y in range(top+10,min(top+22,47))]
    neck=min(wid,key=lambda t:t[1])[0]
    mm[:neck+2]=False
    mm[bot-int(h*0.08):]=False
    lab,n=ndimage.label(mm,structure=np.ones((3,3)))
    if n:
        sizes=ndimage.sum(mm,lab,range(1,n+1)); keep=[i+1 for i,s in enumerate(sizes) if s>=8]
        mm=np.isin(lab,keep)
    w=mm.sum(1); mx=w.max() if w.size else 0
    if mx:
        rows=np.nonzero(w>=max(4,0.28*mx))[0]; hem=rows.max()
        mm[hem+1:]=False
    mask[sl]=mm
out=np.zeros(a.shape,np.uint8); out[mask]=(255,255,255,255)
Image.fromarray(out).save('../v2m2/hero_robe_mask.png')
vis=a.copy().astype(np.uint8); vis[mask]=(220,40,40,255)
bg=Image.new('RGBA',(288,192),(140,170,120,255)); bg.alpha_composite(Image.fromarray(vis)); bg.resize((288*4,192*4),Image.NEAREST).save('robemask_m2_vis.png')
# report robe-candidate pixels left unmasked in the leg zone (bottom 35%) for QA
print('mask px',int(mask.sum()),'skin colours',len(skin))
