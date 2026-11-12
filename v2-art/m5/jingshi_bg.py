# 静室背景（原创程序绘制，320x320 像素风）：白灰墙、木地板、右侧方格窗外松影、左侧矮几小香炉、中央蒲团位置留空（蒲团用现有 spr_cushion）
from PIL import Image, ImageDraw
import random, math
random.seed(3)
W=H=320;im=Image.new('RGB',(W,H));d=ImageDraw.Draw(im)
def rect(x0,y0,x1,y1,c):d.rectangle([x0,y0,x1-1,y1-1],fill=c)
def dither(x0,y0,x1,y1,c1,c2,p=.5):
    for y in range(y0,y1):
        for x in range(x0,x1):
            if (x+y)%2==0 and random.random()<p: im.putpixel((x,y),c2)
# 墙：暖白灰，上暗下亮
for y in range(0,196):
    t=y/196;c=(int(196+28*t),int(186+26*t),int(166+22*t));d.line([0,y,W,y],fill=c)
dither(0,0,W,196,None,(206,196,176),.08)
# 顶梁与立柱（深褐，不用红色以区别禅堂）
rect(0,0,W,14,(70,52,40));rect(0,14,W,18,(96,72,54))
for x in (18,302):rect(x-7,14,x+7,200,(88,64,48));rect(x-7,14,x-4,200,(108,80,60))
# 墙裙
rect(0,176,W,198,(150,128,104));rect(0,176,W,178,(120,98,78))
# 地板：木纹横条，透视
for y in range(198,H):
    t=(y-198)/(H-198);base=(int(118-26*t),int(90-20*t),int(64-14*t));d.line([0,y,W,y],fill=base)
    if (y-198)%int(6+t*10)==0:d.line([0,y,W,y],fill=(base[0]-18,base[1]-14,base[2]-10))
for i in range(-6,14):
    x0=160+i*34;d.line([x0,198,160+(x0-160)*2.6,H],fill=(84,62,44))
# 右侧方格窗（窗外淡绿天光 + 松影）
wx0,wy0,wx1,wy1=180,44,264,152
rect(wx0-5,wy0-5,wx1+5,wy1+5,(92,68,50));
for y in range(wy0,wy1):
    t=(y-wy0)/(wy1-wy0);d.line([wx0,y,wx1,y],fill=(int(214-20*t),int(226-14*t),int(206-20*t)))
# 远山
for x in range(wx0,wx1):
    h=int(18+8*math.sin(x*.07)+5*math.sin(x*.19));d.line([x,wy1-h,x,wy1],fill=(168,186,168))
# 松枝剪影
def pine(cx,cy,r,col):
    for k in range(70):
        a=random.uniform(-2.6,-.4);l=random.uniform(.3,1)*r
        x=cx+math.cos(a)*l*1.6;y=cy+math.sin(a)*l*.5+random.uniform(-3,3)
        d.ellipse([x-5,y-2,x+5,y+2],fill=col)
win=im.copy();d0=d;d=ImageDraw.Draw(win)
d.line([wx1,wy0+70,wx0+40,wy0+40],fill=(60,58,44),width=3)
pine(wx0+52,wy0+42,26,(70,92,64));pine(wx1-10,wy0+66,22,(64,86,58));pine(wx0+20,wy0+28,16,(78,100,70))
im.paste(win.crop((wx0,wy0,wx1,wy1)),(wx0,wy0));d=d0
# 窗棂
for x in range(wx0,wx1+1,15):d.line([x,wy0,x,wy1],fill=(96,72,54),width=2)
for y in range(wy0,wy1+1,18):d.line([wx0,y,wx1,y],fill=(96,72,54),width=2)
rect(wx0-6,wy1+5,wx1+6,wy1+9,(110,84,62))
# 左墙挂轴（素净山水，无文字）
sx0,sy0,sx1,sy1=48,34,98,150
rect(sx0-2,sy0-4,sx1+2,sy0,(80,60,44));rect(sx0-2,sy1,sx1+2,sy1+4,(80,60,44))
rect(sx0,sy0,sx1,sy1,(232,224,204));rect(sx0+4,sy0+6,sx1-4,sy1-6,(238,232,214))
for x in range(sx0+6,sx1-6):
    h=int(28+14*math.sin((x-sx0)*.16)+6*math.sin(x*.5));d.line([x,sy1-10-h,x,sy1-8],fill=(170,170,156))
for x in range(sx0+6,sx1-6):
    h=int(12+8*math.sin((x-sx0)*.23+1));d.line([x,sy1-8-h,x,sy1-8],fill=(130,136,122))
d.ellipse([sx1-20,sy0+14,sx1-12,sy0+22],fill=(214,170,150))
# 矮几 + 小香炉（烟在程序里画）
rect(94,212,140,218,(84,60,42));rect(96,218,100,236,(70,50,36));rect(134,218,138,236,(70,50,36));rect(94,210,140,212,(110,82,58))
d.ellipse([108,198,126,212],fill=(88,84,74));rect(110,204,124,210,(98,92,80));rect(106,198,128,201,(110,104,90))
d.line([117,197,117,186],fill=(150,120,90))
# 右下：一盆小兰
d.ellipse([222,226,248,240],fill=(80,70,60));rect(226,214,244,232,(120,104,86))
for k in range(9):a=-math.pi/2+random.uniform(-1,1);d.line([235,214,235+math.cos(a)*22,214+math.sin(a)*24],fill=(70,104,66),width=1)
# 窗投在地上的光斑（淡），松影在程序里动
im.save('/workspace/healing-temple/v2/assets/bg_jingshi.png');im.resize((640,640),0).save('jingshi_bg_x2.png')
