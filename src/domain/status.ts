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

/**
 * Tells whether a book can be rated and put in the favorites: only a book
 * the user has read (status « lu »), as decided at step 5.
 * In: the book's status. Out: true for 'lu'. Effects: none.
 */
export function canRateAndFavorite(status: BookStatus): boolean {
  return status === 'lu'
}

/**
 * Gives the rating that counts for a book: the saved one is kept when the
 * book leaves « lu », but only counts while the book is read.
 * In: the book's status and saved rating. Out: the rating, or undefined
 * (not rated) when the book is not « lu ». Effects: none.
 */
export function effectiveRating(book: { status: BookStatus; rating?: number }): number | undefined {
  return canRateAndFavorite(book.status) ? book.rating : undefined
}

/**
 * Tells whether a book counts as a favorite: the saved heart is kept when
 * the book leaves « lu », but only counts while the book is read.
 * In: the book's status and saved favorite flag. Out: true for a favorite
 * book that is « lu ». Effects: none.
 */
export function isEffectiveFavorite(book: { status: BookStatus; favorite: boolean }): boolean {
  return canRateAndFavorite(book.status) && book.favorite
}
