# 去品红溢色：偏品红的边缘像素改成描边色
import glob,numpy as np
from PIL import Image
n=0
for f in glob.glob('spr/*.png'):
  if f.endswith('_mask.png'):continue
  a=np.asarray(Image.open(f).convert('RGBA')).copy();p=a[...,:3].astype(int)
  m=(a[...,3]>0)&(p[...,0]>110)&(p[...,2]>90)&(p[...,1]<0.62*np.minimum(p[...,0],p[...,2]))
  a[m,:3]=(0x2b,0x1d,0x16);n+=m.sum();Image.fromarray(a).save(f)
print('despill px',n)
