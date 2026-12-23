// Files of the 3D room, as addresses to load them from. The room and its
// light maps come from Blender; the fabrics, woods, bricks and small objects
// are scans from Poly Haven (free of rights, CC0).
import wool from '../textures/chevrons-foret.webp'
import model from './room.glb?url'

const textures = import.meta.glob<string>('./textures/*.webp', { eager: true, query: '?url', import: 'default' })

export const roomModel = model

/**
 * Finds a picture of the room.
 * In: its name. 'chevrons-foret' is the wool behind the window, also used
 * for the rug. Out: its address. Effects: none. Throws on an unknown name.
 */
export function textureUrl(name: string): string {
  const url = name === 'chevrons-foret' ? wool : textures[`./textures/${name}.webp`]
  if (url === undefined) {
    throw new Error(`Unknown texture: ${name}`)
  }
  return url
}
