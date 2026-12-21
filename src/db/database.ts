import { Dexie, type EntityTable } from 'dexie'
import type { Book, Tag, TagCategory } from '../domain/types'
import { seedTags } from './seed'

/**
 * The local IndexedDB database "booknooked" (Dexie), with its three tables.
 * Only db/ talks to it: components and pages go through hooks and db/.
 */
export class BookNookedDatabase extends Dexie {
  books!: EntityTable<Book, 'id'>
  tagCategories!: EntityTable<TagCategory, 'id'>
  tags!: EntityTable<Tag, 'id'>

  /**
   * Declares the schema and the first-launch seeding.
   * In: the database name. Out: a database object, not opened yet.
   * Effects: on the very first open (database just created), writes the
   * starting tag categories and tags.
   */
  constructor(name = 'booknooked') {
    super(name)
    // Schema version 1. Indexes from the project file; `favorite` is not
    // indexed because IndexedDB cannot index booleans.
    this.version(1).stores({
      books: 'id, status, *tagIds, *authors, language, rating, createdAt, googleBooksId',
      tagCategories: 'id, order',
      tags: 'id, categoryId, name',
    })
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
