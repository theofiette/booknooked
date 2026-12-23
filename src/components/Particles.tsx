import { useEffect, useRef } from 'react'
import styled from 'styled-components'
import { between, createParticles, particleGlow, particlePlace } from '../domain/particles'
import { particleStyles, type ParticleName, type ParticleStyle } from '../theme/ambience'

/** Attribute of the window of the pages: particles are not drawn on it. */
export const PARTICLE_FREE = { 'data-particle-free': '' } as const

const FRAME = 1000 / 30 // 30 images per second are enough for slow moves
const REFERENCE_AREA = 1440 * 900

// Particles
// Inputs: name, the kind of particles.
// Output: a transparent drawing over the whole app, that never catches the
// mouse. Nothing is drawn over the window of the pages.
// Effects: redraws itself 30 times per second; stops when the app is
// hidden, and shows nothing when the system asks to reduce motion.
export function Particles({ name }: { name: ParticleName }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!canvas || !context) {
      return
    }
    const style = particleStyles[name]
    const sprite = drawSprite(style)
    const particles = createParticles(style.count * 3, Math.random)
    let request = 0
    let last = -FRAME

    const draw = (now: number) => {
      request = requestAnimationFrame(draw)
      if (now - last < FRAME - 2) {
        return
      }
      last = now
      const width = window.innerWidth
      const height = window.innerHeight
      const ratio = window.devicePixelRatio
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio)
        canvas.height = Math.round(height * ratio)
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.clearRect(0, 0, width, height)
      if (reduced.matches) {
        return
      }
      const page = document.querySelector('[data-particle-free]')?.getBoundingClientRect()
      const count = Math.min(particles.length, Math.round((style.count * width * height) / REFERENCE_AREA))
      for (const particle of particles.slice(0, count)) {
        const time = now / 1000
        const speed = between(style.fall, particle.depth)
        const { x, y } = particlePlace(particle, time, speed, style.sway, width, height)
        const radius = between(style.size, particle.depth) * style.halo
        const overPage =
          page && x + radius > page.left && x - radius < page.right && y + radius > page.top && y - radius < page.bottom
        if (overPage) {
          continue
        }
        const fade = style.fadeWithHeight ? Math.max(0, Math.min(1, y / height)) : 1
        context.globalAlpha =
          between(style.opacity, particle.depth) * particleGlow(particle, time, style.twinkle) * fade
        context.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2)
      }
    }
    request = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(request)
  }, [name])

  return <Layer ref={canvasRef} aria-hidden="true" />
}

/**
 * Draws one particle once, to be copied at every frame.
 * In: its look. Out: a small picture of a soft disc. Effects: none.
 */
function drawSprite(style: ParticleStyle): HTMLCanvasElement {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 64
  const context = sprite.getContext('2d')
  if (context) {
    const disc = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    disc.addColorStop(0, `rgba(${style.color}, 1)`)
    disc.addColorStop(0.55 / style.halo, `rgba(${style.color}, 0.95)`)
    disc.addColorStop(1 / style.halo, `rgba(${style.color}, 0.3)`)
    disc.addColorStop(1, `rgba(${style.color}, 0)`)
    context.fillStyle = disc
    context.fillRect(0, 0, 64, 64)
  }
  return sprite
}

// Above the window and its shadow: the blur of the window would otherwise
// be computed again at every frame.
const Layer = styled.canvas`
  position: fixed;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  pointer-events: none;
`
