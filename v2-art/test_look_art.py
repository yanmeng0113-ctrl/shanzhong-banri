from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from itertools import combinations

from PIL import Image, ImageChops


ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'v2' / 'assets'
LOOKS = ('m_short', 'm_band', 'f_buns', 'f_long')
SHEETS = (
    ('walk', 'hero_sheet.png', 'hero_robe_mask.png', 48, 48),
    ('sit', 'hero_sit.png', 'hero_sit_mask.png', 32, 42),
    ('exercise', 'hero_lian.png', 'hero_lian_mask.png', 56, 56),
)
GRIDS = {'walk': (6, 4), 'sit': (2, 1), 'exercise': (5, 1)}


class LookArtTest(unittest.TestCase):
    def test_each_look_preserves_robe_pixels_and_all_original_frames(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp) / 'looks'
            result = subprocess.run(
                [sys.executable, str(ROOT / 'v2-art' / 'build_looks.py'), str(output)],
                capture_output=True, text=True,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            for name, source, mask_name, fw, fh in SHEETS:
                original = Image.open(ASSETS / source).convert('RGBA')
                mask = Image.open(ASSETS / mask_name).convert('RGBA').getchannel('A')
                self.assertEqual(original.size, mask.size)
                variants = {}
                for look in LOOKS:
                    image = Image.open(output / f'{look}_{name}.png').convert('RGBA')
                    variants[look] = image
                    self.assertEqual(image.size, original.size)
                    diff = ImageChops.difference(image, original)
                    changed = ImageChops.lighter(*diff.split()[:2])
                    changed = ImageChops.lighter(changed, diff.getchannel('B'))
                    changed = ImageChops.lighter(changed, diff.getchannel('A'))
                    self.assertIsNone(ImageChops.multiply(changed, mask).getbbox(), f'{look}: robe changed')
                    self.assertIsNotNone(changed.getbbox(), f'{look}: unchanged')
                    for y in range(0, original.height, fh):
                        for x in range(0, original.width, fw):
                            box = (x, y, x + fw, y + fh)
                            self.assertIsNotNone(image.crop(box).getbbox())
                            self.assertIsNotNone(changed.crop(box).getbbox(), f'{look}: unchanged frame {box}')
                            below_head = (x, y + int(fh * .65), x + fw, y + fh)
                            self.assertIsNone(changed.crop(below_head).getbbox(), f'{look}: body changed {box}')
                for left, right in combinations(LOOKS, 2):
                    for y in range(0, original.height, fh):
                        for x in range(0, original.width, fw):
                            box = (x, y, x + fw, y + fh)
                            self.assertNotEqual(variants[left].crop(box).tobytes(),
                                                variants[right].crop(box).tobytes(),
                                                f'{name}: {left} and {right} identical in frame {box}')

    def test_bad_mask_does_not_publish_partial_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'v2-art').mkdir()
            assets = root / 'v2' / 'assets'
            assets.mkdir(parents=True)
            shutil.copy2(ROOT / 'v2-art' / 'build_looks.py', root / 'v2-art' / 'build_looks.py')
            Image.new('RGBA', (48, 48), (1, 2, 3, 255)).save(assets / 'hero_sheet.png')
            Image.new('RGBA', (47, 48), (0, 0, 0, 255)).save(assets / 'hero_robe_mask.png')
            output = root / 'out'
            result = subprocess.run([sys.executable, str(root / 'v2-art' / 'build_looks.py'), str(output)],
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('dimensions', result.stderr)
            self.assertFalse(output.exists())

    def test_missing_whole_frame_column_is_rejected_for_each_sheet(self):
        # A cropped sheet and its mask still divide evenly by the frame size.
        # The runtime expects fixed frame counts, so a successful export here
        # would silently omit animation frames.
        for kind, source, mask_name, width, _height in SHEETS:
            with self.subTest(kind=kind), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                (root / 'v2-art').mkdir()
                assets = root / 'v2' / 'assets'
                assets.mkdir(parents=True)
                shutil.copy2(ROOT / 'v2-art' / 'build_looks.py', root / 'v2-art' / 'build_looks.py')
                for _kind, input_name, input_mask, _fw, _fh in SHEETS:
                    for name in (input_name, input_mask):
                        shutil.copy2(ASSETS / name, assets / name)
                for name in (source, mask_name):
                    with Image.open(assets / name) as image:
                        cropped = image.crop((0, 0, image.width - width, image.height))
                    cropped.save(assets / name)
                output = root / 'out'
                result = subprocess.run([sys.executable, str(root / 'v2-art' / 'build_looks.py'), str(output)],
                                        capture_output=True, text=True)
                self.assertNotEqual(result.returncode, 0, f'{kind}: incomplete grid was accepted')
                self.assertIn('dimensions', result.stderr)
                self.assertFalse(output.exists())
                self.assertEqual(list(root.glob('.looks-stage-*')), [])

    def test_generation_failure_does_not_leave_partial_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'v2-art').mkdir()
            assets = root / 'v2' / 'assets'
            assets.mkdir(parents=True)
            shutil.copy2(ROOT / 'v2-art' / 'build_looks.py', root / 'v2-art' / 'build_looks.py')
            for kind, source, mask, width, height in SHEETS:
                cols, rows = GRIDS[kind]
                Image.new('RGBA', (width * cols, height * rows)).save(assets / source)
                Image.new('RGBA', (width * cols, height * rows)).save(assets / mask)
            output = root / 'out'
            result = subprocess.run([sys.executable, str(root / 'v2-art' / 'build_looks.py'), str(output)],
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('Cannot locate head', result.stderr)
            self.assertFalse(output.exists())
            self.assertEqual(list(root.glob('.looks-stage-*')), [])

    def test_existing_output_directory_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp) / 'looks'
            output.mkdir()
            sentinel = output / 'existing.txt'
            sentinel.write_text('keep', encoding='utf-8')
            result = subprocess.run([sys.executable, str(ROOT / 'v2-art' / 'build_looks.py'), str(output)],
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('Output already exists', result.stderr)
            self.assertEqual(sentinel.read_text(encoding='utf-8'), 'keep')
            self.assertEqual(list(output.iterdir()), [sentinel])


if __name__ == '__main__':
    unittest.main()
