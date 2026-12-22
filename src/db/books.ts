import {
  applyBookChanges,
  createBook,
  type BookChanges,
  type NewBookInput,
} from '../domain/book'
import { findDuplicate } from '../domain/duplicates'
import { moveId, positionUpdates, zoneBooks, ZONE_STATUS, type TimelineZone } from '../domain/timeline'
import type { Book, BookStatus, ReadingSheet } from '../domain/types'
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
 * In: the book's fields (status defaults to 'voulu').
 * Out: the saved book, with its new id and dates. A book added as 'a_lire'
 * goes to the end of the timeline, one added as 'voulu' to the top of the
 * wanted list. Effects: database. Throws
 * DuplicateBookError, and saves nothing, if the library already has the
 * same Google Books id, or the same title and first author.
 */
export async function addBook(input: NewBookInput): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const existing = findDuplicate(input, await db.books.toArray())
    if (existing) {
      throw new DuplicateBookError(existing)
    }
    const book = createBook(input, crypto.randomUUID(), new Date().toISOString())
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
 * Out: the updated book. If the status becomes 'a_lire', the book goes to
 * the end of the timeline; if it becomes 'voulu', to the top of the
 * wanted list; the list it leaves is renumbered. Effects: database. Throws if the book does not exist, and
 * throws DuplicateBookError (saving nothing) if a new title or first
 * author makes it identical to another book of the library.
 */
export async function updateBook(id: string, changes: BookChanges): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const current = await db.books.get(id)
    if (!current) {
      throw new Error(`Book not found: ${id}`)
    }
    const updated = applyBookChanges(current, changes, new Date().toISOString())
    if (changes.title !== undefined || changes.authors !== undefined) {
      const others = (await db.books.toArray()).filter((b) => b.id !== id)
      const existing = findDuplicate(updated, others)
      if (existing) {
        throw new DuplicateBookError(existing)
      }
    }
    if (updated.status === current.status) {
      await db.books.put(updated)
      return updated
    }
    delete updated.queuePosition
    delete updated.wantedPosition
    await db.books.put(updated)
    await compactList(current.status)
    return enterList(updated)
  })
}

/**
 * Puts a book at a given place of one of the two timeline lists: moves it
 * inside its list, or brings it from the other list, which changes its
 * status (« a_lire » for the timeline, « voulu » for the wanted list).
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
    const status = ZONE_STATUS[zone]
    let updated = current
    if (current.status !== status) {
      updated = applyBookChanges(current, { status }, new Date().toISOString())
      delete updated.queuePosition
      delete updated.wantedPosition
      await db.books.put(updated)
      await compactList(current.status)
    }
    const others = (await listBooksOf(zone)).map((b) => b.id)
    await writeOrder(zone, moveId(others, id, index))
    return (await db.books.get(id)) ?? updated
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
 * one (e.g. sheet => addQuote(sheet, text, id)). Reading and writing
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
 * the book does not exist. Effects: database; renumbers the timeline or
 * the wanted list if the book was in it.
 */
export async function deleteBook(id: string): Promise<void> {
  await db.transaction('rw', db.books, async () => {
    const book = await db.books.get(id)
    if (!book) {
      return
    }
    await db.books.delete(id)
    await compactList(book.status)
  })
}

/**
 * Gives the timeline list of a status.
 * In: a status. Out: 'queue' for « a_lire », 'wanted' for « voulu »,
 * undefined for the others. Effects: none.
 */
function zoneOfStatus(status: BookStatus): TimelineZone | undefined {
  if (status === 'a_lire') {
    return 'queue'
  }
  return status === 'voulu' ? 'wanted' : undefined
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
 * when done. Effects: database (only books whose position changes).
 * Must run inside a 'rw' transaction on books.
 */
async function writeOrder(zone: TimelineZone, ids: readonly string[]): Promise<void> {
  const saved = new Map((await listBooksOf(zone)).map((b) => [b.id, b]))
  const field = zone === 'queue' ? 'queuePosition' : 'wantedPosition'
  for (const { id, position } of positionUpdates(ids, (x) => saved.get(x)?.[field])) {
    await db.books.update(id, field === 'queuePosition' ? { queuePosition: position } : { wantedPosition: position })
  }
}

/**
 * Makes the positions of a status's list continuous again (0, 1, 2…),
 * after a book left it.
 * In: the status of the list. Out: a promise resolved when done.
 * Effects: database; nothing for a status without a list.
 * Must run inside a 'rw' transaction on books.
 */
async function compactList(status: BookStatus): Promise<void> {
  const zone = zoneOfStatus(status)
  if (zone) {
    await writeOrder(zone, (await listBooksOf(zone)).map((b) => b.id))
  }
}

/**
 * Places a book that just took its status in that status's list: at the
 * end of the timeline for « a_lire », at the top of the wanted list for
 * « voulu ». The book must already be saved, without position.
 * In: the saved book. Out: the book as saved with its position.
 * Effects: database. Must run inside a 'rw' transaction on books.
 */
async function enterList(book: Book): Promise<Book> {
  const zone = zoneOfStatus(book.status)
  if (!zone) {
    return book
  }
  const others = (await listBooksOf(zone)).map((b) => b.id).filter((x) => x !== book.id)
  const order = zone === 'queue' ? [...others, book.id] : [book.id, ...others]
  await writeOrder(zone, order)
  return (await db.books.get(book.id)) ?? book
}
