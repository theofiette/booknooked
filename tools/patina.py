"""Draws the patina of the illuminated initials (src/theme/whimsical/ornaments/patine.webp).

It is the wear of the stickers, on a transparent square laid over the letter:
rubbed ink, brown stains, a soft crease and the grain of the paper. The faded
colors are in look.ts. Run it again only to change the patina; it needs numpy
and Pillow.

Usage: python3 tools/patina.py src/theme/whimsical/ornaments
"""
import sys
import numpy as np
from PIL import Image

SIZE = 240  # texture pixels, about three per pixel on screen, as on the stickers


def smooth_noise(rng, blur):
    """Noise blurred by some pixels, of mean 0 and deviation 1."""
    n = np.fft.rfft2(rng.standard_normal((SIZE, SIZE)))
    fy, fx = np.fft.fftfreq(SIZE)[:, None], np.fft.rfftfreq(SIZE)[None, :]
    n = np.fft.irfft2(n * np.exp(-2 * np.pi ** 2 * blur ** 2 * (fy ** 2 + fx ** 2)), (SIZE, SIZE))
    return n / n.std()


def lay(under, color, alpha):
    """Lays a color over an RGBA image (premultiplied), with one alpha per pixel."""
    a = alpha[..., None]
    return under * (1 - a) + np.concatenate([np.array(color) / 255 * a, a], axis=2)


def patina(seed):
    """Draws the whole texture. The same seed gives the same wear."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:SIZE, 0:SIZE]
    image = np.zeros((SIZE, SIZE, 4))
    grain = smooth_noise(rng, 1.1)
    image = lay(image, (40, 24, 10), np.clip(grain, 0, 3) * 0.05)
    image = lay(image, (255, 240, 205), np.clip(-grain, 0, 3) * 0.04)
    # Brown stains: a wide one, then small round spots.
    image = lay(image, (120, 78, 36), np.clip(smooth_noise(rng, 22) - 0.4, 0, 1.5) * 0.16)
    for _ in range(9):
        cx, cy, r = rng.uniform(0, SIZE), rng.uniform(0, SIZE), rng.uniform(1.5, 5)
        image = lay(image, (96, 58, 24), np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * r * r)) * rng.uniform(0.2, 0.42))
    # Rubbed ink: pale specks gathered in patches, more of them near the edges.
    edge = np.minimum.reduce([x, y, SIZE - 1 - x, SIZE - 1 - y])
    rubbed = smooth_noise(rng, 2.0) * 0.7 + smooth_noise(rng, 20) * 0.75 + np.exp(-edge / 9) * 0.9 - 1.15
    image = lay(image, (236, 220, 184), np.clip(rubbed * 1.2, 0, 1) * 0.42)
    # A crease: a pale line and its shadow.
    q = (x - SIZE * 0.62) * 0.94 + (y - SIZE * 0.5) * 0.34 + smooth_noise(rng, 26) * 2.5
    image = lay(image, (250, 236, 204), np.exp(-(q / 1.6) ** 2) * 0.3)
    image = lay(image, (40, 24, 10), np.exp(-((q - 3.4) / 2) ** 2) * 0.24)
    color = image[..., :3] / np.maximum(image[..., 3:], 1e-4)
    return Image.fromarray((np.dstack([color, image[..., 3]]).clip(0, 1) * 255).round().astype('uint8'), 'RGBA')


if __name__ == '__main__':
    patina(4).save(f'{sys.argv[1]}/patine.webp', quality=70, alpha_quality=50, method=6)
