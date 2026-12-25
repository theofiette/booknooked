import { describe, expect, it } from 'vitest'
import { DEFAULT_SOUND, drawOther, nextVisit, readSoundSettings, soundLevel, VISIT_FILE, visits } from './sound'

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

describe('nextVisit', () => {
  it('stays inside its file and its bounds', () => {
    for (const share of [0, 0.3, 0.7, 0.9999]) {
      const visit = nextVisit(3, null, () => share)
      expect(visit.from).toBeGreaterThanOrEqual(0)
      expect(visit.from + visit.length).toBeLessThanOrEqual(VISIT_FILE)
      expect(visit.length).toBeGreaterThan(2 * visits.fade)
      expect(visit.wait).toBeGreaterThanOrEqual(visits.wait[0])
      expect(visit.wait).toBeLessThanOrEqual(visits.wait[1])
    }
  })

  it('never plays the same fire twice in a row', () => {
    for (const last of [0, 1, 2]) {
      for (const share of [0, 0.4, 0.6, 0.9999]) {
        expect(nextVisit(3, last, () => share).fire).not.toBe(last)
      }
    }
  })

  it('accepts a single fire', () => {
    expect(nextVisit(1, 0, () => 0.5).fire).toBe(0)
  })
})
