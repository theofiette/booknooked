// Logic of the reading timeline page (project file, screen 6): the
// ordered list of books to read (« a_lire ») that have no planned date yet
// (the others are on the horizontal timeline), above the ordered list of
// wanted books (« voulu »), and the moves between them while dragging.
// Pure functions: no dependency on React or on the database.

import type { Book, BookStatus } from './types'

/** The two lists of the timeline page. */
export type TimelineZone = 'queue' | 'wanted'

/** Status of the books of each list. */
export const ZONE_STATUS: Readonly<Record<TimelineZone, BookStatus>> = {
  queue: 'a_lire',
  wanted: 'voulu',
}

/**
 * Finds the list a book belongs to.
 * In: its status and start date. Out: 'queue' for « a_lire » without a
 * planned start, 'wanted' for « voulu », undefined otherwise. Effects: none.
 */
export function zoneOfBook(book: Pick<Book, 'status' | 'startDate'>): TimelineZone | undefined {
  if (book.status === 'a_lire') {
    return book.startDate === undefined ? 'queue' : undefined
  }
  return book.status === 'voulu' ? 'wanted' : undefined
}

/** Book ids shown in each list, in display order. */
export interface TimelineColumns {
  queue: string[] // books to read, in planned reading order
  wanted: string[] // wanted books, in the order chosen by the user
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

/**
 * Orders two wanted books: by wantedPosition, books without one after
 * (books saved before the wanted list could be ordered), most recently
 * added first.
 * In: two books. Out: a negative, zero or positive number. Effects: none.
 */
export function compareWantedOrder(a: Book, b: Book): number {
  const pa = a.wantedPosition ?? Number.POSITIVE_INFINITY
  const pb = b.wantedPosition ?? Number.POSITIVE_INFINITY
  if (pa !== pb) {
    return pa < pb ? -1 : 1
  }
  return b.createdAt.localeCompare(a.createdAt)
}

/**
 * Sorts the books of one list in display order.
 * In: any books and the list. Out: the books of that list, in
 * order. Effects: none.
 */
export function zoneBooks(books: readonly Book[], zone: TimelineZone): Book[] {
  return books
    .filter((b) => zoneOfBook(b) === zone)
    .sort(zone === 'queue' ? compareQueueOrder : compareWantedOrder)
}

/**
 * Builds the two lists of the timeline page.
 * In: any books. Out: the ids of the « a_lire » books without a date and of the
 * « voulu » books, each in display order. Other books are left out.
 * Effects: none.
 */
export function timelineColumns(books: readonly Book[]): TimelineColumns {
  return {
    queue: zoneBooks(books, 'queue').map((b) => b.id),
    wanted: zoneBooks(books, 'wanted').map((b) => b.id),
  }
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
 * index. Effects: none.
 */
export function moveBook(columns: TimelineColumns, id: string, to: TimelineZone, toIndex: number): TimelineColumns {
  if (to === 'queue') {
    return { queue: moveId(columns.queue, id, toIndex), wanted: columns.wanted.filter((x) => x !== id) }
  }
  return { queue: columns.queue.filter((x) => x !== id), wanted: moveId(columns.wanted, id, toIndex) }
}

/**
 * Gives the lists as they would be if the dragged book were dropped now.
 * In: the columns, the id of the dragged book and the id under it: a list
 * or a book, undefined for none. Out: the columns with the book at the
 * place of the one under it, or at the end of its list when the list itself
 * is under it; the same columns if the target is in another list or if
 * the book is in none. Effects: none.
 */
export function dropPreview(columns: TimelineColumns, id: string, overId: string | undefined): TimelineColumns {
  const zone = zoneOf(columns, id)
  if (zone === undefined || overId === undefined) {
    return columns
  }
  if (overId === zone) {
    return { ...columns, [zone]: moveId(columns[zone], id, columns[zone].length - 1) }
  }
  const index = columns[zone].indexOf(overId)
  return index < 0 ? columns : { ...columns, [zone]: moveId(columns[zone], id, index) }
}

/** New position of one book in a list. */
export interface PositionUpdate {
  id: string
  position: number
}

/**
 * Gives the positions to save so that a list follows a given order, with
 * continuous positions (0, 1, 2…).
 * In: the ids in their new order, and a function giving the saved
 * position of a book (undefined if it has none). Out: only the books
 * whose position must change, with their new position. Effects: none.
 */
export function positionUpdates(
  ids: readonly string[],
  savedPosition: (id: string) => number | undefined,
): PositionUpdate[] {
  const updates: PositionUpdate[] = []
  ids.forEach((id, position) => {
    if (savedPosition(id) !== position) {
      updates.push({ id, position })
    }
  })
  return updates
}
