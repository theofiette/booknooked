import { removeUndefined, type NewBookInput } from '../domain/book'
import { findSaga, isTotal, isVolume } from '../domain/sagas'
import type { Book, Saga } from '../domain/types'
import { addBook } from './books'
import { db } from './database'

/** Thrown by createSaga and updateSaga when another saga already has the name. */
export class DuplicateSagaError extends Error {
  /** In: the name. Out: the error. Effects: none. */
  constructor(name: string) {
    super(`Saga name already used: ${name}`)
    this.name = 'DuplicateSagaError'
  }
}

/** A book to put in a saga, with its number if any: one of the library, or a
 * new one, added to the library at the same time. */
export type SagaPick = { volume?: number } & (
  | { bookId: string; input?: undefined }
  | { input: NewBookInput; bookId?: undefined }
)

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
 * if any. Out: the updated book. Effects: database, in one transaction; the
 * saga it leaves is kept, even without a book. Throws if the book does not exist or if the
 * number is invalid.
 */
export async function setBookSaga(bookId: string, name: string, volume?: number): Promise<Book> {
  checkVolume(volume)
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
    return saveBook({ ...book, sagaId: saga?.id, volume: saga && volume })
  })
}

/**
 * Creates a saga, with its first books if any.
 * In: its name (not empty), its number of volumes (undefined = unknown) and
 * the books to put in it. Out: the saga. Effects: database, in one
 * transaction: nothing is saved if anything fails. A book already in another
 * saga leaves it. Throws DuplicateSagaError if a saga already has the name,
 * and throws like addToSaga.
 */
export async function createSaga(values: Pick<Saga, 'name' | 'total'>, picks: readonly SagaPick[]): Promise<Saga> {
  const saga = removeUndefined({ id: crypto.randomUUID(), name: values.name.trim(), total: values.total })
  checkValues(saga)
  return db.transaction('rw', db.books, db.sagas, async () => {
    if (findSaga(await db.sagas.toArray(), saga.name)) {
      throw new DuplicateSagaError(saga.name)
    }
    await db.sagas.add(saga)
    await addToSaga(saga.id, picks)
    return saga
  })
}

/**
 * Puts several books in a saga.
 * In: the id of the saga and the books. Out: a promise resolved when done.
 * Effects: database, in one transaction: new books are added to the library
 * (see addBook), and nothing is saved if anything fails. Throws if the saga
 * or a book does not exist, if a number is invalid, and throws
 * DuplicateBookError if a new book is already in the library.
 */
export async function addToSaga(id: string, picks: readonly SagaPick[]): Promise<void> {
  await db.transaction('rw', db.books, db.sagas, async () => {
    if (!(await db.sagas.get(id))) {
      throw new Error(`Saga not found: ${id}`)
    }
    for (const { bookId, input, volume } of picks) {
      checkVolume(volume)
      const book = input ? await addBook(input) : await getBookOrThrow(bookId)
      await saveBook({ ...book, sagaId: id, volume })
    }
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
  checkValues({ name, total: values.total })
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
 * Deletes a saga (the confirmation is asked by the interface).
 * In: its id. Out: a promise resolved when done. Effects: database, in one
 * transaction: its books stay in the library, without saga or number.
 */
export async function deleteSaga(id: string): Promise<void> {
  await db.transaction('rw', db.books, db.sagas, async () => {
    for (const book of await db.books.filter((b) => b.sagaId === id).toArray()) {
      await saveBook({ ...book, sagaId: undefined, volume: undefined })
    }
    await db.sagas.delete(id)
  })
}

/** Refuses an invalid number of a volume. In: the number, if any. Out: nothing.
 * Effects: none. Throws if it is invalid. */
function checkVolume(volume: number | undefined): void {
  if (volume !== undefined && !isVolume(volume)) {
    throw new Error(`Invalid volume number: ${volume}`)
  }
}

/** Refuses an empty name or an invalid number of volumes. In: the trimmed name and
 * the number, if any. Out: nothing. Effects: none. Throws if one is invalid. */
function checkValues({ name, total }: Pick<Saga, 'name' | 'total'>): void {
  if (name === '' || (total !== undefined && !isTotal(total))) {
    throw new Error(`Invalid saga: ${name}`)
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
