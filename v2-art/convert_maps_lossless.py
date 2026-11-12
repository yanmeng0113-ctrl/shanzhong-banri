"""Create lossless WebP copies of existing map PNGs without overwriting files.

Requires Pillow with WebP support. Existing WebPs are verified but never replaced.
"""
from hashlib import sha256
from io import BytesIO
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / 'v2' / 'assets'
MAPS = ('map_foot', 'map_outer', 'map_court', 'map_east', 'map_dao')


def main():
    for name in MAPS:
        src = ASSETS / (name + '.png')
        dest = ASSETS / (name + '.webp')
        with Image.open(src) as source:
            original = source.convert('RGBA')
            buffer = BytesIO()
            original.save(buffer, format='WEBP', lossless=True, method=6, exact=True)
            encoded = buffer.getvalue()
        with Image.open(BytesIO(encoded)) as decoded:
            if decoded.size != original.size or decoded.convert('RGBA').tobytes() != original.tobytes():
                raise ValueError(f'Lossless verification failed: {src}')
        try:
            with dest.open('xb') as output:
                output.write(encoded)
        except FileExistsError:
            with Image.open(dest) as existing:
                if existing.format != 'WEBP' or existing.size != original.size or existing.convert('RGBA').tobytes() != original.tobytes():
                    raise ValueError(f'Existing file differs; refusing to overwrite: {dest}')
        actual = dest.read_bytes()
        print(f'{name}: PNG {src.stat().st_size} B; WebP {len(actual)} B; sha256 {sha256(actual).hexdigest()}')


if __name__ == '__main__':
    main()
