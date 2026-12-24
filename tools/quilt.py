"""Weaves the wools of the goals quilt (src/theme/quilt/).

Like tools/weave.py, each wool is computed thread by thread: the twill rule
says which of the warp and the weft is on top at each crossing. The wools
tile. The seam is a frame of shades with a transparent middle, used as a
CSS border-image. Run it again only to change the fabrics; it needs numpy
and Pillow.

Usage: python3 tools/quilt.py src/theme/quilt
"""
import sys
import numpy as np
from PIL import Image

P = 5  # texture pixels per thread (shown at half size: 2.5 px on screen)
THREADS = 160  # per wool: tiles of 800 px, or 400 px on screen
HAIR = np.array([22, 20, 17], np.float32)  # color of the loose fibers


def rgb(color):
    return np.array([int(color[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def noise(rng, h, w, sy, sx):
    """Noise blurred by (sy, sx) pixels, that wraps around the edges."""
    n = np.fft.rfft2(rng.standard_normal((h, w)).astype(np.float32))
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
    n = np.fft.irfft2(n * np.exp(-2 * np.pi ** 2 * ((fy * sy) ** 2 + (fx * sx) ** 2)), (h, w))
    return (n / n.std()).astype(np.float32)


def blur(img, s):
    h, w = img.shape[:2]
    k = np.exp(-2 * np.pi ** 2 * (np.fft.fftfreq(h)[:, None] ** 2 + np.fft.rfftfreq(w)[None] ** 2) * s * s)
    return np.fft.irfft2(np.fft.rfft2(img, axes=(0, 1)) * k[..., None], (h, w), axes=(0, 1))


def wool(warp, weft, seed, chevron=0, flecks=()):
    """A 2/2 twill. warp, weft: one color per thread; chevron: threads before
    the twill turns back (0 = never); flecks: colors of the small knots."""
    rng = np.random.default_rng(seed)
    size = THREADS * P
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    # Hand-spun threads are never quite straight.
    wx = x + noise(rng, size, size, 26, 2.5) * .35
    wy = y + noise(rng, size, size, 2.5, 26) * .35
    ix, iy = np.floor(wx / P).astype(int) % THREADS, np.floor(wy / P).astype(int) % THREADS
    u, v = (wx / P) % 1 - .5, (wy / P) % 1 - .5
    step = ix
    if chevron:
        k = ix % (2 * chevron)
        step = np.where(k < chevron, k, 2 * chevron - 1 - k)
    phase = (step + iy) % 4
    up = phase < 2  # the warp is on top
    dye_x, dye_y = 1 + rng.normal(0, .05, THREADS), 1 + rng.normal(0, .05, THREADS)
    warp, weft = np.stack([rgb(c) for c in warp]), np.stack([rgb(c) for c in weft])
    color = np.where(up[..., None], warp[ix], weft[iy]) * np.where(up, dye_x[ix], dye_y[iy])[..., None]
    across = np.where(up, u, v)
    along = np.clip(np.where(up, (phase + (wy / P) % 1) / 2, (phase - 2 + (wx / P) % 1) / 2), 0, 1)
    light = .66 + .425 * np.cos(across * np.pi * .95) * (.5 + .5 * np.sin(along * np.pi))
    light += np.where(up, .02, -.03)
    fibers = np.where(up, noise(rng, size, size, 2.4, .5), noise(rng, size, size, .5, 2.4))
    light *= 1 + .12 * fibers + .03 * noise(rng, size, size, 46, 46) + .015 * noise(rng, size, size, 10, 10)
    img = color * light[..., None] * 1.1
    for c in flecks:
        m = np.clip(noise(rng, size, size, 2.2, 1.6) - 2.3, 0, 1)[..., None]
        img = img * (1 - m) + rgb(c) * light[..., None] * m
    hair = np.clip(noise(rng, size, size, .8, .8) - 1.4, 0, 2)
    hair += np.clip(noise(rng, size, size, .6, 5) - 1.9, 0, 1.5) + np.clip(noise(rng, size, size, 5, .6) - 1.9, 0, 1.5)
    img = img + hair[..., None] * HAIR
    return .55 * img + .45 * blur(img, 1.7)


def felt(color, seed, size=480):
    rng = np.random.default_rng(seed)
    light = .97 + .035 * noise(rng, size, size, .8, .8) + .03 * noise(rng, size, size, 4, 1)
    light += .03 * noise(rng, size, size, 1, 4) + .02 * noise(rng, size, size, 14, 14)
    hair = np.clip(noise(rng, size, size, .6, 6) - 1.7, 0, 2) + np.clip(noise(rng, size, size, 6, .6) - 1.7, 0, 2)
    return rgb(color) * light[..., None] + hair[..., None] * 9


def seam(corner=40, side=240):
    """Shades of a flat seam: a thin valley, a soft swelling, small puckers."""
    size = 2 * corner + side
    rng = np.random.default_rng(31)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    light = np.zeros((size, size), np.float32)
    far = size - 1
    for i, (d, t) in enumerate([(y, x), (far - x, y), (far - y, x), (x, y)]):
        k = ((t - corner) % side).astype(int)
        puckers = (noise(rng, 1, side, .01, 5)[0] * .6 + noise(rng, 1, side, .01, 11)[0])[k]
        ends = np.clip(np.minimum(t, far - t) / 26, 0, 1)
        light -= .42 * np.exp(-d / 2) + .10 * np.exp(-d / 9)
        light += (.13 if i in (0, 3) else -.04) * np.exp(-((d - 9) / 6) ** 2)
        light += puckers * .06 * np.exp(-((d - 5) / 12) ** 2) * ends
    edge = np.minimum(np.minimum(x, far - x), np.minimum(y, far - y))
    light *= np.clip((corner - edge) / 14, 0, 1)
    color = np.where(light[..., None] > 0, np.array([255, 247, 230]), np.array([22, 12, 8]))
    return np.dstack([color, np.clip(np.abs(light), 0, 1) * 255])


def save(img, name, quality=80):
    pixels = np.clip(img, 0, 255).astype(np.uint8)
    Image.fromarray(pixels).save(f'{sys.argv[1]}/{name}.webp', quality=quality, method=6)


def plain(color):
    return [color] * THREADS


def stripes(*bands):
    """Repeats (color, threads) bands over the whole width."""
    pattern = [color for color, n in bands for _ in range(n)]
    return pattern * (THREADS // len(pattern))


if __name__ == '__main__':
    cream, brown, red = '#d9ccb0', '#5c5348', '#8a3b34'
    # 40 threads: small checks, larger ones, and a thin red line.
    tweed = stripes(*[(cream, 2), (brown, 2)] * 5, (cream, 4), (brown, 4), (cream, 4), (brown, 2), (red, 2), (cream, 4))
    pine, cherry, gold, navy = '#3a5140', '#8a3230', '#c79a4a', '#2b3a50'
    # 80 threads.
    tartan = stripes((pine, 18), (cherry, 6), (pine, 4), (cherry, 6), (pine, 18), (gold, 3), (navy, 22), (gold, 3))
    save(wool(tweed, tweed, 3), 'tweed')
    save(wool(tartan, tartan, 6), 'tartan')
    save(wool(plain('#a8673a'), plain('#8a4f2c'), 5, flecks=['#e3cf94', '#4a2a1c', '#3f5a43']), 'rouille')
    save(wool(plain('#3e5a42'), plain('#26382c'), 1, chevron=10), 'sapin')
    save(wool(plain('#3a4a62'), plain('#232e42'), 4, chevron=16), 'nuit')
    save(wool(plain('#7a2d2e'), plain('#5f2226'), 2, flecks=['#b5763a', '#3a1a20']), 'bordeaux')
    save(felt('#d9b05c', 5), 'miel')
    save(seam(), 'couture', 88)
