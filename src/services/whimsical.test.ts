import { describe, expect, it, vi } from 'vitest'
import { loadWhimsical, saveWhimsical, WHIMSICAL_ENTRY, type WhimsicalStorage } from './whimsical'

/** Builds a storage kept in memory. */
function memoryStorage(): WhimsicalStorage & { entries: Map<string, string> } {
  const entries = new Map<string, string>()
  return {
    entries,
    getItem: (name) => entries.get(name) ?? null,
    setItem: (name, value) => void entries.set(name, value),
    removeItem: (name) => void entries.delete(name),
  }
}

/** Fails like a browser that blocks its storage. */
function refuse(): never {
  throw new Error('blocked')
}

describe('whimsical look', () => {
  it('is off until the box is ticked', () => {
    expect(loadWhimsical(memoryStorage())).toBe(false)
  })

  it('is remembered once ticked, and forgotten once unticked', () => {
    const storage = memoryStorage()
    saveWhimsical(true, storage)
    expect(loadWhimsical(storage)).toBe(true)
    saveWhimsical(false, storage)
    expect(loadWhimsical(storage)).toBe(false)
    expect(storage.entries.has(WHIMSICAL_ENTRY)).toBe(false)
  })

  it('stays off, without failing, when the browser blocks its storage', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const blocked: WhimsicalStorage = { getItem: refuse, setItem: refuse, removeItem: refuse }
    expect(loadWhimsical(blocked)).toBe(false)
    expect(() => saveWhimsical(true, blocked)).not.toThrow()
    log.mockRestore()
  })
})
