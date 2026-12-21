import type { Book } from './types'

/** What is needed to tell whether a book is already in the library. */
export interface BookIdentity {
  googleBooksId?: string
  title: string
  authors: readonly string[]
}

/**
 * Normalizes a text for duplicate detection: ignores case, accents and
 * every whitespace (project file, screen 5).
 * In: any text. Out: the normalized text. Effects: none.
 */
export function normalizeForComparison(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/gu, '')
}

/**
 * Finds the book of the library that a candidate would duplicate.
 * A duplicate has the same Google Books id, or the same normalized title
 * and the same normalized first author.
 * In: the candidate and the books of the library.
 * Out: the first matching book, or undefined. Effects: none.
 */
export function findDuplicate(
  candidate: BookIdentity,
  books: readonly Book[],
): Book | undefined {
  const title = normalizeForComparison(candidate.title)
  const firstAuthor = normalizeForComparison(candidate.authors[0] ?? '')
  return books.find(
    (book) =>
      (candidate.googleBooksId !== undefined &&
        book.googleBooksId === candidate.googleBooksId) ||
      (normalizeForComparison(book.title) === title &&
        normalizeForComparison(book.authors[0] ?? '') === firstAuthor),
  )
}
