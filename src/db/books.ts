import {
  applyBookChanges,
  createBook,
  type BookChanges,
  type NewBookInput,
} from '../domain/book'
import { findDuplicate } from '../domain/duplicates'
import { renumberQueue } from '../domain/queue'
import type { Book } from '../domain/types'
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
 * goes to the end of the timeline. Effects: database. Throws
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
    if (book.status === 'a_lire') {
      book.queuePosition = await db.books.where('status').equals('a_lire').count()
    }
    await db.books.add(book)
    return book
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
 * the end of the timeline; if it leaves 'a_lire', the timeline is
 * renumbered. Effects: database. Throws if the book does not exist.
 */
export async function updateBook(id: string, changes: BookChanges): Promise<Book> {
  return db.transaction('rw', db.books, async () => {
    const current = await db.books.get(id)
    if (!current) {
      throw new Error(`Book not found: ${id}`)
    }
    const updated = applyBookChanges(current, changes, new Date().toISOString())
    const wasQueued = current.status === 'a_lire'
    const isQueued = updated.status === 'a_lire'
    if (isQueued && !wasQueued) {
      updated.queuePosition = await db.books.where('status').equals('a_lire').count()
    } else if (!isQueued) {
      delete updated.queuePosition
    }
    await db.books.put(updated)
    if (wasQueued && !isQueued) {
      await compactQueue()
    }
    return updated
  })
}

/**
 * Deletes a book (the confirmation is asked by the interface).
 * In: the book id. Out: a promise resolved when done; nothing happens if
 * the book does not exist. Effects: database; renumbers the timeline if
 * the book was in it.
 */
export async function deleteBook(id: string): Promise<void> {
  await db.transaction('rw', db.books, async () => {
    const book = await db.books.get(id)
    if (!book) {
      return
    }
    await db.books.delete(id)
    if (book.status === 'a_lire') {
      await compactQueue()
    }
  })
}

/**
 * Makes timeline positions continuous again (0, 1, 2…).
 * In: nothing. Out: a promise resolved when done.
 * Effects: database. Must run inside a 'rw' transaction on books.
 */
async function compactQueue(): Promise<void> {
  const queued = await db.books.where('status').equals('a_lire').toArray()
  for (const { id, queuePosition } of renumberQueue(queued)) {
    await db.books.update(id, { queuePosition })
  }
}
