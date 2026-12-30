// The safety net of the V2: a library of the V1 goes through it, and back,
// without losing anything.

import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { buildBackup, parseBackup } from '../services/backup'
import format1 from '../test/v1-backup-format-1.json'
import format2 from '../test/v1-backup-format-2.json'
import { leaveV1, losses, read, v1Database } from '../test/v1Database'
import { BookNookedDatabase } from './database'
import { readLibrary, replaceLibrary } from './library'

const NAME = 'migration-test'

afterEach(async () => {
  await v1Database(NAME).delete()
})

/** Opens the library with the V2. In: nothing. Out: the database, open. Effects: database (upgrade). */
async function openV2(): Promise<BookNookedDatabase> {
  const v2 = new BookNookedDatabase(NAME)
  await v2.open()
  return v2
}

describe('losses', () => {
  it('sees a missing row, an added one and a changed field, not an added field', () => {
    const [first, second, ...others] = format2.books
    const after = { ...format2, books: [{ ...first, rating: 1, extra: true }, ...others, { id: 'new' }] }
    expect(losses(format2, after).sort()).toEqual([
      'books book-1: rating changed',
      `books ${second!.id}: missing`,
      'books new: added',
    ])
  })
})

describe('from the V1 to the V2', () => {
  it('keeps every book, tag, sheet, picture, date and position', async () => {
    await leaveV1(NAME, format2)
    const v2 = await openV2()
    expect(v2.verno).toBe(4)
    expect(losses(format2, await read(v2))).toEqual([])
    v2.close()
  })

  it('does not add the starting tags again', async () => {
    await leaveV1(NAME, format2)
    const v2 = await openV2()
    expect(await v2.tags.count()).toBe(format2.tags.length)
    v2.close()
  })

  it('starts without any saga or goal, and leaves the books as they were', async () => {
    await leaveV1(NAME, format2)
    const v2 = await openV2()
    expect([await v2.sagas.count(), await v2.goals.count()]).toEqual([0, 0])
    expect(await v2.books.toArray()).toEqual([...format2.books].sort((a, b) => (a.id < b.id ? -1 : 1)))
    v2.close()
  })

  it('still finds the books by tag and by status', async () => {
    await leaveV1(NAME, format2)
    const v2 = await openV2()
    expect(await v2.books.where('tagIds').equals('tag-3').primaryKeys()).toEqual(['book-1', 'book-2'])
    expect(await v2.books.where('status').equals('a_lire').count()).toBe(3)
    v2.close()
  })
})

describe('back to the V1', () => {
  it('loses nothing, neither from the V1 nor from the V2', async () => {
    await leaveV1(NAME, format2)
    const v2 = await openV2()
    await v2.sagas.add({ id: 'saga-1', name: 'La Passe-miroir', total: 4 })
    await v2.books.update('book-1', { sagaId: 'saga-1', volume: 1 })
    v2.close()

    const v1 = v1Database(NAME)
    await v1.open()
    expect(losses(format2, await read(v1))).toEqual([])
    // The V1 writes whole books, read before: the fields it does not know stay.
    const book = (await v1.table('books').get('book-1')) as object
    await v1.table('books').put({ ...book, rating: 5 })
    v1.close()

    const again = await openV2()
    expect(await again.sagas.count()).toBe(1)
    expect(await again.table('books').get('book-1')).toMatchObject({ sagaId: 'saga-1', volume: 1, rating: 5 })
    again.close()
  })
})

describe('backups of the V1', () => {
  it('opens a file of format 2 without losing anything, then exports the same library', async () => {
    const backup = parseBackup(JSON.stringify(format2))
    expect(losses(format2, backup)).toEqual([])
    await replaceLibrary(backup)
    const exported = parseBackup(JSON.stringify(buildBackup(await readLibrary(), new Date())))
    expect(losses(format2, exported)).toEqual([])
  })

  it('opens a file of format 1 and turns its texts into papers', () => {
    const { books, ...others } = parseBackup(JSON.stringify(format1))
    expect(losses({ ...format1, books: [] }, { ...others, books: [] })).toEqual([])
    // Everything but the heart and the sheet is as in the file.
    const old = format1.books.map((book) => ({ ...book, sheet: undefined, favorite: undefined }))
    expect(losses({ ...format1, books: old }, { ...others, books: books.map((b) => ({ ...b, sheet: undefined })) })).toEqual([])
    expect(books[0]!.sheet).toEqual({
      summary: 'Résumé',
      papers: [
        { id: 'section-1', title: 'Lieux', blocks: [{ id: 'first', text: 'Le Pôle' }] },
        { id: 'quotes', title: 'Citations', blocks: [{ id: 'q1', text: 'Une citation' }] },
        { id: 'review', title: 'Avis', blocks: [{ id: 'first', text: 'Mon avis' }] },
      ],
      images: [{ id: 'image-1', caption: 'Plan' }],
      places: { review: { x: 0.1, y: 10, level: 1 } },
      looks: { 'section-1': { paper: 'ruled' } },
    })
    expect(books[1]!.sheet.papers.map((p) => p.id)).toEqual(['quotes'])
  })
})
