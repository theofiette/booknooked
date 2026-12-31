// Books of the 3D room: a hollow cover, a block of pages and a printed
// spine, all built from the title and the number of pages.
import * as THREE from 'three'
import { spineTitle, varyNeighbours, type BookPlace, type Pose } from '../../domain/shelves'
import type { Book } from '../../domain/types'
import { stableIndex, stablePick } from '../../domain/variety'
import { bookShape, coverEdge, print, type Cloth, type Cover } from './look'
import { paint, randomBetween } from './painting'
import type { BookKit } from './scenery'
import { coverHole, spineHole } from './shaders'
import type { Shelving } from './shelving'

/** Decor of a spine: raised bands, double lines, a frame, or flowers. */
type Decor = 'ridges' | 'lines' | 'frame' | 'flowers'

/** A book standing in the room. */
export interface ShelfBook {
  title: string
  group: THREE.Group
  width: number // thickness, as it was built
  height: number
  deep: number // from the spine to the edge of the pages
  depth: number // usual place, toward us
  pull: number // 0 = in line, 1 = pulled out
  drop: number // 1 = about to slide in, 0 = in place
  carry: number // 0 = on its shelf, 1 = held in front of the shelves
  pose: Pose
  turn: THREE.Euler // how it is turned, once in place
  middle: THREE.Vector2 // where it is
  home: THREE.Vector2 // where its middle goes
  showCover: () => void // prints its front cover, if it is not done yet
  shade: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> // between the book and the back of the bookcase
  shadeFrom: THREE.Vector2 // from the middle of the book to the middle of its shade
}

/**
 * Makes a hole in the drawing, through which the page behind it is seen.
 * In: a material already lit, the end of its drawing (see shaders.ts), and a
 * name for this kind of hole. Out: the same material. Effects: changes it.
 */
function cutHole(material: THREE.MeshStandardMaterial, ending: string, name: string): THREE.MeshStandardMaterial {
  const lit = material.onBeforeCompile.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    lit(shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', ending)
  }
  material.customProgramCacheKey = () => name
  return material
}

/** A picture of the page, seen through a hole of the drawing. */
interface PagePicture {
  picture: HTMLElement
  plane: THREE.Object3D // where it is in the room
  toPlane: THREE.Matrix4 // from the pixels of the picture to the plane
}

/**
 * Makes a piece of the page to put behind the drawing, in the light of the
 * room.
 * In: its size in pixels, and what it holds. Out: the element. Effects: none.
 */
function pagePicture(width: number, height: number, ...content: HTMLElement[]): HTMLElement {
  const picture = document.createElement('div')
  picture.style.cssText = `position:absolute;top:0;left:0;width:${width}px;height:${height}px;transform-origin:0 0;isolation:isolate;overflow:hidden`
  const light = document.createElement('div')
  light.style.cssText = `position:absolute;inset:0;mix-blend-mode:multiply;background:${bookShape.coverLight}`
  picture.append(...content, light)
  return picture
}

/**
 * Makes a plain color from the edge of a cover: the edge is drawn as one
 * column of pixels, halved again and again until a single one is left, its
 * average color. That pixel is shown, never read: Google Books does not
 * allow it. Safari turns a very wide CSS blur almost black, so none here.
 * In: the picture of the cover, loaded. Out: what shows the color.
 * Effects: none.
 */
function edgeColor(image: HTMLImageElement): HTMLElement[] {
  const shrink = (source: CanvasImageSource, width: number, height: number, tall: number) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = tall
    canvas.getContext('2d')?.drawImage(source, 0, 0, width, height, 0, 0, 1, tall)
    return canvas
  }
  let color = shrink(image, Math.max(1, image.naturalWidth * coverEdge.share), image.naturalHeight, coverEdge.samples)
  while (color.height > 1) {
    color = shrink(color, 1, color.height, color.height / 2)
  }
  color.style.cssText = `position:absolute;top:0;left:0;width:100%;height:100%;filter:${coverEdge.tone}`
  const floor = document.createElement('div')
  floor.style.cssText = `position:absolute;inset:0;mix-blend-mode:lighten;background:${coverEdge.darkest}`
  return [color, floor]
}

/**
 * Prints the decor and the text of a spine, in white, read from bottom to
 * top as on French books.
 * In: the drawing, its size in pixels, the title, the author (may be
 * absent), the decor, the raised bands (from bottom to top), and whether
 * they frame ornaments. Out: nothing. Effects: draws.
 */
function printSpine(
  g: CanvasRenderingContext2D,
  width: number,
  height: number,
  title: string,
  author: string | undefined,
  decor: Decor,
  ridges: readonly number[],
  ornate: boolean,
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
    for (const ridge of ridges) {
      const far = ornate ? 20 : 17
      line(height * ridge - far, ornate ? 4 : 2)
      line(height * ridge + far - 2, ornate ? 4 : 2)
    }
    if (ornate) {
      const [first = 0, second = 0] = ridges
      line(8, 4)
      line(height - 12, 4)
      for (const middle of [(first + second) / 2, 1 - (first + second) / 2]) {
        printFleuron(g, width / 2, height * middle, Math.min(width * 0.2, 24))
      }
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

  const edge = decor === 'ridges' ? height * (ornate ? (ridges[1] ?? 0) + 0.035 : 0.2) + 12 : 82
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

  wear(g, width, height, 90)
}

/** Prints a small tulip between two raised bands. In: the drawing, its middle, its size. Out: nothing. Effects: draws. */
function printFleuron(g: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  g.save()
  g.translate(x, y)
  g.scale(size, size)
  g.beginPath()
  g.ellipse(0, -0.25, 0.2, 0.6, 0, 0, 2 * Math.PI)
  for (const side of [-1, 1]) {
    g.moveTo(0, 0.55)
    g.bezierCurveTo(side * 0.9, 0.35, side * 0.75, -0.35, side * 0.62, -0.7)
    g.bezierCurveTo(side * 0.4, -0.3, side * 0.35, 0.1, 0, 0.3)
  }
  g.rect(-0.05, 0.4, 0.1, 0.5)
  g.fill()
  g.restore()
}

/** Wears the gilding with tiny scratches. In: the drawing, its size, their number. Out: nothing. Effects: draws. */
function wear(g: CanvasRenderingContext2D, width: number, height: number, scratches: number): void {
  g.globalCompositeOperation = 'destination-out'
  g.globalAlpha = 0.35
  for (let i = 0; i < scratches; i += 1) {
    g.fillRect(randomBetween(0, width), randomBetween(0, height), randomBetween(1, 4), randomBetween(1, 3))
  }
}

/**
 * Prints a front cover, in white: a double frame, the title, the author, and
 * the flower or the lines of the spine.
 * In: the drawing, its size in pixels, the book and the decor of its spine.
 * Out: nothing. Effects: draws.
 */
function printFront(g: CanvasRenderingContext2D, width: number, height: number, book: Book, decor: Decor): void {
  const { margin, thick, inner, thin } = print.frame
  g.strokeStyle = g.fillStyle = '#fff'
  for (const [edge, line] of [[margin, thick], [inner, thin]] as const) {
    g.lineWidth = line * height
    g.strokeRect(edge * height, edge * height, width - 2 * edge * height, height * (1 - 2 * edge))
  }
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const room = width - 4 * margin * height
  const wrap = (): string[] => {
    const lines: string[] = []
    for (const word of book.title.trim().split(/\s+/)) {
      const longer = `${lines.at(-1) ?? ''} ${word}`.trim()
      if (lines.length > 0 && g.measureText(longer).width <= room) {
        lines[lines.length - 1] = longer
      } else {
        lines.push(word)
      }
    }
    return lines
  }
  let size = 78
  let lines: string[]
  do {
    size -= 3
    g.font = `${size}px ${print.titleFont}`
    lines = wrap()
  } while (size > 18 && (lines.length > 5 || lines.some((line) => g.measureText(line).width > room)))
  lines.forEach((line, i) => g.fillText(line, width / 2, height * 0.35 + (i - (lines.length - 1) / 2) * size * 1.15, room))

  g.save()
  g.translate(width / 2, height * 0.68)
  if (decor === 'flowers') {
    for (let petal = 0; petal < 8; petal += 1) {
      g.rotate(Math.PI / 4)
      g.beginPath()
      g.ellipse(0, -25, 8, 21, 0, 0, 2 * Math.PI)
      g.fill()
    }
  } else {
    g.fillRect(-46, -3, 92, 4)
    g.fillRect(-26, 8, 52, 2)
  }
  g.restore()
  g.font = `30px ${print.authorFont}`
  g.fillText(book.authors[0] ?? '', width / 2, height * 0.87, room)
  wear(g, width, height, 160)
}

/**
 * Makes the two pictures of a printed face: its colors, and where it is
 * metal.
 * In: the size of the face, the cover, the color of the gilding, what prints
 * it in white, and the part of its height that the label covers, from the
 * top, if it has one. Out: the two textures. Effects: none.
 */
function facePictures(
  width: number,
  height: number,
  cover: Cover,
  gilding: string,
  printFace: (g: CanvasRenderingContext2D, width: number, height: number) => void,
  label?: readonly [number, number],
) {
  const h = 768
  const w = Math.max(64, Math.round((h * width) / height))
  const mask = paint(w, h, (g) => printFace(g, w, h))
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
        if (label && color && cover.label !== undefined) {
          g.fillStyle = cover.label
          g.fillRect(0, h * label[0], w, h * (label[1] - label[0]))
        }
        g.fillStyle = back
        g.fillRect(0, 0, w, h)
      },
      color,
    )
  return {
    colors: over(cover.color, cover.gilt ? gilding : print.ink, true),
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

/** The printed face of a spine, along its curve. In: its size, its curve, and its raised bands. Out: the geometry. Effects: none. */
function spineFace(width: number, height: number, curve: number, ridges: readonly number[]): THREE.BufferGeometry {
  const across = 16
  const up = ridges.length > 0 ? 120 : 1
  const position: number[] = []
  const uv: number[] = []
  const index: number[] = []
  for (let j = 0; j <= up; j += 1) {
    for (let i = 0; i <= across; i += 1) {
      const u = (i / across) * 2 - 1
      const v = j / up
      let z = curve * (1 - u * u) + 0.0045
      for (const ridge of ridges) {
        z += 0.011 * Math.exp(-(((v - ridge) / 0.011) ** 4)) * (1 - u * u * 0.5)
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
 * In: the bookcase, what the books are made with, and whether motion is
 * reduced. Out: the
 * object to add to the scene; show(books), which replaces the books and
 * returns them; covers, the page element that holds the real covers, to put
 * behind the drawing; followCamera, which keeps them in place;
 * arrange(standing, spots), which gives the books other places, where they
 * go by themselves; bookOf(object), the place in the list of the book an
 * object belongs to. Effects: show frees what it replaces, and loads the
 * covers (network).
 */
export function createBooks({ shelves, line }: Shelving, kit: BookKit, still: boolean) {
  const { texture, light, shadeAt, covers, gilding } = kit
  const shelf = new THREE.Group()
  // Google Books does not let its covers be used as textures: they stay
  // pictures of the page, bent by CSS to match the perspective.
  const coversBox = document.createElement('div')
  coversBox.style.cssText = 'position:absolute;inset:0;overflow:hidden;isolation:isolate'
  const pictures = new Set<PagePicture>()
  const hole = cutHole(light(new THREE.MeshStandardMaterial({ roughness: 1 })), coverHole, 'cover hole')
  const owners = new Map<THREE.Object3D, number>()
  // Asked for now, to be loaded with the room.
  const grains = { cloth: texture('cloth_n'), leather: texture('cover_n') }

  const paper = light(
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
    opacity: bookShape.shade,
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

  const build = ({ width, height, depth }: BookPlace, book: Book, cover: Cover) => {
    const { title } = book
    const bound = cover.bound ?? stablePick<Cloth | 'ridged'>(`${title}k`, ['leather', 'cloth', 'ridged'])
    const cloth = bound === 'cloth' || bound === 'paper'
    const ridged = bound === 'ridged' || cover.bound === 'leather'
    const decor: Decor = ridged ? 'ridges' : stablePick<Decor>(`${title}d`, ['lines', 'frame', 'flowers', 'lines'])
    const ridges = ridged ? kit.ridges : []
    const ornate = cover.bound === 'leather'
    const shine = kit.shine?.[bound === 'ridged' ? 'leather' : bound]
    const own = { bound: bound === 'ridged' ? 'leather' : bound, seed: stableIndex(`${title}g`, 97) } as const
    const [, low = 0] = kit.ridges
    const label = cover.label === undefined ? undefined : ([low + 0.03, 1 - low - 0.03] as const)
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
      light(
        new THREE.MeshStandardMaterial({ color: cover.color, roughness: shine ?? (cloth ? 0.88 : 0.62), normalMap: grain }),
        own,
      ),
    )
    body.castShadow = body.receiveShadow = true

    const pages = new THREE.Mesh(new THREE.BoxGeometry(width - 0.024, height - 0.03, depth - 0.035), paper)
    pages.position.z = -(depth - 0.035) / 2 - 0.02
    pages.castShadow = true

    const printed = (across: number, printFace: Parameters<typeof facePictures>[4], band?: typeof label) => {
      const { colors, surface } = facePictures(across, height, cover, gilding, printFace, band)
      const faceGrain = grain.clone()
      faceGrain.repeat.set(across * 2.2, height * 2.2)
      return light(
        new THREE.MeshStandardMaterial({
          map: colors,
          roughnessMap: surface,
          metalnessMap: surface,
          roughness: cloth ? 1 : 0.75,
          metalness: 1,
          normalMap: faceGrain,
          normalScale: new THREE.Vector2(0.9, 0.9),
        }),
        own,
      )
    }
    const spine = new THREE.Mesh(
      spineFace(width, height, curve, ridges),
      printed(width, (g, w, h) => printSpine(g, w, h, title, book.authors[0], decor, ridges, ornate), label),
    )
    spine.receiveShadow = true
    group.add(body, pages, spine)

    // Shows a picture of the page behind a face of this book. Offline or
    // without a picture, nothing happens and the drawn face stays.
    const showPicture = (
      image: HTMLImageElement,
      picture: HTMLElement,
      plane: THREE.Object3D,
      size: { pixels: number; across: number; height: number },
      onShown: () => void,
    ) => {
      image.onload = () => {
        if (!group.parent) {
          return // the books were replaced
        }
        group.add(plane)
        coversBox.append(picture)
        const scale = size.across / size.pixels
        pictures.add({
          picture,
          plane,
          toPlane: new THREE.Matrix4().makeScale(scale, -scale, 1).setPosition(-size.across / 2, size.height / 2, 0),
        })
        onShown()
      }
    }

    const showRealCover = (url: string, drawn: THREE.Mesh) => {
      const size = { pixels: bookShape.coverPixels, across: depth - 0.004, height }
      const image = document.createElement('img')
      image.alt = ''
      image.style.cssText = 'display:block;width:100%;height:100%;object-fit:cover'
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(size.across, height - 0.004), hole)
      plane.rotation.copy(drawn.rotation)
      plane.position.set(drawn.position.x, 0, -size.across / 2 - 0.002)
      plane.receiveShadow = true
      const picture = pagePicture(size.pixels, (size.pixels * height) / size.across, image)
      showPicture(image, picture, plane, size, () => {
        drawn.visible = false
      })
      image.src = url
    }

    const colorSpine = (url: string) => {
      const margin = 0.012 // more than the spine: its curve goes out of the plane
      const size = { pixels: coverEdge.pixels, across: width + margin, height: height + margin }
      const tall = (size.pixels * size.height) / size.across
      const image = document.createElement('img')
      const picture = pagePicture(size.pixels, tall)
      picture.style.willChange = 'transform' // the color is painted only once
      const plane = new THREE.Object3D()
      plane.position.z = curve * 0.7
      showPicture(image, picture, plane, size, () => {
        picture.prepend(...edgeColor(image)) // under the light
        const { colors, surface } = facePictures(width, height, { ...cover, gilt: true }, gilding, (g, w, h) =>
          printSpine(g, w, h, title, book.authors[0], decor, ridges, ornate),
        )
        colors.dispose() // the gilding has only one color
        const drawn = spine.material
        spine.material = cutHole(
          light(
            new THREE.MeshStandardMaterial({
              color: gilding,
              roughnessMap: surface,
              metalnessMap: surface,
              roughness: 0.75,
              metalness: 1,
            }),
            own,
          ),
          spineHole,
          'spine hole',
        )
        drawn.map?.dispose()
        drawn.roughnessMap?.dispose()
        drawn.dispose()
        body.material.color.set(coverEdge.boards)
      })
      image.src = url
    }
    if (book.coverUrl) {
      colorSpine(book.coverUrl)
    }

    let covered = false
    const showCover = () => {
      if (covered) {
        return
      }
      covered = true
      const across = depth - 0.03 // up to the hinge
      const front = new THREE.Mesh(
        new THREE.PlaneGeometry(across, height - 0.006),
        printed(across, (g, w, h) => printFront(g, w, h, book, decor)),
      )
      front.rotation.y = Math.PI / 2
      front.position.set(width / 2 + 0.0045, 0, -depth + across / 2)
      front.receiveShadow = true
      group.add(front)
      if (book.coverUrl) {
        showRealCover(book.coverUrl, front)
      }
    }
    return { group, showCover }
  }

  const clear = () => {
    coversBox.replaceChildren()
    pictures.clear()
    for (const child of [...shelf.children]) {
      child.removeFromParent()
      child.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) {
          return
        }
        ;(o.geometry as THREE.BufferGeometry).dispose()
        if (o.material instanceof THREE.MeshBasicMaterial) {
          o.material.dispose() // the shade: its picture is shared
        } else if (o.material !== paper && o.material !== hole && o.material instanceof THREE.MeshStandardMaterial) {
          o.material.map?.dispose()
          o.material.roughnessMap?.dispose()
          o.material.dispose()
        }
      })
    }
    owners.clear()
  }

  const arrange = (standing: readonly ShelfBook[], spots: readonly BookPlace[]) => {
    standing.forEach((book, i) => {
      const spot = spots[i]
      if (!spot) {
        return
      }
      const { title } = book
      const { left = 0, floor = 0 } = shelves[spot.row] ?? {}
      const x = left + spot.left + spot.room / 2
      const jitter = (stableIndex(`${title}r`, 5) - 2) * 0.006
      book.pose = spot.pose
      book.group.scale.setScalar(spot.pose === 'standing' ? 1 : spot.height / book.height)
      if (spot.pose === 'lying') {
        const shift = spot.level > 0 ? (stableIndex(`${title}p`, 5) - 2) * 0.5 * bookShape.pileShift : 0
        book.turn.set(0, 0, -Math.PI / 2)
        book.home.set(x + shift, floor + spot.under + spot.width / 2)
      } else if (spot.pose === 'facing') {
        book.showCover()
        book.turn.set(bookShape.facing.tilt, -Math.PI / 2, 0)
        book.home.set(x, floor + spot.height / 2)
      } else {
        book.turn.set(0, jitter, spot.leans ? bookShape.lean : 0)
        book.home.set(
          x + (spot.leans ? Math.sin(bookShape.lean) * book.height * 0.5 + 0.004 : 0),
          floor + book.height / 2 + (spot.leans ? 0.012 : 0),
        )
      }
      // Shade between the book and the back of the bookcase, hidden from the front.
      const tall = spot.pose === 'lying' ? spot.width : spot.height
      book.shade.scale.set((spot.pose === 'standing' ? spot.width : spot.room) + bookShape.gap, tall, 1)
      book.shadeFrom.set(x, floor + spot.under + tall / 2).sub(book.home)
    })
  }

  const show = (books: readonly Book[], spots: readonly BookPlace[]): ShelfBook[] => {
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
      const { width, height, depth: deep } = spot
      const { group, showCover } = build(spot, book, cover)
      const depth = line + (stableIndex(`${title}z`, 7) - 3) * 0.006
      owners.set(group, i)
      const dark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shade.clone()) // each one fades by itself
      dark.position.z = shadeAt ?? 0
      dark.visible = shadeAt !== null
      shelf.add(group, dark)
      return [
        {
          title,
          group,
          width,
          height,
          deep,
          depth,
          pull: 0,
          drop: still ? 0 : 1,
          carry: 0,
          pose: 'standing',
          turn: new THREE.Euler(),
          middle: new THREE.Vector2(),
          home: new THREE.Vector2(),
          showCover,
          shade: dark,
          shadeFrom: new THREE.Vector2(),
        },
      ]
    })
    arrange(standing, spots)
    for (const { group, middle, home, turn } of standing) {
      middle.copy(home)
      group.rotation.copy(turn)
    }
    return standing
  }

  const toScreen = new THREE.Matrix4()
  const followCamera = (camera: THREE.Camera, width: number, height: number) => {
    for (const { picture, plane, toPlane } of pictures) {
      plane.updateWorldMatrix(true, false)
      toScreen
        // From the camera's square, 2 wide and 2 high, to pixels.
        .set(width / 2, 0, 0, width / 2, 0, -height / 2, 0, height / 2, 0, 0, 0, 0, 0, 0, 0, 1)
        .multiply(camera.projectionMatrix)
        .multiply(camera.matrixWorldInverse)
        .multiply(plane.matrixWorld)
        .multiply(toPlane)
      const { elements } = toScreen
      picture.style.zIndex = String(100000 - Math.round(1000 * (elements[15] ?? 0))) // the nearest one on top
      elements.splice(8, 4, 0, 0, 1, 0) // flat, but not flattened: browsers hide what is
      picture.style.transform = `matrix3d(${elements.map((n) => n.toFixed(9)).join(',')})`
    }
  }

  return { shelf, covers: coversBox, followCamera, show, arrange, bookOf: (object: THREE.Object3D) => (object.parent ? owners.get(object.parent) : undefined) }
}
