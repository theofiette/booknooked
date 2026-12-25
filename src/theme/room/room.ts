// The 3D room of the home page: a reading room on a winter night, with the
// books of one year on its shelves. It was modelled in Blender, where its
// light was computed once and painted on it; here it is loaded, brought to
// life and drawn. No React here: components/LibraryRoom.tsx shows it.
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import type { Fabric } from '../../domain/fabric'
import type { Gesture } from '../../domain/sound'
import type { Book } from '../../domain/types'
import { arrangeBooks, moveOnShelves, turnOnShelf, type BookPlace } from '../../domain/shelves'
import { createBooks, placeAt, type ShelfBook } from './books'
import { roomModel } from './files'
import { createFlames, createLamps, flicker } from './fire'
import { bookShape, bookTag, finish, lamps, motion, print } from './look'
import { createMaterials } from './materials'
import { createNight } from './night'
import places from './places.json'
import { finishDrawing, finishVertex } from './shaders'
import { chosenPlaces, shelfSpace, sized, type ChosenPlace } from './space'

const FILES = 70 // about; the total is only known at the end
const LENS = 30 // field of view, in degrees
const HALF_VIEW = Math.tan(THREE.MathUtils.degToRad(LENS / 2))
const CASE = places.case
const CASE_TOP = CASE.bottom + CASE.row * CASE.rows

/** What the room tells the page. Books are given by their place in the list. */
export interface RoomHost {
  tag: HTMLElement // moved above the book under the mouse
  onHover: (index: number | null) => void
  onNear: (near: boolean) => void // the camera comes to the bookcase, or leaves
  onOpen: (index: number) => void // click on a book
  onArrange: (places: ChosenPlace[]) => void // a book was moved: the place of every book; without the one taken out
  onNoRoom: () => void // a book could not be turned: its shelf is full
  onRug: () => void // click on the rug
  onGesture: (gesture: Gesture) => void // a book is taken, put down or turned by hand
  onLost: () => void // the graphics card gave up: the room can no longer be shown
}

export interface Room {
  view: HTMLElement // the drawing, and the real covers behind it
  /** Starts drawing, once the view is in the page. */
  start: (host: RoomHost) => void
  /** Tells if the graphics card gave up, even while the room was not shown. */
  isLost: () => boolean
  /** Stops drawing; the room can be started again. */
  stop: () => void
  /** Replaces the books, or moves them if only their places changed. */
  showBooks: (books: readonly Book[]) => void
  /** Changes the fabric of the rug. */
  showRug: (fabric: Fabric) => void
  /** Points at a book, as the mouse does; null = none. For the keyboard. */
  pointAt: (index: number | null) => void
  /** Takes a book in hand, for the keyboard. */
  take: (index: number) => void
  /** Moves it: steps to the right, shelves down. Out: the places it would give, or null without a book in hand. */
  carry: (right: number, down: number) => readonly BookPlace[] | null
  /** Turns a book, in hand or on its shelf: standing, lying, cover out. Out: the places of the books, or null if its shelf is too full. */
  turn: (index: number) => readonly BookPlace[] | null
  /** Puts it where it is (true), or back (false). Out: the places of the books. */
  putDown: (keep: boolean) => readonly BookPlace[]
  /** Frees the graphics card. The room cannot be used afterwards. */
  dispose: () => void
}

/**
 * Loads and builds the room.
 * In: onProgress, called with a percentage while the files load. Out: the
 * room, ready to start. Effects: network (its files) and a WebGL context.
 * Rejects when the browser has no WebGL or when the model is missing.
 */
export async function createRoom(onProgress: (percent: number) => void): Promise<Room> {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer = new THREE.WebGLRenderer({ alpha: true, powerPreference: 'high-performance' })
  const canvas = renderer.domElement
  try {
    return await buildRoom(renderer, canvas, still, onProgress)
  } catch (error) {
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  }
}

/** A book in hand. */
interface Held {
  book: number
  grip: THREE.Vector2 | null // from the mouse to its center; null = held by the keyboard
  aimed: number // middle asked for with the keyboard, even where neighbours stop it
  base: readonly BookPlace[] // of all the books, before the move
  places: readonly BookPlace[] // the same, if it is put down now
}

/** Second half of createRoom, once WebGL works. */
async function buildRoom(
  renderer: THREE.WebGLRenderer,
  canvas: HTMLCanvasElement,
  still: boolean,
  onProgress: (percent: number) => void,
): Promise<Room> {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false // only when a book moves

  // ---------- files ----------
  const manager = new THREE.LoadingManager()
  const loaded = new Promise<void>((resolve) => {
    manager.onLoad = resolve
  })
  manager.onProgress = (_url, done, total) => onProgress(Math.min(100, Math.round((done / Math.max(total, FILES)) * 100)))
  const materials = createMaterials(manager)
  const [model] = await Promise.all([
    new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).loadAsync(roomModel),
    document.fonts.load(`20px ${print.titleFont}`),
    document.fonts.load(`20px ${print.authorFont}`),
  ])

  // ---------- what is in the room ----------
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(lamps.background)
  model.scene.updateMatrixWorld(true)
  const solids: THREE.Mesh[] = [] // walls, furniture and floor
  const rugs = new Set<THREE.Object3D>()
  model.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) {
      return
    }
    const geometry = o.geometry as THREE.BufferGeometry
    const { name } = o.material as THREE.Material
    const painted = geometry.hasAttribute('uv1') // it has a place on the light maps
    const mesh = new THREE.Mesh(geometry, materials.material(name, painted))
    mesh.matrixAutoUpdate = false
    mesh.matrix.copy(o.matrixWorld)
    mesh.castShadow = !/plaster|parquet|rug|brass/.test(name)
    mesh.receiveShadow = !painted
    scene.add(mesh)
    solids.push(mesh)
    if (name.split('.')[0] === 'rug') {
      rugs.add(mesh)
    }
  })
  const { objects: lampObjects, fire } = createLamps()
  const night = createNight(materials)
  const burning = createFlames()
  const books = createBooks(materials, still)
  const view = document.createElement('div')
  view.style.cssText = 'position:absolute;inset:0'
  canvas.style.position = 'relative' // over the covers
  view.append(books.covers, canvas)
  scene.add(lampObjects, night.objects, burning.objects, books.shelf)

  await loaded

  // The room photographs itself once: this picture gives the reflections.
  const cube = new THREE.WebGLCubeRenderTarget(256, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  })
  const photographer = new THREE.CubeCamera(0.05, 30, cube)
  photographer.position.set(0.4, 2.1, 3.4)
  renderer.shadowMap.needsUpdate = true
  photographer.update(renderer, scene)
  const filter = new THREE.PMREMGenerator(renderer)
  const reflections = filter.fromCubemap(cube.texture)
  scene.environment = reflections.texture
  filter.dispose()
  cube.dispose()

  // ---------- camera and final image ----------
  const camera = new THREE.PerspectiveCamera(LENS, 1, 0.1, 40)
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }),
  )
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), finish.bloom, finish.bloomRadius, finish.bloomFrom)
  const grain = { value: 0 }
  const develop = new ShaderPass(
    new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        toneMappingExposure: { value: finish.exposure },
        shade: { value: finish.shade },
        t: grain,
      },
      toneMapped: false,
      vertexShader: finishVertex,
      fragmentShader: finishDrawing,
    }),
    'tDiffuse',
  )
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(bloom)
  composer.addPass(develop)

  let wide = 11 // distance of the camera, for the whole room and for the books
  let close = 5.5
  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (width === 0 || height === 0) {
      return
    }
    const ratio = Math.min(window.devicePixelRatio, 2)
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    composer.setPixelRatio(ratio)
    composer.setSize(width, height)
    bloom.setSize((width * ratio) / 2, (height * ratio) / 2)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    wide = Math.max(5.95 / 2 / HALF_VIEW, 8.35 / 2 / HALF_VIEW / camera.aspect) + 0.3
    close = 4.1 / 2 / HALF_VIEW / camera.aspect + 0.55
  }
  const sizes = new ResizeObserver(resize)
  sizes.observe(canvas)

  // ---------- mouse and keyboard ----------
  let host: RoomHost | null = null
  let gone = false // the graphics card gave up
  let standing: ShelfBook[] = []
  let shownKey = ''
  let ids: string[] = []
  let spots: readonly BookPlace[] = []
  let pressed: { book: number; x: number; y: number } | null = null // not moved yet
  let held: Held | null = null
  let turned: { book: number; x: number; y: number } | null = null // by the last right click
  let justMoved = false // the click that ends a move opens nothing
  let hovered: number | null = null
  let pointed: number | null = null // by the keyboard
  let inside = false // the mouse is on the bookcase
  let undecided = 0 // for how long the mouse has changed its place, in seconds
  let mouseHere = false
  const mouse = new THREE.Vector2()
  const ray = new THREE.Raycaster()
  const zone = new THREE.Mesh(new THREE.BoxGeometry(CASE.w + 0.16, CASE_TOP - 0.45, 0.1))
  zone.position.set(CASE.x, (CASE_TOP + 0.6) / 2, CASE.d)
  zone.updateMatrixWorld()

  // ---------- moving a book ----------
  const setCursor = () => {
    canvas.style.cursor = held?.grip ? 'grabbing' : hovered !== null && pointed === null ? 'pointer' : ''
  }
  /** Shows the books as they would be with the held one there; a full shelf changes nothing. */
  const aim = (row: number, middle: number) => {
    const next = held && moveOnShelves(held.base, held.book, row, middle, shelfSpace)
    if (held && next) {
      held.places = next
      books.arrange(standing, next)
    }
    return next
  }
  const take = (book: number, grip: Held['grip']) => {
    const spot = spots[book]
    if (spot) {
      turned = null
      held = { book, grip, aimed: spot.left + spot.room / 2, base: spots, places: spots }
      setCursor()
      host?.onGesture('takeBook')
    }
  }
  /** Keeps new places, and has them saved. */
  const keepPlaces = (places: readonly BookPlace[]) => {
    spots = places
    host?.onArrange(chosenPlaces(ids, places))
  }
  /** Takes the held book out of the bookcase; the page then shows the others. */
  const takeOut = () => {
    const id = held && ids[held.book]
    putDown(false)
    host?.onArrange(chosenPlaces(ids, spots).filter((place) => place.id !== id))
  }
  const turn = (index: number) => {
    if (held) {
      const { book, places } = held
      const row = places[book]?.row ?? 0
      const next = turnOnShelf(places, book, shelfSpace)
      const pose = next[book]?.pose
      if (next === places) {
        host?.onNoRoom()
        return null
      }
      if (pose) {
        held.base = held.base.map((place, i) => (i === book ? { ...place, pose, level: 0 } : place))
        aim(row, held.aimed)
      }
      host?.onGesture('turnBook')
      return held.places
    }
    const next = turnOnShelf(spots, index, shelfSpace)
    if (next === spots) {
      host?.onNoRoom()
      return null
    }
    keepPlaces(next)
    books.arrange(standing, spots)
    host?.onGesture('turnBook')
    return spots
  }
  const putDown = (keep: boolean) => {
    if (held) {
      const { places } = held
      held = null
      if (keep && places !== spots) {
        keepPlaces(places)
      }
      books.arrange(standing, spots)
      setCursor()
    }
    return spots
  }
  /** The same by the hand of the user, hence with its sound: the room also
   * puts a book down by itself, when it stops or when its books change. */
  const putDownByHand = (keep: boolean) => {
    if (held) {
      host?.onGesture('putBook')
    }
    return putDown(keep)
  }
  /** Point under the mouse at some depth. */
  const pointAtDepth = (z: number, point: THREE.Vector3) => {
    ray.setFromCamera(mouse, camera)
    return point.copy(ray.ray.direction).multiplyScalar((z - ray.ray.origin.z) / ray.ray.direction.z).add(ray.ray.origin)
  }
  const press = (event: PointerEvent) => {
    followMouse(event)
    justMoved = false
    const { book } = underMouse()
    pressed =
      event.pointerType === 'mouse' && event.button === 0 && book !== null && !held
        ? { book, x: event.clientX, y: event.clientY }
        : null
  }
  const drag = (event: PointerEvent) => {
    followMouse(event)
    if (!pressed || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < motion.grip) {
      return
    }
    const { group, middle } = standing[pressed.book] ?? {}
    if (group && middle) {
      const box = canvas.getBoundingClientRect()
      const now = mouse.clone()
      mouse.set(((pressed.x - box.left) / box.width) * 2 - 1, 1 - ((pressed.y - box.top) / box.height) * 2)
      const from = pointAtDepth(group.position.z, new THREE.Vector3())
      mouse.copy(now)
      canvas.setPointerCapture(event.pointerId)
      take(pressed.book, new THREE.Vector2(middle.x - from.x, middle.y - from.y))
      justMoved = true
    }
    pressed = null
  }
  const release = () => {
    pressed = null
    if (held?.grip) {
      if (underMouse().onCase) {
        putDownByHand(true)
      } else {
        takeOut()
      }
    }
  }
  const cancel = () => {
    pressed = null
    if (held?.grip) {
      putDownByHand(false)
    }
  }
  const escape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      cancel()
    }
  }

  const followMouse = (event: PointerEvent | MouseEvent) => {
    const box = canvas.getBoundingClientRect()
    mouse.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2)
    mouseHere = true
  }
  const leave = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') {
      mouseHere = false
    }
  }
  const underMouse = (): { onCase: boolean; book: number | null } => {
    if (!mouseHere) {
      return { onCase: false, book: null }
    }
    ray.setFromCamera(mouse, camera)
    if (ray.intersectObject(zone, false).length === 0) {
      return { onCase: false, book: null }
    }
    for (const { object } of ray.intersectObjects(books.shelf.children, true)) {
      const book = books.bookOf(object)
      if (book !== undefined) {
        return { onCase: true, book }
      }
    }
    return { onCase: true, book: null }
  }
  const click = (event: MouseEvent) => {
    followMouse(event)
    if (justMoved) {
      justMoved = false
      return
    }
    const { onCase, book } = underMouse()
    if (book !== null) {
      host?.onOpen(book)
    } else if (!onCase) {
      // The furniture in front of the rug hides it.
      const seen = ray.intersectObjects(solids, false)[0]
      if (seen && rugs.has(seen.object)) {
        host?.onRug()
      }
    }
  }
  const rightClick = (event: MouseEvent) => {
    followMouse(event)
    const { clientX: x, clientY: y } = event
    // Once turned, a book may no longer be under a mouse that has not moved.
    const book = turned && Math.hypot(x - turned.x, y - turned.y) < motion.grip ? turned.book : underMouse().book
    if (book !== null || held) {
      event.preventDefault() // no menu of the browser over a book
    }
    if (book !== null && !held) {
      pressed = null
      turn(book)
      turned = { book, x, y }
    }
  }
  const setHovered = (book: number | null) => {
    if (book !== hovered) {
      hovered = book
      setCursor()
      host?.onHover(book)
    }
  }
  const setInside = (value: boolean) => {
    if (value !== inside) {
      inside = value
      host?.onNear(value)
    }
  }
  const lost = (event: Event) => {
    event.preventDefault()
    gone = true
    host?.onLost()
  }
  canvas.addEventListener('pointermove', drag)
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', cancel)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('click', click)
  canvas.addEventListener('contextmenu', rightClick)
  canvas.addEventListener('webglcontextlost', lost)

  // Runs at every image, not when the mouse moves: the camera moves too.
  const readPointer = (seconds: number) => {
    if (held) {
      setInside(true)
      setHovered(null) // its tag would hide the shelves
      const { grip } = held
      if (grip) {
        const at = pointAtDepth(0.5, corner)
        const { row, middle } = placeAt(at.x + grip.x, at.y + grip.y)
        if (underMouse().onCase) {
          aim(row, middle)
        } else {
          held.places = spots
          books.arrange(standing, spots)
        }
      }
      return
    }
    if (pointed !== null) {
      setInside(true)
      setHovered(pointed < standing.length ? pointed : null)
      return
    }
    const { onCase, book } = underMouse()
    undecided = onCase === inside ? 0 : undecided + seconds
    if (undecided > motion.hesitation) {
      undecided = 0
      setInside(onCase)
    }
    setHovered(book)
  }

  // ---------- one image ----------
  const { lerp, clamp } = THREE.MathUtils
  let approach = 0 // 0 = the whole room, 1 = close to the books
  let height = 2.4 // of the camera along the shelves
  const sway = new THREE.Vector2()
  const corner = new THREE.Vector3()
  /** Share of a move done in some time. */
  const step = (speed: number, seconds: number) => (still ? 1 : 1 - Math.exp(-seconds * speed))

  const moveCamera = (seconds: number) => {
    const slow = step(motion.approach, seconds)
    approach += ((inside ? 1 : 0) - approach) * slow
    const swings = mouseHere && !still
    sway.x += ((swings ? mouse.x : 0) - sway.x) * slow
    sway.y += ((swings ? mouse.y : 0) - sway.y) * slow

    const halfHeight = HALF_VIEW * (close - 0.5)
    const low = CASE.bottom + halfHeight - 0.12
    const high = Math.max(low, CASE_TOP - halfHeight + 0.8)
    const target = pointed === null ? undefined : standing[pointed]?.home.y
    if (target !== undefined) {
      height += (clamp(target, low, high) - height) * step(motion.climb, seconds)
    } else if (mouseHere) {
      height += (lerp(low, high, clamp(mouse.y * 0.72 + 0.5, 0, 1)) - height) * step(motion.climb, seconds)
    }
    const s = approach * approach * (3 - 2 * approach)
    camera.position.set(
      lerp(0.1 + sway.x * 0.32, CASE.x + sway.x * 0.12, s),
      lerp(3.05 + sway.y * 0.14, height + 0.18, s),
      lerp(wide, close, s),
    )
    camera.lookAt(lerp(0.1, CASE.x, s), lerp(2.36, height, s), 0.25)
    camera.updateMatrixWorld()
  }

  const moveBooks = (seconds: number) => {
    let sliding = false
    const shift = step(motion.shift, seconds)
    standing.forEach((book, i) => {
      book.pull += ((i === hovered ? 1 : 0) - book.pull) * step(motion.pull, seconds)
      if (book.drop > 0) {
        book.drop = Math.max(0, book.drop - (seconds * motion.settle) / (1 + i * 0.03))
        sliding = true
      }
      const { group, middle, home, turn: aimedTurn, shade } = book
      const facing = book.pose === 'facing' ? 1 : 0
      const inHand = held?.book === i ? held : null
      const { out, up, tilt } = bookShape.carried
      book.carry += ((inHand ? 1 : 0) - book.carry) * step(motion.carry, seconds)
      if (Math.abs(book.carry - (inHand ? 1 : 0)) < 0.002) {
        book.carry = inHand ? 1 : 0
      }
      group.position.z =
        book.depth -
        facing * bookShape.facing.back +
        Math.max(book.pull * bookShape.pullOut, book.carry * out) +
        book.drop * book.drop * 0.45
      if (inHand?.grip) {
        const at = pointAtDepth(group.position.z, corner)
        middle.set(at.x + inHand.grip.x, at.y + inHand.grip.y)
      } else {
        const lift = inHand ? up : 0
        const dx = home.x - middle.x
        const dy = home.y + lift - middle.y
        const near = Math.abs(dx) + Math.abs(dy) < 0.001
        middle.x += near ? dx : dx * shift
        middle.y += near ? dy : dy * shift
        sliding ||= !near
      }
      const { rotation } = group
      const turning = Math.abs(aimedTurn.y - rotation.y) + Math.abs(aimedTurn.z - rotation.z) > 0.002
      rotation.x = aimedTurn.x * -Math.sin(rotation.y) + Math.min(1, book.pull + book.carry) * 0.05
      rotation.y += (aimedTurn.y - rotation.y) * shift
      rotation.z += (aimedTurn.z + (inHand ? tilt : 0) - rotation.z) * shift
      // Its middle is in the spine; cover out, it is in the cover.
      group.position.x = middle.x + (Math.sin(rotation.y) * book.deep * group.scale.x) / 2
      group.position.y = middle.y
      sliding ||= turning
      shade.visible = !inHand
      sliding ||= inHand !== null || book.carry > 0
    })
    if (sliding) {
      renderer.shadowMap.needsUpdate = true
    }
  }

  const moveTag = (tag: HTMLElement, { group, middle, pose, width: thick, height: high }: ShelfBook) => {
    const { x, y } = middle
    const { z } = group.position
    const tall = pose === 'lying' ? thick : high
    const width = canvas.clientWidth
    const down = (level: number) => ((1 - corner.set(x, level, z).project(camera).y) / 2) * canvas.clientHeight
    const under = down(y - tall / 2) + bookTag.gap
    const above = down(y + tall / 2) - tag.offsetHeight - bookTag.gap
    const left = clamp(
      ((corner.x + 1) / 2) * width - tag.offsetWidth / 2,
      bookTag.gap,
      width - tag.offsetWidth - bookTag.gap,
    )
    tag.style.transform = `translate(${left}px, ${above > bookTag.titleRoom ? above : under}px) rotate(${bookTag.tilt}deg)`
  }

  const draw = (t: number, seconds: number) => {
    readPointer(seconds)
    moveCamera(seconds)
    moveBooks(seconds)
    books.followCamera(camera, canvas.clientWidth, canvas.clientHeight)
    night.move(t)
    burning.move(t)
    grain.value = t
    const level = flicker(t)
    materials.fireLevel.value = level
    fire.intensity = lamps.fire.power * level
    const book = hovered === null ? undefined : standing[hovered]
    if (host && book) {
      moveTag(host.tag, book)
    }
    composer.render(seconds)
  }

  // ---------- what the page uses ----------
  const stop = () => {
    renderer.setAnimationLoop(null)
    window.removeEventListener('keydown', escape)
    pressed = null
    putDown(false)
    pointed = null
    mouseHere = false
    setHovered(null)
    setInside(false)
    approach = 0
    host = null
  }

  return {
    view,
    isLost: () => gone,
    start: (newHost) => {
      host = newHost
      window.addEventListener('keydown', escape)
      resize()
      let last = 0
      // The browser stops this loop by itself in a hidden tab.
      renderer.setAnimationLoop((now) => {
        if (now - last < motion.frame) {
          return
        }
        const seconds = Math.min(0.1, (now - last) / 1000)
        last = now
        draw(still ? motion.stillTime : now / 1000, seconds)
      })
    },
    stop,
    showBooks: (list) => {
      const key = JSON.stringify(list.map(({ id, title, authors, pageCount, coverUrl }) => [id, title, authors, pageCount, coverUrl]))
      // Every book has a place: the page leaves out those without room.
      const next = arrangeBooks(list.map(sized), shelfSpace).flatMap((place) => place ?? [])
      const sameWidths = next.every(({ width }, i) => Math.abs(width - (standing[i]?.width ?? 0)) < 1e-9)
      if (key === shownKey && sameWidths) {
        if (JSON.stringify(next) !== JSON.stringify(spots)) {
          putDown(false)
          spots = next
          books.arrange(standing, spots)
        }
        return
      }
      putDown(false)
      pressed = null
      turned = null
      shownKey = key
      const known = new Set(ids)
      const fewer = list.length < known.size && list.every(({ id }) => known.has(id))
      ids = list.map(({ id }) => id)
      spots = next
      setHovered(null)
      standing = books.show(list, spots)
      if (fewer) {
        // A book was taken out: the others are already there, they do not slide in again.
        for (const book of standing) {
          book.drop = 0
        }
      }
      renderer.shadowMap.needsUpdate = true
    },
    showRug: materials.dressRug,
    pointAt: (index) => {
      pointed = index
    },
    take: (index) => {
      putDown(false)
      take(index, null)
    },
    carry: (right, down) => {
      const place = held && !held.grip ? held.places[held.book] : undefined
      if (!held || !place) {
        return null
      }
      const { minWidth, length } = shelfSpace
      const edge = place.room / 2 - minWidth
      held.aimed = clamp(held.aimed + right * minWidth, edge, length - edge)
      // A full shelf is jumped over.
      let row = place.row + down
      while (!aim(row, held.aimed) && down !== 0 && row > 0 && row < shelfSpace.rows - 1) {
        row += down
      }
      return held.places
    },
    turn,
    putDown: putDownByHand,
    dispose: () => {
      stop()
      sizes.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      books.show([], [])
      reflections.dispose()
      bloom.dispose()
      composer.dispose()
      renderer.dispose()
      // Gives everything left (pictures, shapes) back at once.
      renderer.forceContextLoss()
    },
  }
}
