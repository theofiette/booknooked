import { useLiveQuery } from 'dexie-react-hooks'
import { getImage, listImages } from '../db/images'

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

/**
 * useImage
 * In: a picture id, or undefined to read nothing yet.
 * Out: the data address of the picture; undefined until it is read, or if
 * it does not exist.
 * Effects: reads the database (live subscription, closed on unmount).
 */
export function useImage(id: string | undefined): string | undefined {
  return useLiveQuery(async () => (id === undefined ? undefined : getImage(id)), [id])?.dataUrl
}
