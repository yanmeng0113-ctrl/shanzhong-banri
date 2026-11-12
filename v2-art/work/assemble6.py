import json,numpy as np
from PIL import Image
F=48; src='outl6e'
def ld(n): return Image.open(f'{src}/{n}.png').convert('RGBA')
def breathe(im):
    a=np.asarray(im).copy(); ys=np.nonzero((a[...,3]>0).any(1))[0]; top,bot=ys.min(),ys.max()
    cut=top+int((bot-top)*0.62); b=a.copy(); b[top+1:cut+1]=a[top:cut]; b[top]=0; return Image.fromarray(b)
order=['down','left','right','up']
rows={d:[ld(f'{d}-{i}') for i in range(4)] for d in order}
idle={'down':ld('down-0'),'left':ld('left-1'),'right':ld('right-1'),'up':ld('up-0')}
sheet=Image.new('RGBA',(F*6,F*4))
for r,d in enumerate(order):
    for c,im in enumerate(rows[d]): sheet.alpha_composite(im,(c*F,r*F))
    sheet.alpha_composite(idle[d],(4*F,r*F)); sheet.alpha_composite(breathe(idle[d]),(5*F,r*F))
sheet.save('../v2m1/hero_sheet.png')
meta={"image":"hero_sheet.png","frameWidth":F,"frameHeight":F,"columns":6,"rows":4,"origin":{"x":0.5,"y":45/48},"rowsOrder":order,"anims":{}}
for r,d in enumerate(order):
    meta["anims"][f"walk-{d}"]={"frames":[r*6+i for i in range(4)],"frameRate":8,"repeat":-1}
    meta["anims"][f"idle-{d}"]={"frames":[r*6+4,r*6+4,r*6+5],"frameRate":2,"repeat":-1}
json.dump(meta,open('../v2m1/hero_sheet.json','w'),indent=1)
frames=[]
for t in range(16):
    can=Image.new('RGBA',(F*5,F),(214,206,184,255))
    for i,d in enumerate(order): can.alpha_composite(rows[d][t%4],(i*F,0))
    can.alpha_composite([idle['down'],idle['down'],breathe(idle['down'])][(t//3)%3],(4*F,0))
    frames.append(can.resize((can.width*4,can.height*4),Image.NEAREST).convert('P',palette=Image.ADAPTIVE,colors=64))
frames[0].save('../v2m1/hero_preview.gif',save_all=True,append_images=frames[1:],duration=125,loop=0,disposal=2)
bg=Image.new('RGBA',sheet.size,(140,170,120,255)); bg.alpha_composite(sheet); bg.resize((sheet.width*4,sheet.height*4),Image.NEAREST).save('sheet6_x4.png')
w=Image.new('RGBA',(192,192))
for r in range(4): w.paste(sheet.crop((0,r*48,192,r*48+48)),(0,r*48))
w.save('walk6_4x4.png')
