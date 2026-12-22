import { describe, expect, it } from 'vitest'
import { pickAt, stableIndex, stablePick } from './variety'

describe('stableIndex', () => {
  it('always gives the same position for the same text', () => {
    expect(stableIndex('Slow burn', 6)).toBe(stableIndex('Slow burn', 6))
  })

  it('stays inside the list, even for long or empty texts', () => {
    for (const text of ['', 'Fae', 'Académie de magie', 'x'.repeat(5000)]) {
      const index = stableIndex(text, 4)
      expect(Number.isInteger(index)).toBe(true)
      expect(index).toBeGreaterThanOrEqual(0)
      expect(index).toBeLessThan(4)
    }
  })

  it('gives different positions to different texts', () => {
    const names = ['Romance', 'Fantasy', 'Fae', 'Slow burn', 'Royauté', 'Thriller', 'Dystopie']
    expect(new Set(names.map((n) => stableIndex(n, 6))).size).toBeGreaterThan(2)
  })
})

describe('pickAt and stablePick', () => {
  it('loops over the list', () => {
    expect([0, 1, 2, 3].map((i) => pickAt(['a', 'b', 'c'], i))).toEqual(['a', 'b', 'c', 'a'])
  })

  it('picks an item of the list', () => {
    expect(['a', 'b']).toContain(stablePick('Emma', ['a', 'b']))
  })

  it('throws on an empty list', () => {
    expect(() => pickAt([], 0)).toThrow()
    expect(() => stablePick('Emma', [])).toThrow()
  })
})
