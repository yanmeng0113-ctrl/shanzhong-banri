import sys,glob,os,numpy as np
from PIL import Image
src,dst,col=sys.argv[1],sys.argv[2],sys.argv[3]
c=tuple(int(col[i:i+2],16) for i in (1,3,5))
os.makedirs(dst,exist_ok=True)
for f in sorted(glob.glob(src+'/*.png')):
    a=np.asarray(Image.open(f).convert('RGBA')).copy()
    op=a[...,3]>0
    n=np.zeros_like(op)
    n[1:]|=op[:-1]; n[:-1]|=op[1:]; n[:,1:]|=op[:,:-1]; n[:,:-1]|=op[:,1:]
    ring=n&~op
    a[ring]=(*c,255)
    Image.fromarray(a).save(os.path.join(dst,os.path.basename(f)))
