// Pictures of the fabrics, woven by tools/weave.py. They tile, and they are
// twice as large as shown, to stay sharp on a Mac's screen.
import type { Fabric } from '../domain/fabric'
import wool from './textures/chevrons-foret.webp'
import velvet from './textures/velours-rouge.webp'

export const fabrics: Readonly<Record<Fabric, { image: string; size: string }>> = {
  wool: { image: wool, size: '400px' }, // green, with a herringbone
  velvet: { image: velvet, size: '800px' }, // red, brushed here and there
}
