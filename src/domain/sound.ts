// Rules of the sounds. Pure: the sounds are played by services/sound.ts.

/** What the user chose. */
export interface SoundSettings {
  on: boolean
  volume: number // 0 to 100
}

/** Gestures that make a sound: a book of the bookcase is taken, put down or
 * turned; the page of a book is opened; a book is finished; the box of a goal
 * is ticked; a filter or a view is picked; a tab of the menu is changed. */
export type Gesture =
  | 'takeBook'
  | 'putBook'
  | 'turnBook'
  | 'openBook'
  | 'finishBook'
  | 'tickBox'
  | 'pick'
  | 'changeTab'

export const DEFAULT_SOUND: SoundSettings = { on: true, volume: 70 }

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
