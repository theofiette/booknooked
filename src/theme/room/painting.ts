// Small pictures drawn by the app itself, used as textures in the 3D room.
import * as THREE from 'three'

/**
 * Draws a picture and makes a texture of it.
 * In: its size in pixels, what draws it, and whether it holds colors.
 * Out: the texture. Effects: none. Throws when the browser cannot draw.
 */
export function paint(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
  color = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Could not draw a picture')
  }
  draw(context)
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  if (color) {
    texture.colorSpace = THREE.SRGBColorSpace
  }
  return texture
}

/**
 * Draws a soft white disc: a snowflake, a spark.
 * In: nothing. Out: the texture. Effects: none.
 */
export function softDisc(): THREE.CanvasTexture {
  return paint(64, 64, (context) => {
    const disc = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    disc.addColorStop(0, 'rgba(255, 255, 255, 1)')
    disc.addColorStop(0.35, 'rgba(255, 255, 255, 0.75)')
    disc.addColorStop(1, 'rgba(255, 255, 255, 0)')
    context.fillStyle = disc
    context.fillRect(0, 0, 64, 64)
  })
}

/** In: two numbers. Out: one at random between them. Effects: none. */
export function randomBetween(low: number, high: number): number {
  return low + Math.random() * (high - low)
}
