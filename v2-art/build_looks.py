"""Create visitor hairstyles from the project's existing registered sprite sheets.

The original sheets and robe masks are read-only. A new output directory is
required so an earlier art pass cannot be overwritten accidentally.
"""
from pathlib import Path
import sys
import tempfile

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'v2' / 'assets'
LOOKS = ('m_short', 'm_band', 'f_buns', 'f_long')
SHEETS = (
    ('walk', 'hero_sheet.png', 'hero_robe_mask.png', 48, 48),
    ('sit', 'hero_sit.png', 'hero_sit_mask.png', 32, 42),
    ('exercise', 'hero_lian.png', 'hero_lian_mask.png', 56, 56),
)
# These layouts are consumed directly by the runtime's fixed frame indices.
GRIDS = {'walk': (6, 4), 'sit': (2, 1), 'exercise': (5, 1)}


def transform_cell(original, mask, look, facing, kind):
    cell = original.copy()
    px = cell.load()
    width, height = cell.size
    cx = width // 2

    def dark(x, y):
        r, g, _b, a = px[x, y]
        return a > 0 and r < 110 and g < 85

    # Raised exercise arms are outside this central head search window.
    search_radius = 4 if kind == 'exercise' else min(14, cx - 1)
    candidates = [y for y in range(height // 2)
                  for x in range(cx - search_radius, cx + search_radius + 1)
                  if dark(x, y)]
    if not candidates:
        raise ValueError(f'Cannot locate head in {kind} frame')
    top = min(candidates)
    head_radius = 9 if kind == 'exercise' else min(16, cx - 1)
    hair = [x for x in range(cx - head_radius, cx + head_radius + 1)
            for y in range(top + 5, min(top + 12, height // 2)) if dark(x, y)]
    if not hair:
        raise ValueError(f'Cannot locate hair in {kind} frame')
    left, right = min(hair), max(hair)

    # Trim the pointed topknot; leave the original face and clothing untouched.
    for y in range(top, min(top + 3, height)):
        for x in range(left, right + 1):
            if dark(x, y) and not mask.getpixel((x, y)):
                px[x, y] = (0, 0, 0, 0)

    behind = Image.new('RGBA', cell.size)
    draw = ImageDraw.Draw(behind)
    sides = [left, right] if facing in ('front', 'back') else [right if facing == 'left' else left]
    if look == 'f_buns':
        for x in sides:
            draw.ellipse((x - 2, top + 4, x + 2, top + 8), fill=(43, 29, 22, 255))
            draw.point((x, top + 5), fill=(107, 70, 45, 255))
    elif look == 'f_long':
        for x in sides:
            draw.polygon([(x - 1, top + 8), (x + 1, top + 8),
                          (x + 2, top + 17), (x, top + 22),
                          (x - 2, top + 19)], fill=(57, 37, 28, 255))
    behind.alpha_composite(cell)
    cell = behind
    if look in ('m_band', 'f_long'):
        draw = ImageDraw.Draw(cell)
        color = (103, 139, 136, 255) if look == 'm_band' else (158, 102, 92, 255)
        y = top + 7
        for x in range(left, right + 1):
            r, _g, _b, a = cell.getpixel((x, y))
            if a and r < 130 and not mask.getpixel((x, y)):
                draw.point((x, y), fill=color)
    # Existing robe pixels are a contract shared with RobeTex.
    cell.paste(original, (0, 0), mask)
    return cell


def main(output):
    output = Path(output).resolve()
    if output.exists():
        raise FileExistsError(f'Output already exists: {output}')
    inputs = []
    for kind, source, mask_name, width, height in SHEETS:
        with Image.open(ASSETS / source) as image, Image.open(ASSETS / mask_name) as image_mask:
            original = image.convert('RGBA')
            mask = image_mask.convert('RGBA').getchannel('A')
        cols, rows = GRIDS[kind]
        expected = (width * cols, height * rows)
        if original.size != expected or mask.size != expected:
            raise ValueError(f'Invalid sheet or mask dimensions for {source}: expected {expected}, '
                             f'got {original.size} and {mask.size}')
        inputs.append((kind, original, mask, width, height))
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.looks-stage-', dir=output.parent) as tmp:
        stage = Path(tmp) / 'looks'
        stage.mkdir()
        for kind, original, mask, width, height in inputs:
            rows, cols = original.height // height, original.width // width
            for look in LOOKS:
                result = Image.new('RGBA', original.size)
                for row in range(rows):
                    for col in range(cols):
                        box = (col * width, row * height, (col + 1) * width, (row + 1) * height)
                        facing = (('front', 'left', 'right', 'back')[row] if kind == 'walk'
                                  else ('front' if kind == 'exercise' or col == 0 else 'back'))
                        cell = transform_cell(original.crop(box), mask.crop(box), look, facing, kind)
                        result.paste(cell, (box[0], box[1]))
                result.save(stage / f'{look}_{kind}.png')
        if output.exists():
            raise FileExistsError(f'Output already exists: {output}')
        stage.rename(output)
    print(f'Created {len(LOOKS) * len(SHEETS)} sheets in {output}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python v2-art/build_looks.py NEW_OUTPUT_DIRECTORY')
    main(sys.argv[1])
