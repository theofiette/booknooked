// Logic of the reading timeline page (project file, screen 6): the
// ordered list of books to read (« a_lire ») above the wanted books
// (« voulu »), and the moves between them while dragging.
// Pure functions: no dependency on React or on the database.

import { compareQueueOrder } from './queue'
import type { Book } from './types'

/** The two lists of the timeline page. */
export type TimelineZone = 'queue' | 'wanted'

/** Book ids shown in each list, in display order. */
export interface TimelineColumns {
  queue: string[] // books to read, in planned reading order
  wanted: string[] // wanted books, most recently added first
}

/**
 * Builds the two lists of the timeline page.
 * In: any books. Out: the ids of the « a_lire » books, by timeline
 * position (books without one last, oldest first), and the ids of the
 * « voulu » books, most recently added first. Other books are left out.
 * Effects: none.
 */
export function timelineColumns(books: readonly Book[]): TimelineColumns {
  const queue = books
    .filter((b) => b.status === 'a_lire')
    .sort(compareQueueOrder)
    .map((b) => b.id)
  const wanted = books
    .filter((b) => b.status === 'voulu')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((b) => b.id)
  return { queue, wanted }
}

/**
 * Lists the timeline books from the most recently added to the oldest:
 * the fixed order of the wanted list, used by moveBook.
 * In: any books. Out: the ids of the « voulu » and « a_lire » books,
 * most recent first. Effects: none.
 */
export function newestFirst(books: readonly Book[]): string[] {
  return books
    .filter((b) => b.status === 'voulu' || b.status === 'a_lire')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((b) => b.id)
}

/**
 * Finds the list that holds a book.
 * In: the columns and a book id. Out: 'queue', 'wanted', or undefined if
 * the book is in neither. Effects: none.
 */
export function zoneOf(columns: TimelineColumns, id: string): TimelineZone | undefined {
  if (columns.queue.includes(id)) {
    return 'queue'
  }
  if (columns.wanted.includes(id)) {
    return 'wanted'
  }
  return undefined
}

/**
 * Moves one id inside a list, or inserts it if it is not there yet.
 * In: the ids, the id to move, and its new index (clamped to the list).
 * Out: a new list with the id at that index, every other id keeping its
 * relative order. Effects: none (the input is not changed).
 */
export function moveId(ids: readonly string[], id: string, toIndex: number): string[] {
  const rest = ids.filter((x) => x !== id)
  const index = Math.max(0, Math.min(toIndex, rest.length))
  return [...rest.slice(0, index), id, ...rest.slice(index)]
}

/**
 * Moves a book to a list, at a given index.
 * In: the columns, the book id, the target list and the index in it.
 * Out: new columns where the book is only in the target list, at that
 * index. Within the wanted list the order is fixed (most recent first),
 * so a book dropped there goes back to its own place, given by
 * wantedOrder (see newestFirst). Effects: none.
 */
export function moveBook(
  columns: TimelineColumns,
  id: string,
  to: TimelineZone,
  toIndex: number,
  wantedOrder: readonly string[],
): TimelineColumns {
  if (to === 'queue') {
    return { queue: moveId(columns.queue, id, toIndex), wanted: columns.wanted.filter((x) => x !== id) }
  }
  const wanted = new Set([...columns.wanted, id])
  return {
    queue: columns.queue.filter((x) => x !== id),
    wanted: wantedOrder.filter((x) => wanted.has(x)).concat([...wanted].filter((x) => !wantedOrder.includes(x))),
  }
}
