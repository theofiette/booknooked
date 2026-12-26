// Rules of the sounds. Pure: the sounds are played by services/sound.ts.

/** What the user chose. */
export interface SoundSettings {
  on: boolean
  volume: number // 0 to 100
}

/** Gestures that make a sound: a book of the bookcase is taken, put down or
 * turned; the page of a book is opened; the « LU » stamp is put down;
 * the box of a goal is ticked. */
export type Gesture = 'takeBook' | 'putBook' | 'turnBook' | 'openBook' | 'stamp' | 'tickBox'

export const DEFAULT_SOUND: SoundSettings = { on: true, volume: 70 }

/** Part of the fire's file that is repeated, in seconds. The file goes on a
 * little on both sides, because MP3 adds some silence at its ends. */
export const FIRE_LOOP = { start: 0.5, end: 90.5 } as const

/** Length of the files of the other fires, in seconds. */
export const VISIT_FILE = 45

/** Passages of the other fires over the main one, in seconds. */
export const visits = {
  wait: [20, 60], // silence between two passages
  length: [14, 28], // with its fades
  fade: 5, // in, then out
  level: 0.8, // compared with the main fire
} as const

/** One passage of another fire. */
export interface Visit {
  fire: number // its rank in the list
  wait: number // seconds before it starts
  from: number // where it starts in its file, in seconds
  length: number
}

/**
 * Checks and repairs settings read from the browser.
 * In: any value. Out: valid settings; what is missing or wrong takes its
 * starting value. Effects: none.
 */
export function readSoundSettings(value: unknown): SoundSettings {
  const { on, volume } = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  return {
    on: typeof on === 'boolean' ? on : DEFAULT_SOUND.on,
    volume:
      typeof volume === 'number' && Number.isFinite(volume)
        ? Math.min(100, Math.max(0, volume))
        : DEFAULT_SOUND.volume,
  }
}

/**
 * Turns the settings into a strength of sound.
 * In: the settings. Out: a factor from 0 to 1. The ear hears ratios, so the
 * square makes the slider feel even. Effects: none.
 */
export function soundLevel({ on, volume }: SoundSettings): number {
  return on ? (volume / 100) ** 2 : 0
}

/**
 * Draws one of several recordings.
 * In: how many there are, the rank of the last one heard (null at first), and
 * a source of numbers from 0 to 1. Out: a rank, never the same twice in a row
 * when there are several. Effects: none.
 */
export function drawOther(count: number, last: number | null, random: () => number): number {
  const others = Array.from({ length: count }, (_, i) => i).filter((i) => count === 1 || i !== last)
  return others[Math.min(others.length - 1, Math.floor(random() * others.length))] ?? 0
}

/**
 * Draws the next passage of another fire.
 * In: how many other fires there are, the rank of the last one heard (null
 * at first), and a source of numbers from 0 to 1. Out: the passage, never the
 * same fire twice in a row when there are several. Effects: none.
 */
export function nextVisit(count: number, last: number | null, random: () => number): Visit {
  const between = ([from, to]: readonly [number, number]) => from + (to - from) * random()
  const fire = drawOther(count, last, random)
  const length = between(visits.length)
  return { fire, wait: between(visits.wait), from: between([0, VISIT_FILE - length]), length }
}
