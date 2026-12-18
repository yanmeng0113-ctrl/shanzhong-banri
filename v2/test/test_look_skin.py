"""Check role-specific skin tint against every pixel of the shipped atlases."""
import base64
import json
import subprocess
import unittest
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'v2' / 'assets'
LOOK = ROOT / 'v2' / 'js' / 'look.js'
ROLE_BITS = {'original': 1, 'm_short': 2, 'm_band': 4, 'f_buns': 8, 'f_long': 16}
ATLASES = {
    'walk': ('hero_sheet', 'hero_robe_mask', 144, 144, 6, 4),
    'sit': ('hero_sit', 'hero_sit_mask', 96, 126, 2, 1),
    'exercise': ('hero_lian', 'hero_lian_mask', 168, 168, 5, 1),
}
TINTS = {'light': (100, 100, 100), 'medium': (86, 76, 68), 'deep': (63, 50, 43)}

RUNNER = r'''
const fs = require('fs'), vm = require('vm');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const element = {addEventListener() {}};
const context = {window: {}, document: {getElementById() { return element; }}};
vm.runInNewContext(fs.readFileSync(input.look, 'utf8'), context);
const image = {width: input.width, height: input.height,
  data: new Uint8ClampedArray(Buffer.from(input.pixels, 'base64'))};
const mask = new Uint8ClampedArray(Buffer.from(input.mask, 'base64'));
context.window.Look.tintSkin(image, mask, input.skin, input.id);
process.stdout.write(Buffer.from(image.data).toString('base64'));
'''


def tint(image, mask, skin, look_id):
    data = {'look': str(LOOK), 'width': image.width, 'height': image.height,
            'pixels': base64.b64encode(image.tobytes()).decode(),
            'mask': base64.b64encode(mask.tobytes()).decode(),
            'skin': skin, 'id': look_id}
    result = subprocess.run(['node', '-e', RUNNER], input=json.dumps(data),
                            capture_output=True, text=True, check=True)
    return Image.frombytes('RGBA', image.size, base64.b64decode(result.stdout))


def load_atlas(look_id, kind):
    original, mask_name, *_ = ATLASES[kind]
    source_name = original if look_id == 'original' else f'looks/{look_id}_{kind}'
    with Image.open(ASSETS / f'{source_name}.png') as image:
        source = image.convert('RGBA')
    with Image.open(ASSETS / f'{mask_name}.png') as image:
        mask = image.convert('RGBA')
    return source, mask


def role_channel(mask, channel, bit):
    return mask.getchannel(channel).point([255 if value & bit else 0 for value in range(256)])


def expected_tint(source, visible_skin, factors):
    red, green, blue, alpha = source.split()
    colors = [channel.point([(value * factor + 50) // 100 for value in range(256)])
              for channel, factor in zip((red, green, blue), factors)]
    return Image.composite(Image.merge('RGBA', (*colors, alpha)), source, visible_skin)


class LookSkinTest(unittest.TestCase):
    def test_all_atlases_use_the_right_role_bits_and_preserve_unmarked_pixels(self):
        for look_id, bit in ROLE_BITS.items():
            for kind, (_, _, fw, fh, cols, rows) in ATLASES.items():
                with self.subTest(look=look_id, kind=kind):
                    source, mask = load_atlas(look_id, kind)
                    self.assertEqual(source.size, (fw * cols, fh * rows))
                    self.assertEqual(mask.size, source.size)
                    robe = role_channel(mask, 'R', bit)
                    skin = role_channel(mask, 'G', bit)
                    self.assertIsNone(ImageChops.darker(robe, skin).getbbox(),
                                      'The same role cannot mark a pixel as both robe and skin')
                    visible = source.getchannel('A').point([0] + [255] * 255)
                    visible_skin = ImageChops.darker(skin, visible)
                    for tone, factors in TINTS.items():
                        with self.subTest(tone=tone):
                            result = tint(source, mask, tone, look_id)
                            expected = expected_tint(source, visible_skin, factors)
                            self.assertTrue(result.tobytes() == expected.tobytes(),
                                            'Wrong RGBA value on a tinted or preserved pixel')
                            if tone == 'light':
                                continue
                            changed = ImageChops.difference(source.convert('RGB'), result.convert('RGB'))
                            for row in range(rows):
                                for col in range(cols):
                                    box = (col * fw, row * fh, (col + 1) * fw, (row + 1) * fh)
                                    self.assertIsNotNone(visible_skin.crop(box).getbbox(),
                                                         f'Frame ({col}, {row}) has no visible skin')
                                    self.assertIsNotNone(changed.crop(box).getbbox(),
                                                         f'Frame ({col}, {row}) received no tint')

    def test_picker_column_four_matches_the_full_walk_atlas(self):
        look_id = 'f_long'
        source, mask = load_atlas(look_id, 'walk')
        _, _, fw, fh, _, rows = ATLASES['walk']
        full = tint(source, mask, 'deep', look_id)
        column = 4
        for row in range(rows):
            with self.subTest(row=row):
                box = (column * fw, row * fh, (column + 1) * fw, (row + 1) * fh)
                frame = tint(source.crop(box), mask.crop(box), 'deep', look_id)
                self.assertTrue(frame.tobytes() == full.crop(box).tobytes(),
                                'Picker frame tint differs from the matching atlas frame')


if __name__ == '__main__':
    unittest.main()
