// The « Mode whimsical » box of the V1 is gone: its look is the only one.

/** Name of the localStorage entry where the V1 kept the choice. */
const WHIMSICAL_ENTRY = 'booknooked.whimsical'

/**
 * Erases the choice left by the V1.
 * In: the storage (the browser's by default). Out: nothing. Effects: writes
 * localStorage; nothing happens if the browser refuses.
 */
export function forgetWhimsicalChoice(storage?: Pick<Storage, 'removeItem'>): void {
  try {
    ;(storage ?? localStorage).removeItem(WHIMSICAL_ENTRY)
  } catch {
    // A leftover entry does no harm.
  }
}
