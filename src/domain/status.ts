import type { BookStatus } from './types'

/** French label of each status, as shown in the interface. */
export const STATUS_LABELS: Readonly<Record<BookStatus, string>> = {
  voulu: 'Voulu',
  a_lire: 'À lire',
  en_cours: 'En cours',
  lu: 'Lu',
  dnf: 'DNF',
}

/**
 * Tells whether a text is a known status.
 * In: any text (e.g. the value of a <select>). Out: true if it is a
 * BookStatus. Effects: none.
 */
export function isBookStatus(value: string): value is BookStatus {
  return Object.hasOwn(STATUS_LABELS, value)
}
