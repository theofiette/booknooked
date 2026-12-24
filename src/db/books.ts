import {
  applyBookChanges,
  createBook,
  type BookChanges,
  type NewBookInput,
} from '../domain/book'
import { findDuplicate } from '../domain/duplicates'
import { areDatesInOrder, datesForStatus, dayOf, isDay, moveDates } from '../domain/readingDates'
import { moveId, positionUpdates, zoneBooks, zoneOfBook, ZONE_STATUS, type TimelineZone } from '../domain/timeline'
import type { Book, ReadingSheet } from '../domain/types'
import { db } from './database'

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
 * goes to the end of the timeline, one added as 'voulu' to the top of the
 * wanted list, one added as 'en_cours' starts today; one added as 'lu'
 * has no date, since it may have been read long ago. Effects: database. Throws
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
 * datesForStatus), except those given in the changes. A book that becomes
 * 'a_lire', or loses its planned start, goes to the end of the list of
 * books to read; one that becomes 'voulu', to the top of the wanted list;
 * the list it leaves is renumbered. Effects: database. Throws if the book
 * does not exist or if a date is invalid or the end before the start, and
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
    const dates = datesForStatus(current, changes.status ?? current.status, dayOf(now))
    const updated = applyBookChanges(current, { ...dates, ...changes }, now.toISOString())
    checkDates(updated)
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
 * Puts a book at a given place of one of the two timeline lists: moves it
 * inside its list, or brings it from the other list, which changes its
 * status (« a_lire » for the timeline, « voulu » for the wanted list). A
 * book with planned dates loses them.
 * In: the book id, the target list ('queue' or 'wanted') and the book's
 * new index in it (0 = top; clamped to the end). Out: the updated book.
 * Positions of both lists stay continuous (0, 1, 2…), all in one
 * transaction. Effects: database. Throws if the book does not exist, or
 * if its status is neither « voulu » nor « a_lire ».
 */
export async function placeInTimeline(id: string, zone: TimelineZone, index: number): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const current = await db.books.get(id)
    if (!current) {
      throw new Error(`Book not found: ${id}`)
    }
    if (current.status !== 'voulu' && current.status !== 'a_lire') {
      throw new Error(`Book cannot join the timeline from status ${current.status}: ${id}`)
    }
    let updated = current
    if (zoneOfBook(current) !== zone) {
      const changes = { status: ZONE_STATUS[zone], startDate: undefined, endDate: undefined }
      updated = await saveInLists(current, applyBookChanges(current, changes, new Date().toISOString()))
    }
    const others = (await listBooksOf(zone)).map((b) => b.id)
    await writeOrder(zone, moveId(others, id, index))
    return (await db.books.get(id)) ?? updated
  })
}

/**
 * Puts a book on a row of the horizontal timeline.
 * In: the book id; its row (0 = top); the ids of the books that chose the
 * same row on the same days: they lose their choice, and the timeline
 * places them again; and the first day of the reading, only to plan it: a
 * wanted book then becomes « a_lire » and leaves its list, and a plan that
 * already had an end keeps its length. Out: the updated book. Effects:
 * database, all in one transaction. Throws if the book does not exist, if
 * the day is invalid, or if a day is given and its status is neither
 * « voulu » nor « a_lire ».
 */
export async function placeOnBand(
  id: string,
  row: number,
  inTheWay: readonly string[],
  startDate?: string,
): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const current = await db.books.get(id)
    if (!current) {
      throw new Error(`Book not found: ${id}`)
    }
    let planned = current
    if (startDate !== undefined) {
      if (current.status !== 'voulu' && current.status !== 'a_lire') {
        throw new Error(`Book cannot be planned from status ${current.status}: ${id}`)
      }
      const { endDate } = moveDates(current, startDate)
      planned = applyBookChanges(current, { status: 'a_lire', startDate, endDate }, new Date().toISOString())
      checkDates(planned)
    }
    for (const other of inTheWay) {
      await db.books.update(other, { bandRow: undefined })
    }
    return saveInLists(current, { ...planned, bandRow: row })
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
 * and renumbers the timeline or
 * the wanted list if the book was in it.
 */
export async function deleteBook(id: string): Promise<void> {
  await db.transaction('rw', db.books, db.images, async () => {
    const book = await db.books.get(id)
    if (!book) {
      return
    }
    await db.books.delete(id)
    await db.images.where('bookId').equals(id).delete()
    await compactList(zoneOfBook(book))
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
 * Saves a changed book and keeps the two lists of the timeline in order.
 * In: the book before and after the change. Out: the book as saved. If it
 * changed list, the one it leaves is renumbered and it enters the new one
 * (see enterList). Effects: database. Must run inside a 'rw' transaction
 * on books.
 */
async function saveInLists(before: Book, after: Book): Promise<Book> {
  if (zoneOfBook(before) === zoneOfBook(after)) {
    await db.books.put(after)
    return after
  }
  const saved = { ...after }
  if (zoneOfBook(after)) {
    delete saved.bandRow // no longer on the horizontal timeline
  }
  delete saved.queuePosition
  delete saved.wantedPosition
  await db.books.put(saved)
  await compactList(zoneOfBook(before))
  return enterList(saved)
}

/**
 * Reads the books of one timeline list, in display order.
 * In: the list. Out: its books. Effects: none (read only).
 */
async function listBooksOf(zone: TimelineZone): Promise<Book[]> {
  return zoneBooks(await db.books.where('status').equals(ZONE_STATUS[zone]).toArray(), zone)
}

/**
 * Saves the order of one timeline list, as positions 0, 1, 2…
 * In: the list and its book ids in the new order. Out: a promise resolved
 * when done. Effects: database (only books whose position changes, all in
 * one write: one write per book made adding slow in a long list).
 * Must run inside a 'rw' transaction on books.
 */
async function writeOrder(zone: TimelineZone, ids: readonly string[]): Promise<void> {
  const saved = new Map((await listBooksOf(zone)).map((b) => [b.id, b]))
  const field = zone === 'queue' ? 'queuePosition' : 'wantedPosition'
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
async function compactList(zone: TimelineZone | undefined): Promise<void> {
  if (zone) {
    await writeOrder(zone, (await listBooksOf(zone)).map((b) => b.id))
  }
}

/**
 * Places a book in the list it just joined: at the end for « a_lire »
 * without a date, at the top for « voulu ». The book must already be saved, without position.
 * In: the saved book. Out: the book as saved with its position.
 * Effects: database. Must run inside a 'rw' transaction on books.
 */
async function enterList(book: Book): Promise<Book> {
  const zone = zoneOfBook(book)
  if (!zone) {
    return book
  }
  const others = (await listBooksOf(zone)).map((b) => b.id).filter((x) => x !== book.id)
  const order = zone === 'queue' ? [...others, book.id] : [book.id, ...others]
  await writeOrder(zone, order)
  return (await db.books.get(book.id)) ?? book
}
