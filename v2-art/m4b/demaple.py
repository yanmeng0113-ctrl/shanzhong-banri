# 把红枫树冠换色：东院 → 秋黄银杏；山门外左下两棵 → 一棵银杏、一棵桂花（深绿 + 细碎米黄花点）
# 只改树冠里偏红 / 橙的像素，按亮度排序映射到目标色阶，保留原来的明暗和叶簇形状；树干、地面不动。
import numpy as np,sys
from PIL import Image
GINKGO=[(96,66,32),(131,92,20),(157,114,35),(196,152,42),(226,182,60),(244,206,96)]
OSMAN=[(30,52,34),(42,72,42),(58,96,50),(80,122,60),(106,146,72),(132,168,88)]
def redmask(a,k=1.55):
  r,g,b=a[...,0],a[...,1],a[...,2];return (r>g*k)&(r>b*k)&(r>55)
def recolor(path,boxes,out):
  im=Image.open(path).convert('RGB');a=np.asarray(im).astype(int).copy();n=0
  rng=np.random.default_rng(7)
  for (x,y,w,h,ramp,dots,k,keep) in boxes:
    sub=a[y:y+h,x:x+w];m=redmask(sub,k)
    for (kx,ky,kw,kh) in keep:  # 树干区域只换明显的红叶
      kk=m[ky-y:ky-y+kh,kx-x:kx-x+kw];sb=sub[ky-y:ky-y+kh,kx-x:kx-x+kw];kk&=(sb[...,0]>sb[...,1]*2.2)
    lum=(sub[...,0]*.3+sub[...,1]*.59+sub[...,2]*.11)
    v=lum[m]
    if not len(v):continue
    q=np.quantile(v,np.linspace(0,1,len(ramp)+1)[1:-1])
    idx=np.searchsorted(q,v)
    R=np.array(ramp)[idx]
    if dots:  # 桂花：亮部随机点上米黄小花
      d=(idx>=len(ramp)-3)&(rng.random(len(idx))<.09);R[d]=(238,214,130)
    sub[m]=R;a[y:y+h,x:x+w]=sub;n+=int(m.sum())
  Image.fromarray(a.astype(np.uint8)).save(out);print(out,'recolored',n)
recolor('v2-art/m4b/map_east_before.png',[(215,360,165,125,GINKGO,False,1.55,[(270,418,45,62)])],'v2/assets/map_east.png')
recolor('v2-art/m4b/map_outer_before.png',[(5,470,135,108,GINKGO,False,1.3,[]),(30,578,115,92,OSMAN,True,1.3,[])],'v2/assets/map_outer.png')
