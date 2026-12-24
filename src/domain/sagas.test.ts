import { describe, expect, it } from 'vitest'
import { isTotal, isVolume } from './sagas'

describe('isVolume', () => {
  it('accepts whole numbers and one decimal, from 0', () => {
    expect([0, 1, 1.5, 0.1, 999].every(isVolume)).toBe(true)
  })

  it('refuses anything else', () => {
    expect([-1, 1.25, 1000, Number.NaN, '1', undefined].some(isVolume)).toBe(false)
  })
})

describe('isTotal', () => {
  it('accepts whole numbers from 1 only', () => {
    expect([1, 7].every(isTotal)).toBe(true)
    expect([0, 1.5, '3'].some(isTotal)).toBe(false)
  })
})
