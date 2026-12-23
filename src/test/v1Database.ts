// Test helpers: the database exactly as the V1 delivered on 2026-12-23
// declares it (commit 44d9522), and the V2 that must open it. Never change
// v1Database to make a test pass: it stands for the user's own database.

import { Dexie } from 'dexie'
import { BookNookedDatabase } from '../db/database'

/** The rows of the four tables of the V1, as they are stored. */
export type RawLibrary = Record<'books' | 'tagCategories' | 'tags' | 'images', unknown[]>

const TABLES = ['books', 'tagCategories', 'tags', 'images'] as const

/**
 * Declares the V1's database (version 3), without the starting tags.
 * In: the database name. Out: a database object, not opened yet. Effects: none.
 */
export function v1Database(name: string): Dexie {
  const database = new Dexie(name)
  database.version(1).stores({
    books: 'id, status, *tagIds, *authors, language, rating, createdAt, googleBooksId',
    tagCategories: 'id, order',
    tags: 'id, categoryId, name',
  })
  database.version(2).stores({ images: 'id, bookId' })
  database.version(3)
  return database
}

/**
 * The V2's database. Until the real version 4 exists (step 4 of the plan),
 * a trial one adds a table and an index; step 4 replaces this class by
 * BookNookedDatabase itself.
 */
export class V2Database extends BookNookedDatabase {
  /** In: the database name. Out: a database object, not opened yet. Effects: none. */
  constructor(name: string) {
    super(name)
    this.version(4).stores({
      books: 'id, status, *tagIds, *authors, language, rating, createdAt, googleBooksId, trialId',
      trials: 'id',
    })
  }
}

/**
 * Leaves a library in the browser as the V1 does, once closed.
 * In: the database name and the rows. Out: a promise resolved when done.
 * Effects: creates the database.
 */
export async function leaveV1(name: string, library: RawLibrary): Promise<void> {
  const database = v1Database(name)
  for (const table of TABLES) {
    await database.table(table).bulkAdd(library[table])
  }
  database.close()
}

/**
 * Reads the four tables of the V1.
 * In: a database. Out: their rows. Effects: none (read only).
 */
export async function read(database: Dexie): Promise<RawLibrary> {
  return {
    books: await database.table('books').toArray(),
    tagCategories: await database.table('tagCategories').toArray(),
    tags: await database.table('tags').toArray(),
    images: await database.table('images').toArray(),
  }
}

/**
 * Lists what a library lost or changed. Fields added to a row are fine.
 * In: the library before and after. Out: one line per difference, with the
 * table, the id and the field but never a content: the library may be a
 * real one. Empty when nothing was lost. Effects: none.
 */
export function losses(before: RawLibrary, after: RawLibrary): string[] {
  return TABLES.flatMap((name) => {
    const old = byId(before[name])
    const now = byId(after[name])
    return [
      ...[...now.keys()].filter((id) => !old.has(id)).map((id) => `${name} ${id}: added`),
      ...[...old].flatMap(([id, row]) => {
        const kept = now.get(id)
        return kept
          ? Object.keys(row)
              .filter((field) => canonical(row[field]) !== canonical(kept[field]))
              .map((field) => `${name} ${id}: ${field} changed`)
          : [`${name} ${id}: missing`]
      }),
    ]
  })
}

/** Indexes rows. In: the rows. Out: each one by id. Effects: none. */
function byId(rows: unknown[]): Map<string, Record<string, unknown>> {
  return new Map(rows.map((row) => [String((row as { id: unknown }).id), row as Record<string, unknown>]))
}

/** Writes a value the same way whatever the order of its fields. In: the value. Out: JSON. Effects: none. */
function canonical(value: unknown): string | undefined {
  return JSON.stringify(value, (_, v: unknown) =>
    typeof v === 'object' && v !== null && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  )
}
