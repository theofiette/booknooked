import {
  applyBookChanges,
  createBook,
  removeUndefined,
  type BookChanges,
  type NewBookInput,
} from '../domain/book'
import { findDuplicate } from '../domain/duplicates'
import { areDatesInOrder, datesForStatus, dayOf, isDay, isEndPossible } from '../domain/readingDates'
import {
  booksOfList,
  insertInList,
  isMonth,
  isPlan,
  listOfBook,
  monthOfDates,
  positionUpdates,
  slotOfBook,
  UNDATED,
  type PlanList,
  type PlanSlot,
} from '../domain/readingPlan'
import type { Book, ReadingSheet } from '../domain/types'
import { db } from './database'

/** Clears the reading dates. */
const NO_DATES = { startDate: undefined, endDate: undefined, formerEndDate: undefined } as const

/** Thrown by addBook when the book is already in the library. */
export class DuplicateBookError extends Error {
  readonly existing: Book

  /**
   * In: the book already in the library. Out: the error, which keeps that
   * book so the interface can link to it. Effects: none.
   */
  constructor(existing: Book) {
    super(`Book already in the library: ${existing.id}`)
    this.name = 'DuplicateBookError'
    this.existing = existing
  }
}

/**
 * Adds a new book.
 * In: the book's fields (status defaults to 'a_lire').
 * Out: the saved book, with its new id and dates. A book added as 'a_lire'
 * goes to the end of the books to read, one added as 'voulu' to the top of the
 * wanted list, one added as 'en_cours' starts today; one added as 'lu'
 * only has the last day given, if any, since it may have been read long ago.
 * Effects: database. Throws an error on a day that does not exist or, for a
 * book read, that is still to come, and
 * DuplicateBookError, and saves nothing, if the library already has the
 * same Google Books id, or the same title and first author.
 */
export async function addBook(input: NewBookInput): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const existing = findDuplicate(input, await db.books.toArray())
    if (existing) {
      throw new DuplicateBookError(existing)
    }
    const now = new Date()
    const book = createBook(input, crypto.randomUUID(), now.toISOString())
    if (book.status === 'en_cours') {
      book.startDate = dayOf(now)
    }
    checkDates(book)
    checkEnd(book, dayOf(now))
    await db.books.add(book)
    return enterList(book)
  })
}

/**
 * Reads one book.
 * In: the book id. Out: the book, or undefined if it does not exist.
 * Effects: none (read only).
 */
export async function getBook(id: string): Promise<Book | undefined> {
  return db.books.get(id)
}

/**
 * Reads every book.
 * In: nothing. Out: all books, oldest first. Effects: none (read only).
 */
export async function listBooks(): Promise<Book[]> {
  return db.books.orderBy('createdAt').toArray()
}

/**
 * Changes a book.
 * In: the book id and the changes (a field set to undefined is removed).
 * Out: the updated book. A new status also updates the reading dates (see
 * datesForStatus), except those given in the changes; a book to buy has no
 * plan. For a book to read, a new month erases the planned days, and new
 * planned days set its month. A book set back from « lu » to « en_cours »
 * forgets its former end when its days show another reading. A book that
 * becomes 'a_lire' goes to the end of the books to read; one that becomes
 * 'voulu', to the top of the wanted list; the list it leaves is renumbered.
 * Effects: database. Throws if the book does not exist, if a date or the
 * plan is invalid or the end before the start, if the new end of a book read
 * is still to come, and
 * throws DuplicateBookError (saving nothing) if a new title or first
 * author makes it identical to another book of the library.
 */
export async function updateBook(id: string, changes: BookChanges): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const current = await db.books.get(id)
    if (!current) {
      throw new Error(`Book not found: ${id}`)
    }
    const now = new Date()
    const status = changes.status ?? current.status
    const dates = { ...NO_DATES, ...datesForStatus(current, status, dayOf(now)) }
    const plan = status === 'voulu' ? { plannedFor: undefined } : {}
    const replanned = 'plannedFor' in changes && status === 'a_lire' ? NO_DATES : {}
    const daysChanged = 'startDate' in changes || 'endDate' in changes
    const all = { ...dates, ...plan, ...replanned, ...changes }
    const readAgain =
      'endDate' in changes ||
      (all.startDate !== undefined && all.formerEndDate !== undefined && all.startDate > all.formerEndDate)
    const forgotten = daysChanged && status === current.status && readAgain ? { formerEndDate: undefined } : {}
    const dated = applyBookChanges(current, { ...all, ...forgotten }, now.toISOString())
    const updated =
      status === 'a_lire' && daysChanged && !('plannedFor' in changes)
        ? { ...dated, plannedFor: monthOfDates(dated) ?? dated.plannedFor }
        : dated
    checkDates(updated)
    if (changes.status !== undefined || 'endDate' in changes) {
      checkEnd(updated, dayOf(now))
    }
    if (updated.plannedFor !== undefined && !isPlan(updated.plannedFor)) {
      throw new Error(`Invalid plan: ${updated.plannedFor}`)
    }
    if (changes.title !== undefined || changes.authors !== undefined) {
      const others = (await db.books.toArray()).filter((b) => b.id !== id)
      const existing = findDuplicate(updated, others)
      if (existing) {
        throw new DuplicateBookError(existing)
      }
    }
    return saveInLists(current, updated)
  })
}

/**
 * Puts a book back as it was before its status changed, at the same place in
 * its list: the way to undo a tick or « Terminer ».
 * In: the book as it was then. Out: the updated book. Its other fields stay
 * as they are now. Effects: database, all in one transaction; positions stay
 * continuous. Throws if the book does not exist.
 */
export async function restoreStatus(before: Book): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const current = await db.books.get(before.id)
    if (!current) {
      throw new Error(`Book not found: ${before.id}`)
    }
    const { status, startDate, endDate, formerEndDate, plannedFor, bandRow } = before
    const changed = applyBookChanges(current, { status, startDate, endDate, plannedFor }, new Date().toISOString())
    const saved = await saveInLists(current, removeUndefined({ ...changed, formerEndDate }))
    const list = listOfBook(before)
    const position = before.queuePosition ?? before.wantedPosition
    if (list && position !== undefined) {
      const others = (await listBooksOf(list)).map((b) => b.id).filter((id) => id !== before.id)
      await writeOrder(list, others.toSpliced(position, 0, before.id))
    }
    await db.books.update(before.id, { bandRow })
    return (await db.books.get(before.id)) ?? saved
  })
}

/**
 * Puts a book to read in a slot of the reading plan, at a given place.
 * In: the book id, a month or UNDATED, and the book's new index in it
 * (0 = first; clamped to the end). Out: the updated book. Another slot
 * erases the planned days. Effects: database, all in one
 * transaction; positions stay continuous (0, 1, 2…). Throws if the book does
 * not exist or is not to read, or if the slot is neither of those.
 */
export async function placeInPlan(id: string, slot: PlanSlot, index: number): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const current = await db.books.get(id)
    if (!current) {
      throw new Error(`Book not found: ${id}`)
    }
    if (current.status !== 'a_lire' || !(slot === UNDATED || isMonth(slot))) {
      throw new Error(`Book cannot go to ${slot} from status ${current.status}: ${id}`)
    }
    const now = new Date()
    const thisMonth = dayOf(now).slice(0, 7)
    if (slotOfBook(current, thisMonth) !== slot) {
      const plannedFor = slot === UNDATED ? undefined : slot
      await db.books.put(applyBookChanges(current, { ...NO_DATES, plannedFor }, now.toISOString()))
    }
    const books = await listBooksOf('plan')
    const inSlot = books.filter((b) => slotOfBook(b, thisMonth) === slot).map((b) => b.id)
    await writeOrder('plan', insertInList(books.map((b) => b.id), inSlot, id, index))
    return (await db.books.get(id)) ?? current
  })
}

/**
 * Puts a book on a row of the horizontal timeline.
 * In: the book id; its row (0 = top); the ids of the books that chose the
 * same row on the same days: they lose their choice, and the timeline
 * places them again. Out: the updated book. Effects: database, all in one
 * transaction. Throws if the book does not exist.
 */
export async function placeOnBand(id: string, row: number, inTheWay: readonly string[]): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const current = await db.books.get(id)
    if (!current) {
      throw new Error(`Book not found: ${id}`)
    }
    for (const other of inTheWay) {
      await db.books.update(other, { bandRow: undefined })
    }
    const updated = { ...current, bandRow: row }
    await db.books.put(updated)
    return updated
  })
}

/**
 * Adds a tag to a book, or removes it from the book (the tag itself is
 * kept for other books).
 * In: the book id, the tag id, and true to add or false to remove.
 * Out: the updated book. Reading and writing happen in one transaction,
 * so quick clicks on several tags are all kept. Effects: database.
 * Throws if the book does not exist.
 */
export async function setBookTag(bookId: string, tagId: string, present: boolean): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const current = await db.books.get(bookId)
    if (!current) {
      throw new Error(`Book not found: ${bookId}`)
    }
    const others = current.tagIds.filter((t) => t !== tagId)
    const tagIds = present ? [...others, tagId] : others
    const updated = applyBookChanges(current, { tagIds }, new Date().toISOString())
    await db.books.put(updated)
    return updated
  })
}

/**
 * Changes a book's reading sheet.
 * In: the book id and a function that builds the new sheet from the saved
 * one (e.g. sheet => addBlock(sheet, paperId, id)). Reading and writing
 * happen in one transaction, so two quick edits never overwrite each other.
 * Out: the updated book. Effects: database. Throws if the book does not
 * exist.
 */
export async function editReadingSheet(
  id: string,
  edit: (sheet: ReadingSheet) => ReadingSheet,
): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const current = await db.books.get(id)
    if (!current) {
      throw new Error(`Book not found: ${id}`)
    }
    const updated = applyBookChanges(current, { sheet: edit(current.sheet) }, new Date().toISOString())
    await db.books.put(updated)
    return updated
  })
}

/**
 * Deletes a book (the confirmation is asked by the interface).
 * In: the book id. Out: a promise resolved when done; nothing happens if
 * the book does not exist. Effects: database; also deletes its pictures,
 * and renumbers the reading plan or the wanted list if the book was in it.
 * Its saga is kept, even without a book.
 */
export async function deleteBook(id: string): Promise<void> {
  await db.transaction('rw', db.books, db.images, async () => {
    const book = await db.books.get(id)
    if (!book) {
      return
    }
    await db.books.delete(id)
    await db.images.where('bookId').equals(id).delete()
    await compactList(listOfBook(book))
  })
}

/**
 * Saves the places chosen in the bookcase of the home page.
 * In: the books, each with its shelf (0 = top), its left edge, as a share of
 * the shelf, how it is put there (absent = standing) and its level in a pile
 * (absent = 0); out, the ids of the books that are not in the bookcase:
 * they stay out until they are put back, still read. Out: a promise resolved
 * when done. Effects: database, all or nothing. Throws if a place is not in
 * the bookcase or if a book is missing.
 */
export async function placeInBookcase(
  places: readonly (Required<Pick<Book, 'id' | 'shelf' | 'shelfPlace'>> & Pick<Book, 'shelfPose' | 'shelfLevel'>)[],
  out: readonly string[] = [],
): Promise<void> {
  await db.transaction('rw', db.books, async () => {
    for (const { id, shelf, shelfPlace, shelfPose, shelfLevel } of places) {
      if (!Number.isInteger(shelf) || shelf < 0 || !(shelfPlace >= 0 && shelfPlace <= 1)) {
        throw new Error(`Invalid place in the bookcase: ${shelf}, ${shelfPlace}`)
      }
      if (!(await db.books.get(id))) {
        throw new Error(`Book not found: ${id}`)
      }
      await db.books.update(id, { shelf, shelfPlace, shelfPose, shelfLevel })
    }
    for (const id of out) {
      if (!(await db.books.get(id))) {
        throw new Error(`Book not found: ${id}`)
      }
      await db.books.update(id, {
        shelfOut: true,
        shelf: undefined,
        shelfPlace: undefined,
        shelfPose: undefined,
        shelfLevel: undefined,
      })
    }
  })
}

/**
 * Lets a book back in the bookcase; the app places it.
 * In: the id of the book. Out: a promise resolved when done. Effects:
 * database. Throws if the book is missing.
 */
export async function putBackInBookcase(id: string): Promise<void> {
  await db.transaction('rw', db.books, async () => {
    if (!(await db.books.get(id))) {
      throw new Error(`Book not found: ${id}`)
    }
    await db.books.update(id, { shelfOut: undefined })
  })
}

/**
 * Refuses impossible reading dates.
 * In: a book. Out: nothing. Effects: none. Throws if a date is not a real
 * day, or if the end comes before the start.
 */
function checkDates(book: Book): void {
  for (const day of [book.startDate, book.endDate]) {
    if (day !== undefined && !isDay(day)) {
      throw new Error(`Invalid reading date: ${day}`)
    }
  }
  if (!areDatesInOrder(book)) {
    throw new Error(`Reading ends before it starts: ${book.id}`)
  }
}

/**
 * Refuses the end of a reading that is still to come.
 * In: a book and the current day. Out: nothing. Effects: none. Throws if the
 * book is read and ends after today.
 */
function checkEnd({ status, endDate }: Book, today: string): void {
  if (!isEndPossible(status, endDate, today)) {
    throw new Error(`Reading ends after today: ${endDate}`)
  }
}

/**
 * Saves a changed book and keeps the reading plan and the wanted list in
 * order.
 * In: the book before and after the change. Out: the book as saved. If it
 * changed list, the one it leaves is renumbered and it enters the new one
 * (see enterList). Effects: database. Must run inside a 'rw' transaction
 * on books.
 */
async function saveInLists(before: Book, after: Book): Promise<Book> {
  const saved = { ...after }
  if (before.status !== after.status && (after.status === 'voulu' || after.status === 'a_lire')) {
    delete saved.bandRow // no longer on the horizontal timeline
  }
  if (after.status !== 'lu' || before.endDate?.slice(0, 4) !== after.endDate?.slice(0, 4)) {
    delete saved.shelf // it leaves the bookcase of this year
    delete saved.shelfPlace
    delete saved.shelfPose
    delete saved.shelfLevel
    delete saved.shelfOut
  }
  if (listOfBook(before) === listOfBook(after)) {
    await db.books.put(saved)
    return saved
  }
  delete saved.queuePosition
  delete saved.wantedPosition
  await db.books.put(saved)
  await compactList(listOfBook(before))
  return enterList(saved)
}

/**
 * Reads the books of one list, in saved order.
 * In: the list. Out: its books. Effects: none (read only).
 */
async function listBooksOf(list: PlanList): Promise<Book[]> {
  return booksOfList(await db.books.toArray(), list)
}

/**
 * Saves the order of one list, as positions 0, 1, 2…
 * In: the list and its book ids in the new order. Out: a promise resolved
 * when done. Effects: database (only books whose position changes, all in
 * one write: one write per book made adding slow in a long list).
 * Must run inside a 'rw' transaction on books.
 */
async function writeOrder(list: PlanList, ids: readonly string[]): Promise<void> {
  const saved = new Map((await listBooksOf(list)).map((b) => [b.id, b]))
  const field = list === 'plan' ? 'queuePosition' : 'wantedPosition'
  const moved = positionUpdates(ids, (x) => saved.get(x)?.[field]).flatMap(({ id, position }) => {
    const book = saved.get(id)
    return book ? [{ ...book, [field]: position }] : []
  })
  await db.books.bulkPut(moved)
}

/**
 * Makes the positions of a list continuous again (0, 1, 2…), after a book
 * left it.
 * In: the list, or undefined. Out: a promise resolved when done.
 * Effects: database; nothing without a list.
 * Must run inside a 'rw' transaction on books.
 */
async function compactList(list: PlanList | undefined): Promise<void> {
  if (list) {
    await writeOrder(list, (await listBooksOf(list)).map((b) => b.id))
  }
}

/**
 * Places a book in the list it just joined: at the end of the reading plan,
 * at the top of the wanted list. The book must already be saved, without position.
 * In: the saved book. Out: the book as saved with its position.
 * Effects: database. Must run inside a 'rw' transaction on books.
 */
async function enterList(book: Book): Promise<Book> {
  const list = listOfBook(book)
  if (!list) {
    return book
  }
  const others = (await listBooksOf(list)).map((b) => b.id).filter((x) => x !== book.id)
  await writeOrder(list, list === 'plan' ? [...others, book.id] : [book.id, ...others])
  return (await db.books.get(book.id)) ?? book
}
