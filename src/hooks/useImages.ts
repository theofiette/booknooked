import { useLiveQuery } from 'dexie-react-hooks'
import { listImages } from '../db/images'

/**
 * useImages
 * In: a book id.
 * Out: the data address of each picture of its reading sheet, by picture
 * id; empty during the first read. The component re-renders whenever a
 * picture is added or deleted.
 * Effects: reads the database (live subscription, closed on unmount).
 */
export function useImages(bookId: string): ReadonlyMap<string, string> {
  const images = useLiveQuery(() => listImages(bookId), [bookId])
  return new Map(images?.map((i) => [i.id, i.dataUrl]))
}
