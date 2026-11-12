from PIL import Image,ImageDraw,ImageFont
F=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',26,index=0)
f2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',20,index=0)
A='v2/assets/';B='v2-art/m4b/';S='shots/'
def pix(p,box=None,h=300,bg=(150,140,128)):
  im=Image.open(p).convert('RGBA')
  if box:im=im.crop(box)
  k=max(1,h//im.height) if im.height<h/2 else None
  if k:im=im.resize((im.width*k,im.height*k),Image.NEAREST)
  im=im.resize((int(im.width*h/im.height),h),Image.NEAREST if k else Image.LANCZOS)
  o=Image.new('RGB',im.size,bg);o.paste(im,(0,0),im);return o
rows=[('东院红枫 → 银杏',pix(B+'map_east_before.png',(190,330,410,500)),pix(A+'map_east.png',(190,330,410,500))),
 ('山门外左下两棵红枫 → 银杏、桂花',pix(B+'map_outer_before.png',(0,455,170,690)),pix(A+'map_outer.png',(0,455,170,690))),
 ('木鱼：口缝收窄、深枣红、纹样减淡',pix(B+'muyu_before.png'),pix(A+'spr/muyu.png')),
 ('手机观星台：星点 ×1.5，星图铺满天空',pix(S+'v2m4-live-star-lit-mobile.png',h=560),pix(S+'v2m4b-live-star-mobile.png',h=560)),
 ('药圃（电脑）：字号缩小，草药两排落在垄上，带阴影',pix(S+'v2m4-live-herb-harvest-desktop.png',(330,0,1000,800),h=420),pix(S+'v2m4b-live-herb-desktop.png',(330,0,1000,800),h=420)),
 ('道长 5 帧：统一头部（脸、胡须）',pix(B+'daozhang_before.png',h=170),pix(A+'spr/daozhang.png',h=170))]
W=max(a.width+b.width for _,a,b in rows)+90;H=sum(max(a.height,b.height)+60 for _,a,b in rows)+70
C=Image.new('RGB',(W,H),(246,241,232));d=ImageDraw.Draw(C)
d.text((20,15),'山中半日 v2 · M4b 改前（左）/ 改后（右）',font=F,fill=(60,40,30));y=70
for t,a,b in rows:
  d.text((20,y),t,font=f2,fill=(90,50,30));y+=34
  C.paste(a,(20,y));C.paste(b,(20+a.width+40,y))
  d.text((20+a.width+8,y+a.height//2-14),'→',font=F,fill=(150,60,40));y+=max(a.height,b.height)+26
C.save('shots/v2m4b-compare.png');print(C.size)
