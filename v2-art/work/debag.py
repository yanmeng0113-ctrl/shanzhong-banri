import numpy as np,os
from PIL import Image, ImageOps
from scipy import ndimage
os.makedirs('raw6r',exist_ok=True)
for i in range(4):
    im=ImageOps.mirror(Image.open(f'raw6/left-{i}.png').convert('RGBA'))
    a=np.asarray(im).astype(int).copy()
    op=a[...,3]>40
    ys=np.nonzero(op.any(1))[0]; top,bot=ys.min(),ys.max(); h=bot-top
    r,g,b=a[...,0],a[...,1],a[...,2]
    lum=0.3*r+0.59*g+0.11*b
    robe=op&(lum>170)
    brown=op&(lum<170)&(lum>35)&(r>g)&(g>=b-5)
    band=np.zeros_like(op); band[top+int(h*0.50):top+int(h*0.80)]=True
    bag=brown&band
    lab,n=ndimage.label(bag)
    if n:
        sizes=ndimage.sum(bag,lab,range(1,n+1)); keep=np.argmax(sizes)+1; bag=lab==keep
        bag=ndimage.binary_dilation(bag,iterations=1)&op&~robe | bag
    for y,x in zip(*np.nonzero(bag)):
        row=np.nonzero(robe[y]&~bag[y])[0]
        if len(row) and row.min()<x<row.max():
            j=row[np.argmin(abs(row-x))]; a[y,x]=a[y,j]
        else:
            a[y,x,3]=0
    Image.fromarray(a.astype(np.uint8)).save(f'raw6r/right-{i}.png')
