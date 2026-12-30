import { afterEach, describe, expect, it, vi } from 'vitest'
import { FABRIC_ENTRY, loadFabric, saveFabric, type FabricStorage } from './fabric'

/** A storage in memory. In: its entries. Out: the storage. Effects: none. */
function storageWith(entries: Map<string, string>): FabricStorage {
  return {
    getItem: (name) => entries.get(name) ?? null,
    setItem: (name, value) => void entries.set(name, value),
  }
}

const refuse = () => {
  throw new Error('blocked')
}
const blocked: FabricStorage = { getItem: refuse, setItem: refuse }

afterEach(() => vi.restoreAllMocks())

describe('the chosen fabric', () => {
  it('is found again', () => {
    const storage = storageWith(new Map())
    saveFabric('velvet', storage)
    expect(loadFabric(storage)).toBe('velvet')
  })

  it('is the wool without a choice, or with an unknown one', () => {
    expect(loadFabric(storageWith(new Map()))).toBe('wool')
    expect(loadFabric(storageWith(new Map([[FABRIC_ENTRY, 'silk']])))).toBe('wool')
  })

  it('does not fail when the browser blocks its storage', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => saveFabric('velvet', blocked)).not.toThrow()
    expect(loadFabric(blocked)).toBe('wool')
  })
})
