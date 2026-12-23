import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { buildBackup, parseBackup } from '../services/backup'
import { addBook, editReadingSheet, updateBook } from './books'
import { db, openDatabase } from './database'
import { addImage } from './images'
import { readLibrary, replaceLibrary } from './library'
import { addTag, listTags } from './tags'

beforeEach(async () => {
  await db.delete()
  await openDatabase()
})

/** Fills the library with books in several states and a free tag. */
async function fillLibrary() {
  const free = await addTag({ name: 'Coup de cœur', color: 'mint', shape: 'star' })
  const [first] = await listTags()
  const read = await addBook({ title: 'Lu', authors: ['A'], tagIds: [free.id, first!.id] })
  await updateBook(read.id, { status: 'lu', rating: 3.5 })
  await addImage(read.id, 'data:image/jpeg;base64,AAAA')
  await editReadingSheet(read.id, (sheet) => ({
    ...sheet,
    papers: [{ id: 'review', title: 'Avis', blocks: [{ id: 'first', text: 'Très bien' }] }],
  }))
  await addBook({ title: 'À lire', authors: [], status: 'a_lire' })
  await addBook({ title: 'Voulu', authors: ['B', 'C'], pageCount: 300 })
}

describe('readLibrary and replaceLibrary', () => {
  it('export, emptied database, import: the data is the same', async () => {
    await fillLibrary()
    const before = await readLibrary()
    expect(before.books).toHaveLength(3)
    expect(before.tags).toHaveLength(31)
    const file = JSON.stringify(buildBackup(before, new Date()))

    await Promise.all([db.books.clear(), db.tagCategories.clear(), db.tags.clear(), db.images.clear()])
    expect(await readLibrary()).toEqual({ books: [], tagCategories: [], tags: [], images: [] })

    await replaceLibrary(parseBackup(file))
    expect(await readLibrary()).toEqual(before)
  })

  it('removes what is not in the backup', async () => {
    await fillLibrary()
    const backup = await readLibrary()
    await addBook({ title: 'Ajouté après', authors: [] })
    await replaceLibrary(backup)
    expect((await readLibrary()).books.map((b) => b.title)).not.toContain('Ajouté après')
  })

  it('keeps the previous content when the import fails', async () => {
    await fillLibrary()
    const before = await readLibrary()
    const twice = [before.books[0]!, before.books[0]!]
    await expect(replaceLibrary({ ...before, books: twice })).rejects.toThrow()
    expect(await readLibrary()).toEqual(before)
  })
})
