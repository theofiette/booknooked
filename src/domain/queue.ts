import type { Book } from './types'

/** New timeline position for one book. */
export interface QueueUpdate {
  id: string
  queuePosition: number
}

/**
 * Renumbers the timeline so that positions stay continuous (0, 1, 2…).
 * In: any books; only those with status 'a_lire' are considered, in their
 * current order (by queuePosition, books without one go last, then by
 * createdAt). Out: the books whose position must change, with their new
 * position. Effects: none.
 */
export function renumberQueue(books: readonly Book[]): QueueUpdate[] {
  const queued = books
    .filter((book) => book.status === 'a_lire')
    .sort(compareQueueOrder)
  const updates: QueueUpdate[] = []
  queued.forEach((book, index) => {
    if (book.queuePosition !== index) {
      updates.push({ id: book.id, queuePosition: index })
    }
  })
  return updates
}

/**
 * Orders two queued books by position, then by creation date.
 * In: two books. Out: a negative, zero or positive number. Effects: none.
 */
export function compareQueueOrder(a: Book, b: Book): number {
  const pa = a.queuePosition ?? Number.POSITIVE_INFINITY
  const pb = b.queuePosition ?? Number.POSITIVE_INFINITY
  if (pa !== pb) {
    return pa < pb ? -1 : 1
  }
  return a.createdAt.localeCompare(b.createdAt)
}
