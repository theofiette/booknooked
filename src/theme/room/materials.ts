// Materials of the 3D room: scanned pictures, lit by the light painted in
// Blender.
import * as THREE from 'three'
import { DEFAULT_FABRIC, type Fabric } from '../../domain/fabric'
import { textureUrl } from './files'
import { lamps, plainMaterials, relief, roughness, rugs, tint, velvet } from './look'
import { paintedLight, paintedLightInputs } from './shaders'

export interface RoomMaterials {
  /** In: a picture's name, and true if it holds colors. Out: the texture. */
  texture: (name: string, color?: boolean) => THREE.Texture
  /** In: a material's name in the Blender file, and true if its light is painted. Out: the material. */
  material: (name: string, painted: boolean) => THREE.Material
  /** In: a fabric. Out: nothing. Effects: network the first time; the rug takes this fabric once its picture is there. */
  dressRug: (fabric: Fabric) => void
  /** Strength of the light of the fire on the room; changes at every image. */
  fireLevel: { value: number }
}

/**
 * Prepares the materials. Each picture is loaded once.
 * In: the counter of the files being loaded. Out: see RoomMaterials.
 * Effects: network (the pictures, when they are asked for).
 */
export function createMaterials(manager: THREE.LoadingManager): RoomMaterials {
  const loader = new THREE.TextureLoader(manager)
  const textures = new Map<string, THREE.Texture>()
  const materials = new Map<string, THREE.Material>()

  const texture = (name: string, color = false) => {
    const known = textures.get(name)
    if (known) {
      return known
    }
    return keep(name, loader.load(textureUrl(name)), color)
  }

  const keep = (name: string, made: THREE.Texture, color: boolean) => {
    made.wrapS = made.wrapT = THREE.RepeatWrapping
    made.flipY = false
    made.anisotropy = 8
    if (color) {
      made.colorSpace = THREE.SRGBColorSpace
    }
    textures.set(name, made)
    return made
  }

  // Two light maps: the fire, which flickers, and everything else.
  const light = {
    fireMap: { value: texture('lm_fire') },
    fireI: { value: 1 },
    restI: { value: 1 },
    keyDir: { value: new THREE.Vector3(...lamps.keyDirection).normalize() },
  }
  for (const map of [texture('lm_rest'), texture('lm_fire')]) {
    map.channel = 1
    map.anisotropy = 1
  }

  // Takes the light from the maps, and only a shine from the lamps. The
  // floor has no such shine: it would show the lamps as white spots.
  const paintLight = (material: THREE.MeshStandardMaterial, shines: boolean) => {
    material.lightMap = texture('lm_rest')
    material.customProgramCacheKey = () => `painted-${shines}`
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, light)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', paintedLightInputs)
        .replace('#include <lights_fragment_maps>', paintedLight)
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          reflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular *= ${shines ? 'open' : '0.'};`,
        )
    }
  }

  const build = (name: string): THREE.MeshStandardMaterial => {
    const plain = plainMaterials[name]
    if (plain) {
      return new THREE.MeshStandardMaterial({
        color: plain[0],
        roughness: plain[1],
        metalness: plain[2],
        side: THREE.DoubleSide,
      })
    }
    const map = texture(name === 'rug' ? DEFAULT_FABRIC : `${name}_d`, true)
    if (name === 'velvet') {
      return new THREE.MeshPhysicalMaterial({
        map,
        normalMap: texture('velvet_n'),
        roughness: velvet.roughness,
        side: THREE.DoubleSide,
        sheen: 1,
        sheenRoughness: velvet.sheenRoughness,
        sheenColor: new THREE.Color(velvet.sheen),
      })
    }
    // Two woods and two bricks share their relief.
    const shape = name === 'soot' ? 'brick' : name === 'walnutdark' ? 'walnut' : name
    const surface = texture(`${shape}_a`)
    const material = new THREE.MeshStandardMaterial({
      map,
      normalMap: texture(`${shape}_n`),
      roughnessMap: surface,
      metalnessMap: surface,
      roughness: roughness[name] ?? 1,
      metalness: /brass_vase|Ottoman|plant_04/.test(name) ? 1 : 0,
      side: THREE.DoubleSide,
    })
    material.normalScale.setScalar(relief[name] ?? 1)
    return material
  }

  // Every material of the rug takes a fabric whose picture is loaded.
  const rugMaterials: THREE.MeshStandardMaterial[] = []
  const layFabric = (fabric: Fabric) => {
    const { tint: color, repeat } = rugs[fabric]
    const map = texture(fabric, true)
    map.repeat.set(repeat, repeat)
    map.offset.set(-repeat / 2, -repeat / 2)
    for (const made of rugMaterials) {
      made.map = map
      made.color.setRGB(...color)
    }
  }

  let wanted: Fabric = DEFAULT_FABRIC
  const dressRug = (fabric: Fabric) => {
    wanted = fabric
    const lay = () => {
      if (wanted === fabric) {
        layFabric(fabric)
      }
    }
    if (textures.has(fabric)) {
      lay()
      return
    }
    // The rug keeps its fabric until the new one can be drawn.
    new THREE.TextureLoader()
      .loadAsync(textureUrl(fabric))
      .then((made) => {
        keep(fabric, made, true)
        lay()
      })
      .catch((error: unknown) => console.error('Could not load the fabric of the rug', error))
  }

  const material = (rawName: string, painted: boolean) => {
    const name = rawName.split('.')[0] ?? rawName // « rug.001 » in Blender
    const key = `${name} ${painted}`
    const known = materials.get(key)
    if (known) {
      return known
    }
    const made = build(name)
    // The file packs the places on the pictures between 0 and 1.
    for (const map of [made.map, made.normalMap, made.roughnessMap]) {
      map?.repeat.set(16, 16)
      map?.offset.set(-8, -8)
    }
    if (name === 'rug') {
      rugMaterials.push(made)
      layFabric(DEFAULT_FABRIC)
    } else {
      const light = tint[name]
      if (light !== undefined) {
        made.color.setScalar(light)
      }
    }
    if (painted) {
      paintLight(made, name !== 'parquet')
    }
    materials.set(key, made)
    return made
  }

  return { texture, material, dressRug, fireLevel: light.fireI }
}
