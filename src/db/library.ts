import type { BackupFile } from '../domain/types'
import { db } from './database'

/** Everything the database holds: the content of a backup. */
export type LibraryData = Pick<BackupFile, 'books' | 'tagCategories' | 'tags' | 'images' | 'sagas' | 'goals'>

/**
 * Reads the whole database.
 * In: nothing. Out: every book, category, tag, picture, saga and goal, read in one transaction
 * so that they always match each other. Effects: none (read only).
 */
export async function readLibrary(): Promise<LibraryData> {
  return db.transaction('r', db.tables, async () => ({
    books: await db.books.toArray(),
    tagCategories: await db.tagCategories.toArray(),
    tags: await db.tags.toArray(),
    images: await db.images.toArray(),
    sagas: await db.sagas.toArray(),
    goals: await db.goals.toArray(),
  }))
}

/**
 * Replaces the whole database (the file check and the confirmation are
 * done before, by the caller).
 * In: the new content. Out: a promise resolved when done.
 * Effects: database; empties every table, then fills them, in one
 * transaction: if anything fails, the previous content is kept.
 */
export async function replaceLibrary(data: LibraryData): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
    await db.tagCategories.bulkAdd(data.tagCategories)
    await db.tags.bulkAdd(data.tags)
    await db.books.bulkAdd(data.books)
    await db.images.bulkAdd(data.images)
    await db.sagas.bulkAdd(data.sagas)
    await db.goals.bulkAdd(data.goals)
  })
}
