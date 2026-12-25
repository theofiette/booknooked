import { describe, expect, it } from 'vitest'
import { fabricOfYear, isFabric } from './fabric'

describe('fabricOfYear', () => {
  it('gives each year its fabric', () => {
    expect([2026, 2027].map(fabricOfYear)).toEqual(['wool', 'velvet'])
  })

  it('keeps the closest fabric outside the known years', () => {
    expect([2020, 2030].map(fabricOfYear)).toEqual(['wool', 'velvet'])
  })
})

describe('isFabric', () => {
  it('knows the names of the fabrics only', () => {
    expect(['wool', 'velvet', 'silk', ''].map(isFabric)).toEqual([true, true, false, false])
  })
})
