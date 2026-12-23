// Ambience of the app: the fabric behind the window, the light on it and
// the particles in the air. One place for every page, home page included.

import burgundy from './textures/tartan-bordeaux.webp'
import herringbone from './textures/chevrons-foret.webp'
import forest from './textures/tartan-foret.webp'
import night from './textures/tartan-nuit.webp'
import folds from './textures/plis.webp'

export type FabricName = 'forest' | 'night' | 'burgundy' | 'herringbone'
export type ParticleName = 'dust' | 'snow' | 'embers'

/** What surrounds the pages. */
export interface Ambience {
  fabric: FabricName | 'current' // 'current' = the tartan drawn in CSS
  light: boolean // warm light at the top right, darker corners
  particles: ParticleName | 'none'
}

/** Choice of the app: change it here, every page follows. */
export const ambience: Ambience = { fabric: 'forest', light: true, particles: 'dust' }

/** Textures woven by tools/weave.py: picture and size on screen. They are
 * twice as large as shown, to stay sharp on a Mac's screen. */
export const fabrics: Record<FabricName, { image: string; size: string }> = {
  forest: { image: forest, size: '400px' },
  night: { image: night, size: '400px' },
  burgundy: { image: burgundy, size: '400px' },
  herringbone: { image: herringbone, size: '400px' },
}

/** Grey picture of soft folds: middle grey leaves the fabric as it is. */
export const foldsImage = folds

/** Where the pattern starts: no cream line crosses the name of the app. */
export const fabricPosition = 'right 67px top 0'

/** Corners in the shade, then the warm light of a lamp at the top right.
 * The light is blended with the fabric: it brightens the wool's own color. */
export const lightLayers = {
  shade: 'radial-gradient(ellipse 90% 90% at 65% 35%, transparent 45%, rgba(8, 8, 14, 0.45) 100%)',
  lamp: 'radial-gradient(ellipse 60% 90% at 94% 10%, rgba(255, 206, 140, 0.55), rgba(255, 190, 120, 0.22) 50%, transparent 80%)',
}

/** Look and movement of a kind of particles. Sizes in pixels, speeds in
 * pixels per second (down is positive). */
export interface ParticleStyle {
  color: string // 'r, g, b'
  count: number // for a window of 1440 × 900
  size: readonly [number, number]
  fall: readonly [number, number]
  sway: number // widest move from side to side
  opacity: readonly [number, number]
  halo: number // size of the soft edge: 1 = sharp disc
  twinkle: number // 0 = steady, 1 = goes out completely
  fadeWithHeight: boolean // goes out while it rises
}

export const particleStyles: Record<ParticleName, ParticleStyle> = {
  dust: { color: '255, 220, 160', count: 170, size: [0.8, 2.3], fall: [-7, 4], sway: 14, opacity: [0.4, 1], halo: 2.6, twinkle: 0.7, fadeWithHeight: false },
  snow: { color: '244, 247, 255', count: 170, size: [0.8, 2.6], fall: [14, 38], sway: 16, opacity: [0.35, 0.85], halo: 1.7, twinkle: 0, fadeWithHeight: false },
  embers: { color: '255, 150, 70', count: 90, size: [0.7, 1.8], fall: [-42, -14], sway: 18, opacity: [0.45, 1], halo: 3, twinkle: 0.5, fadeWithHeight: true },
}
