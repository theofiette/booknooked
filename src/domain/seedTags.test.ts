import { describe, expect, it } from 'vitest'
import { theme } from '../theme/theme'
import { SEED_CATEGORIES } from './seedTags'

describe('SEED_CATEGORIES', () => {
  it('has Genre (12 tags) then Trope (18 tags)', () => {
    expect(SEED_CATEGORIES.map((c) => [c.name, c.tags.length])).toEqual([
      ['Genre', 12],
      ['Trope', 18],
    ])
  })

  it('has no duplicate tag name', () => {
    const names = SEED_CATEGORIES.flatMap((c) => c.tags)
    expect(new Set(names).size).toBe(30)
  })

  it('uses two different colors from the theme palette', () => {
    const colors = SEED_CATEGORIES.map((c) => c.color)
    for (const color of colors) {
      expect(Object.keys(theme.tagPalette)).toContain(color)
    }
    expect(new Set(colors).size).toBe(colors.length)
  })
})
