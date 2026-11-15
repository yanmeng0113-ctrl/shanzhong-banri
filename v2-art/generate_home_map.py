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

# One coherent secular home: shallow hipped roof, plaster infill, timber frame,
# a central double door and a low stone porch. All coordinates are world pixels.
# Its footprint and front steps stay at the original interaction location.
shadow=Image.new('RGBA',(W,H),(0,0,0,0))
ImageDraw.Draw(shadow).ellipse((121,572,359,637),fill=(46,55,41,95))
im=Image.alpha_composite(im.convert('RGBA'),shadow.filter(ImageFilter.GaussianBlur(5))).convert('RGB')
d=ImageDraw.Draw(im)
house_rng=random.Random(147032)

# Stone plinth, behind the entire wooden frame.
d.polygon([(143,578),(337,578),(349,599),(342,611),(138,611),(131,599)],fill='#535d4c',outline='#414b3f')
d.polygon([(138,607),(342,607),(338,613),(142,613)],fill='#39463b')
d.line((146,612,334,612),fill='#303c32',width=2)
d.polygon([(137,589),(343,589),(347,600),(133,600)],fill='#9a9b7d',outline='#606c59')
d.line((137,591,343,591),fill='#c4b99a',width=2)
for x in range(147,338,25):
    d.line((x,593,x-3,599),fill='#737d69')

# Plaster wall and structural beams form one continuous facade.
d.rectangle((148,452,332,587),fill='#4c4031',outline='#30392f',width=3)
d.rectangle((154,460,326,579),fill='#c7bd9c')
for _ in range(1350):
    x,y=house_rng.randrange(155,326),house_rng.randrange(462,578)
    d.point((x,y),fill=house_rng.choice(['#c2b998','#c9c09f','#beb493','#cfc4a2']))
d.polygon([(154,460),(170,460),(170,577),(154,577)],fill='#aaa68b')
d.line((171,474,171,576),fill='#b3ab90',width=3)
d.polygon([(315,460),(326,460),(326,577),(315,577)],fill='#aba48a')
d.rectangle((153,460,327,468),fill='#a49e83')
d.rectangle((155,468,325,473),fill='#b8ad8e')
d.line((157,474,323,474),fill='#dfd1aa')
d.rectangle((151,577,329,586),fill='#65523c')
d.line((153,578,327,578),fill='#9d8968',width=2)
for x in (151,200,280,329):
    d.rectangle((x-3,458,x+3,583),fill='#604a34')
    d.line((x-1,460,x-1,579),fill='#957352',width=2)
    d.line((x+3,460,x+3,582),fill='#3a352c')

# Warm paper lattice windows; modest size and asymmetry of light keep it lived-in.
for x in (163,292):
    # Small wooden shutters make the building read as a home.
    d.rectangle((x-9,490,x-5,534),fill='#6b5139')
    d.line((x-8,492,x-8,532),fill='#a3815b')
    d.rectangle((x+29,490,x+33,534),fill='#624b35')
    d.line((x+30,492,x+30,532),fill='#9c7954')
    d.rectangle((x-3,490,x+27,533),fill='#493d30',outline='#302f28',width=2)
    d.line((x-1,492,x-1,530),fill='#a58b67',width=2)
    d.rectangle((x+1,494,x+23,529),fill='#c6b48c')
    d.rectangle((x+2,495,x+22,505),fill='#d7c59a')
    for dx in (7,15):d.line((x+dx,494,x+dx,529),fill='#806a4b',width=1)
    for y in (506,518):d.line((x+1,y,x+23,y),fill='#806a4b',width=1)
    d.rectangle((x-4,533,x+28,536),fill='#594631')
    d.line((x-3,533,x+27,533),fill='#ae956e')
    d.rectangle((x+2,539,x+22,542),fill='#8e7b5d')
    d.line((x+3,539,x+21,539),fill='#c1ad85')
    d.rectangle((x+7,546,x+17,550),fill='#6b5941')
    d.line((x+8,546,x+16,546),fill='#ad966e')
    d.line((x+9,545,x+7,542),fill='#69805c',width=2)
    d.line((x+13,545,x+15,541),fill='#788a61',width=2)

# Double door and transom align with the existing hut hotspot.
d.rectangle((207,474,273,585),fill='#332f27',outline='#453a2d',width=2)
d.rectangle((212,480,268,582),fill='#76543a')
for x in range(214,268,7):
    d.line((x,498,x,580),fill='#694b32')
d.rectangle((215,503,236,550),outline='#493b2d',width=2)
d.rectangle((244,503,265,550),outline='#493b2d',width=2)
d.line((217,505,234,505),fill='#a18058')
d.line((246,505,263,505),fill='#a18058')
d.line((216,555,235,555),fill='#a18058')
d.line((245,555,264,555),fill='#a18058')
d.rectangle((212,480,268,494),fill='#b29d75')
for x in range(218,267,8):d.line((x,481,x,493),fill='#624f39',width=2)
d.line((211,496,269,496),fill='#443728',width=3)
d.line((240,498,240,581),fill='#413428',width=3)
for x in (234,246):d.rectangle((x,540,x+2,543),fill='#d1b67d')
d.line((213,574,267,574),fill='#49392b',width=3)

# Hipped roof: a broad unified silhouette with dark under-eave and vertically
# coursed muted green-grey tiles, echoing nearby maps without temple finials.
d.polygon([(119,448),(163,392),(185,377),(295,377),(317,392),(361,448),(355,460),(125,460)],fill='#293a34',outline='#202e29')
d.polygon([(128,444),(168,397),(186,385),(294,385),(312,397),(352,444),(346,450),(134,450)],fill='#4d6356')
d.polygon([(168,397),(186,385),(294,385),(312,397),(337,444),(143,444)],fill='#66796a')
d.polygon([(128,444),(168,397),(186,385),(143,444)],fill='#465d50')
d.polygon([(294,385),(312,397),(352,444),(337,444)],fill='#394f45')
d.line((185,380,295,380),fill='#889687',width=3)
d.line((182,383,298,383),fill='#344a3e',width=2)
for y in (395,401,408,416,425,435,444):
    t=(y-385)/59
    left=round(185-57*t);right=480-left
    d.line((left,y,right,y),fill='#344b40',width=2)
    for x in range(left+5,right-4,9):
        # The left and right roof planes catch different amounts of light.
        if x<left+19: shades=['#526c5a','#6b806b']
        elif x>right-19: shades=['#435e50','#607668']
        else: shades=['#809482','#718b79','#92a28c']
        d.line((x,y+2,x-1,y+4),fill=house_rng.choice(shades),width=2)
        if house_rng.random()<.28:d.point((x+2,y+2),fill='#9aa98f')
# Narrow tile rolls radiate from the ridge down the roof, interrupted by each
# course rather than a regular screen-wide grid.
for ridge_x in range(187,294,7):
    for y0,y1 in ((389,394),(397,400),(403,407),(410,415),(418,424),(427,434),(437,443)):
        x0=round(240+(ridge_x-240)*(1+.62*(y0-385)/59))
        x1=round(240+(ridge_x-240)*(1+.62*(y1-385)/59))
        d.line((x0,y0,x1,y1),fill=house_rng.choice(['#435a4c','#4c6253','#536b5b']),width=2)
        if house_rng.random()<.72:d.line((x0+1,y0,x1+1,y1-1),fill='#849682')
d.line((127,449,353,449),fill='#26352e',width=5)
d.line((131,453,349,453),fill='#85927c',width=2)
d.rectangle((135,456,345,465),fill='#463e30')
d.rectangle((139,465,341,470),fill='#302f27')
d.line((137,457,343,457),fill='#ad9b77',width=2)
d.line((140,464,340,464),fill='#927c5d')
for x in range(151,335,23):
    d.polygon([(x-3,465),(x+3,465),(x+2,471),(x-2,471)],fill='#6e5940')
    d.line((x-2,466,x+2,466),fill='#b19b73')

# A shallow central stair makes the approach readable at actual actor scale.
d.polygon([(211,600),(269,600),(282,620),(198,620)],fill='#9c9b80',outline='#656e5b')
for y,left in ((603,209),(609,205),(615,201),(620,198)):
    d.line((left,y,480-left,y),fill='#d1c5a6',width=2)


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

# Composite only the house and its immediate grounding into the preserved master.
# Every meadow, road, field and decoration pixel outside this box stays identical.
master = Image.open(ROOT/'v2-art'/'home-original-master.png').convert('RGB')
if master.size != (W,H):
    raise SystemExit('original home master dimensions changed')
house_box = (110, 370, 370, 645)  # half-open pixel coordinates
master.paste(im.crop(house_box), house_box[:2])
im = master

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
