import { useLiveQuery } from 'dexie-react-hooks'
import { listSagas } from '../db/sagas'
import type { Saga } from '../domain/types'

/**
 * useSagas
 * In: nothing.
 * Out: every saga, in no particular order, or undefined while the first
 * read is running. The component re-renders whenever the sagas change.
 * Effects: reads the database (live subscription, closed on unmount).
 */
export function useSagas(): Saga[] | undefined {
  return useLiveQuery(listSagas)
}
