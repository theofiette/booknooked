// Logic of the reading plan (« TBR », under the timeline): the books to read (« a_lire »), by
// month from the current one, or without a month. A month that is over
// gives its unread books back to those without a month: nothing is written,
// it is only how they are shown. Also the order of the books to buy.
// Pure functions: no dependency on React or on the database.

import type { Book } from './types'

/** The two ordered lists saved in the database: the books to read, over all
 * their months (queuePosition), and the books to buy (wantedPosition). */
export type PlanList = 'plan' | 'wanted'

/** A place of the page: a month 'YYYY-MM', or UNDATED. */
export type PlanSlot = string

/** Books to read without a month, or whose month is over. */
export const UNDATED: PlanSlot = 'undated'

/** Book ids shown in each slot, in display order. */
export type PlanColumns = Readonly<Record<PlanSlot, readonly string[]>>

/**
 * Checks a month.
 * In: any value. Out: true for 'YYYY-MM', from 1900 to 2100. Effects: none.
 */
export function isMonth(value: unknown): value is string {
  return typeof value === 'string' && /^(19\d\d|20\d\d|2100)-(0[1-9]|1[0-2])$/.test(value)
}

/**
 * Checks what a book can be planned for in the data.
 * In: any value. Out: true for a month or a year 'YYYY', from 1900 to 2100.
 * The app only writes months; a year is shown as no month. Effects: none.
 */
export function isPlan(value: unknown): value is string {
  return isMonth(value) || (typeof value === 'string' && /^(19\d\d|20\d\d|2100)$/.test(value))
}

/**
 * Finds the slot of a book.
 * In: the book and the current month. Out: its slot; undefined for a book
 * that is not to read. A book planned to the day is in the month of its
 * start; once that month is over, in the current one as long as its end is
 * still to come this month or later. Effects: none.
 */
export function slotOfBook(
  book: Pick<Book, 'status' | 'startDate' | 'endDate' | 'plannedFor'>,
  thisMonth: string,
): PlanSlot | undefined {
  if (book.status !== 'a_lire') {
    return undefined
  }
  const month = book.plannedFor ?? monthOfDates(book)
  if (!isMonth(month)) {
    return UNDATED
  }
  if (month >= thisMonth) {
    return month
  }
  return book.endDate !== undefined && book.endDate.slice(0, 7) >= thisMonth ? thisMonth : UNDATED
}

/**
 * Finds the month of a reading planned to the day.
 * In: its dates. Out: the month of its start, or of its end when the start
 * is missing; undefined without any date. Effects: none.
 */
export function monthOfDates({ startDate, endDate }: Pick<Book, 'startDate' | 'endDate'>): string | undefined {
  return (startDate ?? endDate)?.slice(0, 7)
}

/**
 * Finds the saved list a book belongs to.
 * In: the book. Out: the list, or undefined for a book started, read or
 * abandoned. Effects: none.
 */
export function listOfBook(book: Pick<Book, 'status'>): PlanList | undefined {
  if (book.status === 'a_lire') {
    return 'plan'
  }
  return book.status === 'voulu' ? 'wanted' : undefined
}

/**
 * Orders two books to read by saved position. The books planned by the V1
 * have none: they come after, by start then by creation date.
 * In: two books. Out: a negative, zero or positive number. Effects: none.
 */
function comparePlanPosition(a: Book, b: Book): number {
  return (
    comparePositions(a.queuePosition, b.queuePosition) ||
    (a.startDate ?? '').localeCompare(b.startDate ?? '') ||
    a.createdAt.localeCompare(b.createdAt)
  )
}

/**
 * Orders two books to buy: by saved position, books without one after, most
 * recently added first.
 * In: two books. Out: a negative, zero or positive number. Effects: none.
 */
function compareWantedPosition(a: Book, b: Book): number {
  return comparePositions(a.wantedPosition, b.wantedPosition) || b.createdAt.localeCompare(a.createdAt)
}

/** Orders two positions, a missing one last. In: the positions. Out: a
 * negative, zero or positive number. Effects: none. */
function comparePositions(a: number | undefined, b: number | undefined): number {
  if (a === b) {
    return 0
  }
  return (a ?? Number.POSITIVE_INFINITY) < (b ?? Number.POSITIVE_INFINITY) ? -1 : 1
}

/**
 * Orders two books by planned reading: month after month, then those
 * without a month; by saved position in each.
 * In: two books and the current month. Out: a negative, zero or positive
 * number. Effects: none.
 */
export function compareReadingOrder(a: Book, b: Book, thisMonth: string): number {
  // 'undated' sorts after any month, which starts with a digit.
  const rank = (book: Book) => slotOfBook(book, thisMonth) ?? UNDATED
  return rank(a).localeCompare(rank(b)) || comparePlanPosition(a, b)
}

/**
 * Sorts the books of one saved list.
 * In: any books and the list. Out: the books of that list, in saved order.
 * Effects: none.
 */
export function booksOfList(books: readonly Book[], list: PlanList): Book[] {
  return books
    .filter((b) => listOfBook(b) === list)
    .sort(list === 'plan' ? comparePlanPosition : compareWantedPosition)
}

/**
 * Lists the months that can be planned.
 * In: every book and the current month. Out: every month from the current
 * one to December of the next year, or to the last planned book if it is
 * later. Effects: none.
 */
export function planMonths(books: readonly Book[], thisMonth: string): string[] {
  let last = `${Number(thisMonth.slice(0, 4)) + 1}-12`
  for (const book of books) {
    const slot = slotOfBook(book, thisMonth)
    if (isMonth(slot) && slot > last) {
      last = slot
    }
  }
  const months = [thisMonth]
  for (let month = nextMonth(thisMonth); month <= last; month = nextMonth(month)) {
    months.push(month)
  }
  return months
}

/** Gives the month after another. In: a month. Out: the next one. Effects: none. */
function nextMonth(month: string): string {
  const year = Number(month.slice(0, 4))
  const number = Number(month.slice(5))
  return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}`
}

/**
 * Builds what the page shows.
 * In: every book and the current month. Out: one entry per month (see
 * planMonths), then the books without a month, each in display order, even
 * empty. Effects: none.
 */
export function planColumns(books: readonly Book[], thisMonth: string): PlanColumns {
  const columns: Record<PlanSlot, string[]> = {}
  for (const slot of [...planMonths(books, thisMonth), UNDATED]) {
    columns[slot] = []
  }
  for (const book of booksOfList(books, 'plan')) {
    columns[slotOfBook(book, thisMonth) ?? UNDATED]?.push(book.id)
  }
  return columns
}

/**
 * Names a month in French, without its year.
 * In: a month. Out: e.g. 'Décembre'. Effects: none.
 */
export function monthName(month: string): string {
  return MONTH_NAMES[Number(month.slice(5)) - 1] ?? month
}

const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
]

/**
 * Names a month in a few letters, without its year.
 * In: a month. Out: e.g. 'Déc.'. Effects: none.
 */
export function shortMonthName(month: string): string {
  return SHORT_MONTH_NAMES[Number(month.slice(5)) - 1] ?? month
}

const SHORT_MONTH_NAMES = [
  'Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin',
  'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.',
]

/**
 * Finds the slot that shows a book.
 * In: the columns and a book id. Out: the slot, or undefined. Effects: none.
 */
export function slotOf(columns: PlanColumns, id: string): PlanSlot | undefined {
  return Object.keys(columns).find((slot) => columns[slot]?.includes(id))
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
 * Moves a book to a slot, at a given index.
 * In: the columns, the book id, the slot and the index in it. Out: new
 * columns where the book is only in that slot. Effects: none.
 */
export function moveBook(columns: PlanColumns, id: string, to: PlanSlot, toIndex: number): PlanColumns {
  return Object.fromEntries(
    Object.entries(columns).map(([slot, ids]) => [
      slot,
      slot === to ? moveId(ids, id, toIndex) : ids.filter((x) => x !== id),
    ]),
  )
}

/**
 * Gives the columns as they would be if the dragged book were dropped now.
 * In: the columns, the id of the dragged book and the id under it: a slot
 * or a book, undefined for none. Out: the columns with the book at the place
 * of the one under it, or at the end of its slot when the slot itself is
 * under it; the same columns if the target is in another slot. Effects: none.
 */
export function dropPreview(columns: PlanColumns, id: string, overId: string | undefined): PlanColumns {
  const slot = slotOf(columns, id)
  const ids = slot === undefined ? undefined : columns[slot]
  if (slot === undefined || ids === undefined || overId === undefined) {
    return columns
  }
  const index = overId === slot ? ids.length : ids.indexOf(overId)
  return index < 0 ? columns : moveBook(columns, id, slot, index)
}

/** Place of something on screen, in pixels. */
interface Box {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Finds where an arrow key moves the dragged book. Left and right follow the
 * order of the list, then go to the month beside; up and down follow the
 * rows. Down from a month goes to the books without a month, shown at the
 * right of the band; up, or left from the first one, goes back to the last
 * month whole on screen.
 * In: the columns, the id of the book whose place it has, the code of the key ('ArrowLeft'…),
 * and a function giving the place on screen of a slot or a book. Out: the id
 * of the book, or of the empty slot, to go to; undefined if there is none.
 * Effects: none.
 */
export function arrowTarget(
  columns: PlanColumns,
  id: string,
  key: string,
  boxOf: (id: string) => Box | undefined,
): string | undefined {
  const slot = slotOf(columns, id)
  const box = boxOf(id)
  if (slot === undefined || !box) {
    return undefined
  }
  const ids = columns[slot] ?? []
  const months = Object.keys(columns).filter((s) => s !== UNDATED)
  // backToMonths
  // In: nothing. Out: the target in the closest month left of the books
  // without a month. Effects: none.
  const backToMonths = () => {
    const edge = boxOf(UNDATED)?.left ?? 0
    const closest = months.findLast((month) => {
      const b = boxOf(month)
      return b !== undefined && b.left + b.width <= edge
    })
    return closest && (columns[closest]?.[0] ?? closest)
  }
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const step = key === 'ArrowLeft' ? -1 : 1
    const month = slot === UNDATED ? undefined : months[months.indexOf(slot) + step]
    const beside = ids[ids.indexOf(id) + step]
    if (beside === undefined && slot === UNDATED && step === -1) {
      return backToMonths()
    }
    return beside ?? (month && (columns[month]?.at(step === 1 ? 0 : -1) ?? month))
  }
  if (key !== 'ArrowUp' && key !== 'ArrowDown') {
    return undefined
  }
  const side = key === 'ArrowUp' ? -1 : 1
  const rowsAway = (b: Box) => ((b.top - box.top) * side) / box.height
  const inOtherRow = ids
    .flatMap((x) => {
      const b = boxOf(x)
      return b && rowsAway(b) > 0.5 ? [{ x, rows: Math.round(rowsAway(b)), across: Math.abs(b.left - box.left) }] : []
    })
    .sort((a, b) => a.rows - b.rows || a.across - b.across)[0]
  if (inOtherRow) {
    return inOtherRow.x
  }
  if (slot === UNDATED && side === -1) {
    return backToMonths()
  }
  return slot !== UNDATED && side === 1 ? (columns[UNDATED]?.[0] ?? UNDATED) : undefined
}

/**
 * Puts a book in the saved order of a whole list, so that it has a given
 * index among the books of its slot.
 * In: the ids of the whole list, those of the slot (both with or without the
 * book), the book id and its index in the slot. Out: the ids of the whole
 * list in their new order; every other book keeps its relative order. Effects: none.
 */
export function insertInList(
  ids: readonly string[],
  slotIds: readonly string[],
  id: string,
  index: number,
): string[] {
  const rest = ids.filter((x) => x !== id)
  const slot = slotIds.filter((x) => x !== id)
  const next = slot[Math.max(0, index)]
  if (next !== undefined) {
    return moveId(rest, id, rest.indexOf(next))
  }
  const last = slot.at(-1)
  return moveId(rest, id, last === undefined ? rest.length : rest.indexOf(last) + 1)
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
  return ids.flatMap((id, position) => (savedPosition(id) === position ? [] : [{ id, position }]))
}
