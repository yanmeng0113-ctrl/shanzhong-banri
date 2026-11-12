# M4c：清掉木鱼缝右端那条淡竖线（x42–45、y20–31 一段原缝右沿的残留亮/暗条），
# 每行在 x41 和 x46 两个正常漆面像素之间横向线性插值重铺；缝本身（y27–29、x≤41）不动。
import numpy as np
from PIL import Image
p='v2/assets/spr/muyu.png'
a=np.asarray(Image.open('v2-art/m4b/muyu_m4b.png').convert('RGBA')).astype(float)
for y in range(20,32):
  L=a[y,41,:3] if not 27<=y<=29 else (a[26,41,:3]+a[30,41,:3])/2*(0.97 if y==28 else 1)
  R=a[y,46,:3]
  for x in range(42,46):
    f=(x-41)/5;a[y,x,:3]=L*(1-f)+R*f
Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(p)
