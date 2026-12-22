import type { Book, StoredImage, Tag, TagCategory } from '../domain/types'
import { db } from './database'

/** Everything the database holds: the content of a backup. */
export interface LibraryData {
  books: Book[]
  tagCategories: TagCategory[]
  tags: Tag[]
  images: StoredImage[]
}

/**
 * Reads the whole database.
 * In: nothing. Out: every book, category, tag and picture, read in one transaction
 * so that they always match each other. Effects: none (read only).
 */
export async function readLibrary(): Promise<LibraryData> {
  return db.transaction('r', db.books, db.tagCategories, db.tags, db.images, async () => ({
    books: await db.books.toArray(),
    tagCategories: await db.tagCategories.toArray(),
    tags: await db.tags.toArray(),
    images: await db.images.toArray(),
  }))
}

/**
 * Replaces the whole database (the file check and the confirmation are
 * done before, by the caller).
 * In: the new content. Out: a promise resolved when done.
 * Effects: database; empties the four tables, then fills them, in one
 * transaction: if anything fails, the previous content is kept.
 */
export async function replaceLibrary(data: LibraryData): Promise<void> {
  await db.transaction('rw', db.books, db.tagCategories, db.tags, db.images, async () => {
    await Promise.all([db.books.clear(), db.tagCategories.clear(), db.tags.clear(), db.images.clear()])
    await db.tagCategories.bulkAdd(data.tagCategories)
    await db.tags.bulkAdd(data.tags)
    await db.books.bulkAdd(data.books)
    await db.images.bulkAdd(data.images)
  })
}
