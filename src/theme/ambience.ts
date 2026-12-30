// Ambience of the app: the fabric behind the window, the light on it and
// the embers in the air. One place for every page, home page included: a
// change here shows everywhere. Apart from theme.ts, because vite.config.ts
// reads that one and cannot load pictures.

import type { Fabric } from '../domain/fabric'
import { fabrics } from './fabrics'
import folds from './textures/plis.webp'

/** A layer of the background, as in CSS `background`. */
interface Layer {
  image: string
  size: string
  blend: string
}

/** The light and the folds, from front to back. 'overlay' multiplies dark
 * colors, so the fabric stays deep under the light. */
const lightLayers: readonly Layer[] = [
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
  // Soft folds of a blanket: middle grey leaves the fabric as it is.
  { image: `url(${folds})`, size: '100% 100%', blend: 'overlay' },
]

/**
 * Gives the layers of the background.
 * In: the fabric. Out: the layers, from front to back. Effects: none.
 */
export function backdropLayers(fabric: Fabric): readonly Layer[] {
  const { image, size } = fabrics[fabric]
  return [...lightLayers, { image: `url(${image})`, size, blend: 'normal' }]
}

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
