import { useLiveQuery } from 'dexie-react-hooks'
import { listGoals } from '../db/goals'
import type { Goal } from '../domain/types'

/**
 * useGoals
 * In: nothing. Out: every goal, in the order of the page, or undefined while the first
 * read is running. The component re-renders whenever the goals change.
 * Effects: reads the database (live subscription, closed on unmount).
 */
export function useGoals(): Goal[] | undefined {
  return useLiveQuery(listGoals)
}
