// What changes from one 3D room to another: the decor, its light, and the
// way of the camera. The books, and the hand that moves them, are the same
// everywhere: see room.ts.
import type * as THREE from 'three'
import type { Fabric } from '../../domain/fabric'
import type { ShelfBook } from './books'
import type { Cloth, Cover } from './look'
import type { Shelving } from './shelving'

/** What a room is built with. */
export interface Kit {
  renderer: THREE.WebGLRenderer
  manager: THREE.LoadingManager // counts the files being loaded
  scene: THREE.Scene
}

export interface Scenery {
  shelving: Shelving
  camera: THREE.PerspectiveCamera
  /** Everything the mouse can touch, books apart: what is in front of the rug hides it. */
  solids: THREE.Object3D[]
  rugs: ReadonlySet<THREE.Object3D>
  /** What the books are made with. */
  bookKit: BookKit
  /** The books throw real shadows, drawn again when one moves. */
  shadows: boolean
  /** The edges of the view move the camera sideways too, not only up and down. */
  sideways: boolean
  /** Half of what the camera sees of the shelves, once close. */
  half: THREE.Vector2
  /** The view that shows the whole bookcase, as given to pose, for a book
   * carried far; absent when the close view is enough. Changed by resize. */
  overview?: { near: number; at: THREE.Vector2 }
  /** Called once, when every file is there. Effects: prepares the reflections. */
  ready: () => void
  /** The size of the view changed. In: pixels of the page, and pixels of the screen in one of them. Effects: prepares the images; changes half. */
  resize: (width: number, height: number, ratio: number) => void
  /** Keeps a point aimed at by the camera along the shelves. In: the point. Effects: changes it. */
  keepAlong: (point: THREE.Vector2) => void
  /** Places the camera. In: 0 = the whole room, 1 = close to the shelves, and the point of the shelves it is in front of. Effects: moves it. */
  pose: (near: number, at: THREE.Vector2) => void
  /** Tells for how long the camera stays close when the mouse is out of the bookcase, but at an edge of the view that moves it. In: the mouse on the front of the shelves, and whether the camera still has room to move. Out: seconds. */
  patience: (point: THREE.Vector3, moving: boolean) => number
  dressRug: (fabric: Fabric) => void
  /** Draws one image. In: the time and the time since the last one, in seconds; the books. */
  draw: (t: number, seconds: number, books: readonly ShelfBook[]) => void
  dispose: () => void
}

/** The grain of a book: what it is bound with, and a number that makes it different from the others. */
export interface Grain {
  bound: Cloth
  seed: number
}

/** What changes in the books from one room to another. */
export interface BookKit {
  /** The relief of the covers. In: a picture's name. Out: the texture. */
  texture: (name: 'cloth_n' | 'cover_n') => THREE.Texture
  /** Gives a material the light of the shelves. In: the material; the grain of its book. Out: the same. Effects: changes it. */
  light: <T extends THREE.Material>(material: T, grain?: Grain) => T
  /** The colors of the bindings. */
  covers: readonly Cover[]
  /** Raised bands of the leather spines, from bottom to top. */
  ridges: readonly number[]
  gilding: string
  /** Roughness of a binding, or null for the usual one. */
  shine: Readonly<Record<Cloth, number>> | null
  /** Where the dark plane behind each book is, or null in a room that shades its shelves itself. */
  shadeAt: number | null
}
