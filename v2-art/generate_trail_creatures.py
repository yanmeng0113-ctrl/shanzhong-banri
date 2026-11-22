"""Procedural pixel creatures for 林下小径. No image API. Fixed seed.

Usage: python v2-art/generate_trail_creatures.py OUTPUT_DIR
Writes mob and boss folders, overviews, self-check reports, and two ZIP packs.
Refuses to overwrite existing ZIP files.
"""
from __future__ import annotations

import hashlib
import json
import random
import sys
import zipfile
from collections import OrderedDict
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SEED = 20261121
ROOT = Path(__file__).resolve().parent.parent
INK = (32, 30, 26, 255)
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'

# --- pixel canvas ---------------------------------------------------------

class Pix:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        self.px = self.im.load()

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[x, y]
        return (0, 0, 0, 0)

    def put(self, x, y, c):
        if not (0 <= x < self.w and 0 <= y < self.h):
            return
        r, g, b, a = c
        if a <= 0:
            return
        if a >= 255:
            self.px[x, y] = (r, g, b, 255)
            return
        br, bg, bb, ba = self.px[x, y]
        out_a = a + ba * (255 - a) // 255
        if out_a == 0:
            self.px[x, y] = (0, 0, 0, 0)
            return
        def ch(s, d):
            return (s * a + d * ba * (255 - a) // 255) // out_a
        self.px[x, y] = (ch(r, br), ch(g, bg), ch(b, bb), out_a)

    def disk(self, cx, cy, rx, ry, c):
        rx, ry = max(1, int(round(rx))), max(1, int(round(ry)))
        for y in range(int(cy) - ry - 1, int(cy) + ry + 2):
            for x in range(int(cx) - rx - 1, int(cx) + rx + 2):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                    self.put(x, y, c)

    def rect(self, x0, y0, x1, y1, c):
        x0, x1 = sorted((int(x0), int(x1)))
        y0, y1 = sorted((int(y0), int(y1)))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.put(x, y, c)

    def outline(self, color=INK, min_a=80):
        marks = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[x, y][3] < min_a:
                    continue
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if not (0 <= nx < self.w and 0 <= ny < self.h) or self.px[nx, ny][3] < min_a:
                        marks.append((nx, ny))
        for x, y in marks:
            if 0 <= x < self.w and 0 <= y < self.h and self.px[x, y][3] < min_a:
                self.put(x, y, color)

    def flash(self, amount=70):
        for y in range(self.h):
            for x in range(self.w):
                r, g, b, a = self.px[x, y]
                if a:
                    self.px[x, y] = (min(255, r + amount), min(255, g + amount), min(255, b + amount), a)

    def scale_alpha(self, k):
        for y in range(self.h):
            for x in range(self.w):
                r, g, b, a = self.px[x, y]
                self.px[x, y] = (r, g, b, max(0, min(255, int(a * k))))

    def zero_rgb_if_transparent(self):
        for y in range(self.h):
            for x in range(self.w):
                r, g, b, a = self.px[x, y]
                if a == 0:
                    self.px[x, y] = (0, 0, 0, 0)

    def bbox(self, min_a=1):
        box = self.im.getbbox()
        if not box:
            return None
        # getbbox uses a>0
        return box

    def on_border(self, min_a=1):
        hits = []
        w, h = self.w, self.h
        for x in range(w):
            if self.px[x, 0][3] >= min_a:
                hits.append((x, 0))
            if self.px[x, h - 1][3] >= min_a:
                hits.append((x, h - 1))
        for y in range(h):
            if self.px[0, y][3] >= min_a:
                hits.append((0, y))
            if self.px[w - 1, y][3] >= min_a:
                hits.append((w - 1, y))
        return hits


# --- mist beast -----------------------------------------------------------

def draw_mist(pose):
    """64x64 雾团兽, 3/4 view, default facing right. feet at y=60."""
    p = Pix(64, 64)
    cx, fy = 32 + pose.get('ox', 0), 60
    bob = pose.get('bob', 0)
    sx, sy = pose.get('sx', 1), pose.get('sy', 1)
    lean = pose.get('lean', 0)
    puff = pose.get('puff', 1)
    fade = pose.get('fade', 1)
    trail = pose.get('trail', 0)
    core = pose.get('core', 0)
    cy = fy - 18 + bob - pose.get('lift', 0)

    def C(rgb, a=255):
        return (rgb[0], rgb[1], rgb[2], max(0, min(255, int(a * fade))))

    body = (176, 194, 186)
    dark = (110, 128, 120)
    light = (214, 224, 218)
    wispf = (200, 214, 206)
    corec = (234, 238, 232)

    # trailing wisps when dashing / moving
    if trail:
        for i, (tx, ty, r) in enumerate(((-10, -6, 5), (-16, -2, 4), (-22, 2, 3))):
            p.disk(cx + tx * trail + lean * 2, cy + ty + bob, r * puff, r * puff * 0.9, C(wispf, 70 - i * 16))

    rx, ry = 13 * sx * puff, 15 * sy * puff
    p.disk(cx + lean, cy, rx + 4, ry + 3, C(wispf, 100))
    p.disk(cx + lean, cy, rx, ry, C(body, 235))
    p.disk(cx + lean - 3, cy - 3, rx * 0.55, ry * 0.5, C(light, 220))
    p.disk(cx + lean + 2, cy + 4, rx * 0.7, ry * 0.55, C(dark, 180))
    if core:
        p.disk(cx + lean, cy, 5 + core, 6 + core, C(corec, 240))

    # 貉-like ears / tufts
    ear = 5 * puff
    p.disk(cx + lean - 8, cy - ry + 2, ear * 0.7, ear, C(body, 230))
    p.disk(cx + lean + 7, cy - ry + 1, ear * 0.65, ear * 0.9, C(body, 230))
    p.disk(cx + lean - 8, cy - ry + 1, 2, 2, C(dark, 220))

    # snout
    p.disk(cx + lean + int(9 * sx), cy + 1, 4, 3, C(light, 240))
    p.put(cx + lean + int(11 * sx), cy + 1, C(INK, 255))

    # eyes
    blink = pose.get('blink', 0)
    ex, ey = cx + lean - 2, cy - 3
    if blink:
        p.rect(ex - 4, ey, ex - 1, ey, INK)
        p.rect(ex + 2, ey, ex + 5, ey, INK)
    else:
        p.disk(ex - 3, ey, 2, 2, INK)
        p.disk(ex + 4, ey, 2, 2, INK)
        p.put(ex - 3, ey - 1, C((240, 242, 238)))
        p.put(ex + 4, ey - 1, C((240, 242, 238)))

    # small paws
    p.disk(cx + lean - 6, fy - 5, 3, 2, C(dark, 230))
    p.disk(cx + lean + 6, fy - 5, 3, 2, C(dark, 230))

    if pose.get('dash_lines'):
        for i in range(3):
            y = cy - 6 + i * 5
            p.rect(cx + lean - 16 - i, y, cx + lean - 8 - i, y, C(wispf, 160))
        # pointed front so the charge reads as a rush, not a still blob
        p.disk(cx + lean + int(12 * sx), cy, 5, 4, C(light, 230))
        p.disk(cx + lean + int(16 * sx), cy, 3, 3, C(body, 230))

    if not pose.get('no_outline'):
        p.outline(INK, min_a=110)
    if pose.get('hit_flash'):
        p.flash(80)
        p.outline((90, 90, 80, 255), min_a=90)
    p.zero_rgb_if_transparent()
    return p


def mist_frames():
    rows = OrderedDict()
    # idle
    rows['idle'] = [
        dict(bob=0, puff=1.00),
        dict(bob=-1, puff=1.06),
        dict(bob=0, puff=1.10, blink=1),
        dict(bob=1, puff=1.02),
    ]
    rows['move'] = [
        dict(bob=-1, lean=1, puff=1.02, trail=0.6, ox=-1),
        dict(bob=0, lean=2, puff=1.04, trail=0.9, ox=0),
        dict(bob=-1, lean=1, puff=1.00, trail=1.0, ox=1),
        dict(bob=0, lean=2, puff=1.05, trail=0.7, ox=0),
    ]
    rows['telegraph'] = [
        dict(puff=0.92, lean=-1, core=0),
        dict(puff=0.84, lean=-2, core=1),
        dict(puff=0.78, lean=-3, core=2, sx=0.9, sy=1.1),
        dict(puff=0.86, lean=2, core=3, sx=1.15, sy=0.9),
    ]
    rows['attack'] = [
        dict(sx=1.35, sy=0.72, lean=3, puff=0.92, trail=0.8, dash_lines=1, ox=-3),
        dict(sx=1.48, sy=0.64, lean=4, puff=0.88, trail=1.0, dash_lines=1, ox=-4, core=1),
        dict(sx=1.36, sy=0.74, lean=3, puff=0.92, trail=0.8, dash_lines=1, ox=-3),
        dict(sx=1.12, sy=0.90, lean=2, puff=1.00, trail=0.4, ox=-1),
    ]
    rows['hit'] = [
        dict(ox=-2, bob=-1, puff=1.12, hit_flash=1, sx=1.1, sy=0.85),
        dict(ox=-3, bob=0, puff=1.16, hit_flash=1, sx=1.15, sy=0.8),
        dict(ox=-1, bob=1, puff=1.04, sx=0.95, sy=1.05),
    ]
    rows['exit'] = [
        dict(puff=1.06, fade=0.9, trail=0.3, lift=1),
        dict(puff=1.12, fade=0.65, trail=0.5, lift=3),
        dict(puff=1.16, fade=0.4, trail=0.6, lean=1, lift=5, no_outline=1),
        dict(puff=1.20, fade=0.18, trail=0.4, lift=6, no_outline=1),
    ]
    frames = []
    labels = []
    for name, poses in rows.items():
        row = []
        for po in poses:
            row.append(draw_mist(po).im)
        frames.append(row)
        labels.append(name)
    meta = {
        'id': 'mist', 'name_zh': '雾团兽',
        'frameWidth': 64, 'frameHeight': 64, 'columns': 4, 'rows': 6,
        'spacing': 0, 'margin': 0,
        'anchor': {'x': 32, 'y': 60, 'xOrigin': 0.5, 'yOrigin': 0.9375, 'note': '脚底线 y=60，水平中心 x=32'},
        'animations': {
            'idle': {'row': 0, 'frames': 4, 'fps': 5, 'loop': True, 'use': '待机呼吸、雾团轻微起伏'},
            'move': {'row': 1, 'frames': 4, 'fps': 7, 'loop': True, 'use': '移动、漂移接近'},
            'telegraph': {'row': 2, 'frames': 4, 'fps': 7, 'loop': False, 'use': '蓄力预警：身体收紧、核心发亮、前倾'},
            'attack': {'row': 3, 'frames': 4, 'fps': 10, 'loop': False, 'use': '冲撞：身体拉长向前冲，带拖尾'},
            'hit': {'row': 4, 'frames': 3, 'fps': 8, 'loop': False, 'use': '受击闪白、后坐'},
            'exit': {'row': 5, 'frames': 4, 'fps': 6, 'loop': False, 'use': '退场：雾团散开淡出'},
        }
    }
    return frames, labels, meta


# --- rock frog ------------------------------------------------------------

def draw_frog(pose):
    p = Pix(64, 64)
    cx, fy = 32 + pose.get('ox', 0), 60
    bob = pose.get('bob', 0)
    crouch = pose.get('crouch', 0)
    air = pose.get('air', 0)
    squash = pose.get('squash', 0)
    fade = pose.get('fade', 1)
    tilt = pose.get('tilt', 0)
    cy = fy - 14 - air + bob + crouch * 3

    def C(rgb, a=255):
        return (rgb[0], rgb[1], rgb[2], max(0, min(255, int(a * fade))))

    body, bd, bl = (90, 115, 64), (55, 76, 40), (122, 148, 90)
    belly = (199, 189, 156)
    rock, rl, rd = (106, 108, 90), (138, 140, 120), (67, 69, 56)

    # shadow when jumping
    if air:
        sh = max(2, 8 - air // 3)
        p.disk(cx, fy - 1, sh + 2, 2, C((40, 40, 32), 70))

    sx = 1 + squash * 0.25
    sy = 1 - squash * 0.28 - crouch * 0.12
    # legs
    ly = fy - 3 - air + crouch
    if pose.get('legs_extend'):
        p.rect(cx - 11, cy + 6, cx - 8, ly, C(bd))
        p.rect(cx + 8, cy + 6, cx + 11, ly, C(bd))
        p.disk(cx - 11, ly, 4, 2, C(bd))
        p.disk(cx + 11, ly, 4, 2, C(bd))
    else:
        p.disk(cx - 10, ly - 1, 5, 3, C(bd))
        p.disk(cx + 10, ly - 1, 5, 3, C(bd))
        p.disk(cx - 12, ly, 3, 2, C(INK if False else bd))
        p.disk(cx + 12, ly, 3, 2, C(bd))

    # body
    p.disk(cx + tilt, cy, 16 * sx, 11 * sy, C(body))
    p.disk(cx + tilt, cy + 3, 11 * sx, 7 * sy, C(belly))
    p.disk(cx + tilt - 4, cy - 3, 6, 4, C(bl, 200))

    # rock plates on back
    lift = pose.get('rock_lift', 0)
    plates = [(-7, -8 - lift, 5, 4), (0, -10 - lift, 6, 5), (7, -8 - lift, 5, 4)]
    for px, py, rx, ry in plates:
        p.disk(cx + tilt + px, cy + py, rx, ry, C(rock))
        p.disk(cx + tilt + px - 1, cy + py - 1, max(1, rx - 2), max(1, ry - 2), C(rl, 200))

    # head / eyes
    hx, hy = cx + tilt + 2, cy - 2
    p.disk(hx + 8, hy - 2, 6, 5, C(body))
    if pose.get('blink'):
        p.rect(hx + 6, hy - 3, hx + 12, hy - 3, INK)
    else:
        p.disk(hx + 6, hy - 3, 3, 3, C((233, 223, 191)))
        p.disk(hx + 10, hy - 3, 3, 3, C((233, 223, 191)))
        p.disk(hx + 6, hy - 3, 1, 1, INK)
        p.disk(hx + 10, hy - 3, 1, 1, INK)
        p.put(hx + 7, hy - 4, C((255, 255, 250)))
    # mouth
    p.rect(hx + 9, hy + 2, hx + 12, hy + 2, C(bd))

    if pose.get('dust'):
        for dx, dy in ((-14, 0), (-8, 1), (8, 1), (14, 0), (0, 1)):
            p.disk(cx + dx, fy - 2 + dy, 2, 1, C((180, 170, 140), 160))

    p.outline(INK, min_a=90)
    if pose.get('hit_flash'):
        p.flash(80)
    p.zero_rgb_if_transparent()
    return p


def frog_frames():
    rows = OrderedDict()
    rows['idle'] = [
        dict(bob=0),
        dict(bob=-1),
        dict(bob=0, blink=1),
        dict(bob=1),
    ]
    rows['move'] = [
        dict(crouch=1, bob=1),
        dict(air=10, legs_extend=1, bob=-1),
        dict(air=4, legs_extend=1),
        dict(squash=0.7, dust=1, bob=1),
    ]
    rows['telegraph'] = [
        dict(crouch=0.6, rock_lift=0),
        dict(crouch=1.0, rock_lift=1),
        dict(crouch=1.3, rock_lift=2, bob=1),
        dict(crouch=1.4, rock_lift=3, bob=1),
    ]
    rows['attack'] = [
        dict(crouch=0.2, legs_extend=1, air=4, rock_lift=1),
        dict(air=18, legs_extend=1, rock_lift=1),
        dict(air=8, legs_extend=1, squash=0.2),
        dict(air=0, squash=1.1, dust=1, bob=2, rock_lift=-1),
    ]
    rows['hit'] = [
        dict(ox=-2, tilt=-2, hit_flash=1, squash=0.4),
        dict(ox=-3, tilt=-3, hit_flash=1, squash=0.2, blink=1),
        dict(ox=-1, tilt=-1, squash=0.1),
    ]
    rows['exit'] = [
        dict(fade=0.9, rock_lift=-1, squash=0.3),
        dict(fade=0.65, rock_lift=-2, squash=0.5, bob=2),
        dict(fade=0.35, squash=0.7, bob=3, blink=1),
        dict(fade=0.16, squash=0.9, bob=4),
    ]
    frames, labels = [], []
    for name, poses in rows.items():
        frames.append([draw_frog(po).im for po in poses])
        labels.append(name)
    meta = {
        'id': 'frog', 'name_zh': '岩背蛙',
        'frameWidth': 64, 'frameHeight': 64, 'columns': 4, 'rows': 6,
        'spacing': 0, 'margin': 0,
        'anchor': {'x': 32, 'y': 60, 'xOrigin': 0.5, 'yOrigin': 0.9375, 'note': '脚底线 y=60，水平中心 x=32'},
        'animations': {
            'idle': {'row': 0, 'frames': 4, 'fps': 4, 'loop': True, 'use': '待机呼吸、眨眼'},
            'move': {'row': 1, 'frames': 4, 'fps': 8, 'loop': True, 'use': '短跳移动'},
            'telegraph': {'row': 2, 'frames': 4, 'fps': 7, 'loop': False, 'use': '蓄力预警：下蹲、背上石板抬起'},
            'attack': {'row': 3, 'frames': 4, 'fps': 10, 'loop': False, 'use': '跳砸：跃起（脚下有影）再落地砸出尘土'},
            'hit': {'row': 4, 'frames': 3, 'fps': 8, 'loop': False, 'use': '受击闪白、侧倾'},
            'exit': {'row': 5, 'frames': 4, 'fps': 6, 'loop': False, 'use': '退场：石板落下、身体沉入淡出'},
        }
    }
    return frames, labels, meta


# --- moss rock boss -------------------------------------------------------

def draw_boss(pose):
    p = Pix(112, 96)
    cx, fy = 56 + pose.get('ox', 0), 90
    bob = pose.get('bob', 0)
    twist = pose.get('twist', 0)
    fade = pose.get('fade', 1)
    squash = pose.get('squash', 0)
    cy = fy - 28 + bob + int(squash * 4)

    def C(rgb, a=255):
        return (rgb[0], rgb[1], rgb[2], max(0, min(255, int(a * fade))))

    st, sl, sd = (90, 92, 76), (126, 128, 108), (62, 64, 52)
    mo, ml, md = (90, 106, 62), (108, 130, 72), (63, 84, 44)
    eye = (233, 179, 106)
    eye_dim = (183, 130, 70)
    crack = (44, 51, 36)

    # shadow
    p.disk(cx, fy - 1, 22 - int(pose.get('air', 0) / 2), 4, C((30, 32, 24), 80))

    # hind legs
    p.disk(cx - 16 + twist, fy - 8, 7, 8, C(sd))
    p.disk(cx + 14 + twist, fy - 8, 7, 8, C(sd))
    p.disk(cx - 18 + twist, fy - 2, 6, 3, C(st))
    p.disk(cx + 16 + twist, fy - 2, 6, 3, C(st))

    # fore legs / arms
    arm = pose.get('arm', 'idle')  # idle, back, sweep, up, slam
    # left fore
    p.disk(cx - 20 + twist, fy - 12, 6, 7, C(st))
    p.disk(cx - 24 + twist, fy - 3, 6, 3, C(sd))
    # right fore (the sweep arm)
    if arm == 'back':
        p.disk(cx + 10 + twist, cy + 2, 6, 7, C(st))
        p.disk(cx + 18 + twist, cy - 8, 7, 6, C(sl))
        p.disk(cx + 22 + twist, cy - 12, 5, 5, C(st))
    elif arm == 'sweep':
        # extended almost horizontal to the right, kept inside a 1px margin
        p.disk(cx + 14 + twist, cy + 6, 6, 5, C(st))
        p.disk(cx + 26 + twist, cy + 4, 7, 5, C(sl))
        p.disk(cx + 36 + twist, cy + 3, 6, 4, C(st))
        p.disk(cx + 42 + twist, cy + 2, 4, 3, C(sd))
        if pose.get('arc'):
            for i, (ax, ay) in enumerate(((28, -6), (36, -2), (40, 4), (32, 8))):
                p.disk(cx + ax, cy + ay, 3, 2, C(sl, 100 - i * 15))
    elif arm == 'up':
        p.disk(cx - 16 + twist, cy - 10, 6, 6, C(st))
        p.disk(cx - 18 + twist, cy - 20, 5, 6, C(sl))
        p.disk(cx + 16 + twist, cy - 10, 6, 6, C(st))
        p.disk(cx + 18 + twist, cy - 20, 5, 6, C(sl))
    elif arm == 'slam':
        p.disk(cx - 22 + twist, fy - 10, 7, 6, C(st))
        p.disk(cx - 26 + twist, fy - 3, 7, 3, C(sd))
        p.disk(cx + 20 + twist, fy - 10, 7, 6, C(st))
        p.disk(cx + 24 + twist, fy - 3, 7, 3, C(sd))
    else:
        p.disk(cx + 18 + twist, fy - 12, 6, 7, C(st))
        p.disk(cx + 22 + twist, fy - 3, 6, 3, C(sd))

    # torso
    bw = 24 - int(squash * 2)
    bh = 18 - int(squash * 4)
    p.disk(cx + twist, cy, bw, bh, C(st))
    p.disk(cx + twist - 4, cy - 4, 10, 8, C(sl, 180))
    # moss on back / shoulders
    p.disk(cx + twist - 6, cy - 10, 10, 6, C(mo))
    p.disk(cx + twist + 8, cy - 9, 8, 5, C(md))
    p.disk(cx + twist, cy - 12, 7, 4, C(ml))
    # cracks
    p.rect(cx + twist - 2, cy - 4, cx + twist - 2, cy + 8, C(crack))
    p.rect(cx + twist + 6, cy - 2, cx + twist + 8, cy + 2, C(crack))

    # head
    hx, hy = cx + twist + 2, cy - 16
    p.disk(hx, hy, 11, 9, C(st))
    p.disk(hx - 2, hy - 2, 5, 4, C(sl, 200))
    p.disk(hx + 3, hy - 6, 5, 3, C(mo))
    # eye cleft
    ev = eye if pose.get('eye_bright', 1) else eye_dim
    if pose.get('eye_shut'):
        p.rect(hx + 3, hy - 1, hx + 8, hy - 1, C(crack))
    else:
        p.disk(hx + 5, hy, 3, 4, C(ev))
        p.put(hx + 5, hy - 1, C((255, 230, 180)))

    # floating / falling rocks for 落石 pattern
    rocks = pose.get('rocks')  # list of (dx,dy,r)
    if rocks:
        for dx, dy, r in rocks:
            p.disk(cx + dx, cy + dy, r, r - 1, C(st))
            p.disk(cx + dx - 1, cy + dy - 1, max(1, r - 2), max(1, r - 2), C(sl))
            p.outline  # drawn later

    if pose.get('dust'):
        for dx, dy in ((-28, 0), (-16, 1), (0, 2), (16, 1), (28, 0), (36, 1)):
            p.disk(cx + dx, fy - 2 + dy, 3, 2, C((170, 160, 130), 150))

    p.outline(INK, min_a=80)
    if pose.get('hit_flash'):
        p.flash(70)
    p.zero_rgb_if_transparent()
    return p


def boss_frames():
    rows = OrderedDict()
    rows['idle'] = [
        dict(bob=0, eye_bright=1),
        dict(bob=-1, eye_bright=1),
        dict(bob=0, eye_bright=0),
        dict(bob=1, eye_bright=1),
    ]
    rows['move'] = [
        dict(ox=-1, bob=1, squash=0.2),
        dict(ox=0, bob=-1),
        dict(ox=1, bob=1, squash=0.2),
        dict(ox=0, bob=-1),
    ]
    rows['telegraph_sweep'] = [
        dict(twist=-1, arm='idle'),
        dict(twist=-3, arm='back'),
        dict(twist=-4, arm='back', bob=1),
        dict(twist=-4, arm='back', bob=1, eye_bright=1),
    ]
    rows['attack_sweep'] = [
        dict(twist=0, arm='sweep', arc=1, ox=-2),
        dict(twist=1, arm='sweep', arc=1, ox=-3),
        dict(twist=2, arm='sweep', arc=1, ox=-2),
        dict(twist=1, arm='idle', squash=0.2, ox=-1),
    ]
    rows['telegraph_rocks'] = [
        dict(arm='up', rocks=[(-8, -28, 3), (4, -32, 4), (14, -26, 3)], bob=-1),
        dict(arm='up', rocks=[(-10, -34, 3), (4, -38, 4), (16, -32, 3)], bob=-1),
        dict(arm='up', rocks=[(-8, -36, 3), (3, -40, 4), (15, -34, 3)], bob=-2),
        dict(arm='up', rocks=[(-6, -34, 3), (4, -38, 4), (14, -32, 3)], bob=-1),
    ]
    rows['attack_rocks'] = [
        dict(arm='slam', rocks=[(-16, -8, 3), (0, -6, 4), (16, -10, 3)], squash=0.3),
        dict(arm='slam', rocks=[(-20, 8, 3), (2, 10, 4), (20, 8, 3)], squash=0.8, dust=1, bob=2),
        dict(arm='slam', rocks=[(-22, 12, 3), (0, 14, 4), (22, 12, 3)], squash=1.0, dust=1, bob=3),
        dict(arm='idle', squash=0.3, dust=1, bob=1),
    ]
    rows['hit'] = [
        dict(ox=-2, twist=-2, hit_flash=1, eye_shut=1, squash=0.3),
        dict(ox=-3, twist=-3, hit_flash=1, eye_shut=1, squash=0.2),
        dict(ox=-1, twist=-1, squash=0.1),
    ]
    rows['exit'] = [
        dict(fade=0.9, squash=0.3, bob=2, eye_shut=1),
        dict(fade=0.65, squash=0.5, bob=3, eye_shut=1, arm='idle'),
        dict(fade=0.35, squash=0.7, bob=4, eye_shut=1),
        dict(fade=0.16, squash=0.9, bob=5, eye_shut=1),
    ]
    frames, labels = [], []
    for name, poses in rows.items():
        frames.append([draw_boss(po).im for po in poses])
        labels.append(name)
    meta = {
        'id': 'mossbeast', 'name_zh': '苔石巨兽',
        'frameWidth': 112, 'frameHeight': 96, 'columns': 4, 'rows': 8,
        'spacing': 0, 'margin': 0,
        'anchor': {'x': 56, 'y': 90, 'xOrigin': 0.5, 'yOrigin': 0.9375, 'note': '脚底线 y=90，水平中心 x=56'},
        'animations': {
            'idle': {'row': 0, 'frames': 4, 'fps': 4, 'loop': True, 'use': '待机，眼缝明暗'},
            'move': {'row': 1, 'frames': 4, 'fps': 5, 'loop': True, 'use': '沉重踏步靠近'},
            'telegraph_sweep': {'row': 2, 'frames': 4, 'fps': 6, 'loop': False, 'use': '横扫预警：身体扭转，右前肢向后蓄力'},
            'attack_sweep': {'row': 3, 'frames': 4, 'fps': 9, 'loop': False, 'use': '横扫攻击：右前肢向右侧挥出宽弧'},
            'telegraph_rocks': {'row': 4, 'frames': 4, 'fps': 6, 'loop': False, 'use': '落石预警：双臂上举，碎石浮在头顶'},
            'attack_rocks': {'row': 5, 'frames': 4, 'fps': 9, 'loop': False, 'use': '落石砸地：双臂下砸，石块落地扬尘，无横向挥打'},
            'hit': {'row': 6, 'frames': 3, 'fps': 8, 'loop': False, 'use': '受击闪白、后坐'},
            'exit': {'row': 7, 'frames': 4, 'fps': 6, 'loop': False, 'use': '退场：身形塌陷淡出'},
        }
    }
    return frames, labels, meta


# --- sheet / overview / qa ------------------------------------------------

LABEL_ZH = {
    'idle': '待机', 'move': '移动', 'telegraph': '蓄力 / 预警', 'attack': '攻击',
    'hit': '受击', 'exit': '退场',
    'telegraph_sweep': '预警 · 横扫', 'attack_sweep': '攻击 · 横扫',
    'telegraph_rocks': '预警 · 落石', 'attack_rocks': '攻击 · 落石',
}


def compose_sheet(frames, fw, fh):
    rows = len(frames)
    cols = max(len(r) for r in frames)
    sheet = Image.new('RGBA', (cols * fw, rows * fh), (0, 0, 0, 0))
    for y, row in enumerate(frames):
        for x, im in enumerate(row):
            if im.size != (fw, fh):
                raise SystemExit(f'frame size {im.size} != {(fw, fh)}')
            sheet.paste(im, (x * fw, y * fh), im)
    return sheet, cols, rows


def slice_ok(sheet, fw, fh, cols, rows):
    issues = []
    if sheet.size != (cols * fw, rows * fh):
        issues.append(f'sheet size {sheet.size} != {cols * fw}x{rows * fh}')
    for y in range(rows):
        for x in range(cols):
            fr = sheet.crop((x * fw, y * fh, (x + 1) * fw, (y + 1) * fh))
            px = fr.load()
            # border must be transparent
            for i in range(fw):
                if px[i, 0][3] or px[i, fh - 1][3]:
                    issues.append(f'frame {x},{y} touches horizontal border')
                    break
            for j in range(fh):
                if px[0, j][3] or px[fw - 1, j][3]:
                    issues.append(f'frame {x},{y} touches vertical border')
                    break
            for j in range(fh):
                for i in range(fw):
                    r, g, b, a = px[i, j]
                    if a == 0 and (r or g or b):
                        issues.append(f'frame {x},{y} dirty transparent pixel at {i},{j}')
                        return issues
    return issues


def used_frames(meta):
    used = []
    for key, anim in meta['animations'].items():
        for i in range(anim['frames']):
            used.append((anim['row'], i, key))
    return used


def frame_hash(im):
    return hashlib.sha256(im.tobytes()).hexdigest()[:16]


def qa_creature(name, frames, meta, sheet, path):
    issues = []
    fw, fh = meta['frameWidth'], meta['frameHeight']
    cols, rows = meta['columns'], meta['rows']
    if sheet.size != (cols * fw, rows * fh):
        issues.append('sheet size mismatch')
    issues.extend(slice_ok(sheet, fw, fh, cols, rows))
    if meta['anchor']['x'] != fw // 2:
        issues.append('anchor x should be frame center')
    required = {'idle', 'move', 'hit', 'exit'}
    keys = set(meta['animations'])
    if name == 'mossbeast':
        required |= {'telegraph_sweep', 'attack_sweep', 'telegraph_rocks', 'attack_rocks'}
    else:
        required |= {'telegraph', 'attack'}
    missing = required - keys
    if missing:
        issues.append('missing actions: ' + ','.join(sorted(missing)))
    # used frames must have visible pixels
    empty = []
    hashes = {}
    for row, i, key in used_frames(meta):
        if row >= len(frames) or i >= len(frames[row]):
            issues.append(f'{key} frame {i} out of sheet')
            continue
        im = frames[row][i]
        if im.getbbox() is None:
            empty.append(f'{key}[{i}]')
        hashes[f'{key}[{i}]'] = frame_hash(im)
    if empty:
        issues.append('empty used frames: ' + ', '.join(empty))
    # attacks must differ from telegraphs
    def row_sig(key):
        anim = meta['animations'][key]
        return [hashes.get(f'{key}[{i}]') for i in range(anim['frames'])]
    if name != 'mossbeast':
        if row_sig('attack') == row_sig('telegraph'):
            issues.append('attack frames identical to telegraph')
    else:
        if row_sig('attack_sweep') == row_sig('attack_rocks'):
            issues.append('sweep and rocks attack frames are identical')
        if row_sig('telegraph_sweep') == row_sig('telegraph_rocks'):
            issues.append('sweep and rocks telegraph frames are identical')
        if row_sig('attack_sweep') == row_sig('telegraph_sweep'):
            issues.append('sweep attack identical to its telegraph')
        if row_sig('attack_rocks') == row_sig('telegraph_rocks'):
            issues.append('rocks attack identical to its telegraph')
    # naming
    if path.stem.replace('_sheet', '') != meta['id']:
        issues.append(f'filename {path.name} does not match id {meta["id"]}')
    if sheet.mode != 'RGBA':
        issues.append('sheet is not RGBA')
    return issues, hashes


def checker(w, h, cell=8):
    im = Image.new('RGB', (w, h), '#e6dfd0')
    d = ImageDraw.Draw(im)
    for y in range(0, h, cell):
        for x in range(0, w, cell):
            if ((x // cell) + (y // cell)) % 2 == 0:
                d.rectangle((x, y, x + cell - 1, y + cell - 1), fill='#d4cbb8')
    return im


def font(size):
    return ImageFont.truetype(FONT, size, index=0)


def paste_x(dst, src, xy, scale):
    up = src.resize((src.size[0] * scale, src.size[1] * scale), Image.Resampling.NEAREST)
    dst.paste(up, xy, up if up.mode == 'RGBA' else None)
    return up.size


def creature_block_size(meta, frames, scale, label_w=150):
    fw, fh = meta['frameWidth'], meta['frameHeight']
    cols = max(len(r) for r in frames)
    w = label_w + cols * (fw * scale + 8) + 16
    h = 44 + len(frames) * (fh * scale + 10)
    return w, h


def draw_creature_block(im, origin, title_c, meta, frames, labels, scale, label_w=150, boxes=None):
    d = ImageDraw.Draw(im)
    x0, y = origin
    heading = f"{meta['name_zh']}  {meta['id']}  帧 {meta['frameWidth']}×{meta['frameHeight']}  锚点 ({meta['anchor']['x']},{meta['anchor']['y']})"
    d.text((x0, y), heading, font=font(22), fill='#e9b36a')
    if boxes is not None:
        boxes['text'].append(('heading', d.textbbox((x0, y), heading, font=font(22))))
    y += 36
    fw, fh = meta['frameWidth'], meta['frameHeight']
    for lab, frs in zip(labels, frames):
        zh = LABEL_ZH.get(lab, lab)
        tx, ty = x0, y + fh * scale / 2 - 8
        d.text((tx, ty), zh, font=font(16), fill='#fff3d6')
        if boxes is not None:
            boxes['text'].append((zh, d.textbbox((tx, ty), zh, font=font(16))))
        x = x0 + label_w
        for i, fr in enumerate(frs):
            bg = checker(fw * scale, fh * scale, 8)
            im.paste(bg, (x, y))
            up = fr.resize((fw * scale, fh * scale), Image.Resampling.NEAREST)
            im.paste(up, (x, y), up)
            d.rectangle((x, y, x + fw * scale - 1, y + fh * scale - 1), outline='#6b5640')
            d.text((x + 4, y + 2), str(i), font=font(12), fill='#3a2c22')
            if boxes is not None:
                boxes['block'].append((f'{lab}[{i}]', (x, y, x + fw * scale, y + fh * scale)))
                boxes['text'].append((f'{lab}#{i}', d.textbbox((x + 4, y + 2), str(i), font=font(12))))
            x += fw * scale + 8
        y += fh * scale + 10
    return y


def foot_of(spr):
    fw, fh = spr.size
    if spr.size == (48, 48):
        return 45
    if fh == 64:
        return 60
    return 90


def half_open_overlap(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def layout_issues(image_size, boxes):
    W, H = image_size
    issues = []
    for name, (x0, y0, x1, y1) in boxes['text']:
        if x0 < 0 or y0 < 0 or x1 > W or y1 > H:
            issues.append(f'文字越界 {name} bbox={(x0,y0,x1,y1)} 画布={W}x{H}')
    for name, (x0, y0, x1, y1) in boxes['block']:
        if x0 < 0 or y0 < 0 or x1 > W or y1 > H:
            issues.append(f'图块越界 {name} bbox={(x0,y0,x1,y1)} 画布={W}x{H}')
    for tn, tb in boxes['text']:
        # frame index digits sit inside their own cell; that is intentional
        if tn.endswith('#0') or tn.endswith('#1') or tn.endswith('#2') or tn.endswith('#3'):
            continue
        for bn, bb in boxes['block']:
            if half_open_overlap(tb, bb):
                issues.append(f'文字与图块重叠：{tn} {tb} ∩ {bn} {bb}')
    return issues


def make_overview(title, subtitle, creatures, hero, scale=4):
    pad, gap = 24, 20
    note = '程序绘制，透明底；总览为最近邻放大，仅供预览。尚未接入游戏，不能当现网可玩。'
    scale_caption = '比例对照（与 48×48 主角同一脚底线，未拉伸）'
    items = [('访客（48px）', hero)]
    for title_c, meta, frames, labels in creatures:
        items.append((f"{meta['name_zh']}（{meta['frameWidth']}×{meta['frameHeight']}）", frames[0][0]))

    # Measure header text, then place the shared foot line below the tallest scale plate.
    probe = Image.new('RGB', (8, 8), '#1d1813')
    pd = ImageDraw.Draw(probe)
    title_bb = pd.textbbox((pad, 16), title, font=font(36))
    sub_y = title_bb[3] + 10
    sub_bb = pd.textbbox((pad, sub_y), subtitle, font=font(18))
    note_y = sub_bb[3] + 8
    note_bb = pd.textbbox((pad, note_y), note, font=font(16))
    cap_y = note_bb[3] + 20
    cap_bb = pd.textbbox((pad, cap_y), scale_caption, font=font(18))
    max_above = max(foot_of(spr) * scale + 8 for _, spr in items)  # sprite above foot + checker pad
    ground = cap_bb[3] + 16 + max_above
    checker_bottoms = []
    x = pad
    scale_blocks = []
    for name, spr in items:
        fw, fh = spr.size
        foot = foot_of(spr)
        py = ground - foot * scale
        bg = (x, py - 8, x + fw * scale + 16, py + fh * scale + 8)
        scale_blocks.append((name, spr, foot, bg))
        checker_bottoms.append(bg[3])
        x += fw * scale + 40
    name_y = max(checker_bottoms) + 8
    name_h = 22
    action_y = name_y + name_h + 16

    if len(creatures) == 2:
        sizes = [creature_block_size(m, f, scale) for _, m, f, _ in creatures]
        W = pad * 2 + sizes[0][0] + gap + sizes[1][0]
        H = action_y + max(s[1] for s in sizes) + pad
    else:
        w, h = creature_block_size(creatures[0][1], creatures[0][2], scale)
        W = max(pad * 2 + w, 900)
        H = action_y + h + pad

    im = Image.new('RGB', (W, H), '#1d1813')
    d = ImageDraw.Draw(im)
    boxes = {'text': [], 'block': []}
    d.text((pad, 16), title, font=font(36), fill='#e9b36a')
    d.text((pad, sub_y), subtitle, font=font(18), fill='#e9d5b1')
    d.text((pad, note_y), note, font=font(16), fill='#c9bda2')
    d.text((pad, cap_y), scale_caption, font=font(18), fill='#fff3d6')
    boxes['text'].extend([
        ('title', d.textbbox((pad, 16), title, font=font(36))),
        ('subtitle', d.textbbox((pad, sub_y), subtitle, font=font(18))),
        ('note', d.textbbox((pad, note_y), note, font=font(16))),
        ('scale-caption', d.textbbox((pad, cap_y), scale_caption, font=font(18))),
    ])

    for name, spr, foot, bg in scale_blocks:
        x0, y0, x1, y1 = bg
        board = checker(x1 - x0, y1 - y0, 8)
        im.paste(board, (x0, y0))
        show = spr.resize((spr.size[0] * scale, spr.size[1] * scale), Image.Resampling.NEAREST)
        im.paste(show, (x0 + 8, ground - foot * scale), show)
        d.text((x0, name_y), name, font=font(14), fill='#e9d5b1')
        boxes['block'].append((f'scale:{name}', bg))
        boxes['text'].append((f'scale-name:{name}', d.textbbox((x0, name_y), name, font=font(14))))

    if len(creatures) == 2:
        x = pad
        for title_c, meta, frames, labels in creatures:
            draw_creature_block(im, (x, action_y), title_c, meta, frames, labels, scale, boxes=boxes)
            x += creature_block_size(meta, frames, scale)[0] + gap
    else:
        draw_creature_block(im, (pad, action_y), *creatures[0], scale, boxes=boxes)
    return im, layout_issues(im.size, boxes)


def write_readme(path, pack_title, creatures, extra):
    lines = [
        pack_title,
        '生成日期：2026-11-21（北京时间）',
        '来源：原创程序绘制（Pillow），固定种子 20261121。没有调用付费生图接口，也没有使用第三方精灵。',
        '许可：为「山中半日」项目原创素材，可随私有仓库使用。',
        '状态：尚未接入游戏或现网。这是给老板看的素材预览包，不能当成已经可玩。',
        '地图预览（已单独交付）同样只是看布局，还没有可行走碰撞或战斗。后续接入时还要核对：土路可走宽度与挡树一致性、手机右侧攻击/闪避按钮不挡路、首领场地够闪避。这些都还没做，也还没有真机触屏验收。',
        '',
    ]
    for meta in creatures:
        lines.append(f"## {meta['name_zh']}（{meta['id']}）")
        lines.append(f"- 精灵表：{meta['id']}_sheet.png（RGBA，透明底，帧之间无间距、无边距）")
        lines.append(f"- 图集：{meta['id']}_atlas.json")
        lines.append(f"- 帧尺寸：{meta['frameWidth']}×{meta['frameHeight']} 像素")
        lines.append(f"- 列×行：{meta['columns']}×{meta['rows']}")
        a = meta['anchor']
        lines.append(f"- 锚点：像素 ({a['x']}, {a['y']})，相对原点 ({a['xOrigin']}, {a['yOrigin']})。{a['note']}")
        lines.append('- 动作：')
        for key, anim in meta['animations'].items():
            zh = LABEL_ZH.get(key, key)
            loop = '循环' if anim['loop'] else '一次'
            lines.append(f"  - {zh}（{key}）：第 {anim['row']} 行，第 0–{anim['frames']-1} 帧，{anim['fps']} fps，{loop}。用途：{anim['use']}")
        lines.append('')
    lines.append(extra)
    path.write_text('\n'.join(lines) + '\n', encoding='utf-8')


def write_atlas(path, meta, image_name):
    data = dict(meta)
    data['image'] = image_name
    data['art_source'] = 'code'
    data['seed'] = SEED
    data['integrated'] = False
    data['spacing'] = 0
    data['margin'] = 0
    # explicit frame rectangles
    frames = {}
    fw, fh, cols = meta['frameWidth'], meta['frameHeight'], meta['columns']
    for key, anim in meta['animations'].items():
        for i in range(anim['frames']):
            frames[f'{key}_{i}'] = {
                'x': i * fw, 'y': anim['row'] * fh, 'w': fw, 'h': fh,
                'anchor': {'x': meta['anchor']['x'], 'y': meta['anchor']['y']},
            }
    data['frames'] = frames
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def zip_dir(src: Path, zip_path: Path, arc_root: str):
    if zip_path.exists():
        raise SystemExit('refusing to overwrite ' + str(zip_path))
    with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for f in sorted(src.rglob('*')):
            if f.is_file() and f.name != '.DS_Store':
                z.write(f, arc_root + '/' + str(f.relative_to(src)))
    # CRC test and extract verify
    with zipfile.ZipFile(zip_path, 'r') as z:
        bad = z.testzip()
        if bad:
            raise SystemExit('zip CRC failed: ' + bad)
        names = z.namelist()
        extract_dir = zip_path.parent / ('_extract_' + zip_path.stem)
        if extract_dir.exists():
            import shutil
            shutil.rmtree(extract_dir)
        z.extractall(extract_dir)
    # compare hashes
    import shutil
    mismatches = []
    for f in sorted(src.rglob('*')):
        if not f.is_file():
            continue
        rel = arc_root + '/' + str(f.relative_to(src))
        got = extract_dir / rel
        if not got.exists():
            mismatches.append('missing ' + rel)
            continue
        if hashlib.sha256(got.read_bytes()).digest() != hashlib.sha256(f.read_bytes()).digest():
            mismatches.append('hash mismatch ' + rel)
    shutil.rmtree(extract_dir)
    return names, mismatches


def load_hero_idle():
    sheet = Image.open(ROOT / 'v2/assets/hero_sheet.png')
    return sheet.crop((4 * 48, 0, 5 * 48, 48))  # idle-down, existing approved art, scale reference only


def main():
    if len(sys.argv) != 2:
        raise SystemExit('usage: python v2-art/generate_trail_creatures.py OUTPUT_DIR')
    out = Path(sys.argv[1]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    rng = random.Random(SEED)  # reserved; poses are deterministic
    _ = rng.random()

    hero = load_hero_idle()
    mist_f, mist_l, mist_m = mist_frames()
    frog_f, frog_l, frog_m = frog_frames()
    boss_f, boss_l, boss_m = boss_frames()

    mobs_dir = out / 'mobs'
    boss_dir = out / 'boss'
    for d, sub, frames, meta in (
        (mobs_dir, 'mist', mist_f, mist_m),
        (mobs_dir, 'frog', frog_f, frog_m),
        (boss_dir, 'mossbeast', boss_f, boss_m),
    ):
        (d / sub).mkdir(parents=True, exist_ok=True)
        sheet, cols, rows = compose_sheet(frames, meta['frameWidth'], meta['frameHeight'])
        meta['columns'], meta['rows'] = cols, rows
        img_name = meta['id'] + '_sheet.png'
        sheet_path = d / sub / img_name
        sheet.save(sheet_path, optimize=True)
        write_atlas(d / sub / (meta['id'] + '_atlas.json'), meta, img_name)

    # overviews
    mobs_overview, mobs_layout = make_overview(
        '林下小径 · 小怪素材包（预览总览）',
        '雾团兽（冲撞）与岩背蛙（跳砸）。动作需一眼能分开。',
        [('雾团兽', mist_m, mist_f, mist_l), ('岩背蛙', frog_m, frog_f, frog_l)],
        hero, scale=4)
    boss_overview, boss_layout = make_overview(
        '林下小径 · 首领素材包（预览总览）',
        '苔石巨兽。横扫与落石砸地是两套完全不同的预警和攻击动作。',
        [('苔石巨兽', boss_m, boss_f, boss_l)],
        hero, scale=3)
    mobs_overview_path = mobs_dir / 'preview-mobs-overview.png'
    boss_overview_path = boss_dir / 'preview-boss-overview.png'
    mobs_overview.save(mobs_overview_path, optimize=True)
    boss_overview.save(boss_overview_path, optimize=True)

    extra = (
        '自检说明见同目录 SELFCHECK.txt。总览图用浅色棋盘格显示透明区域，像素最近邻放大。\n'
        '主角形象仅用于比例对照，来自项目已有 visitor 精灵表，没有改原文件。\n'
    )
    write_readme(mobs_dir / 'README.txt', '山中半日 · 林下小径小怪素材包', [mist_m, frog_m], extra)
    write_readme(boss_dir / 'README.txt', '山中半日 · 林下小径首领素材包', [boss_m], extra)

    # QA
    all_issues = []
    reports = []
    for pack_dir, items in (
        (mobs_dir, [('mist', mist_f, mist_m, 'mist/mist_sheet.png'), ('frog', frog_f, frog_m, 'frog/frog_sheet.png')]),
        (boss_dir, [('mossbeast', boss_f, boss_m, 'mossbeast/mossbeast_sheet.png')]),
    ):
        lines = ['自检摘要  种子 ' + str(SEED), '']
        pack_ok = True
        for name, frames, meta, rel in items:
            sheet = Image.open(pack_dir / rel)
            issues, hashes = qa_creature(name, frames, meta, sheet, pack_dir / rel)
            # used frame count
            lines.append(f'== {meta["name_zh"]} {rel} ==')
            lines.append(f'尺寸 {sheet.size[0]}×{sheet.size[1]}  模式 {sheet.mode}  帧 {meta["frameWidth"]}×{meta["frameHeight"]}')
            lines.append('动作：' + '、'.join(f"{LABEL_ZH.get(k,k)}×{v['frames']}" for k, v in meta['animations'].items()))
            if issues:
                pack_ok = False
                all_issues.extend(f'{name}: {i}' for i in issues)
                lines.append('结果：未通过')
                lines.extend('  - ' + i for i in issues)
            else:
                lines.append('结果：通过（透明边、帧尺寸、切片、命名、动作完整性、攻击与预警可区分）')
            lines.append('')
        (pack_dir / 'SELFCHECK.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
        reports.append((pack_dir, pack_ok, lines))

    def append_layout(path, issues, label):
        extra = ['== ' + label + ' 文字与图块 ==']
        if issues:
            extra.append('结果：未通过')
            extra.extend('  - ' + i for i in issues)
        else:
            extra.append('结果：通过（标题/副标题/说明/比例说明与棋盘图块无重叠，文字未越出画布）')
        extra.append('')
        path.write_text(path.read_text(encoding='utf-8') + chr(10).join(extra) + chr(10), encoding='utf-8')
    all_issues.extend('小怪总览: ' + i for i in mobs_layout)
    all_issues.extend('首领总览: ' + i for i in boss_layout)
    append_layout(mobs_dir / 'SELFCHECK.txt', mobs_layout, '小怪总览')
    append_layout(boss_dir / 'SELFCHECK.txt', boss_layout, '首领总览')

    zip_mobs = out / 'shanzhong-trail-mobs-20261121.zip'
    zip_boss = out / 'shanzhong-trail-boss-20261121.zip'
    names1, mis1 = zip_dir(mobs_dir, zip_mobs, 'shanzhong-trail-mobs-20261121')
    names2, mis2 = zip_dir(boss_dir, zip_boss, 'shanzhong-trail-boss-20261121')
    if mis1 or mis2:
        all_issues.extend(mis1 + mis2)

    summary = out / 'SELFCHECK-SUMMARY.txt'
    text = [
        '林下小径素材包自检摘要  2026-11-21（北京时间）  种子 ' + str(SEED),
        '',
        '小怪包：' + str(zip_mobs),
        '首领包：' + str(zip_boss),
        '小怪总览：' + str(mobs_overview_path),
        '首领总览：' + str(boss_overview_path),
        '',
        'ZIP CRC 与解压对照：' + ('通过' if not (mis1 or mis2) else '失败'),
        '小怪 zip 文件数 ' + str(len(names1)) + '；首领 zip 文件数 ' + str(len(names2)),
        '',
    ]
    if all_issues:
        text.append('问题：')
        text.extend(' - ' + i for i in all_issues)
        text.append('')
        text.append('结果：未通过，不要交付。')
    else:
        text.append('脚本检查：通过（alpha 边框、帧尺寸、切片不越界、命名、动作齐全、横扫/落石/冲撞/跳砸帧可区分、总览文字与图块无重叠、ZIP CRC 与解压哈希一致）。')
        text.append('视觉核查需另看两张总览：主体能否认出、与主角比例、边缘是否干净、棋盘格上有无意外底色、动作是否被裁切。')
        text.append('地图仍是预览，不能称可玩。真机触屏、可行走宽度、按钮遮挡、首领场地闪避空间均未验收。')
    summary.write_text('\n'.join(text) + '\n', encoding='utf-8')
    print('\n'.join(text))
    if all_issues:
        raise SystemExit('self-check failed')


if __name__ == '__main__':
    main()
