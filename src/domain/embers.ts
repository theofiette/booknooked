// Movement of the embers of the background. Pure: the drawing is in
// components/Embers.tsx.

/** One ember. Its place at any time follows from these numbers, so
 * nothing has to be updated between two frames. */
export interface Ember {
  x: number // 0 to 1, share of the width
  y: number // 0 to 1, share of the height at time 0
  depth: number // 0 to 1: gives its size, its speed and its opacity
  phase: number // 0 to 1: shifts its sway and its twinkle
}

/**
 * Creates embers spread over the window.
 * In: how many, and a source of numbers from 0 to 1. Out: the embers.
 * Effects: none.
 */
export function createEmbers(count: number, random: () => number): Ember[] {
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
 * Finds where an ember is.
 * In: the ember, the time in seconds, how fast it rises (pixels per
 * second), its widest sway and the size of the window, in pixels. Out:
 * its place in pixels; one that leaves by the top comes back by the bottom.
 * Effects: none.
 */
export function emberPlace(
  ember: Ember,
  time: number,
  speed: number,
  sway: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const margin = 20 // out of sight when it changes sides
  const span = height + 2 * margin
  const y = ember.y * span - speed * time
  const swing = Math.sin(time * (0.25 + ember.depth * 0.35) + ember.phase * Math.PI * 2)
  return { x: ember.x * width + swing * sway, y: (((y % span) + span) % span) - margin }
}

/**
 * Finds how bright an ember is, compared with its full brightness.
 * In: the ember, the time in seconds and the strength of the twinkle (0
 * to 1). Out: a share from 0 to 1. Effects: none.
 */
export function emberGlow(ember: Ember, time: number, twinkle: number): number {
  const wave = (Math.sin(time * (0.5 + ember.phase) + ember.phase * 40) + 1) / 2
  return 1 - twinkle * wave
}
