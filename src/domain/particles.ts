// Movement of the particles of the background. Pure: the drawing is in
// components/Particles.tsx.

/** One particle. Its place at any time follows from these numbers, so
 * nothing has to be updated between two frames. */
export interface Particle {
  x: number // 0 to 1, share of the width
  y: number // 0 to 1, share of the height at time 0
  depth: number // 0 to 1: gives its size, its speed and its opacity
  phase: number // 0 to 1: shifts its sway and its twinkle
}

/**
 * Creates particles spread over the window.
 * In: how many, and a source of numbers from 0 to 1. Out: the particles.
 * Effects: none.
 */
export function createParticles(count: number, random: () => number): Particle[] {
  return Array.from({ length: count }, () => ({ x: random(), y: random(), depth: random(), phase: random() }))
}

/**
 * Picks a value between two bounds.
 * In: the bounds and a share from 0 to 1. Out: the value. Effects: none.
 */
export function between([from, to]: readonly [number, number], share: number): number {
  return from + (to - from) * share
}

/**
 * Finds where a particle is.
 * In: the particle, the time in seconds, its speed (pixels per second, down
 * is positive), its widest sway and the size of the window, in pixels. Out:
 * its place in pixels; one that leaves by an edge comes back by the other.
 * Effects: none.
 */
export function particlePlace(
  particle: Particle,
  time: number,
  speed: number,
  sway: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const margin = 20 // out of sight when it changes sides
  const span = height + 2 * margin
  const y = particle.y * span + speed * time
  const swing = Math.sin(time * (0.25 + particle.depth * 0.35) + particle.phase * Math.PI * 2)
  return { x: particle.x * width + swing * sway, y: (((y % span) + span) % span) - margin }
}

/**
 * Finds how bright a particle is, compared with its full brightness.
 * In: the particle, the time in seconds and the strength of the twinkle (0
 * to 1). Out: a share from 0 to 1. Effects: none.
 */
export function particleGlow(particle: Particle, time: number, twinkle: number): number {
  const wave = (Math.sin(time * (0.5 + particle.phase) + particle.phase * 40) + 1) / 2
  return 1 - twinkle * wave
}
