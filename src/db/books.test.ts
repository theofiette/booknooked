import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addQuote } from '../domain/readingSheet'
import { addBook, deleteBook, DuplicateBookError, editReadingSheet, getBook, listBooks, placeInQueue, setBookTag, updateBook } from './books'
import { db, openDatabase } from './database'

beforeEach(async () => {
  await db.delete()
  await openDatabase()
})

/** Reads the timeline as [title, position] pairs, in order. */
async function queue(): Promise<[string, number | undefined][]> {
  const books = await db.books.where('status').equals('a_lire').toArray()
  return books
    .sort((a, b) => (a.queuePosition ?? 0) - (b.queuePosition ?? 0))
    .map((b) => [b.title, b.queuePosition])
}

describe('addBook / getBook', () => {
  it('saves a book with an id and defaults, readable back', async () => {
    const added = await addBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'], language: 'en' })
    expect(added.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(added.status).toBe('voulu')
    expect(added.queuePosition).toBeUndefined()
    expect(await getBook(added.id)).toEqual(added)
  })

  it('returns undefined for an unknown id', async () => {
    expect(await getBook('nope')).toBeUndefined()
  })

  it('puts a book added as a_lire at the end of the timeline', async () => {
    await addBook({ title: 'A', authors: [], status: 'a_lire' })
    await addBook({ title: 'B', authors: [], status: 'voulu' })
    await addBook({ title: 'C', authors: [], status: 'a_lire' })
    expect(await queue()).toEqual([
      ['A', 0],
      ['C', 1],
    ])
  })
})

describe('addBook duplicates', () => {
  it('refuses a book with the same Google Books id', async () => {
    const first = await addBook({ googleBooksId: 'g1', title: 'Fourth Wing', authors: ['Rebecca Yarros'] })
    const attempt = addBook({ googleBooksId: 'g1', title: 'Quatrième aile', authors: ['R. Yarros'] })
    await expect(attempt).rejects.toBeInstanceOf(DuplicateBookError)
    await expect(attempt).rejects.toMatchObject({ existing: first })
    expect(await listBooks()).toHaveLength(1)
  })

  it('refuses the same title and first author, ignoring case, accents and spaces', async () => {
    await addBook({ title: 'Les Fiancés de l’hiver', authors: ['Christelle Dabos'] })
    await expect(
      addBook({ title: 'LES FIANCES  DE L’HIVER', authors: ['christelle dabos'] }),
    ).rejects.toBeInstanceOf(DuplicateBookError)
    expect(await listBooks()).toHaveLength(1)
  })

  it('accepts the same title by another author', async () => {
    await addBook({ title: 'Persuasion', authors: ['Jane Austen'] })
    await addBook({ title: 'Persuasion', authors: ['Someone Else'] })
    expect(await listBooks()).toHaveLength(2)
  })
})

describe('listBooks', () => {
  it('lists every book, oldest first', async () => {
    const a = await addBook({ title: 'A', authors: [] })
    // Two books added in the same millisecond have no defined order.
    await new Promise((resolve) => setTimeout(resolve, 2))
    const b = await addBook({ title: 'B', authors: [] })
    expect((await listBooks()).map((x) => x.id)).toEqual([a.id, b.id])
  })
})

describe('updateBook', () => {
  it('changes fields, keeps createdAt and refreshes updatedAt', async () => {
    const book = await addBook({ title: 'A', authors: ['X'] })
    await new Promise((resolve) => setTimeout(resolve, 2))
    const updated = await updateBook(book.id, { title: 'B', favorite: true, rating: 4.5 })
    expect(updated.title).toBe('B')
    expect(updated.createdAt).toBe(book.createdAt)
    expect(updated.updatedAt > book.updatedAt).toBe(true)
    expect(await getBook(book.id)).toEqual(updated)
  })

  it('removes a rating set to undefined', async () => {
    const book = await addBook({ title: 'A', authors: [], rating: 3 })
    await updateBook(book.id, { rating: undefined })
    expect((await getBook(book.id))?.rating).toBeUndefined()
  })

  it('saves the reading sheet', async () => {
    const book = await addBook({ title: 'A', authors: [] })
    const sheet = {
      summary: 'Résumé',
      review: 'Adoré',
      quotes: [{ id: 'q1', text: 'Une citation' }],
      customSections: [{ id: 's1', title: 'Personnages', content: 'Violet' }],
    }
    await updateBook(book.id, { sheet })
    expect((await getBook(book.id))?.sheet).toEqual(sheet)
  })

  it('appends a book that becomes a_lire to the timeline', async () => {
    await addBook({ title: 'A', authors: [], status: 'a_lire' })
    const b = await addBook({ title: 'B', authors: [] })
    await updateBook(b.id, { status: 'a_lire' })
    expect(await queue()).toEqual([
      ['A', 0],
      ['B', 1],
    ])
  })

  it('renumbers the timeline when a book leaves it', async () => {
    const a = await addBook({ title: 'A', authors: [], status: 'a_lire' })
    await addBook({ title: 'B', authors: [], status: 'a_lire' })
    await addBook({ title: 'C', authors: [], status: 'a_lire' })
    const started = await updateBook(a.id, { status: 'en_cours' })
    expect(started.queuePosition).toBeUndefined()
    expect((await getBook(a.id))?.queuePosition).toBeUndefined()
    expect(await queue()).toEqual([
      ['B', 0],
      ['C', 1],
    ])
  })

  it('keeps the position of a book that stays a_lire', async () => {
    await addBook({ title: 'A', authors: [], status: 'a_lire' })
    const b = await addBook({ title: 'B', authors: [], status: 'a_lire' })
    await updateBook(b.id, { title: 'B2' })
    expect(await queue()).toEqual([
      ['A', 0],
      ['B2', 1],
    ])
  })

  it('throws for an unknown book', async () => {
    await expect(updateBook('nope', { title: 'X' })).rejects.toThrow('Book not found')
  })
})

describe('deleteBook', () => {
  it('deletes the book', async () => {
    const book = await addBook({ title: 'A', authors: [] })
    await deleteBook(book.id)
    expect(await getBook(book.id)).toBeUndefined()
  })

  it('renumbers the timeline when a queued book is deleted', async () => {
    await addBook({ title: 'A', authors: [], status: 'a_lire' })
    const b = await addBook({ title: 'B', authors: [], status: 'a_lire' })
    await addBook({ title: 'C', authors: [], status: 'a_lire' })
    await deleteBook(b.id)
    expect(await queue()).toEqual([
      ['A', 0],
      ['C', 1],
    ])
  })

  it('does nothing for an unknown id', async () => {
    await expect(deleteBook('nope')).resolves.toBeUndefined()
  })
})

describe('updateBook and duplicates', () => {
  it('refuses a new title that makes the book identical to another one', async () => {
    await addBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'] })
    const other = await addBook({ title: 'Iron Flame', authors: ['Rebecca Yarros'] })
    await expect(updateBook(other.id, { title: 'fourth  wing' })).rejects.toBeInstanceOf(DuplicateBookError)
    expect((await getBook(other.id))?.title).toBe('Iron Flame')
  })

  it('lets a book keep its own title and change other fields', async () => {
    const book = await addBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'] })
    const updated = await updateBook(book.id, { title: 'Fourth Wing', pageCount: 500 })
    expect(updated.pageCount).toBe(500)
  })
})

describe('editReadingSheet', () => {
  it('applies the edit to the saved sheet and refreshes updatedAt', async () => {
    const book = await addBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'] })
    const updated = await editReadingSheet(book.id, (sheet) => ({ ...sheet, review: 'Génial' }))
    expect(updated.sheet.review).toBe('Génial')
    expect((await getBook(book.id))?.sheet.review).toBe('Génial')
    expect(updated.updatedAt >= book.updatedAt).toBe(true)
  })

  it('never loses an edit when two run at the same time', async () => {
    const book = await addBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'] })
    await Promise.all([
      editReadingSheet(book.id, (sheet) => addQuote(sheet, 'Une', 'q1')),
      editReadingSheet(book.id, (sheet) => addQuote(sheet, 'Deux', 'q2')),
    ])
    expect((await getBook(book.id))?.sheet.quotes.map((q) => q.id).sort()).toEqual(['q1', 'q2'])
  })

  it('throws for an unknown book', async () => {
    await expect(editReadingSheet('nope', (sheet) => sheet)).rejects.toThrow()
  })
})

describe('setBookTag', () => {
  it('adds a tag once and removes it', async () => {
    const book = await addBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'], tagIds: ['a'] })
    expect((await setBookTag(book.id, 'b', true)).tagIds).toEqual(['a', 'b'])
    expect((await setBookTag(book.id, 'b', true)).tagIds).toEqual(['a', 'b'])
    expect((await setBookTag(book.id, 'a', false)).tagIds).toEqual(['b'])
  })

  it('keeps every tag when several are added at the same time', async () => {
    const book = await addBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'] })
    await Promise.all([setBookTag(book.id, 'a', true), setBookTag(book.id, 'b', true)])
    expect((await getBook(book.id))?.tagIds.sort()).toEqual(['a', 'b'])
  })
})

describe('placeInQueue', () => {
  it('moves a book inside the timeline and keeps positions continuous', async () => {
    const a = await addBook({ title: 'A', authors: [], status: 'a_lire' })
    await addBook({ title: 'B', authors: [], status: 'a_lire' })
    await addBook({ title: 'C', authors: [], status: 'a_lire' })
    const moved = await placeInQueue(a.id, 2)
    expect(moved.queuePosition).toBe(2)
    expect(await queue()).toEqual([
      ['B', 0],
      ['C', 1],
      ['A', 2],
    ])
  })

  it('brings a wanted book in at the index, as a_lire', async () => {
    await addBook({ title: 'A', authors: [], status: 'a_lire' })
    await addBook({ title: 'B', authors: [], status: 'a_lire' })
    const wanted = await addBook({ title: 'W', authors: [] })
    const placed = await placeInQueue(wanted.id, 1)
    expect(placed.status).toBe('a_lire')
    expect(placed.updatedAt >= wanted.updatedAt).toBe(true)
    expect(await getBook(wanted.id)).toEqual(placed)
    expect(await queue()).toEqual([
      ['A', 0],
      ['W', 1],
      ['B', 2],
    ])
  })

  it('puts a book at the end when the index is too large', async () => {
    await addBook({ title: 'A', authors: [], status: 'a_lire' })
    const wanted = await addBook({ title: 'W', authors: [] })
    await placeInQueue(wanted.id, 99)
    expect(await queue()).toEqual([
      ['A', 0],
      ['W', 1],
    ])
  })

  it('refuses a book that is read, being read or abandoned', async () => {
    const read = await addBook({ title: 'R', authors: [], status: 'lu' })
    await expect(placeInQueue(read.id, 0)).rejects.toThrow()
    expect((await getBook(read.id))?.status).toBe('lu')
  })

  it('throws for an unknown book', async () => {
    await expect(placeInQueue('nope', 0)).rejects.toThrow()
  })

  it('renumbers the timeline when a book goes back to voulu or starts', async () => {
    const a = await addBook({ title: 'A', authors: [], status: 'a_lire' })
    const b = await addBook({ title: 'B', authors: [], status: 'a_lire' })
    await addBook({ title: 'C', authors: [], status: 'a_lire' })
    await updateBook(a.id, { status: 'voulu' })
    await updateBook(b.id, { status: 'en_cours' })
    expect(await queue()).toEqual([['C', 0]])
    expect((await getBook(a.id))?.queuePosition).toBeUndefined()
  })
})
