import sys,numpy as np
from PIL import Image
from scipy import ndimage
a=np.array(Image.open(sys.argv[1]));m=a[...,3]>0
lab,n=ndimage.label(m,structure=np.ones((3,3)))
objs=ndimage.find_objects(lab);out=[]
for i,s in enumerate(objs):
  area=int((lab[s]==i+1).sum())
  if area>int(sys.argv[2]):out.append((s[0].start,s[1].start,s[0].stop,s[1].stop,area))
out.sort(key=lambda t:(round(t[0]/150),t[1]))
for o in out:print(o)
