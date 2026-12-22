// Logic of the home page (project file, screen 1): the books being read
// and the favorites. Pure functions: no dependency on React or on the
// database.

import { sortBooks } from './bookList'
import { isEffectiveFavorite } from './status'
import type { Book } from './types'

/** The two sections of the home page, each in display order. */
export interface HomeSections {
  reading: Book[] // status « en_cours »
  favorites: Book[] // status « lu », with a heart
}

/**
 * Picks the books of each home page section.
 * In: every book. Out: the books being read, and the favorites that count
 * (a heart only counts while the book is « lu »), both most recently
 * added first. Effects: none.
 */
export function homeSections(books: readonly Book[]): HomeSections {
  const sorted = sortBooks(books, 'createdAt')
  return {
    reading: sorted.filter((b) => b.status === 'en_cours'),
    favorites: sorted.filter(isEffectiveFavorite),
  }
}
