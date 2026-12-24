import type { BookStatus } from './types'

/** French label of each status, as shown in the interface. */
export const STATUS_LABELS: Readonly<Record<BookStatus, string>> = {
  voulu: 'À acheter',
  a_lire: 'TBR', // « to be read », the user's own word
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

/**
 * Tells whether a book can be rated: only a book the user has read
 * (status « lu »), as decided at step 5.
 * In: the book's status. Out: true for 'lu'. Effects: none.
 */
export function canRate(status: BookStatus): boolean {
  return status === 'lu'
}

/**
 * Gives the rating that counts for a book: the saved one is kept when the
 * book leaves « lu », but only counts while the book is read.
 * In: the book's status and saved rating. Out: the rating, or undefined
 * (not rated) when the book is not « lu ». Effects: none.
 */
export function effectiveRating(book: { status: BookStatus; rating?: number }): number | undefined {
  return canRate(book.status) ? book.rating : undefined
}
