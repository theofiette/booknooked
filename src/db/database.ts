import { Dexie, type EntityTable, type Table } from 'dexie'
import { convertOldSheet, type OldReadingSheet } from '../domain/oldSheet'
import type { Book, Goal, ReadingSheet, Saga, StoredImage, Tag, TagCategory } from '../domain/types'
import { seedTags } from './seed'

/**
 * The local IndexedDB database "booknooked" (Dexie), with its six tables.
 * Only db/ talks to it: components and pages go through hooks and db/.
 */
export class BookNookedDatabase extends Dexie {
  books!: EntityTable<Book, 'id'>
  tagCategories!: EntityTable<TagCategory, 'id'>
  tags!: EntityTable<Tag, 'id'>
  images!: EntityTable<StoredImage, 'id'>
  sagas!: EntityTable<Saga, 'id'>
  goals!: Table<Goal, string> // EntityTable does not know types with several shapes

  /**
   * Declares the schema and the first-launch seeding.
   * In: the database name. Out: a database object, not opened yet.
   * Effects: upgrades an older database when it opens; on the very first open (database just created), writes the
   * starting tag categories and tags.
   */
  constructor(name = 'booknooked') {
    super(name)
    // Schema version 1. Indexes from the project file.
    this.version(1).stores({
      books: 'id, status, *tagIds, *authors, language, rating, createdAt, googleBooksId',
      tagCategories: 'id, order',
      tags: 'id, categoryId, name',
    })
    // Version 2: pictures of the reading sheets. Favorites no longer
    // exist, their hearts are erased.
    this.version(2).stores({ images: 'id, bookId' }).upgrade((tx) =>
      tx.table('books').toCollection().modify((book: { favorite?: unknown }) => {
        delete book.favorite
      }),
    )
    // Version 3: every paper of a reading sheet holds blocks of text. The
    // tables do not change, only what the books hold.
    this.version(3).upgrade((tx) =>
      tx.table('books').toCollection().modify((book: { sheet: OldReadingSheet | ReadingSheet }) => {
        if (!('papers' in book.sheet)) {
          book.sheet = convertOldSheet(book.sheet)
        }
      }),
    )
    // Version 4 (V2 of the app): sagas and goals. It only adds: the books of
    // the V1 stay as they are, their new fields being optional.
    this.version(4).stores({ sagas: 'id', goals: 'id, createdAt' })
    // "populate" runs once, inside the transaction that creates the database.
    this.on('populate', (tx) => seedTags(tx.table('tagCategories'), tx.table('tags')))
  }
}

/** The app's single database instance. */
export const db = new BookNookedDatabase()

/**
 * Opens the database, creating it and the starting tags on first launch.
 * In: nothing. Out: a promise resolved once the database is ready.
 * Effects: database (may create it).
 */
export async function openDatabase(): Promise<void> {
  await db.open()
}
