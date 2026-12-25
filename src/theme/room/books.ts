// Books of the 3D room: a hollow cover, a block of pages and a printed
// spine, all built from the title and the number of pages.
import * as THREE from 'three'
import { spineTitle, varyNeighbours, type ShelfPlace } from '../../domain/shelves'
import type { Book } from '../../domain/types'
import { stableIndex, stablePick } from '../../domain/variety'
import { bookShape, covers, print, type Cover } from './look'
import type { RoomMaterials } from './materials'
import { paint, randomBetween } from './painting'
import places from './places.json'
import { shelfLight } from './shaders'

const RIDGES = [0.07, 0.17, 0.83, 0.93] // raised bands of the old leather spines

/** Decor of a spine: raised bands, double lines, a frame, or flowers. */
type Decor = 'ridges' | 'lines' | 'frame' | 'flowers'

/** A book standing in the room. */
export interface ShelfBook {
  group: THREE.Group
  height: number
  depth: number // usual place, toward us
  pull: number // 0 = in line, 1 = pulled out
  drop: number // 1 = about to slide in, 0 = in place
  carry: number // 0 = on its shelf, 1 = held in front of the shelves
  lean: number // in radians, once in place
  home: THREE.Vector2 // where it goes
  shade: THREE.Mesh // between the book and the back of the bookcase
}

const { case: bookcase } = places
const SHELF_START = bookcase.x - bookcase.w / 2 + bookShape.shelfMargin

/** The bookcase, for the functions that place the books. */
export const shelfSpace = {
  length: bookcase.w - 2 * bookShape.shelfMargin,
  rows: bookcase.rows,
  minWidth: bookShape.minWidth,
  maxWidth: bookShape.maxWidth,
  gap: bookShape.gap,
  leanRoom: bookShape.leanRoom,
}

/** Height of a shelf. In: its number, 0 = top. Out: the height in the room. Effects: none. */
function floorOf(row: number): number {
  return bookcase.bottom + (bookcase.rows - 1 - row) * bookcase.row + 0.038
}

/**
 * Finds the shelf and the place under a point.
 * In: the center of a book in the room, its height and its width. Out: the
 * nearest shelf, and the left edge along it. Effects: none.
 */
export function placeAt(x: number, y: number, height: number, width: number): { row: number; left: number } {
  const row = bookcase.rows - 1 - Math.round((y - height / 2 - bookcase.bottom - 0.038) / bookcase.row)
  return { row: Math.max(0, Math.min(row, bookcase.rows - 1)), left: x - width / 2 - SHELF_START }
}

/** Adds the light of the strips under the shelves. In: a material. Out: the same. Effects: changes it. */
function lightFromShelf<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${shelfLight}`)
  }
  return material
}

/**
 * Prints the decor and the text of a spine, in white, read from bottom to
 * top as on French books.
 * In: the drawing, its size in pixels, the title, the author (may be
 * absent) and the decor. Out: nothing. Effects: draws.
 */
function printSpine(
  g: CanvasRenderingContext2D,
  width: number,
  height: number,
  title: string,
  author: string | undefined,
  decor: Decor,
): void {
  g.strokeStyle = g.fillStyle = '#fff'
  g.lineWidth = 3
  const line = (y: number, thickness: number) => g.fillRect(0, y, width, thickness)
  if (decor === 'lines') {
    for (const y of [28, height - 44]) {
      line(y, 5)
      line(y + 11, 2)
    }
  } else if (decor === 'ridges') {
    for (const ridge of RIDGES) {
      line(height * ridge - 17, 2)
      line(height * ridge + 15, 2)
    }
  } else if (decor === 'frame') {
    g.strokeRect(width * 0.13, 24, width * 0.74, height - 48)
    g.lineWidth = 1.5
    g.strokeRect(width * 0.13 + 7, 31, width * 0.74 - 14, height - 62)
  } else {
    for (const y of [44, height - 44]) {
      line(y - 24, 2)
      line(y + 22, 2)
      g.save()
      g.translate(width / 2, y)
      for (let petal = 0; petal < 8; petal += 1) {
        g.rotate(Math.PI / 4)
        g.beginPath()
        g.ellipse(0, -8, 2.6, 7, 0, 0, 2 * Math.PI)
        g.fill()
      }
      g.restore()
    }
  }

  const edge = decor === 'ridges' ? height * 0.2 + 12 : 82
  const room = height - 2 * edge
  const { line: text, halves } = spineTitle(title)
  const measure = (words: string) => g.measureText(words).width
  const setSize = (size: number) => {
    g.font = `${size}px ${print.titleFont}`
  }
  g.save()
  g.translate(width / 2, height - edge)
  g.rotate(-Math.PI / 2)
  g.textBaseline = 'middle'
  let size = Math.min(64, width * 0.44)
  setSize(size)
  if (measure(text) > room) {
    size = Math.min(size, width * 0.33)
    setSize(size)
    while (size > 8 && Math.max(...halves.map(measure)) > room) {
      size -= 1
      setSize(size)
    }
    if (halves[1] === '') {
      g.fillText(text, 0, 0, room)
    } else {
      g.fillText(halves[0], 0, -size * 0.54, room)
      g.fillText(halves[1], 0, size * 0.54, room)
    }
  } else {
    g.fillText(text, 0, 0)
    const used = measure(text)
    const name = author?.trim().split(/\s+/).at(-1) ?? ''
    g.font = `${Math.min(36, width * 0.29)}px ${print.authorFont}`
    if (name !== '' && used + measure(name) + 34 < room) {
      g.fillText(name, room - measure(name), 0)
    }
  }
  g.restore()

  // Worn gilding: tiny scratches.
  g.globalCompositeOperation = 'destination-out'
  g.globalAlpha = 0.35
  for (let i = 0; i < 90; i += 1) {
    g.fillRect(randomBetween(0, width), randomBetween(0, height), randomBetween(1, 4), randomBetween(1, 3))
  }
}

/**
 * Makes the two pictures of a spine: its colors, and where it is metal.
 * In: the book, the size of its spine, its cover and decor. Out: the two
 * textures. Effects: none.
 */
function spinePictures(book: Book, width: number, height: number, cover: Cover, decor: Decor) {
  const h = 768
  const w = Math.max(64, Math.round((h * width) / height))
  const mask = paint(w, h, (g) => printSpine(g, w, h, book.title, book.authors[0], decor))
  const over = (back: string, front: string, color: boolean) =>
    paint(
      w,
      h,
      (g) => {
        g.fillStyle = front
        g.fillRect(0, 0, w, h)
        g.globalCompositeOperation = 'destination-in'
        g.drawImage(mask.image, 0, 0)
        g.globalCompositeOperation = 'destination-over'
        g.fillStyle = back
        g.fillRect(0, 0, w, h)
      },
      color,
    )
  return {
    colors: over(cover.color, cover.gilt ? print.gilding : print.ink, true),
    // Green is the roughness, blue the metal: only the gilding is metal.
    surface: over('rgb(255, 200, 0)', cover.gilt ? 'rgb(255, 95, 135)' : 'rgb(255, 190, 0)', false),
  }
}

/** Shape of a cover seen from above, open at the back. In: width, depth, curve of the spine. Out: the shape. Effects: none. */
function coverOutline(width: number, depth: number, curve: number): THREE.Shape {
  const half = width / 2
  const board = 0.012
  const s = new THREE.Shape()
  s.moveTo(-half, depth)
  s.lineTo(-half, 0.05)
  s.quadraticCurveTo(-half + 0.008, 0.036, -half, 0.022)
  for (let i = 0; i <= 14; i += 1) {
    const u = (i / 14) * 2 - 1
    s.lineTo(u * half, -curve * (1 - u * u))
  }
  s.quadraticCurveTo(half - 0.008, 0.036, half, 0.05)
  s.lineTo(half, depth)
  s.lineTo(half - board, depth)
  s.lineTo(half - board, 0.018)
  s.lineTo(-half + board, 0.018)
  s.lineTo(-half + board, depth)
  s.closePath()
  return s
}

/** Turns a shape inside out after a mirror. In: the geometry. Out: nothing. Effects: changes it. */
function flipFaces(geometry: THREE.BufferGeometry): void {
  for (const name of ['position', 'uv']) {
    const { array, itemSize, count } = geometry.getAttribute(name)
    for (let corner = 0; corner < count; corner += 3) {
      for (let j = 0; j < itemSize; j += 1) {
        const a = (corner + 1) * itemSize + j
        const b = (corner + 2) * itemSize + j
        const kept = array[a] ?? 0
        array[a] = array[b] ?? 0
        array[b] = kept
      }
    }
  }
  geometry.computeVertexNormals()
}

/** The printed face of a spine, along its curve. In: its size, its curve, and whether it has raised bands. Out: the geometry. Effects: none. */
function spineFace(width: number, height: number, curve: number, ridged: boolean): THREE.BufferGeometry {
  const across = 16
  const up = ridged ? 120 : 1
  const position: number[] = []
  const uv: number[] = []
  const index: number[] = []
  for (let j = 0; j <= up; j += 1) {
    for (let i = 0; i <= across; i += 1) {
      const u = (i / across) * 2 - 1
      const v = j / up
      let z = curve * (1 - u * u) + 0.0045
      if (ridged) {
        for (const ridge of RIDGES) {
          z += 0.011 * Math.exp(-(((v - ridge) / 0.011) ** 4)) * (1 - u * u * 0.5)
        }
      }
      position.push(u * (width / 2 + 0.002), (v - 0.5) * (height - 0.004), z)
      uv.push(i / across, v)
      if (i < across && j < up) {
        const q = j * (across + 1) + i
        index.push(q, q + 1, q + across + 2, q, q + across + 2, q + across + 1)
      }
    }
  }
  const face = new THREE.BufferGeometry()
  face.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  face.setIndex(index)
  face.computeVertexNormals()
  return face
}

/**
 * Fills the shelves of the 3D room.
 * In: the materials of the room, and whether motion is reduced. Out: the
 * object to add to the scene; show(books), which replaces the books and
 * returns them; arrange(standing, spots), which gives them other places,
 * where they go by themselves; bookOf(object), the place in the list of the
 * book an object belongs to. Effects: show frees what it replaces.
 */
export function createBooks({ texture }: RoomMaterials, still: boolean) {
  const shelf = new THREE.Group()
  const owners = new Map<THREE.Object3D, number>()
  // Asked for now, to be loaded with the room.
  const grains = { cloth: texture('cloth_n'), leather: texture('cover_n') }

  const paper = lightFromShelf(
    new THREE.MeshStandardMaterial({
      roughness: 0.95,
      map: paint(64, 64, (g) => {
        for (let x = 0; x < 64; x += 1) {
          const light = randomBetween(196, 238)
          g.fillStyle = `rgb(${light}, ${light * 0.92}, ${light * 0.75})`
          g.fillRect(x, 0, 1, 64)
        }
      }),
    }),
  )
  const shade = new THREE.MeshBasicMaterial({
    color: '#000',
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
    alphaMap: paint(
      4,
      128,
      (g) => {
        const fade = g.createLinearGradient(0, 0, 0, 128)
        fade.addColorStop(0, '#000')
        fade.addColorStop(0.16, '#777')
        fade.addColorStop(0.5, '#ddd')
        fade.addColorStop(1, '#fff')
        g.fillStyle = fade
        g.fillRect(0, 0, 4, 128)
      },
      false,
    ),
  })

  const build = (book: Book, width: number, height: number, cover: Cover): THREE.Group => {
    const { title } = book
    const cloth = stableIndex(`${title}k`, 3) === 1
    const decor: Decor =
      stableIndex(`${title}k`, 3) === 2 ? 'ridges' : stablePick<Decor>(`${title}d`, ['lines', 'frame', 'flowers', 'lines'])
    const depth = 0.4 + 0.012 * stableIndex(title, 4)
    const curve = 0.1 * width + 0.008
    const grain = cloth ? grains.cloth : grains.leather
    const group = new THREE.Group()

    const casing = new THREE.ExtrudeGeometry(coverOutline(width, depth, curve), {
      depth: height - 0.006,
      bevelEnabled: true,
      bevelSize: 0.003,
      bevelThickness: 0.003,
      bevelSegments: 2,
      curveSegments: 4,
    })
    casing.rotateX(Math.PI / 2)
    casing.translate(0, height / 2 - 0.003, 0)
    casing.scale(1, 1, -1)
    flipFaces(casing)
    const body = new THREE.Mesh(
      casing,
      lightFromShelf(
        new THREE.MeshStandardMaterial({ color: cover.color, roughness: cloth ? 0.88 : 0.62, normalMap: grain }),
      ),
    )
    body.castShadow = body.receiveShadow = true

    const pages = new THREE.Mesh(new THREE.BoxGeometry(width - 0.024, height - 0.03, depth - 0.035), paper)
    pages.position.z = -(depth - 0.035) / 2 - 0.02
    pages.castShadow = true

    const { colors, surface } = spinePictures(book, width, height, cover, decor)
    const spineGrain = grain.clone()
    spineGrain.repeat.set(width * 2.2, height * 2.2)
    const spine = new THREE.Mesh(
      spineFace(width, height, curve, decor === 'ridges'),
      lightFromShelf(
        new THREE.MeshStandardMaterial({
          map: colors,
          roughnessMap: surface,
          metalnessMap: surface,
          roughness: cloth ? 1 : 0.75,
          metalness: 1,
          normalMap: spineGrain,
          normalScale: new THREE.Vector2(0.9, 0.9),
        }),
      ),
    )
    spine.receiveShadow = true
    group.add(body, pages, spine)
    return group
  }

  const clear = () => {
    for (const child of [...shelf.children]) {
      child.removeFromParent()
      child.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) {
          return
        }
        ;(o.geometry as THREE.BufferGeometry).dispose()
        if (o.material !== paper && o.material !== shade && o.material instanceof THREE.MeshStandardMaterial) {
          o.material.map?.dispose()
          o.material.roughnessMap?.dispose()
          o.material.dispose()
        }
      })
    }
    owners.clear()
  }

  const arrange = (standing: readonly ShelfBook[], spots: readonly ShelfPlace[]) => {
    standing.forEach((book, i) => {
      const spot = spots[i]
      if (!spot) {
        return
      }
      const x = SHELF_START + spot.left + spot.width / 2
      const floor = floorOf(spot.row)
      book.lean = spot.leans ? bookShape.lean : 0
      book.home.set(
        x + (spot.leans ? Math.sin(bookShape.lean) * book.height * 0.5 + 0.004 : 0),
        floor + book.height / 2 + (spot.leans ? 0.012 : 0),
      )
      book.shade.position.set(x, floor + 0.4, 0.075)
    })
  }

  const show = (books: readonly Book[], spots: readonly ShelfPlace[]): ShelfBook[] => {
    clear()
    const looks = varyNeighbours(
      books.map((book) => stableIndex(book.title, covers.length)),
      covers.length,
    )

    const standing = books.flatMap((book, i): ShelfBook[] => {
      const spot = spots[i]
      const cover = covers[looks[i] ?? 0]
      if (!spot || !cover) {
        return []
      }
      const { title } = book
      const height = stablePick(`${title}h`, bookShape.heights)
      const group = build(book, spot.width, height, cover)
      const depth = 0.5 + (stableIndex(`${title}z`, 7) - 3) * 0.006
      group.rotation.y = (stableIndex(`${title}r`, 5) - 2) * 0.006
      group.traverse((o) => owners.set(o, i))
      const dark = new THREE.Mesh(new THREE.PlaneGeometry(spot.width + bookShape.gap, 0.8), shade)
      shelf.add(group, dark)
      const home = new THREE.Vector2()
      return [{ group, height, depth, pull: 0, drop: still ? 0 : 1, carry: 0, lean: 0, home, shade: dark }]
    })
    arrange(standing, spots)
    for (const { group, home, lean } of standing) {
      group.position.set(home.x, home.y, 0)
      group.rotation.z = lean
    }
    return standing
  }

  return { shelf, show, arrange, bookOf: (object: THREE.Object3D) => owners.get(object) }
}
