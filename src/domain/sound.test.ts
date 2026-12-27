import { describe, expect, it } from 'vitest'
import { DEFAULT_SOUND, drawOther, readSoundSettings, soundLevel } from './sound'

describe('readSoundSettings', () => {
  it('keeps valid settings', () => {
    expect(readSoundSettings({ on: false, volume: 30 })).toEqual({ on: false, volume: 30 })
  })

  it('repairs what is missing or wrong', () => {
    expect(readSoundSettings(null)).toEqual(DEFAULT_SOUND)
    expect(readSoundSettings({ on: 'yes', volume: NaN })).toEqual(DEFAULT_SOUND)
    expect(readSoundSettings({ on: false })).toEqual({ on: false, volume: DEFAULT_SOUND.volume })
    expect(readSoundSettings({ on: true, volume: 400 }).volume).toBe(100)
    expect(readSoundSettings({ on: true, volume: -4 }).volume).toBe(0)
  })
})

describe('soundLevel', () => {
  it('goes from silence to full strength', () => {
    expect(soundLevel({ on: true, volume: 0 })).toBe(0)
    expect(soundLevel({ on: true, volume: 50 })).toBe(0.25)
    expect(soundLevel({ on: true, volume: 100 })).toBe(1)
  })

  it('is silent when the sound is off', () => {
    expect(soundLevel({ on: false, volume: 100 })).toBe(0)
  })
})

describe('drawOther', () => {
  it('never draws the same one twice in a row, and can draw all the others', () => {
    for (const last of [0, 1, 2]) {
      const drawn = new Set([0, 0.4, 0.6, 0.9999, 1].map((share) => drawOther(3, last, () => share)))
      expect(drawn).toEqual(new Set([0, 1, 2].filter((i) => i !== last)))
    }
  })

  it('accepts a single recording', () => {
    expect(drawOther(1, 0, () => 0.5)).toBe(0)
  })
})
