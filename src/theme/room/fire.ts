// What burns and glows in the 3D room: the hearth, the candles, the fairy
// lights and the lamps for what the light maps do not cover.
import * as THREE from 'three'
import { fairyLights, flames, lamps, sparks } from './look'
import { softDisc } from './painting'
import places from './places.json'
import { candleDrawing, candleVertex, emberDrawing, flameDrawing, flatVertex } from './shaders'

/** A light drawn by the graphics card, added to what is behind it. */
function glow(
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, THREE.IUniform<number>>,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader,
    fragmentShader,
  })
}

/**
 * Builds the lamps. They light the books and the plants, and give the room
 * its reflections; only one throws shadows.
 * In: nothing. Out: the objects, and the lamp of the fire, which flickers.
 * Effects: none.
 */
export function createLamps(): { objects: THREE.Group; fire: THREE.PointLight } {
  const objects = new THREE.Group()
  const spot = (light: THREE.SpotLight, from: readonly [number, number, number], to: readonly [number, number, number]) => {
    light.position.set(...from)
    light.target.position.set(...to)
    objects.add(light, light.target)
  }
  objects.add(new THREE.HemisphereLight(lamps.sky, lamps.ground, lamps.ambient))

  const fill = new THREE.SpotLight(lamps.fill.color, lamps.fill.power, 22, 0.62, 0.8, 1.7)
  spot(fill, lamps.fill.from, lamps.fill.to)
  fill.castShadow = true
  fill.shadow.mapSize.set(2048, 2048)
  fill.shadow.radius = 5
  fill.shadow.bias = -0.0005
  fill.shadow.normalBias = 0.02
  fill.shadow.camera.near = 2

  for (const [x = 0, y = 0, z = 0] of places.lamps) {
    spot(new THREE.SpotLight(lamps.shelf.color, lamps.shelf.power, 7, 1, 0.8, 1.5), [x, y, z], [x, 1.2, 0.35])
  }
  const fire = new THREE.PointLight(lamps.fire.color, lamps.fire.power, 9, 1.7)
  fire.position.set(places.fire.x - 0.1, 0.62, 1.1)
  const night = new THREE.PointLight(lamps.night.color, lamps.night.power, 3.2, 1.6)
  night.position.set(places.window.x + 0.05, 2.35, -0.15)
  objects.add(fire, night)
  return { objects, fire }
}

/**
 * Builds the flames, embers, sparks, candles and fairy lights.
 * In: nothing. Out: the objects, and move(t), which draws them at a moment,
 * in seconds. Effects: none.
 */
export function createFlames(): { objects: THREE.Group; move: (t: number) => void } {
  const objects = new THREE.Group()
  const time = { value: 0 }
  const hearth = places.fire

  for (const [x, z, width, height, o, gain] of flames) {
    const flame = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      glow(flatVertex, flameDrawing, { t: time, o: { value: o }, gain: { value: gain } }),
    )
    flame.position.set(hearth.x + x, 0.22 + height / 2, z)
    objects.add(flame)
  }
  const embers = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.42), glow(flatVertex, emberDrawing, { t: time }))
  embers.rotation.x = -Math.PI / 2
  embers.position.set(hearth.x, 0.125, 0.36)
  objects.add(embers)

  const sparkPlace = new THREE.BufferAttribute(new Float32Array(sparks.count * 3), 3)
  const sparkPoints = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', sparkPlace),
    new THREE.PointsMaterial({
      map: softDisc(),
      size: sparks.size,
      color: new THREE.Color(...sparks.color),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  sparkPoints.frustumCulled = false
  objects.add(sparkPoints)

  const candles = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.07, 0.17),
    glow(candleVertex, candleDrawing, { t: time }),
    places.candles.length,
  )
  candles.frustumCulled = false
  places.candles.forEach(([x = 0, y = 0, z = 0], i) => {
    candles.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y + 0.065, z))
  })
  objects.add(candles)

  const wire = new THREE.CatmullRomCurve3(places.wire.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  objects.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(wire, 300, 0.0045, 5),
      new THREE.MeshStandardMaterial({ color: fairyLights.wire, roughness: 0.6 }),
    ),
  )
  const bulbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(fairyLights.size, 10, 8),
    new THREE.MeshBasicMaterial(),
    places.bulbs.length,
  )
  places.bulbs.forEach(([x = 0, y = 0, z = 0], i) => {
    bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y - 0.02, z + 0.012).scale(new THREE.Vector3(1, 1.5, 1)))
  })
  objects.add(bulbs)

  const color = new THREE.Color()
  const move = (t: number) => {
    time.value = t
    for (let i = 0; i < sparks.count; i += 1) {
      const rise = (t * (0.3 + (i % 5) * 0.05) + i * 0.377) % 1
      const hidden = rise > 0.7 || i % 3 === Math.floor(t / 4) % 3
      sparkPlace.setXYZ(
        i,
        hearth.x + Math.sin(i * 12.9) * 0.3 + Math.sin(t * 2.2 + i) * 0.05,
        hidden ? -5 : 0.35 + rise * 1.05,
        0.4,
      )
    }
    sparkPlace.needsUpdate = true
    for (let i = 0; i < bulbs.count; i += 1) {
      const power = fairyLights.power * (0.85 + 0.15 * Math.sin(t * 1.1 + i * 1.9))
      bulbs.setColorAt(i, color.setRGB(...fairyLights.color).multiplyScalar(power))
    }
    if (bulbs.instanceColor) {
      bulbs.instanceColor.needsUpdate = true
    }
  }
  move(0)
  return { objects, move }
}

/** Flicker of the fire. In: a moment, in seconds. Out: its strength, around 1. Effects: none. */
export function flicker(t: number): number {
  return (
    1 +
    0.09 * Math.sin(t * 6.1) * Math.sin(t * 2.3) +
    0.07 * Math.sin(t * 11.3 + 1) +
    0.05 * Math.sin(t * 3.7 + 2)
  )
}
