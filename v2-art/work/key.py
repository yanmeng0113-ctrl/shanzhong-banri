import sys,numpy as np
from PIL import Image
from scipy import ndimage
src,out=sys.argv[1],sys.argv[2]
a=np.asarray(Image.open(src).convert('RGB')).astype(int)
r,g,b=a[...,0],a[...,1],a[...,2]
# magenta-ish: r and b high relative to g
mag=(r-g>70)&(b-g>70)&(abs(r-b)<110)
# also faint purple ground lines/shadows: purple dominance, low g
mag2=(r-g>40)&(b-g>40)&(np.minimum(r,b)>90)
bgm=mag|mag2
# keep only background connected to border-reachable areas? keep all bg (enclosed pockets too)
alpha=np.where(bgm,0,255).astype(np.uint8)
# remove tiny islands
lab,n=ndimage.label(alpha>0,structure=np.ones((3,3)))
sizes=ndimage.sum(alpha>0,lab,range(1,n+1))
for i,s in enumerate(sizes):
    if s<60: alpha[lab==i+1]=0
rgba=np.dstack([a.astype(np.uint8),alpha])
rgba[alpha==0,:3]=0
Image.fromarray(rgba,'RGBA').save(out)
print(src,'bg sample',a[5,5],a[-5,-5],'opaque px',int((alpha>0).sum()))
