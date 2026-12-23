// The night behind the window of the 3D room: forest, falling snow, frost.
import * as THREE from 'three'
import { snow } from './look'
import type { RoomMaterials } from './materials'
import { randomBetween, softDisc } from './painting'
import places from './places.json'
import { frostDrawing, frostVertex } from './shaders'

const FALL_HEIGHT = 3.6 // the snow falls from there, again and again

/**
 * Builds what is seen through the window.
 * In: the materials. Out: the objects, and move(t), which places the snow
 * at a moment, in seconds. Effects: none.
 */
export function createNight({ texture }: RoomMaterials): { objects: THREE.Group; move: (t: number) => void } {
  const objects = new THREE.Group()
  const pane = places.window

  const forest = new THREE.Mesh(
    new THREE.PlaneGeometry(3.9, 4.33),
    new THREE.MeshBasicMaterial({ map: texture('outside', true), toneMapped: false }),
  )
  const uv = forest.geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i += 1) {
    uv.setY(i, 1 - uv.getY(i)) // the pictures are stored upside down
  }
  forest.position.set(pane.x - 0.5, 2.45, -2.6)
  objects.add(forest)

  const flake = softDisc()
  const layers = snow.layers.map(([count, far, near, size, opacity]) => {
    const flakes = Array.from({ length: count }, () => ({
      x: randomBetween(-2.2, 1.3),
      y: randomBetween(0, FALL_HEIGHT),
      z: randomBetween(far, near),
      speed: randomBetween(...snow.fall),
      sway: randomBetween(0, 2 * Math.PI),
    }))
    const place = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
    const points = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', place),
      new THREE.PointsMaterial({ map: flake, color: snow.color, size, transparent: true, opacity, depthWrite: false }),
    )
    points.frustumCulled = false
    objects.add(points)
    return { flakes, place }
  })

  // Glass: frost, then a faint reflection of the room.
  const shape = new THREE.Shape()
  shape.moveTo(pane.x - pane.hw, pane.sill)
  shape.lineTo(pane.x + pane.hw, pane.sill)
  shape.lineTo(pane.x + pane.hw, pane.ys)
  shape.absarc(pane.x, pane.ys, pane.hw, 0, Math.PI)
  const frost = new THREE.Mesh(
    new THREE.ShapeGeometry(shape, 24),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: frostVertex,
      fragmentShader: frostDrawing,
    }),
  )
  frost.position.z = -0.255
  const glass = new THREE.Mesh(
    frost.geometry,
    new THREE.MeshPhysicalMaterial({
      color: '#000',
      roughness: 0.03,
      metalness: 0,
      transparent: true,
      opacity: 0.1,
      envMapIntensity: 5,
      depthWrite: false,
    }),
  )
  glass.position.z = -0.25
  objects.add(frost, glass)

  const move = (t: number) => {
    for (const { flakes, place } of layers) {
      flakes.forEach((f, i) => {
        const fallen = (f.y + t * f.speed) % FALL_HEIGHT
        place.setXYZ(i, pane.x + f.x + Math.sin(t * 0.5 + f.sway) * 0.13, 0.9 + FALL_HEIGHT - fallen, f.z)
      })
      place.needsUpdate = true
    }
  }
  return { objects, move }
}
