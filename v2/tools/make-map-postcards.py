"""Regenerate map-postcards-v1.webp from the game's own six WebP world maps."""
from pathlib import Path
from PIL import Image

ASSETS = Path(__file__).resolve().parents[1] / 'assets'
PLACES = ('court', 'east', 'outer', 'foot', 'dao', 'home')  # JS atlas slots
SIZE = (160, 285)

def make():
    width, height = SIZE
    sheet = Image.new('RGB', (3 * width, 2 * height))
    for i, place in enumerate(PLACES):
        with Image.open(ASSETS / f'map_{place}.webp') as image:
            tile = image.convert('RGB').resize(SIZE, Image.Resampling.LANCZOS)
            sheet.paste(tile, (i % 3 * width, i // 3 * height))
    sheet.save(ASSETS / 'map-postcards-v1.webp', 'WEBP', quality=77, method=6)

if __name__ == '__main__':
    make()
