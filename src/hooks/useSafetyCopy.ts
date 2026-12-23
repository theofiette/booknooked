import { useLiveQuery } from 'dexie-react-hooks'
import { findV1Copy, type SafetyCopy } from '../db/safetyCopy'

/**
 * useSafetyCopy
 * In: nothing. Out: the copy of the library made before the v2, without its
 * content; null when there is none, undefined while reading.
 * Effects: reads the database of the copies (live subscription, closed on
 * unmount).
 */
export function useSafetyCopy(): SafetyCopy | null | undefined {
  return useLiveQuery(() => findV1Copy())
}
