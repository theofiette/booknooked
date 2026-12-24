import { removeUndefined } from '../domain/book'
import { findSaga, isTotal, isVolume } from '../domain/sagas'
import type { Book, Saga } from '../domain/types'
import { db } from './database'

/** Thrown by updateSaga when another saga already has the name. */
export class DuplicateSagaError extends Error {
  /** In: the name. Out: the error. Effects: none. */
  constructor(name: string) {
    super(`Saga name already used: ${name}`)
    this.name = 'DuplicateSagaError'
  }
}

/**
 * Reads every saga.
 * In: nothing. Out: all sagas, in no particular order. Effects: none (read only).
 */
export async function listSagas(): Promise<Saga[]> {
  return db.sagas.toArray()
}

/**
 * Puts a book in a saga, or takes it out.
 * In: the book id, the name of the saga (created if no saga has it, whatever
 * the case, accents and spaces; empty = no saga) and the number of the volume,
 * if any. Out: the updated book. Effects: database, in one transaction; a saga left
 * without a book is deleted. Throws if the book does not exist or if the
 * number is invalid.
 */
export async function setBookSaga(bookId: string, name: string, volume?: number): Promise<Book> {
  if (volume !== undefined && !isVolume(volume)) {
    throw new Error(`Invalid volume number: ${volume}`)
  }
  const cleaned = name.trim()
  return db.transaction('rw', db.books, db.sagas, async () => {
    const book = await getBookOrThrow(bookId)
    let saga: Saga | undefined
    if (cleaned !== '') {
      saga = findSaga(await db.sagas.toArray(), cleaned)
      if (!saga) {
        saga = { id: crypto.randomUUID(), name: cleaned }
        await db.sagas.add(saga)
      }
    }
    const updated = await saveBook({ ...book, sagaId: saga?.id, volume: saga && volume })
    if (book.sagaId !== saga?.id) {
      await removeEmptySaga(book.sagaId)
    }
    return updated
  })
}

/**
 * Remembers that the saga guessed from a book's title is wrong.
 * In: the book id. Out: the updated book. Effects: database. Throws if the
 * book does not exist.
 */
export async function refuseSaga(bookId: string): Promise<Book> {
  return db.transaction('rw', db.books, async () => saveBook({ ...(await getBookOrThrow(bookId)), sagaRefused: true }))
}

/**
 * Renames a saga and changes its number of volumes.
 * In: its id, its name (not empty) and its number of volumes, undefined =
 * unknown. Out: the updated saga. Effects: database. Throws if the saga does not
 * exist or if a value is invalid, and throws DuplicateSagaError if another
 * saga already has the name.
 */
export async function updateSaga(id: string, values: Pick<Saga, 'name' | 'total'>): Promise<Saga> {
  const name = values.name.trim()
  if (name === '' || (values.total !== undefined && !isTotal(values.total))) {
    throw new Error(`Invalid saga: ${id}`)
  }
  return db.transaction('rw', db.sagas, async () => {
    const sagas = await db.sagas.toArray()
    const current = sagas.find((s) => s.id === id)
    if (!current) {
      throw new Error(`Saga not found: ${id}`)
    }
    if (findSaga(sagas.filter((s) => s.id !== id), name)) {
      throw new DuplicateSagaError(name)
    }
    const updated = removeUndefined({ ...current, name, total: values.total })
    await db.sagas.put(updated)
    return updated
  })
}

/**
 * Deletes a saga if no book is in it any more.
 * In: its id, or undefined. Out: a promise resolved when done. Effects:
 * database. Must run inside a 'rw' transaction on books and sagas.
 */
export async function removeEmptySaga(id: string | undefined): Promise<void> {
  if (id !== undefined && (await db.books.filter((b) => b.sagaId === id).count()) === 0) {
    await db.sagas.delete(id)
  }
}

/** Reads a book. In: its id. Out: the book. Effects: none. Throws if it does not exist. */
async function getBookOrThrow(id: string): Promise<Book> {
  const book = await db.books.get(id)
  if (!book) {
    throw new Error(`Book not found: ${id}`)
  }
  return book
}

/** Saves a changed book. In: the book. Out: the book as saved, with a new
 * updatedAt and without its undefined fields. Effects: database. */
async function saveBook(book: Book): Promise<Book> {
  const saved = removeUndefined({ ...book, updatedAt: new Date().toISOString() })
  await db.books.put(saved)
  return saved
}
