"""Draw the new homestead plate from code and existing project props.

No source image is modified. Usage: python v2-art/generate_home_map.py PREFIX
Writes PREFIX.png and lossless PREFIX.webp. 480x856 world pixels.
"""
from pathlib import Path
import math
import random
import sys

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
if len(sys.argv) != 2:
    raise SystemExit('usage: python v2-art/generate_home_map.py OUTPUT_PREFIX')
prefix = Path(sys.argv[1]).resolve()
prefix.parent.mkdir(parents=True, exist_ok=True)
W, H = 480, 856
rng = random.Random(147031)
im = Image.new('RGB', (W, H), '#a4ac78')
d = ImageDraw.Draw(im)

# Soft multi-scale meadow noise and irregular edge shadows, seeded for reproducibility.
coarse = Image.frombytes('L', (30,54), bytes(rng.randrange(70,185) for _ in range(30*54))).resize((W,H), Image.Resampling.BILINEAR)
fine = Image.frombytes('L', (120,214), bytes(rng.randrange(65,190) for _ in range(120*214))).resize((W,H), Image.Resampling.BILINEAR)
cp,fp,pix=coarse.load(),fine.load(),im.load()
for y in range(H):
    for x in range(W):
        shade=(cp[x,y]-128)*.48+(fp[x,y]-128)*.20+rng.randrange(-5,6)
        edge=min(x, W-1-x)
        shadow=max(0,1-edge/75)*12
        pix[x,y]=(int(max(0,min(255,164+shade-shadow))),int(max(0,min(255,172+shade-shadow))),int(max(0,min(255,120+shade-shadow))))
d = ImageDraw.Draw(im)
ground = ['#aab27c', '#9ea970', '#a4af76', '#b0b985', '#a0aa70', '#aab27d']
for _ in range(6200):
    x, y = rng.randrange(W), rng.randrange(H)
    d.rectangle((x, y, x+rng.choice([0, 1]), y), fill=ground[rng.randrange(len(ground))])

# Irregular beaten-earth route: entrance to front door, then side paths to rear field.
roads = [[(240,856),(240,795),(238,730),(240,665),(240,610)],
         [(238,704),(187,710),(139,704),(100,688),(84,662),(82,608),
          (83,537),(81,463),(84,387),(86,343),(101,322),(145,312)],
         [(242,704),(293,710),(341,704),(380,688),(396,662),(398,608),
          (397,537),(399,463),(396,387),(394,343),(379,322),(335,312)]]
for width, color in [(77, '#999f77'), (72, '#b3b28b'), (64, '#c4bd96')]:
    for points in roads:
        d.line(points, fill=color, width=width, joint='curve')
        for x,y in points:
            rr=width//2;d.ellipse((x-rr,y-rr,x+rr,y+rr), fill=color)

# Stone flecks follow roads but do not form fake collisions.
for _ in range(1650):
    x,y=rng.randrange(W),rng.randrange(270, H)
    if (abs(x-240)<31 and y>620) or (abs(x-85)<31 and 315<y<705) or (abs(x-395)<31 and 315<y<705) or (abs(y-704)<28 and 85<x<395) or (abs(y-312)<26 and (85<x<155 or 325<x<395)):
        c=rng.choice(['#b3ad8a','#ccc49c','#c9c29c','#ada987','#d0c79e'])
        d.line((x,y,x+rng.randint(1,4),y),fill=c,width=1)

# Rear field: a planted bed is a separate existing activity; six plots mark its place.
d.rounded_rectangle((116,112,364,327),radius=16,fill='#879561',outline='#748356',width=3)
d.rounded_rectangle((127,128,353,310),radius=8,fill='#b2aa7c',outline='#9a9b6d',width=3)
for y in (149, 222):
    for x in (141, 211, 281):
        d.rounded_rectangle((x,y,x+58,y+52),radius=5,fill='#67533b',outline='#514633',width=2)
        d.rounded_rectangle((x+4,y+4,x+54,y+47),radius=3,fill='#8f704b')
        for dy in (11,21,31,41):
            d.line((x+6,y+dy,x+51,y+dy-2), fill='#a38055',width=2)
        for _ in range(19):
            xx=x+rng.randrange(7,51);yy=y+rng.randrange(7,46)
            d.point((xx,yy),fill=rng.choice(['#755c3f','#ac8c5c','#7e6041']))

# Low garden fence: breaks in the bottom rail give access from the yard.
for y in (115,119):
    d.line((113,y,367,y),fill='#6f5941',width=3)
for x in range(115,369,18):
    d.rectangle((x-2,107,x+2,126),fill='#5a4d38');d.point((x-1,108),fill='#c6ae7d')
for x in (116,364):
    d.line((x,118,x,303),fill='#715c43',width=4)
    for y in range(130,301,25):
        d.rectangle((x-3,y-5,x+3,y+6),fill='#5a4d38')

# Front cottage shadow and short stone foundation.
shadow=Image.new('RGBA',(W,H),(0,0,0,0))
ImageDraw.Draw(shadow).ellipse((115,561,365,641),fill=(54,69,46,100))
im=Image.alpha_composite(im.convert('RGBA'),shadow.filter(ImageFilter.GaussianBlur(6))).convert('RGB')
d=ImageDraw.Draw(im)
d.polygon([(146,591),(334,591),(351,606),(342,621),(137,621),(128,606)],fill='#6e7156')
d.polygon([(139,591),(341,591),(341,604),(139,604)],fill='#a7a382')
d.line((141,594,339,594),fill='#d1c39b',width=3)
for x in range(148,337,24):d.line((x,595,x+4,602),fill='#817e65',width=1)

# A secular timber-and-plaster cottage, not a temple building.
d.rectangle((156,445,324,591),fill='#d4c69e',outline='#594d3c',width=4)
d.rectangle((164,458,316,579),fill='#d8cba5')
d.rectangle((164,458,316,465),fill='#b7a984')
d.rectangle((164,466,169,578),fill='#b9ac88')
d.rectangle((310,466,316,578),fill='#b5a783')
for _ in range(2900):
    x,y=rng.randrange(165,316),rng.randrange(466,578)
    d.point((x,y),fill=rng.choice(['#d0c29d','#d5c7a1','#d1c49d','#c6b994','#d9cba5']))
for x,y in [(169,542),(188,468),(294,535),(309,490),(171,558),(301,566)]:
    d.line((x,y,x+3,y+4,x+2,y+7),fill='#b7a886',width=1)
d.rectangle((163,572,317,588),fill='#807055')
for _ in range(180):
    x,y=rng.randrange(165,316),rng.randrange(574,587)
    d.point((x,y),fill=rng.choice(['#a38e6c','#675a46','#938068']))
for x in (163,203,277,317):
    d.rectangle((x-3,459,x+3,590),fill='#65503c')
    d.line((x-1,460,x-1,585),fill='#967456',width=1)
d.rectangle((210,480,270,590),fill='#4e4436',outline='#3c352c',width=3)
d.rectangle((216,486,264,586),fill='#74563e')
for x in (220,230,240,250,260):d.line((x,489,x,584),fill='#5a4736',width=1)
for _ in range(70):
    x,y=rng.randrange(219,263),rng.randrange(489,585)
    d.line((x,y,x+rng.choice([-1,0,1]),y+rng.randrange(2,6)),fill=rng.choice(['#896a4b','#5e4837','#7c5b42']))
d.line((215,514,264,514),fill='#493d30',width=3)
d.ellipse((249,535,253,539),fill='#d2b67e')
for x in (174, 280):
    d.rectangle((x,484,x+26,524),fill='#534939',outline='#40392f',width=2)
    d.rectangle((x+4,488,x+22,520),fill='#c5ae7e')
    d.line((x+13,488,x+13,520),fill='#7d6248',width=2)
    d.line((x+4,502,x+22,502),fill='#7d6248',width=2)

# Broad tiled roof: no upturned sacred-building eaves.
d.polygon([(122,449),(163,389),(184,374),(295,374),(318,389),(358,449),(348,470),(132,470)],fill='#3b453c',outline='#2a332e')
d.polygon([(129,447),(167,395),(187,382),(292,382),(313,395),(351,447),(343,456),(137,456)],fill='#687466')
for y in range(395,452,8):
    t=(y-375)/75;left=int(183-(55*t));right=int(297+(55*t))
    d.line((left,y,right,y), fill='#3e5149',width=2)
    for x in range(left+3+(4 if (y//8)%2 else 0),right,9):
        d.line((x,y+1,x+3,y+5),fill=rng.choice(['#829080','#768779','#56685d']),width=2)
d.line((183,377,296,377),fill='#a4a992',width=3)
d.line((132,463,348,463),fill='#282f29',width=6)
d.line((136,468,344,468),fill='#828a74',width=2)
d.line((139,471,341,471),fill='#9b9880',width=2)
for x in range(146,339,12):
    d.line((x,463,x-1,469),fill='#4c554a',width=2)
d.polygon([(117,448),(132,459),(132,469),(121,465)],fill='#344037')
d.polygon([(363,448),(348,459),(348,469),(359,465)],fill='#344037')

# One short front landing and its threshold.
d.polygon([(204,605),(276,605),(285,623),(195,623)],fill='#b8ad8b',outline='#7a765f')
d.line((202,611,278,611),fill='#dfd1ac',width=2)
d.line((198,618,282,618),fill='#8d8970',width=1)

# A full timber facade within the original building footprint. A separate RNG
# keeps every meadow, route, field and later tree pixel reproducible and intact.
house_rng = random.Random(147032)
d.rectangle((145,469,335,590),fill='#c7b78f',outline='#594b38',width=3)
d.rectangle((151,476,329,582),fill='#d7c69d')
for _ in range(2100):
    x,y=house_rng.randrange(152,329),house_rng.randrange(477,582)
    d.point((x,y),fill=house_rng.choice(['#d0bf96','#dbcba3','#c9b78f','#ddcba2']))
# A deep lintel, continuous timber sill and four visible structural posts.
d.rectangle((141,466,339,476),fill='#594630')
d.line((144,468,336,468),fill='#a98b5b',width=2)
for x in (149,199,281,331):
    d.rectangle((x-3,476,x+3,590),fill='#695039')
    d.line((x-1,478,x-1,586),fill='#a18256',width=2)
    d.line((x+2,478,x+2,589),fill='#493d2e',width=1)
d.rectangle((143,584,337,592),fill='#786248')
d.line((145,585,335,585),fill='#ab9065',width=2)
# Two broad lattice windows and a double timber door identify a dwelling.
for x in (159,289):
    d.rectangle((x-3,489,x+35,540),fill='#584731',outline='#3e3529',width=2)
    d.rectangle((x+1,493,x+31,535),fill='#cbb483')
    d.rectangle((x+2,494,x+30,501),fill='#a18b62')
    for dx in (8,16,24):d.line((x+dx,493,x+dx,535),fill='#795d3d',width=2)
    for yy in (507,521):d.line((x+1,yy,x+31,yy),fill='#795d3d',width=2)
    d.rectangle((x-5,539,x+37,543),fill='#614b32')
    d.line((x-4,539,x+36,539),fill='#ad8e5c',width=1)
d.rectangle((206,478,274,591),fill='#3e352a',outline='#4d3c2a',width=3)
d.rectangle((211,483,269,587),fill='#805e3d')
for x in range(214,269,7):
    d.line((x,485,x,586),fill='#5c452f',width=1)
    d.line((x+2,486,x+2,585),fill='#987345',width=1)
d.rectangle((210,483,270,500),fill='#b09a6b')
for x in range(216,269,8):d.line((x,484,x,499),fill='#654e34',width=2)
d.line((211,501,269,501),fill='#4e3b29',width=3)
d.line((240,502,240,588),fill='#49392a',width=3)
for x in (232,247):
    d.ellipse((x-2,548,x+2,553),fill='#c4a564',outline='#4b3926')
d.line((213,577,267,577),fill='#4f3c29',width=4)
# A wider stone porch stays on the old base; its central steps meet the same hot zone.
d.polygon([(140,593),(340,593),(348,605),(132,605)],fill='#9e9b7e',outline='#686b55')
d.line((141,595,338,595),fill='#d5c6a0',width=2)
for x in range(150,335,23):d.line((x,596,x+3,604),fill='#777966',width=1)
d.polygon([(207,606),(273,606),(283,623),(197,623)],fill='#a6a383',outline='#6d715a')
for yy,xx in [(609,205),(615,201),(621,198)]:
    d.line((xx,yy,480-xx,yy),fill='#d5c7a3',width=2)
# Layered eave boards add depth without changing the roof silhouette or paths.
d.line((136,461,344,461),fill='#35443b',width=3)
d.line((139,465,341,465),fill='#9a9b79',width=2)
d.line((143,470,337,470),fill='#b5a478',width=2)
for x in range(147,337,14):
    d.rectangle((x,466,x+4,473),fill='#594a34')
    d.line((x,466,x+4,466),fill='#c3ad7b',width=1)

# Reuse authored tiny plants as scene edges; keep all marked paths clear.
spr = ROOT/'v2'/'assets'/'spr'
props = {name:Image.open(spr/(name+'.png')).convert('RGBA') for name in
         ['d_grass','d_flower_w','d_flower_p','d_shrub','d_rocks','d_fern','d_moss']}
positions = [
 ('d_shrub',25,55),('d_shrub',48,102),('d_fern',18,181),('d_grass',45,238),
 ('d_rocks',32,335),('d_flower_w',29,401),('d_fern',36,487),('d_shrub',20,559),
 ('d_grass',35,642),('d_flower_p',55,735),('d_shrub',28,795),('d_rocks',77,827),
 ('d_shrub',428,51),('d_fern',408,121),('d_rocks',439,205),('d_flower_w',426,266),
 ('d_grass',437,351),('d_shrub',425,418),('d_fern',435,508),('d_flower_p',427,586),
 ('d_shrub',438,675),('d_rocks',414,747),('d_fern',421,810),
 ('d_flower_p',116,345),('d_flower_w',347,344),('d_grass',110,632),('d_grass',346,633),
]
for name,x,y in positions:
    sprite=props[name]
    im.paste(sprite,(x-sprite.width//2,y-sprite.height),sprite)

# Partly off-canvas trees frame the land; their trunks stay clear of both roads.
d = ImageDraw.Draw(im)
def tree(x,y,scale):
    d.ellipse((x-32*scale,y-8*scale,x+32*scale,y+10*scale),fill='#819265')
    d.polygon([(x-4*scale,y),(x+5*scale,y),(x+3*scale,y-42*scale),(x-2*scale,y-42*scale)],fill='#695a3f')
    d.line((x,y-4*scale,x-2*scale,y-38*scale),fill='#a08a62',width=max(1,2*scale))
    for dx,dy,r in [(-15,-42,17),(12,-45,18),(0,-56,20),(-18,-60,13),(17,-65,14)]:
        d.ellipse((x+(dx-r)*scale,y+(dy-r)*scale,x+(dx+r)*scale,y+(dy+r)*scale),fill='#536c45')
    for _ in range(160*scale):
        dx=rng.randrange(-31,32)*scale;dy=rng.randrange(-78,-29)*scale
        if (dx/(32*scale))**2+((dy+55*scale)/(27*scale))**2<1:
            c=rng.choice(['#5e784c','#6c8552','#7d925b','#92a16b','#526b45'])
            d.rectangle((x+dx,y+dy,x+dx+2*scale,y+dy+scale),fill=c)
for xy in [(5,102,1),(465,165,1),(9,426,1),(470,502,1),(4,686,1),(473,775,1)]:tree(*xy)

# Tiny meadow tufts break up large areas without cluttering walkable roads.
d = ImageDraw.Draw(im)
for _ in range(700):
    x,y=rng.randrange(12,468),rng.randrange(10,845)
    if (x<55 or x>425) and not (110<y<325):
        c=rng.choice(['#728657','#849662','#909e68','#c1c493'])
        d.line((x,y,x+1,y-2),fill=c)

png = prefix.with_suffix('.png')
webp = prefix.with_suffix('.webp')
if png.exists() or webp.exists():
    raise SystemExit('refusing to overwrite output')
im.save(png, optimize=True)
im.save(webp, format='WEBP', lossless=True, method=6, exact=True)
with Image.open(webp) as actual:
    if actual.convert('RGB').tobytes()!=im.tobytes():
        raise SystemExit('lossless WebP mismatch')
print(f'{png} / {webp}  {W}x{H}, WebP pixels verified')
