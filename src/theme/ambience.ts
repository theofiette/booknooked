// Ambience of the app: the fabric behind the window and the light on
// it. One place for every page, home page included.

import burgundy from './textures/tartan-bordeaux.webp'
import herringbone from './textures/chevrons-foret.webp'
import forest from './textures/tartan-foret.webp'
import night from './textures/tartan-nuit.webp'
import folds from './textures/plis.webp'

export type FabricName = 'forest' | 'night' | 'burgundy' | 'herringbone'

/** What surrounds the pages. */
export interface Ambience {
  fabric: FabricName | 'current' // 'current' = the tartan drawn in CSS
  light: boolean // warm light at the top right, darker corners
}

/** Choice of the app: change it here, every page follows. */
export const ambience: Ambience = { fabric: 'forest', light: true }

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
