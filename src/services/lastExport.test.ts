import { describe, expect, it, vi } from 'vitest'
import { LAST_EXPORT_ENTRY, loadLastExport, saveLastExport, type ExportDateStorage } from './lastExport'

/** Builds a storage kept in memory. In: its first entries. */
function memoryStorage(entries = new Map<string, string>()): ExportDateStorage {
  return {
    getItem: (name) => entries.get(name) ?? null,
    setItem: (name, value) => void entries.set(name, value),
  }
}

/** A browser that refuses its storage. */
const blocked: ExportDateStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('last export', () => {
  it('is null before the first export', () => {
    expect(loadLastExport(memoryStorage())).toBeNull()
  })

  it('is read back as saved', () => {
    const storage = memoryStorage()
    const date = new Date('2026-12-22T18:30:00.000Z')
    saveLastExport(date, storage)
    expect(loadLastExport(storage)).toEqual(date)
  })

  it('ignores an unreadable date', () => {
    expect(loadLastExport(memoryStorage(new Map([[LAST_EXPORT_ENTRY, 'hier']])))).toBeNull()
  })

  it('never throws when the browser blocks its storage', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(loadLastExport(blocked)).toBeNull()
    expect(() => saveLastExport(new Date(), blocked)).not.toThrow()
    log.mockRestore()
  })
})
