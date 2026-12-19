"""The six preview windows must match the art of their own locations."""
import unittest
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

class Postcards(unittest.TestCase):
    def test_scene_identity_and_size_budget(self):
        assets = Path(__file__).resolve().parents[1] / 'assets'
        location = assets / 'map-postcards-v1.webp'
        self.assertLess(location.stat().st_size, 72 * 1024)
        ids = ('court', 'east', 'outer', 'foot', 'dao', 'home')
        with Image.open(location) as atlas:
            self.assertEqual(atlas.size, (480, 570))
            for i, place in enumerate(ids):
                with self.subTest(place=place), Image.open(assets / f'map_{place}.webp') as src:
                    x, y = i % 3 * 160, i // 3 * 285
                    tile = atlas.convert('RGB').crop((x, y, x + 160, y + 285))
                    goal = src.convert('RGB').resize(tile.size, Image.Resampling.LANCZOS)
                    rms = ImageStat.Stat(ImageChops.difference(goal, tile)).rms
                    # Lossy colour detail varies with the scene. Require a close match
                    # and reject any tile closer to a different source map.
                    self.assertLess(max(rms), 12, (place, rms))
                    for other in ids:
                        if other == place:
                            continue
                        with Image.open(assets / f'map_{other}.webp') as wrong:
                            ref = wrong.convert('RGB').resize(tile.size, Image.Resampling.LANCZOS)
                            other_rms = ImageStat.Stat(ImageChops.difference(ref, tile)).rms
                            self.assertLess(sum(rms) * 2, sum(other_rms), (place, other))

if __name__ == '__main__':
    unittest.main()
