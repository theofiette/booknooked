// The room of 2027: a reading corner around a round window open on a forest,
// by day. It was modelled in Blender. Its light was computed there and kept
// in pictures laid on its shapes, see forestShaders.ts; only the books are
// lit here.
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import type { ShelfBook } from './books'
import { forestFile, textureUrl } from './files'
import {
  caseDrawing,
  forestBookEnd,
  forestBookInputs,
  forestBookLight,
  forestDrawing,
  forestVertex,
  reliefDrawing,
  shellDrawing,
  shot,
} from './forestShaders'
import { GlarePass } from './glare'
import { bindings, bindingShine, forestLight, forestView, grains, motion, print, ridges } from './look'
import type { Grain, Kit, Scenery } from './scenery'
import { FOREST_METRE as METRE, shelvingOf } from './shelving'

/**
 * The furniture, from the farthest to the nearest: its picture, and what it
 * covers of the whole view (left, bottom, width, height). An « edge » is flat,
 * under a shape: it has the fringes and hairs that the shape does not have.
 */
const PARTS = {
  near: { from: 'near', area: [0.3, 1129 / 3136, 0.4, 1694 / 3136] },
  tableEdge: { from: 'table', area: [0.55, 156 / 1568, 0.25, 471 / 1568] },
  table: { from: 'table', area: [0.55, 156 / 1568, 0.25, 471 / 1568] },
  seatsEdge: { from: 'seats', area: [0, 0, 1, 1] },
  seats: { from: 'seats', area: [0, 0, 1, 1] },
} as const
type Part = keyof typeof PARTS
const isPart = (name: string): name is Part => name in PARTS

const HEIGHTS = 512 // points along the shelves where the height of the books is known

/**
 * Softens a line of values, over about 5 cm of shelf.
 * In: the values, one every 5.5 mm. Out: new values. Effects: none.
 */
function softened(line: Float32Array): Float32Array {
  const REACH = 4
  let from = line
  for (let turn = 0; turn < 3; turn += 1) {
    const to = new Float32Array(from.length)
    let sum = 0
    for (let i = -REACH; i < from.length; i += 1) {
      sum += (from[i + REACH] ?? 0) - (from[i - REACH - 1] ?? 0)
      if (i >= 0) {
        to[i] = sum / (2 * REACH + 1)
      }
    }
    from = to
  }
  return from
}

/**
 * Loads and builds the forest room.
 * In: what it is built with. Out: the room, once its shapes are loaded; its
 * pictures may still be on their way. Effects: network; fills the scene.
 * Rejects when the shapes are missing.
 */
export async function createForest({ renderer, manager, scene }: Kit): Promise<Scenery> {
  const loader = new THREE.TextureLoader(manager)
  /** A picture used as it is, without any change of its colors. A painted one follows the places given in the file of the shapes, which start from the top. */
  const picture = (name: string, { smooth = true, painted = false } = {}) => {
    const made = loader.load(forestFile(name))
    made.anisotropy = 8
    made.flipY = !painted
    if (!smooth) {
      made.generateMipmaps = false
      made.minFilter = THREE.LinearFilter
    }
    return made
  }
  const relieved = (name: 'cloth_n' | 'cover_n') => {
    const made = loader.load(textureUrl(name))
    made.wrapS = made.wrapT = THREE.RepeatWrapping
    made.flipY = false
    made.anisotropy = 8
    return made
  }

  // The height of the books along the shelves, one line for each floor: as it
  // is (red), and softened (green) for the shade that it lays on the wood.
  const tops = new Float32Array(HEIGHTS * 4)
  const heights = new THREE.DataTexture(new Uint8Array(HEIGHTS * 4 * 2), HEIGHTS, 4, THREE.RGFormat)
  heights.magFilter = heights.minFilter = THREE.LinearFilter
  heights.unpackAlignment = 1
  heights.needsUpdate = true

  const room = { value: picture('view') }
  const close = { value: 0 }
  const shown = { value: 1 }
  const edgesShown = { value: 1 }
  const pictures = { near: { value: picture('near') }, table: { value: picture('table') }, seats: { value: picture('seats') } }
  const drawing = (fragmentShader: string, uniforms: Record<string, THREE.IUniform<unknown>>, clear = false) =>
    new THREE.ShaderMaterial({
      vertexShader: forestVertex,
      fragmentShader,
      uniforms,
      side: THREE.DoubleSide,
      toneMapped: false,
      transparent: clear,
      depthWrite: !clear,
    })
  const relief = (part: Part) => {
    const { from, area } = PARTS[part]
    const material = drawing(
      reliefDrawing,
      {
        own: pictures[from],
        part: { value: new THREE.Vector4(...area) },
        shown: part === 'near' ? { value: 1 } : part === 'table' || part === 'seats' ? shown : edgesShown,
      },
      true,
    )
    material.depthWrite = part === 'table' || part === 'seats' // a full shape, which hides its own back
    return material
  }

  // ---------- the books ----------
  const grain = picture('grain')
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  const bookUniforms = {
    heights: { value: heights },
    shelfLight: { value: picture('shelves', { smooth: false }) },
    shelfPower: { value: forestLight.books },
    film: { value: picture('film', { smooth: false }) },
    grain: { value: grain },
  }
  const light = <T extends THREE.Material>(material: T, own?: Grain): T => {
    const grained = {
      kind: { value: new THREE.Vector3(...grains[own?.bound ?? 'paper']) },
      seed: { value: own?.seed ?? 0 },
    }
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, bookUniforms, grained)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW, vO;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvO=transformed; vW=(modelMatrix*vec4(transformed,1.)).xyz;',
        )
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${forestBookInputs}\n${forestBookEnd.inputs}`)
        .replace('#include <lights_fragment_maps>', forestBookLight)
        .replace('#include <tonemapping_fragment>', forestBookEnd.drawing)
        .replace('#include <colorspace_fragment>', '')
    }
    return material
  }

  // ---------- what is in the room ----------
  const around = picture('around', { smooth: false })
  const model = await new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).loadAsync(forestFile('room'))
  model.scene.scale.setScalar(METRE)
  model.scene.updateMatrixWorld(true)
  const materials: Readonly<Record<string, () => THREE.Material>> = {
    case: () => drawing(caseDrawing, { room, own: { value: picture('case', { painted: true }) }, close, heights: { value: heights } }),
    shell: () => drawing(shellDrawing, { room }),
    forest: () => drawing(forestDrawing, { room, own: { value: picture('forest', { painted: true }) }, close }),
  }
  const solids: THREE.Object3D[] = []
  const rugs = new Set<THREE.Object3D>()
  const nodes: THREE.Object3D[] = []
  model.scene.traverse((o) => nodes.push(o))
  for (const o of nodes) {
    if (!(o instanceof THREE.Mesh)) {
      continue
    }
    const { name } = o
    const mesh = new THREE.Mesh(o.geometry as THREE.BufferGeometry)
    mesh.matrixAutoUpdate = false
    mesh.matrix.copy(o.matrixWorld)
    mesh.updateMatrixWorld(true)
    const made = isPart(name) ? relief(name) : materials[name]?.()
    if (made) {
      mesh.material = made
      mesh.renderOrder = Object.keys(PARTS).indexOf(name) + 1
      scene.add(mesh)
    } else {
      rugs.add(mesh) // it is drawn with the floor: this shape is only there for the mouse
    }
    solids.push(mesh)
  }

  let reflections: THREE.WebGLRenderTarget | null = null
  const ready = () => {
    around.mapping = THREE.EquirectangularReflectionMapping
    around.colorSpace = THREE.SRGBColorSpace
    const filter = new THREE.PMREMGenerator(renderer)
    reflections = filter.fromEquirectangular(around)
    scene.environment = reflections.texture
    scene.environmentIntensity = forestLight.reflections
    filter.dispose()
    around.dispose()
  }

  // ---------- camera and final image ----------
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60)
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }),
  )
  const glare = new GlarePass()
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(glare)

  const { clamp, lerp, smoothstep, radToDeg } = THREE.MathUtils
  const { shelves, line, whole } = shelvingOf('forest')
  const half = new THREE.Vector2()
  const seen = new THREE.Vector2(shot.halfWidth, shot.halfHeight) // half of the view, at a distance of 1
  let back = 4 // distance from the camera to the spines, once close
  const overview = { near: 0.6, at: new THREE.Vector2() }
  const resize = (width: number, height: number, ratio: number) => {
    composer.setPixelRatio(ratio)
    composer.setSize(width, height)
    // The picture fills the window: a window of another shape shows a little
    // more of the room, then cuts it.
    const shape = width / height
    seen.y = shot.halfHeight
    seen.x = seen.y * shape
    if (seen.x < shot.halfWidth) {
      seen.x = shot.halfWidth
      seen.y = Math.min(seen.x / shape, shot.halfHeight * shot.taller)
      seen.x = seen.y * shape
    } else if (seen.x > shot.halfWidth * shot.wider) {
      seen.x = shot.halfWidth * shot.wider
      seen.y = seen.x / shape
    }
    camera.aspect = shape
    camera.fov = radToDeg(2 * Math.atan(seen.y))
    half.x = (Math.min(forestView.across, forestView.up * shape) / 2) * METRE
    half.y = half.x / shape
    back = half.x / seen.x
    // From where the whole bookcase is seen, on the way between the two views.
    const { halfWidth, halfHeight, middle } = forestView.whole
    const far = shot.z * METRE - line
    const wanted = Math.max(halfWidth / seen.x, halfHeight / seen.y) * METRE
    overview.near = clamp((far - wanted) / (far - back), 0, 1)
    overview.at.set(0, (shot.y + (middle - shot.y) / Math.max(overview.near, 0.1)) * METRE)
    glare.fit(width * ratio, height * ratio, seen.x / shot.halfWidth, seen.y / shot.halfHeight)
  }

  const along = (value: number, low: number, high: number) => (low > high ? (low + high) / 2 : clamp(value, low, high))
  const keepAlong = (point: THREE.Vector2) => {
    const { beside, under, over } = forestView
    point.set(
      along(point.x, whole.left - beside * METRE + half.x, whole.right + beside * METRE - half.x),
      along(point.y, whole.bottom - under * METRE + half.y, whole.top + over * METRE - half.y),
    )
  }
  const pose = (s: number, at: THREE.Vector2) => {
    camera.position.set(
      lerp(0, at.x, s),
      lerp(shot.y * METRE, at.y, s),
      lerp(shot.z * METRE, line + back, s),
    )
    // The picture was framed a little low, without turning the camera.
    const { aspect } = camera // of the window
    camera.setViewOffset(aspect, 1, 0, ((1 - s) * shot.down) / (2 * seen.y), aspect, 1)
    camera.updateMatrixWorld()
    close.value = smoothstep(s, 0, forestView.sharpFrom)
    shown.value = 1 - smoothstep(s, ...forestView.furnitureFades)
    edgesShown.value = 1 - smoothstep(s, ...forestView.edgesFade)
  }

  /** Writes the height of the books along each shelf. */
  const measure = (books: readonly ShelfBook[]) => {
    tops.fill(0)
    for (const { middle, width, height, deep, turn, group, carry } of books) {
      const lying = Math.abs(turn.z) > 1
      const across = (lying ? height : Math.abs(turn.y) > 1 ? deep : width) * group.scale.x
      const tall = (lying ? width : height) * group.scale.y
      const under = middle.y - tall / 2
      const shelf = shelves.find(
        ({ left, length, floor, height: room }) =>
          middle.x > left - 0.1 && middle.x < left + length + 0.1 && under > floor - 0.12 && under < floor + room - 0.1,
      )
      if (!shelf || carry > 0.5) {
        continue
      }
      const line = 3 - Math.round(((shelves[0]?.floor ?? 0) - shelf.floor) / (0.325 * METRE))
      const at = (x: number) => Math.round((x / METRE / 2.8 + 0.5) * HEIGHTS)
      const top = Math.min(255, Math.round(((under - shelf.floor + tall) / METRE / 0.3) * 255))
      for (let i = Math.max(0, at(middle.x - across / 2)); i < Math.min(HEIGHTS, at(middle.x + across / 2)); i += 1) {
        const place = line * HEIGHTS + i
        tops[place] = Math.max(tops[place] ?? 0, top)
      }
    }
    const { data } = heights.image as { data: Uint8Array }
    for (let line = 0; line < 4; line += 1) {
      const sharp = tops.subarray(line * HEIGHTS, (line + 1) * HEIGHTS)
      softened(sharp).forEach((soft, i) => {
        data[(line * HEIGHTS + i) * 2] = sharp[i] ?? 0
        data[(line * HEIGHTS + i) * 2 + 1] = soft
      })
    }
    heights.needsUpdate = true
  }

  const draw = (t: number, seconds: number, books: readonly ShelfBook[]) => {
    measure(books)
    glare.at(t)
    composer.render(seconds)
  }

  return {
    shelving: shelvingOf('forest'),
    camera,
    solids,
    rugs,
    bookKit: {
      texture: relieved,
      light,
      shadeAt: null,
      covers: bindings,
      ridges: ridges.forest,
      gilding: print.oldGilding,
      shine: bindingShine,
    },
    shadows: false,
    sideways: true,
    half,
    overview,
    ready,
    resize,
    keepAlong,
    pose,
    // Past the sides, or under the shelves, the mouse goes away: not at once,
    // since it may only have moved the camera as far as it goes.
    patience: ({ y }, moving) => (moving || y > whole.top ? Infinity : motion.patience),
    dressRug: () => undefined, // its rug is the velvet of its pictures
    draw,
    dispose: () => {
      reflections?.dispose()
      glare.dispose()
      composer.dispose()
    },
  }
}
