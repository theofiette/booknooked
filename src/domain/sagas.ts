// Numbers of the volumes of a saga.
// Pure functions: no dependency on React or on the database.

/** Highest volume number, and highest number of volumes. */
const MAX_VOLUME = 999

/**
 * Checks a volume number.
 * In: any value. Out: true from 0 to 999, with at most one decimal (1.5).
 * Effects: none.
 */
export function isVolume(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= MAX_VOLUME && Math.round(value * 10) / 10 === value
}

/**
 * Checks a number of volumes.
 * In: any value. Out: true for a whole number from 1 to 999. Effects: none.
 */
export function isTotal(value: unknown): value is number {
  return isVolume(value) && Number.isInteger(value) && value >= 1
}
