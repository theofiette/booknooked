import { describe, expect, it } from 'vitest'
import { roomOfYear } from './room'

describe('roomOfYear', () => {
  it('gives each year its room', () => {
    expect(roomOfYear(2026)).toBe('winter')
    expect(roomOfYear(2027)).toBe('forest')
  })

  it('keeps the last room for the years after, and the first one for those before', () => {
    expect(roomOfYear(2031)).toBe('forest')
    expect(roomOfYear(2025)).toBe('winter')
  })
})
