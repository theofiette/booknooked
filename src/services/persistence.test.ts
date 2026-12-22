import { describe, expect, it, vi } from 'vitest'
import { requestPersistentStorage } from './persistence'

describe('requestPersistentStorage', () => {
  it('does not ask again when the browser already agreed', async () => {
    const persist = vi.fn(async () => true)
    expect(await requestPersistentStorage({ persisted: async () => true, persist })).toBe(true)
    expect(persist).not.toHaveBeenCalled()
  })

  it('asks the browser and returns its answer', async () => {
    const persisted = async () => false
    expect(await requestPersistentStorage({ persisted, persist: async () => true })).toBe(true)
    expect(await requestPersistentStorage({ persisted, persist: async () => false })).toBe(false)
  })

  it('returns false where the browser has no storage manager', async () => {
    expect(await requestPersistentStorage(undefined)).toBe(false)
  })
})
