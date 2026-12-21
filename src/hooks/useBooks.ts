import { useLiveQuery } from 'dexie-react-hooks'
import { listBooks } from '../db/books'
import type { Book } from '../domain/types'

/**
 * useBooks
 * In: nothing.
 * Out: every book of the library, oldest first, or undefined while the
 * first read is running. The component re-renders by itself whenever the
 * books table changes.
 * Effects: reads the database (live subscription, closed on unmount).
 */
export function useBooks(): Book[] | undefined {
  return useLiveQuery(listBooks)
}
