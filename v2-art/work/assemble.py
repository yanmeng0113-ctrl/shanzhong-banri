import json,numpy as np
from PIL import Image, ImageOps
F=48; src='outl4'
def ld(n): return Image.open(f'{src}/{n}.png').convert('RGBA')
def breathe(im):
    a=np.asarray(im).copy(); op=np.nonzero(a[...,3].any(1) if False else a[...,3]>0)
    ys=np.nonzero((a[...,3]>0).any(1))[0]; top,bot=ys.min(),ys.max()
    cut=top+int((bot-top)*0.62)  # waist line
    b=a.copy(); b[top+1:cut+1]=a[top:cut]; b[top]=0
    return Image.fromarray(b)
rows={'down':[ld(f'down-{i}') for i in range(4)],
      'right':[ld(f'right-{i}') for i in range(4)],
      'up':[ld(f'up-{i}') for i in range(4)]}
rows['left']=[ImageOps.mirror(im) for im in rows['right']]
idle={'down':ld('down-0'),'right':ld('right-1'),'up':ld('up-0')}
idle['left']=ImageOps.mirror(idle['right'])
order=['down','left','right','up']
sheet=Image.new('RGBA',(F*6,F*4),(0,0,0,0))
for r,d in enumerate(order):
    for c,im in enumerate(rows[d]): sheet.alpha_composite(im,(c*F,r*F))
    sheet.alpha_composite(idle[d],(4*F,r*F)); sheet.alpha_composite(breathe(idle[d]),(5*F,r*F))
sheet.save('../hero_sheet.png')
meta={"image":"hero_sheet.png","frameWidth":F,"frameHeight":F,"columns":6,"rows":4,"spacing":0,"margin":0,
 "origin":{"x":0.5,"y":45/48,"note":"feet ground line at y=45 of each 48px frame, x=24"},
 "rowsOrder":order,
 "anims":{}}
for r,d in enumerate(order):
    meta["anims"][f"walk-{d}"]={"frames":[r*6+i for i in range(4)],"frameRate":7,"repeat":-1}
    meta["anims"][f"idle-{d}"]={"frames":[r*6+4,r*6+4,r*6+5],"frameRate":2,"repeat":-1}
json.dump(meta,open('../hero_sheet.json','w'),indent=1,ensure_ascii=False)
# gif preview x4 : 4 directions walking then idle, on a stone-ish bg
frames=[]; S=4
bg=(214,206,184,255)
for t in range(16):
    can=Image.new('RGBA',(F*5,F),bg)
    for i,d in enumerate(order):
        can.alpha_composite(rows[d][t%4],(i*F,0))
    can.alpha_composite([idle['down'],idle['down'],breathe(idle['down'])][(t//3)%3],(4*F,0))
    frames.append(can.resize((can.width*S,can.height*S),Image.NEAREST).convert('P',palette=Image.ADAPTIVE,colors=64))
frames[0].save('../hero_preview.gif',save_all=True,append_images=frames[1:],duration=140,loop=0,disposal=2)
print(sheet.size)
