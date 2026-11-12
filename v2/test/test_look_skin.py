"""Check skin tint against pixels in the actual directional and activity sheets."""
import base64
import json
import subprocess
import unittest
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'v2' / 'assets'
LOOK = ROOT / 'v2' / 'js' / 'look.js'

RUNNER = r'''
const fs = require('fs'), vm = require('vm');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const element = {addEventListener() {}};
const context = {window: {}, document: {getElementById() { return element; }}};
vm.runInNewContext(fs.readFileSync(input.look, 'utf8'), context);
const image = {width: input.width, height: input.height,
  data: new Uint8ClampedArray(Buffer.from(input.pixels, 'base64'))};
const mask = new Uint8ClampedArray(Buffer.from(input.mask, 'base64'));
context.window.Look.tintSkin(image, mask, input.skin);
process.stdout.write(Buffer.from(image.data).toString('base64'));
'''


def tint(image, mask, skin='deep'):
    data = {'look': str(LOOK), 'width': image.width, 'height': image.height,
            'pixels': base64.b64encode(image.tobytes()).decode(),
            'mask': base64.b64encode(mask.tobytes()).decode(), 'skin': skin}
    result = subprocess.run(['node', '-e', RUNNER], input=json.dumps(data),
                            capture_output=True, text=True, check=True)
    return Image.frombytes('RGBA', image.size, base64.b64decode(result.stdout))


class LookSkinTest(unittest.TestCase):
    def test_face_shades_change_without_touching_eyes_or_robe(self):
        # Hand-inspected source coordinates: front / side face, seated face,
        # and face or raised hand during exercise; no inferred pixel labels.
        cases = {
            'walk': ('hero_robe_mask.png', [(20, 14), (22, 14), (23, 48+12), (28, 2*48+10), (21, 39)]),
            'sit': ('hero_sit_mask.png', [(17, 10), (12, 30), (17, 30)]),
            'exercise': ('hero_lian_mask.png', [(28, 19), (56+19, 16), (2*56+33, 16), (25, 46)]),
        }
        for look in ('m_short', 'm_band', 'f_buns', 'f_long'):
            for kind, (mask_name, points) in cases.items():
                with self.subTest(look=look, kind=kind):
                    source = Image.open(ASSETS / 'looks' / f'{look}_{kind}.png').convert('RGBA')
                    mask = Image.open(ASSETS / mask_name).convert('RGBA')
                    result = tint(source, mask)
                    for point in points:
                        self.assertNotEqual(source.getpixel(point), result.getpixel(point),
                                            f'{kind} skin pixel {point} did not change')
                    frame_width, frame_height = {'walk': (48, 48), 'sit': (32, 42),
                                                 'exercise': (56, 56)}[kind]
                    for top in range(0, source.height, frame_height):
                        for left in range(0, source.width, frame_width):
                            box = (left, top, left + frame_width, top + frame_height)
                            self.assertNotEqual(source.crop(box).tobytes(), result.crop(box).tobytes(),
                                                f'{kind} frame at {left},{top} received no tint')
                    a, b, c = source.tobytes(), result.tobytes(), mask.tobytes()
                    for i in range(0, len(a), 4):
                        if c[i+3] or (a[i+3] and max(a[i:i+3]) < 100):
                            self.assertEqual(a[i:i+4], b[i:i+4], 'robe, dark hair and eyes must stay unchanged')

    def test_light_and_medium_are_distinct(self):
        source = Image.open(ASSETS / 'looks' / 'f_long_walk.png').convert('RGBA')
        mask = Image.open(ASSETS / 'hero_robe_mask.png').convert('RGBA')
        self.assertEqual(source.tobytes(), tint(source, mask, 'light').tobytes())
        point = (20, 14)
        colors = [tint(source, mask, tone).getpixel(point) for tone in ('light', 'medium', 'deep')]
        self.assertTrue(colors[0][0] > colors[1][0] > colors[2][0])

    def test_single_frame_picker_matches_full_walk_sheet(self):
        source = Image.open(ASSETS / 'looks' / 'f_long_walk.png').convert('RGBA')
        mask = Image.open(ASSETS / 'hero_robe_mask.png').convert('RGBA')
        box = (192, 0, 240, 48)
        self.assertEqual(tint(source, mask).crop(box).tobytes(),
                         tint(source.crop(box), mask.crop(box)).tobytes())

    def test_unmasked_clothes_and_sitting_cushion_keep_their_color(self):
        # These pixels share colors with exposed skin but are fabric or cushion.
        samples = {
            'walk': ('hero_robe_mask.png', [(26, 26)]),
            'sit': ('hero_sit_mask.png', [(5, 38), (32 + 26, 35)]),
            'exercise': ('hero_lian_mask.png', [(31, 34)]),
        }
        for look in ('m_short', 'm_band', 'f_buns', 'f_long'):
            for kind, (mask_name, points) in samples.items():
                with self.subTest(look=look, kind=kind):
                    source = Image.open(ASSETS / 'looks' / f'{look}_{kind}.png').convert('RGBA')
                    mask = Image.open(ASSETS / mask_name).convert('RGBA')
                    result = tint(source, mask)
                    for point in points:
                        self.assertEqual(source.getpixel(point), result.getpixel(point),
                                         f'{kind} fabric/cushion pixel {point} changed')


if __name__ == '__main__':
    unittest.main()
