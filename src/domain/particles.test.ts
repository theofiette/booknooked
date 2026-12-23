import { describe, expect, it } from 'vitest'
import { between, createParticles, particleGlow, particlePlace } from './particles'

const particle = { x: 0.5, y: 0.5, depth: 0.5, phase: 0 }

describe('createParticles', () => {
  it('creates the number asked for, inside the window', () => {
    const particles = createParticles(5, () => 0.25)
    expect(particles).toHaveLength(5)
    expect(particles[0]).toEqual({ x: 0.25, y: 0.25, depth: 0.25, phase: 0.25 })
  })
})

describe('between', () => {
  it('goes from one bound to the other', () => {
    expect(between([2, 6], 0)).toBe(2)
    expect(between([2, 6], 0.5)).toBe(4)
    expect(between([2, 6], 1)).toBe(6)
  })
})

describe('particlePlace', () => {
  it('moves down with a positive speed, up with a negative one', () => {
    const start = particlePlace(particle, 0, 10, 0, 100, 200).y
    expect(particlePlace(particle, 1, 10, 0, 100, 200).y).toBeCloseTo(start + 10)
    expect(particlePlace(particle, 1, -10, 0, 100, 200).y).toBeCloseTo(start - 10)
  })

  it('stays within reach of the window, however long it runs', () => {
    for (const speed of [-40, 40]) {
      for (let time = 0; time < 1000; time += 7) {
        const { y } = particlePlace(particle, time, speed, 0, 100, 200)
        expect(y).toBeGreaterThanOrEqual(-20)
        expect(y).toBeLessThanOrEqual(220)
      }
    }
  })

  it('never sways further than asked', () => {
    for (let time = 0; time < 100; time += 3) {
      expect(Math.abs(particlePlace(particle, time, 0, 8, 100, 200).x - 50)).toBeLessThanOrEqual(8)
    }
  })
})

describe('particleGlow', () => {
  it('is steady without twinkle, and never negative with it', () => {
    expect(particleGlow(particle, 12, 0)).toBe(1)
    for (let time = 0; time < 50; time++) {
      expect(particleGlow({ ...particle, phase: 0.7 }, time, 1)).toBeGreaterThanOrEqual(0)
    }
  })
})
