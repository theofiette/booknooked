// The room of 2026: a reading room on a winter night. It was modelled in
// Blender, where its light was computed once and painted on it; here it is
// loaded, brought to life and drawn.
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { roomModel } from './files'
import { createFlames, createLamps, flicker } from './fire'
import { covers, finish, lamps, print, ridges } from './look'
import { createMaterials } from './materials'
import { createNight } from './night'
import places from './places.json'
import type { Kit, Scenery } from './scenery'
import { finishDrawing, finishVertex, shelfLight } from './shaders'
import { shelvingOf } from './shelving'

const LENS = 30 // field of view, in degrees
const HALF_VIEW = Math.tan(THREE.MathUtils.degToRad(LENS / 2))
const CASE = places.case
const CASE_TOP = CASE.bottom + CASE.row * CASE.rows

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
 * Loads and builds the winter room.
 * In: what it is built with. Out: the room, once its model is loaded; its
 * pictures may still be on their way. Effects: network; fills the scene.
 * Rejects when the model is missing.
 */
export async function createWinter({ renderer, manager, scene }: Kit): Promise<Scenery> {
  const materials = createMaterials(manager)
  const { texture } = materials
  const bookKit = {
    texture,
    light: <T extends THREE.Material>(material: T) => lightFromShelf(material),
    shadeAt: 0.075,
    covers,
    ridges: ridges.winter,
    gilding: print.gilding,
    shine: null,
  }
  const model = await new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).loadAsync(roomModel)

  // ---------- what is in the room ----------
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
  scene.add(lampObjects, night.objects, burning.objects)

  // The room photographs itself once: this picture gives the reflections.
  let reflections: THREE.WebGLRenderTarget | null = null
  const ready = () => {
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
    reflections = filter.fromCubemap(cube.texture)
    scene.environment = reflections.texture
    filter.dispose()
    cube.dispose()
  }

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
  const half = new THREE.Vector2()
  const resize = (width: number, height: number, ratio: number) => {
    composer.setPixelRatio(ratio)
    composer.setSize(width, height)
    bloom.setSize((width * ratio) / 2, (height * ratio) / 2)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    wide = Math.max(5.95 / 2 / HALF_VIEW, 8.35 / 2 / HALF_VIEW / camera.aspect) + 0.3
    close = 4.1 / 2 / HALF_VIEW / camera.aspect + 0.55
    half.y = HALF_VIEW * (close - 0.5)
    half.x = half.y * camera.aspect
  }

  const { lerp, clamp } = THREE.MathUtils
  const keepAlong = (point: THREE.Vector2) => {
    const low = CASE.bottom + half.y - 0.12
    point.set(CASE.x, clamp(point.y, low, Math.max(low, CASE_TOP - half.y + 0.8)))
  }
  const pose = (s: number, { y: height }: THREE.Vector2) => {
    camera.position.set(lerp(0.1, CASE.x, s), lerp(3.05, height + 0.18, s), lerp(wide, close, s))
    camera.lookAt(lerp(0.1, CASE.x, s), lerp(2.36, height, s), 0.25)
    camera.updateMatrixWorld()
  }

  const draw = (t: number, seconds: number) => {
    night.move(t)
    burning.move(t)
    grain.value = t
    const level = flicker(t)
    materials.fireLevel.value = level
    fire.intensity = lamps.fire.power * level
    composer.render(seconds)
  }

  return {
    shelving: shelvingOf('winter'),
    camera,
    solids,
    rugs,
    bookKit,
    shadows: true,
    sideways: false,
    half,
    ready,
    resize,
    keepAlong,
    pose,
    // Between the two sides of the bookcase, at any height: close to the top
    // or to the bottom, the camera shows more than the bookcase.
    patience: ({ x }) => (Math.abs(x - CASE.x) < CASE.w / 2 ? Infinity : 0),
    dressRug: materials.dressRug,
    draw,
    dispose: () => {
      reflections?.dispose()
      bloom.dispose()
      composer.dispose()
    },
  }
}
