"""Weaves the fabric textures of the background (src/theme/textures/).

The wool is computed thread by thread, like on a real loom: the twill rule
says which of the warp and the weft is on top at each crossing. The velvet
is a brushed pile. The textures tile. Run it again only to change a fabric; it
needs numpy and Pillow.

Usage: python3 tools/weave.py src/theme/textures
"""
import sys
import numpy as np
from PIL import Image

P = 5  # texture pixels per thread (shown at half size: 2.5 px on screen)

COLORS = {'moss': '#3c5138', 'pine': '#1c2a20'}


def rgb(name):
    h = COLORS[name]
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)


def smooth_noise(rng, h, w, sy, sx):
    """Noise blurred by (sy, sx) pixels, that wraps around the edges."""
    n = np.fft.rfft2(rng.standard_normal((h, w)))
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None, :]
    n = np.fft.irfft2(n * np.exp(-2 * np.pi ** 2 * ((fy * sy) ** 2 + (fx * sx) ** 2)), (h, w))
    return (n / n.std()).astype(np.float32)


def weave(threads, seed, weft, herringbone):
    rng = np.random.default_rng(seed)
    n = len(threads)
    size = n * P
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    # Hand-spun threads are never quite straight.
    wx = x + smooth_noise(rng, size, size, 22, 3) * 0.55
    wy = y + smooth_noise(rng, size, size, 3, 22) * 0.55
    ix, iy = np.floor(wx / P).astype(int) % n, np.floor(wy / P).astype(int) % n
    u, v = (wx / P) % 1 - 0.5, (wy / P) % 1 - 0.5
    # 2/2 twill, whose diagonal turns back regularly.
    k = ix % (2 * herringbone)
    step = np.where(k < herringbone, k, 2 * herringbone - 1 - k)
    phase = (step + iy) % 4
    warp_up = phase < 2
    palette = np.stack([rgb(t) for t in threads])
    weft_palette = np.stack([rgb(t) for t in weft])
    # Every thread has its own dye.
    dye_x, dye_y = 1 + rng.normal(0, 0.06, n), 1 + rng.normal(0, 0.06, n)
    color = np.where(warp_up[..., None], palette[ix] * dye_x[ix][..., None], weft_palette[iy] * dye_y[iy][..., None])
    # Round thread, that dives under the other one at both ends.
    across = np.where(warp_up, u, v)
    run_warp = ((phase + (wy / P) % 1) % 4) / 2      # 0 to 1 along a warp float
    run_weft = (((phase - 2) % 4) + (wx / P) % 1) / 2
    along = np.clip(np.where(warp_up, run_warp, run_weft), 0, 1)
    light = 0.62 + 0.5 * np.cos(across * np.pi * 0.92) * (0.55 + 0.45 * np.sin(along * np.pi))
    light += np.where(warp_up, 0.05, -0.04)
    # Wool fibers, twisted along each thread, then the fuzz above the cloth.
    fibers = np.where(warp_up, smooth_noise(rng, size, size, 2.2, 0.55), smooth_noise(rng, size, size, 0.55, 2.2))
    fuzz = smooth_noise(rng, size, size, 1.6, 1.6)
    cloud = smooth_noise(rng, size, size, 40, 40)
    light = light * (1 + 0.13 * fibers + 0.05 * fuzz + 0.035 * cloud)
    img = color * light[..., None] * 0.86
    halo = np.clip(smooth_noise(rng, size, size, 0.8, 0.8) - 1.5, 0, 2)
    img += halo[..., None] * np.array([20, 19, 16], dtype=np.float32)
    # The nap of the wool softens the holes between the threads.
    soft = np.fft.irfft2(np.fft.rfft2(img, axes=(0, 1)) * np.exp(-2 * np.pi ** 2 * (np.fft.fftfreq(size)[:, None] ** 2 + np.fft.rfftfreq(size)[None, :] ** 2) * 1.6 ** 2)[..., None], (size, size), axes=(0, 1))
    img = 0.62 * img + 0.38 * soft
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))


def velvet(size, seed):
    """Red velvet: a short pile, brushed one way or the other, without shine."""
    rng = np.random.default_rng(seed)
    big, small = smooth_noise(rng, size, size, 58, 72), smooth_noise(rng, size, size, 17, 25)
    brushed = np.tanh(1.3 * (big + 0.35 * small))
    creases = smooth_noise(rng, size, size, 6.5, 11)
    t = np.clip(0.42 + 0.15 * brushed + 0.045 * creases, 0, 1)[..., None]
    dark, middle, light = (np.array(c, dtype=np.float32) for c in ((36, 7, 14), (70, 15, 25), (106, 32, 42)))
    img = np.where(t < 0.5, dark + (middle - dark) * t * 2, middle + (light - middle) * (t - 0.5) * 2)
    pile = smooth_noise(rng, size, size, 1.6, 0.8) * 0.1 + smooth_noise(rng, size, size, 0.5, 0.5) * 0.09
    return Image.fromarray(np.clip(img * (1 + pile[..., None]), 0, 255).astype(np.uint8))


def folds(w, h):
    """Soft folds of a blanket: a grey picture stretched over the window."""
    rng = np.random.default_rng(4)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = smooth_noise(rng, h, w, h / 5, w / 6)
    a = x * 0.8 + y * 0.6 + warp * w * 0.035
    f = np.sin(a / w * 15) * 0.5 + np.sin(a / w * 6.3 + 1.4) * 0.6 + smooth_noise(rng, h, w, h / 9, w / 12) * 0.35
    f = np.sign(f) * np.abs(f) ** 1.25
    return Image.fromarray(np.clip(128 + f * 34, 0, 255).astype(np.uint8))


if __name__ == '__main__':
    out = sys.argv[1]
    # Herringbone: a light warp and a dark weft, so that the zigzag shows.
    weave(['moss'] * 160, 30, herringbone=10, weft=['pine'] * 160).save(f'{out}/chevrons-foret.webp', quality=72, method=6)
    velvet(1600, 1).save(f'{out}/velours-rouge.webp', quality=78, method=6)
    folds(480, 300).save(f'{out}/plis.webp', quality=80, method=6)
