// Ambience of the app: the fabric behind the window, the light on it and
// the embers in the air. One place for every page, home page included: a
// change here shows everywhere. Apart from theme.ts, because vite.config.ts
// reads that one and cannot load pictures.

import folds from './textures/plis.webp'
import wool from './textures/chevrons-foret.webp'

/** Layers of the background, from front to back, as in CSS `background`.
 * 'overlay' multiplies dark colors, so the wool stays deep under the light.
 * Both pictures are woven by tools/weave.py. */
export const backdropLayers = [
  // Corners in the shade.
  {
    image: 'radial-gradient(ellipse 90% 90% at 65% 35%, transparent 45%, rgba(8, 8, 14, 0.45) 100%)',
    size: '100% 100%',
    blend: 'normal',
  },
  // Warm light of a lamp, at the top right.
  {
    image:
      'radial-gradient(ellipse 60% 90% at 94% 10%, rgba(255, 206, 140, 0.55), rgba(255, 190, 120, 0.22) 50%, transparent 80%)',
    size: '100% 100%',
    blend: 'overlay',
  },
  // Soft folds of a blanket: middle grey leaves the wool as it is.
  { image: `url(${folds})`, size: '100% 100%', blend: 'overlay' },
  // Green wool with a herringbone. The picture is twice as large as shown,
  // to stay sharp on a Mac's screen.
  { image: `url(${wool})`, size: '400px', blend: 'normal' },
] as const

/** Golden embers. Sizes in pixels, speeds in pixels per second. Each pair
 * goes from the farthest embers to the nearest. */
export const embers = {
  color: '255, 206, 120', // red, green, blue
  count: 130, // for a window of 1440 × 900
  size: [0.9, 2.1],
  rise: [14, 42],
  sway: 18, // widest move from side to side
  opacity: [0.4, 0.75],
  halo: 3, // size of the glow around an ember, 1 = none
  twinkle: 0.35, // 0 = steady, 1 = goes out completely
  level: 1, // above the window and the tabs
} as const
