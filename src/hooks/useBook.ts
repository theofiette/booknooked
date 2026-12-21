import { useLiveQuery } from 'dexie-react-hooks'
import { getBook } from '../db/books'
import type { Book } from '../domain/types'

/** Result of useBook: still loading, not found, or the book. */
export type BookLookup = { kind: 'loading' } | { kind: 'missing' } | { kind: 'found'; book: Book }

/**
 * useBook
 * In: the book id (from the address).
 * Out: { kind: 'loading' } during the first read, { kind: 'missing' } when
 * no book has this id (e.g. just deleted), else the book. The component
 * re-renders whenever that book changes.
 * Effects: reads the database (live subscription, closed on unmount).
 */
export function useBook(id: string): BookLookup {
  // useLiveQuery returns undefined while loading, so "not found" is
  // wrapped in an object to tell the two apart.
  const result = useLiveQuery(async () => ({ book: await getBook(id) }), [id])
  if (result === undefined) {
    return { kind: 'loading' }
  }
  return result.book ? { kind: 'found', book: result.book } : { kind: 'missing' }
}
