import numpy as np,os,shutil
from PIL import Image
E=(23,17,14,255)
src,dst='outl6','outl6e'; os.makedirs(dst,exist_ok=True)
for f in os.listdir(src):
    a=np.asarray(Image.open(f'{src}/{f}').convert('RGBA')).copy()
    d=f.split('-')[0]
    if d!='up':
        op=a[...,3]>0; ys=np.nonzero(op.any(1))[0]; top=ys.min()
        r,g,b=[a[...,i].astype(int) for i in range(3)]; l=0.3*r+0.59*g+0.11*b
        skin=op&(l>=110)&(r>200)
        face=[y for y in range(top+8,top+20) if skin[y].sum()>=(6 if d=='down' else 4)]
        if face:
            fy=face[0]+2 if d=='down' else face[0]+1
            xs=np.nonzero(skin[fy])[0]
            if d=='down':
                cx=int(round(xs.mean())); pts=[cx-3,cx+3]
            elif d=='left': pts=[xs.min()+1]
            else: pts=[xs.max()-1]
            for x in pts:
                a[fy,x]=E; a[fy+1,x]=E
    Image.fromarray(a).save(f'{dst}/{f}')
