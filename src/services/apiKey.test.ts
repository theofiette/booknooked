import { describe, expect, it } from 'vitest'
import { API_KEY_ENTRY, loadApiKey, saveApiKey, type KeyStorage } from './apiKey'

/** Builds a storage kept in memory. */
function memoryStorage(): KeyStorage & { entries: Map<string, string> } {
  const entries = new Map<string, string>()
  return {
    entries,
    getItem: (name) => entries.get(name) ?? null,
    setItem: (name, value) => void entries.set(name, value),
    removeItem: (name) => void entries.delete(name),
  }
}

describe('API key', () => {
  it('is empty when nothing was saved', () => {
    expect(loadApiKey(memoryStorage())).toBe('')
  })

  it('is saved without the spaces around it', () => {
    const storage = memoryStorage()
    expect(saveApiKey('  abc123 \n', storage)).toBe('abc123')
    expect(loadApiKey(storage)).toBe('abc123')
  })

  it('is removed by a blank key', () => {
    const storage = memoryStorage()
    saveApiKey('abc123', storage)
    expect(saveApiKey(' ', storage)).toBe('')
    expect(storage.entries.has(API_KEY_ENTRY)).toBe(false)
  })

  it('reads as empty when the browser blocks its storage', () => {
    const blocked: KeyStorage = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error('blocked')
      },
    }
    expect(loadApiKey(blocked)).toBe('')
  })
})
