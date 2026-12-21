import { useLiveQuery } from 'dexie-react-hooks'
import { listTagCategories, listTags } from '../db/tags'
import type { Tag, TagCategory } from '../domain/types'

/**
 * useTags
 * In: nothing.
 * Out: every tag, sorted by name, or undefined while the first read is
 * running. The component re-renders whenever the tags table changes.
 * Effects: reads the database (live subscription, closed on unmount).
 */
export function useTags(): Tag[] | undefined {
  return useLiveQuery(listTags)
}

/**
 * useTagCategories
 * In: nothing.
 * Out: every tag category, in display order, or undefined while the first
 * read is running. Re-renders whenever the categories change.
 * Effects: reads the database (live subscription, closed on unmount).
 */
export function useTagCategories(): TagCategory[] | undefined {
  return useLiveQuery(listTagCategories)
}
