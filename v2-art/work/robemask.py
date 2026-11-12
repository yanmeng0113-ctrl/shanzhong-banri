import numpy as np
from PIL import Image
from scipy import ndimage
a=np.asarray(Image.open('../hero_sheet.png').convert('RGBA')).astype(int)
cand=['f8dcab','f5d4a3','f2c896','e5be8d','d4b386','c8a578','b9976d','ac8962','9d7d59']
C=np.array([[int(h[i:i+2],16) for i in (0,2,4)] for h in cand])
m=np.zeros(a.shape[:2],bool)
for c in C: m|=(np.abs(a[...,:3]-c).sum(-1)==0)&(a[...,3]>0)
F=48
mask=np.zeros_like(m)
for r in range(4):
  for c in range(6):
    sl=(slice(r*F,r*F+F),slice(c*F,c*F+F))
    op=a[sl][...,3]>0; ys=np.nonzero(op.any(1))[0]; top,bot=ys.min(),ys.max()
    head=top+int((bot-top)*0.44)
    mm=m[sl].copy(); mm[:head]=False
    hem=bot-int((bot-top)*(0.30 if (r in (1,2) and c in (0,2)) else 0.12)); mm[hem+1:]=False
    # drop small isolated bits (hands/legs skin pixels) : keep components >=6 px
    lab,n=ndimage.label(mm,structure=np.ones((3,3)))
    for i in range(1,n+1):
        if (lab==i).sum()<6: mm[lab==i]=False
    mask[sl]=mm
out=np.zeros(a.shape,np.uint8); out[mask]=(255,255,255,255)
Image.fromarray(out).save('../hero_robe_mask.png')
vis=a.copy().astype(np.uint8); vis[mask]=(220,40,40,255)
bg=Image.new('RGBA',(288,192),(140,170,120,255)); bg.alpha_composite(Image.fromarray(vis)); bg.resize((288*4,192*4),Image.NEAREST).save('robemask_vis.png')
print(mask.sum())
