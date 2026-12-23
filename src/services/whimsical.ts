// The « Mode whimsical » box of the settings. The choice stays in this
// browser (localStorage), outside the database: a backup never holds it.

/** Name of the localStorage entry. */
export const WHIMSICAL_ENTRY = 'booknooked.whimsical'

const ON = '1'

/** The part of the browser's storage used here (replaced in tests). */
export type WhimsicalStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Reads the choice.
 * In: the storage (the browser's by default). Out: true when the box was
 * ticked; false when it never was, or when the browser blocks its storage.
 * Effects: none (reads localStorage).
 */
export function loadWhimsical(storage?: WhimsicalStorage): boolean {
  try {
    return (storage ?? localStorage).getItem(WHIMSICAL_ENTRY) === ON
  } catch {
    return false
  }
}

/**
 * Saves the choice.
 * In: true when the box is ticked, and the storage (the browser's by
 * default). Out: nothing. Effects: writes localStorage; if the browser
 * refuses, the choice only lasts until the app is closed.
 */
export function saveWhimsical(whimsical: boolean, storage?: WhimsicalStorage): void {
  try {
    const target = storage ?? localStorage
    if (whimsical) {
      target.setItem(WHIMSICAL_ENTRY, ON)
    } else {
      target.removeItem(WHIMSICAL_ENTRY)
    }
  } catch (error) {
    console.error('Could not save the look of the app', error)
  }
}
