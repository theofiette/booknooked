// Copy of the whole library made just before its database is upgraded. It
// lives in a database of its own, so that nothing done to the library can
// reach it. The app never erases it.

import { Dexie, type EntityTable } from 'dexie'
import type { RawBackup } from '../services/backup'
import { db } from './database'

/** Name of the database that holds the copies. Never to be renamed: the copy would be lost from sight. */
export const COPY_DATABASE = 'booknooked-avant-v2'

/** Version of the library's database in the last V1 of the app. */
const LAST_V1_DATABASE = 3

/**
 * Backup format that holds each version of the database as it is. A new
 * version of the database needs a line here once another one follows it.
 */
const BACKUP_FORMATS: Readonly<Partial<Record<number, number>>> = { 1: 1, 2: 1, 3: 2 }

/** What is shown of a copy without reading all of it. */
export interface SafetyCopy {
  id: number // version of the database that was copied
  copiedAt: string // ISO 8601
}

/** The content of a copy, ready to be saved as a backup file. */
interface SafetyCopyContent {
  id: number // same as in SafetyCopy
  backup: RawBackup
}

/** The database of the copies: one copy per version of the library's database. */
export class SafetyCopyDatabase extends Dexie {
  copies!: EntityTable<SafetyCopy, 'id'>
  contents!: EntityTable<SafetyCopyContent, 'id'>

  /**
   * Declares the schema.
   * In: the database name. Out: a database object, not opened yet.
   * Effects: none; the database is created at the first use.
   */
  constructor(name = COPY_DATABASE) {
    super(name)
    this.version(1).stores({ copies: 'id', contents: 'id' })
  }
}

/** The app's single database of copies. */
const safetyCopies = new SafetyCopyDatabase()

/**
 * Copies the library if opening its database would upgrade it. To be called
 * before anything opens that database.
 * In: the library's database, not opened yet, the database of the copies
 * and the current date. Out: true if a copy was made, false if none was
 * needed (no library yet, or already up to date).
 * Effects: reads the library without upgrading it; writes the copy in one
 * transaction, over an earlier copy of the same version (left by an upgrade
 * that did not go through). Throws if the copy cannot be made: the library
 * is then untouched and must not be opened.
 */
export async function copyBeforeUpgrade(
  library: Dexie = db,
  copies: SafetyCopyDatabase = safetyCopies,
  now: Date = new Date(),
): Promise<boolean> {
  // Without any declared version, Dexie opens the database as it is.
  const source = new Dexie(library.name)
  try {
    await source.open()
  } catch (error) {
    if (error instanceof Dexie.NoSuchDatabaseError) {
      return false
    }
    throw error
  }
  try {
    const id = source.verno
    if (id >= library.verno) {
      return false
    }
    const backup = await readRawBackup(source, now)
    await copies.transaction('rw', copies.copies, copies.contents, async () => {
      await copies.contents.put({ id, backup })
      await copies.copies.put({ id, copiedAt: now.toISOString() })
    })
    return true
  } finally {
    source.close()
  }
}

/**
 * Finds the copy made before the v2.
 * In: the database of the copies. Out: the copy, without its content, or
 * null when there is none. Effects: none (read only).
 */
export async function findV1Copy(copies: SafetyCopyDatabase = safetyCopies): Promise<SafetyCopy | null> {
  return (await copies.copies.where('id').belowOrEqual(LAST_V1_DATABASE).last()) ?? null
}

/**
 * Reads the content of a copy.
 * In: its id and the database of the copies. Out: the backup. Effects: none
 * (read only). Throws if there is no such copy.
 */
export async function readCopy(id: number, copies: SafetyCopyDatabase = safetyCopies): Promise<RawBackup> {
  const content = await copies.contents.get(id)
  if (!content) {
    throw new Error(`No safety copy of version ${id}`)
  }
  return content.backup
}

/**
 * Reads a whole library as it is, whatever its version.
 * In: its database, open, and the current date. Out: a backup in the format
 * of that version. Effects: none (read only). Throws if the version is
 * unknown.
 */
async function readRawBackup(source: Dexie, now: Date): Promise<RawBackup> {
  const schemaVersion = BACKUP_FORMATS[source.verno]
  if (schemaVersion === undefined) {
    throw new Error(`No backup format for version ${source.verno} of the database`)
  }
  return source.transaction('r', source.tables, async () => {
    // The oldest databases have no table of pictures.
    const read = async (name: string): Promise<unknown[]> =>
      source.tables.some((table) => table.name === name) ? source.table(name).toArray() : []
    return {
      app: 'booknooked' as const,
      schemaVersion,
      exportedAt: now.toISOString(),
      books: await read('books'),
      tagCategories: await read('tagCategories'),
      tags: await read('tags'),
      images: await read('images'),
    }
  })
}
