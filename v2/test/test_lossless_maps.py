import unittest
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MAPS = ('map_foot', 'map_outer', 'map_court', 'map_east', 'map_dao', 'map_home')

class LosslessMapsTest(unittest.TestCase):
    def test_originals_and_derived_maps_are_pixel_identical(self):
        for name in MAPS:
            with self.subTest(name=name), Image.open(ROOT / 'assets' / (name + '.png')) as original, Image.open(ROOT / 'assets' / (name + '.webp')) as derived:
                self.assertEqual(derived.format, 'WEBP')
                self.assertEqual(original.size, derived.size)
                self.assertEqual(original.convert('RGBA').tobytes(), derived.convert('RGBA').tobytes())

if __name__ == '__main__':
    unittest.main()
