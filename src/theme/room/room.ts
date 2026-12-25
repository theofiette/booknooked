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
import type { Book } from '../../domain/types'
import { createBooks, type ShelfBook } from './books'
import { roomModel } from './files'
import { createFlames, createLamps, flicker } from './fire'
import { bookShape, bookTag, finish, lamps, motion, print } from './look'
import { createMaterials } from './materials'
import { createNight } from './night'
import places from './places.json'
import { finishDrawing, finishVertex } from './shaders'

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
  onRug: () => void // click on the rug
  onLost: () => void // the graphics card gave up: the room can no longer be shown
}

export interface Room {
  canvas: HTMLCanvasElement
  /** Starts drawing, once the canvas is in the page. */
  start: (host: RoomHost) => void
  /** Stops drawing; the room can be started again. */
  stop: () => void
  /** Replaces the books. Does nothing if they are the same. */
  showBooks: (books: readonly Book[]) => void
  /** Changes the fabric of the rug. */
  showRug: (fabric: Fabric) => void
  /** Points at a book, as the mouse does; null = none. For the keyboard. */
  pointAt: (index: number | null) => void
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
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' })
  const canvas = renderer.domElement
  try {
    return await buildRoom(renderer, canvas, still, onProgress)
  } catch (error) {
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  }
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
  let standing: ShelfBook[] = []
  let shownKey = ''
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
  const setHovered = (book: number | null) => {
    if (book !== hovered) {
      hovered = book
      canvas.style.cursor = book !== null && pointed === null ? 'pointer' : ''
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
    host?.onLost()
  }
  canvas.addEventListener('pointermove', followMouse)
  canvas.addEventListener('pointerdown', followMouse)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('click', click)
  canvas.addEventListener('webglcontextlost', lost)

  // Runs at every image, not when the mouse moves: the camera moves too.
  const readPointer = (seconds: number) => {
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
    const target = pointed === null ? undefined : standing[pointed]?.group.position.y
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
    standing.forEach((book, i) => {
      book.pull += ((i === hovered ? 1 : 0) - book.pull) * step(motion.pull, seconds)
      if (book.drop > 0) {
        book.drop = Math.max(0, book.drop - (seconds * motion.settle) / (1 + i * 0.03))
        sliding = true
      }
      book.group.position.z = book.depth + book.pull * bookShape.pullOut + book.drop * book.drop * 0.45
      book.group.rotation.x = book.pull * 0.05
    })
    if (sliding) {
      renderer.shadowMap.needsUpdate = true
    }
  }

  const moveTag = (tag: HTMLElement, { group, height: tall }: ShelfBook) => {
    const { x, y, z } = group.position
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
    pointed = null
    mouseHere = false
    setHovered(null)
    setInside(false)
    approach = 0
    host = null
  }

  return {
    canvas,
    start: (newHost) => {
      host = newHost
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
      const key = JSON.stringify(list.map(({ id, title, authors, pageCount }) => [id, title, authors, pageCount]))
      if (key !== shownKey) {
        shownKey = key
        setHovered(null)
        standing = books.show(list)
        renderer.shadowMap.needsUpdate = true
      }
    },
    showRug: materials.dressRug,
    pointAt: (index) => {
      pointed = index
    },
    dispose: () => {
      stop()
      sizes.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      books.show([])
      reflections.dispose()
      bloom.dispose()
      composer.dispose()
      renderer.dispose()
      // Gives everything left (pictures, shapes) back at once.
      renderer.forceContextLoss()
    },
  }
}
