import { applyBookChanges } from '../domain/book'
import { addSheetImage, removeSheetImage } from '../domain/readingSheet'
import type { StoredImage } from '../domain/types'
import { db } from './database'

/**
 * Glues a new picture on a book's reading sheet. The picture itself goes
 * into its own table, so that reading the books stays fast.
 * In: the book id and the picture as a data address ('data:image/…').
 * Out: the new picture's id. Effects: database, in one transaction. Throws
 * if the book does not exist.
 */
export async function addImage(bookId: string, dataUrl: string): Promise<string> {
  return db.transaction('rw', db.books, db.images, async () => {
    const book = await db.books.get(bookId)
    if (!book) {
      throw new Error(`Book not found: ${bookId}`)
    }
    const id = crypto.randomUUID()
    await db.images.add({ id, bookId, dataUrl })
    await db.books.put(applyBookChanges(book, { sheet: addSheetImage(book.sheet, id) }, new Date().toISOString()))
    return id
  })
}

/**
 * Deletes a picture from a book's reading sheet (the confirmation is asked
 * by the interface).
 * In: the book id and the picture id. Out: a promise resolved when done.
 * Effects: database, in one transaction. Throws if the book does not exist.
 */
export async function deleteImage(bookId: string, id: string): Promise<void> {
  await db.transaction('rw', db.books, db.images, async () => {
    const book = await db.books.get(bookId)
    if (!book) {
      throw new Error(`Book not found: ${bookId}`)
    }
    await db.images.delete(id)
    await db.books.put(applyBookChanges(book, { sheet: removeSheetImage(book.sheet, id) }, new Date().toISOString()))
  })
}

/**
 * Reads one picture.
 * In: its id. Out: the picture, or undefined if it does not exist.
 * Effects: none (read only).
 */
export async function getImage(id: string): Promise<StoredImage | undefined> {
  return db.images.get(id)
}

/**
 * Reads the pictures of a book.
 * In: the book id. Out: its pictures, in no particular order. Effects:
 * none (read only).
 */
export async function listImages(bookId: string): Promise<StoredImage[]> {
  return db.images.where('bookId').equals(bookId).toArray()
}
