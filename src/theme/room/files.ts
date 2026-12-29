// Files of the 3D room, as addresses to load them from. The room and its
// light maps come from Blender; the fabrics, woods, bricks and small objects
// are scans from Poly Haven (free of rights, CC0).
import { isFabric } from '../../domain/fabric'
import { fabrics } from '../fabrics'
import model from './room.glb?url'

const textures = import.meta.glob<string>('./textures/*.webp', { eager: true, query: '?url', import: 'default' })

export const roomModel = model

const forest = import.meta.glob<string>('./forest/*.{webp,glb}', { eager: true, query: '?url', import: 'default' })

/**
 * Finds a file of the forest room: its shapes (« room.glb ») or a picture.
 * In: « room » for the shapes, or the name of a picture. Out: its address.
 * Effects: none. Throws on an unknown name.
 */
export function forestFile(name: string): string {
  const url = forest[`./forest/${name === 'room' ? 'room.glb' : `${name}.webp`}`]
  if (url === undefined) {
    throw new Error(`Unknown file: ${name}`)
  }
  return url
}

/**
 * Finds a picture of the room.
 * In: its name, or the name of a fabric, for the rug. Out: its address. Effects: none. Throws on an unknown name.
 */
export function textureUrl(name: string): string {
  const url = isFabric(name) ? fabrics[name].image : textures[`./textures/${name}.webp`]
  if (url === undefined) {
    throw new Error(`Unknown texture: ${name}`)
  }
  return url
}
