import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SOUND } from '../domain/sound'
import { loadSoundSettings, saveSoundSettings, SOUND_ENTRY, type SoundStorage } from './soundSettings'

/** A storage in memory. In: its entries. Out: the storage. Effects: none. */
function storageWith(entries: Map<string, string>): SoundStorage {
  return {
    getItem: (name) => entries.get(name) ?? null,
    setItem: (name, value) => void entries.set(name, value),
  }
}

const refuse = () => {
  throw new Error('blocked')
}
const blocked: SoundStorage = { getItem: refuse, setItem: refuse }

afterEach(() => vi.restoreAllMocks())

describe('the sound settings', () => {
  it('are found again', () => {
    const storage = storageWith(new Map())
    saveSoundSettings({ on: false, volume: 20 }, storage)
    expect(loadSoundSettings(storage)).toEqual({ on: false, volume: 20 })
  })

  it('start with the sound on, also when the entry cannot be read', () => {
    expect(loadSoundSettings(storageWith(new Map()))).toEqual(DEFAULT_SOUND)
    expect(loadSoundSettings(storageWith(new Map([[SOUND_ENTRY, '{oops']])))).toEqual(DEFAULT_SOUND)
  })

  it('do not fail when the browser blocks its storage', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => saveSoundSettings(DEFAULT_SOUND, blocked)).not.toThrow()
    expect(loadSoundSettings(blocked)).toEqual(DEFAULT_SOUND)
  })
})
