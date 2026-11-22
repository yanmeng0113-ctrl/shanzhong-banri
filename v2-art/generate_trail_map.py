"""Draw the 林下小径 plate from code and existing project props. No image API.

Usage: python v2-art/generate_trail_map.py OUTPUT_DIR
Writes map_trail.png, lossless map_trail.webp, map_trail_x3.png,
and map_trail_annotated_x3.png. 480x856 world pixels. Refuses to overwrite.
"""
from pathlib import Path
import math
import random
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
if len(sys.argv) != 2:
    raise SystemExit('usage: python v2-art/generate_trail_map.py OUTPUT_DIR')
out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
names = ['map_trail.png', 'map_trail.webp', 'map_trail_x3.png', 'map_trail_annotated_x3.png']
for name in names:
    if (out / name).exists():
        raise SystemExit('refusing to overwrite ' + str(out / name))

W, H = 480, 856
rng = random.Random(20261121)
spr = ROOT / 'v2/assets/spr'

def load_spr(name):
    return Image.open(spr / name).convert('RGBA')

props = {k: load_spr('d_' + k + '.png') for k in ('fern', 'flower_p', 'flower_w', 'grass', 'moss', 'rocks', 'shoots', 'shrub', 'steps')}

# Ground: darker forest floor, slightly cooler near the bottom.
im = Image.new('RGB', (W, H), '#2a3824')
pix = im.load()
coarse = Image.frombytes('L', (30, 54), bytes(rng.randrange(50, 200) for _ in range(30 * 54))).resize((W, H), Image.Resampling.BILINEAR)
fine = Image.frombytes('L', (120, 214), bytes(rng.randrange(40, 210) for _ in range(120 * 214))).resize((W, H), Image.Resampling.BILINEAR)
cp, fp = coarse.load(), fine.load()
for y in range(H):
    t = y / (H - 1)
    base = (38 + t * 8, 48 - t * 6, 32 - t * 8)
    for x in range(W):
        shade = (cp[x, y] - 128) * 0.42 + (fp[x, y] - 128) * 0.18 + rng.randrange(-4, 5)
        edge = min(x, W - 1 - x)
        wall = max(0, 1 - edge / 70) * 18
        pix[x, y] = (
            int(max(0, min(255, base[0] + shade - wall))),
            int(max(0, min(255, base[1] + shade - wall * 0.8))),
            int(max(0, min(255, base[2] + shade - wall * 0.6))),
        )

d = ImageDraw.Draw(im)
litter = ['#3a4a2c', '#445432', '#334028', '#4a5a36', '#2c3822']
for _ in range(7000):
    x, y = rng.randrange(W), rng.randrange(H)
    d.point((x, y), fill=litter[rng.randrange(len(litter))])

# Center path: entrance at top, three widening clearings, ending in a stone hollow.
# World pixels; later combat can reuse these as encounter zones.
path = [
    (240, 0), (242, 40), (238, 80),
    (220, 130), (200, 170), (210, 210), (240, 230),  # mist clearing
    (270, 270), (290, 310), (270, 350),
    (230, 390), (200, 430), (220, 470), (250, 500),  # frog clearing
    (280, 540), (260, 580),
    (230, 630), (210, 680), (230, 730), (248, 780), (240, 856),  # boss
]
clearings = [
    (216, 200, 78),
    (228, 445, 86),
    (236, 700, 100),
]

def stroke_path(width, color):
    d.line(path, fill=color, width=width, joint='curve')
    for x, y in path:
        rr = width // 2
        d.ellipse((x - rr, y - rr, x + rr, y + rr), fill=color)
    for cx, cy, cr in clearings:
        d.ellipse((cx - cr, cy - cr, cx + cr, cy + cr), fill=color)

for width, color in ((92, '#6a5b40'), (80, '#8a7350'), (66, '#a48a5e'), (52, '#b59a6c')):
    stroke_path(width, color)

# Path grit and worn earth.
for _ in range(2800):
    x, y = rng.randrange(W), rng.randrange(H)
    dx, nearest = 999, None
    for px, py in path:
        dist = abs(x - px) + abs(y - py) * 0.55
        if dist < dx:
            dx, nearest = dist, (px, py)
    in_clear = any((x - cx) ** 2 + (y - cy) ** 2 <= (cr + 8) ** 2 for cx, cy, cr in clearings)
    if dx < 44 or in_clear:
        d.point((x, y), fill=rng.choice(['#c4b07a', '#9a8358', '#d0be8e', '#8b7349', '#b39a6a']))

# Stone steps at the top entrance, back toward 山脚岔路口.
steps = props['steps']
for i, (sx, sy) in enumerate(((228, 18), (232, 28), (226, 38), (234, 48))):
    im.paste(steps, (sx - steps.width // 2 + (i % 2), sy), steps)

# A low stone threshold and two posts mark the return to the fork.
d.rounded_rectangle((200, 8, 280, 22), radius=3, fill='#5a5c4c', outline='#3e4036', width=2)
d.rectangle((206, 2, 214, 26), fill='#4a4c40')
d.rectangle((266, 2, 274, 26), fill='#4a4c40')
d.rectangle((208, 3, 212, 10), fill='#7a7c6c')
d.rectangle((268, 3, 272, 10), fill='#7a7c6c')

# Puddle in the frog clearing.
puddle = Image.new('RGBA', (W, H), (0, 0, 0, 0))
pd = ImageDraw.Draw(puddle)
pd.ellipse((188, 448, 268, 492), fill=(52, 74, 72, 160))
pd.ellipse((198, 454, 258, 486), fill=(70, 96, 92, 120))
pd.ellipse((210, 460, 236, 472), fill=(190, 210, 200, 50))
im = Image.alpha_composite(im.convert('RGBA'), puddle).convert('RGB')
d = ImageDraw.Draw(im)

# Mossy boulders in the boss hollow.
def boulder(cx, cy, rx, ry, fill, edge):
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=fill, outline=edge)
    d.ellipse((cx - rx // 2, cy - ry, cx + rx // 3, cy - ry // 4), fill=None, outline='#9aa08c')
    for _ in range(rx):
        x = cx + rng.randrange(-rx + 2, rx - 1)
        y = cy + rng.randrange(-ry + 2, ry - 1)
        if (x - cx) ** 2 / (rx * rx) + (y - cy) ** 2 / (ry * ry) <= 0.85:
            d.point((x, y), fill=rng.choice(['#6e7260', '#8a8c78', '#5a5e4e', '#7a7e68']))

boulder(150, 690, 34, 22, '#6a6c5a', '#434538')
boulder(330, 710, 40, 26, '#616354', '#3d3f34')
boulder(200, 760, 28, 18, '#585a4c', '#383a30')
boulder(290, 640, 24, 16, '#6e7060', '#45473c')
# A low mossy ridge at the end of the path, not a building.
d.polygon([(120, 820), (180, 790), (260, 800), (340, 785), (400, 825), (360, 850), (140, 850)], fill='#3f4a32', outline='#2c3324')
d.polygon([(160, 818), (210, 800), (270, 808), (330, 798), (370, 822)], fill='#5a6a3e')

def stamp(name, x, y, flip=False):
    p = props[name]
    if flip:
        p = p.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    im.paste(p, (int(x - p.width // 2), int(y - p.height + 2)), p)

# Ground props along path edges and clearings.
for _ in range(28):
    stamp('moss', rng.randrange(90, 390), rng.choice([180, 210, 240, 420, 460, 500, 650, 700, 740, 780]))
for _ in range(22):
    stamp('rocks', rng.randrange(70, 410), rng.randrange(90, 830))
for _ in range(40):
    stamp('grass', rng.randrange(40, 440), rng.randrange(60, 840))
for _ in range(16):
    stamp(rng.choice(['flower_w', 'flower_p', 'shoots']), rng.randrange(80, 400), rng.randrange(120, 800))

d = ImageDraw.Draw(im)

def tree(cx, cy, scale, shade):
    tw = max(3, int(5 * scale))
    th = int(28 * scale)
    trunk = '#4a3828' if shade == 'lit' else '#2e241c'
    d.rectangle((cx - tw // 2, cy - th, cx + tw // 2, cy), fill=trunk)
    d.line((cx - tw // 2, cy - th, cx - tw // 2, cy), fill='#6a5038')
    canopies = [
        (0, -th - int(10 * scale), int(22 * scale), int(16 * scale)),
        (-int(12 * scale), -th - int(2 * scale), int(16 * scale), int(12 * scale)),
        (int(11 * scale), -th - int(1 * scale), int(15 * scale), int(12 * scale)),
        (0, -th + int(6 * scale), int(18 * scale), int(11 * scale)),
    ]
    pal = {
        'lit': [('#3f542c', '#2a3a1e'), ('#4c6434', '#314226'), ('#5a7340', '#3a4c2a')],
        'mid': [('#324428', '#1f2c1a'), ('#3b5030', '#243424'), ('#455834', '#2a3a22')],
        'dark': [('#24321c', '#152016'), ('#2c3c22', '#1a2618'), ('#334628', '#1e2c1a')],
    }[shade]
    for i, (ox, oy, rx, ry) in enumerate(canopies):
        fill, edge = pal[i % len(pal)]
        d.ellipse((cx + ox - rx, cy + oy - ry, cx + ox + rx, cy + oy + ry), fill=fill, outline=edge)

# Side walls of trees, denser and darker toward the edges and the far end.
spots = []
for y in range(20, H, 18):
    depth = y / H
    for side, sign in (('l', -1), ('r', 1)):
        base = 36 if side == 'l' else 444
        for k in range(3):
            x = base + sign * rng.randrange(0, 28 + k * 16)
            yy = y + rng.randrange(-6, 7)
            if 150 < x < 330 and any((x - cx) ** 2 + (yy - cy) ** 2 < (cr + 20) ** 2 for cx, cy, cr in clearings):
                continue
            if abs(x - 240) < 46 and not any((x - cx) ** 2 + (yy - cy) ** 2 < (cr + 10) ** 2 for cx, cy, cr in clearings):
                # keep the connecting path open
                if abs(x - 240) < 38:
                    continue
            shade = 'dark' if (k == 0 or depth > 0.62) else ('mid' if k == 1 else 'lit')
            scale = (1.15 if k == 0 else 0.85 if k == 1 else 0.6) + depth * 0.15
            spots.append((yy, x, scale, shade))
# A few mid-ground trees framing clearings, not blocking the path center.
for cx, cy, cr in clearings:
    spots.append((cy - cr + 8, cx - cr - 18, 1.05, 'mid'))
    spots.append((cy - cr + 10, cx + cr + 18, 1.0, 'mid'))

spots.sort()
for yy, x, scale, shade in spots:
    tree(int(x), int(yy), scale, shade)

# Ferns and shrubs after trees so they sit in front of trunks.
d = ImageDraw.Draw(im)
# paste after tree drawing: need to re-bind because we drew on im
for _ in range(26):
    x = rng.choice(list(range(20, 90)) + list(range(390, 460)))
    y = rng.randrange(80, 840)
    stamp(rng.choice(['fern', 'shrub']), x, y, flip=rng.random() < 0.5)

# Soft mist over the first clearing only.
mist = Image.new('RGBA', (W, H), (0, 0, 0, 0))
md = ImageDraw.Draw(mist)
md.ellipse((140, 140, 300, 280), fill=(210, 220, 214, 38))
md.ellipse((160, 160, 290, 250), fill=(230, 234, 228, 28))
im = Image.alpha_composite(im.convert('RGBA'), mist.filter(ImageFilter.GaussianBlur(3))).convert('RGB')

# A thin shaft of warmer light in the entrance gap.
light = Image.new('RGBA', (W, H), (0, 0, 0, 0))
ld = ImageDraw.Draw(light)
ld.polygon([(210, 0), (270, 0), (255, 90), (225, 90)], fill=(220, 210, 160, 28))
im = Image.alpha_composite(im.convert('RGBA'), light.filter(ImageFilter.GaussianBlur(4))).convert('RGB')

png = out / 'map_trail.png'
webp = out / 'map_trail.webp'
im.save(png, optimize=True)
im.save(webp, format='WEBP', lossless=True, method=6, exact=True)
with Image.open(webp) as actual:
    if actual.convert('RGB').tobytes() != im.tobytes():
        raise SystemExit('lossless WebP mismatch')

x3 = im.resize((W * 3, H * 3), Image.Resampling.NEAREST)
x3_path = out / 'map_trail_x3.png'
x3.save(x3_path, optimize=True)

# Annotated review plate: labels only, no monsters, so the clean map can ship later.
ann = x3.convert('RGB')
ad = ImageDraw.Draw(ann, 'RGBA')
font_path = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'
title_font = ImageFont.truetype(font_path, 42, index=0)
label_font = ImageFont.truetype(font_path, 28, index=0)
note_font = ImageFont.truetype(font_path, 22, index=0)

def label(wx, wy, text, anchor='mm'):
    x, y = wx * 3, wy * 3
    bbox = ad.textbbox((x, y), text, font=label_font, anchor=anchor)
    pad = 10
    box = (bbox[0] - pad, bbox[1] - pad, bbox[2] + pad, bbox[3] + pad)
    ad.rounded_rectangle(box, radius=8, fill=(32, 28, 22, 200), outline=(233, 179, 106, 220), width=2)
    ad.text((x, y), text, font=label_font, fill='#fff3d6', anchor=anchor)

label(240, 28, '入口 · 回山脚岔路口')
label(240, 210, '第一段空地 · 雾团兽')
label(228, 445, '第二段空地 · 岩背蛙')
label(236, 700, '第三段空地 · 苔石巨兽')

bar_h = 168
canvas = Image.new('RGB', (W * 3, H * 3 + bar_h), '#1d1813')
canvas.paste(ann, (0, 0))
cd = ImageDraw.Draw(canvas)
cd.rectangle((0, H * 3, W * 3, H * 3 + bar_h), fill='#1d1813')
cd.text((40, H * 3 + 22), '林下小径（预览）', font=title_font, fill='#e9b36a')
cd.text((40, H * 3 + 78), '程序绘制，480×856，与现有地图同尺寸。这是看布局的预览，尚未接入现网，也还没有小怪/首领独立素材包。', font=note_font, fill='#e9d5b1')
cd.text((40, H * 3 + 112), '上端接山脚岔路口「下山」；中轴土路可走；两侧密林为视觉挡墙。战斗、装备与干粮都还没做。', font=note_font, fill='#e9d5b1')
ann_path = out / 'map_trail_annotated_x3.png'
canvas.save(ann_path, optimize=True)
print(f'{png} / {webp}  {W}x{H}, WebP pixels verified')
print(f'{x3_path}  {x3.size[0]}x{x3.size[1]}')
print(f'{ann_path}  {canvas.size[0]}x{canvas.size[1]}')
