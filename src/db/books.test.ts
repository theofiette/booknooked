import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addBlock, setBlockText } from '../domain/readingSheet'
import { addBook, deleteBook, DuplicateBookError, editReadingSheet, getBook, listBooks, placeInTimeline, placeOnBand, setBookTag, updateBook } from './books'
import { dayOf } from '../domain/readingDates'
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

/** Reads the wanted list as [title, position] pairs, in order. */
async function wanted(): Promise<[string, number | undefined][]> {
  const books = await db.books.where('status').equals('voulu').toArray()
  return books
    .sort((a, b) => (a.wantedPosition ?? 0) - (b.wantedPosition ?? 0))
    .map((b) => [b.title, b.wantedPosition])
}

describe('addBook / getBook', () => {
  it('saves a book with an id and defaults, readable back', async () => {
    const added = await addBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'], language: 'en' })
    expect(added.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(added.status).toBe('a_lire')
    expect(added.queuePosition).toBe(0)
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
    const updated = await updateBook(book.id, { title: 'B', rating: 4.5 })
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
      papers: [{ id: 's1', title: 'Personnages', blocks: [{ id: 'first', text: 'Violet' }] }],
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
    const updated = await editReadingSheet(book.id, (sheet) => setBlockText(sheet, 'review', 'first', 'Génial'))
    expect(updated.sheet.papers[0]?.blocks[0]?.text).toBe('Génial')
    expect((await getBook(book.id))?.sheet).toEqual(updated.sheet)
    expect(updated.updatedAt >= book.updatedAt).toBe(true)
  })

  it('never loses an edit when two run at the same time', async () => {
    const book = await addBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'] })
    await Promise.all([
      editReadingSheet(book.id, (sheet) => addBlock(sheet, 'review', 'b1')),
      editReadingSheet(book.id, (sheet) => addBlock(sheet, 'review', 'b2')),
    ])
    expect((await getBook(book.id))?.sheet.papers[0]?.blocks.map((b) => b.id).sort()).toEqual(['b1', 'b2', 'first'])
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

describe('wanted list positions', () => {
  it('puts each new wanted book at the top', async () => {
    await addBook({ title: 'A', authors: [], status: 'voulu' })
    await addBook({ title: 'B', authors: [], status: 'voulu' })
    const c = await addBook({ title: 'C', authors: [], status: 'voulu' })
    expect(c.wantedPosition).toBe(0)
    expect(await wanted()).toEqual([
      ['C', 0],
      ['B', 1],
      ['A', 2],
    ])
  })

  it('renumbers the other books in one write, and changes only their position', async () => {
    const a = await addBook({ title: 'A', authors: ['X'], description: 'Un résumé', status: 'voulu' })
    const b = await addBook({ title: 'B', authors: [], status: 'voulu' })
    const before = await getBook(a.id)
    const bulkPut = vi.spyOn(db.books, 'bulkPut')
    const update = vi.spyOn(db.books, 'update')
    await addBook({ title: 'C', authors: [], status: 'voulu' })
    expect(bulkPut).toHaveBeenCalledTimes(1)
    expect(update).not.toHaveBeenCalled()
    vi.restoreAllMocks()
    expect(await getBook(a.id)).toEqual({ ...before, wantedPosition: 2 })
    expect((await getBook(b.id))?.wantedPosition).toBe(1)
  })

  it('puts a book set back to voulu at the top, and renumbers when it leaves', async () => {
    const a = await addBook({ title: 'A', authors: [], status: 'voulu' })
    await addBook({ title: 'B', authors: [], status: 'voulu' })
    const q = await addBook({ title: 'Q', authors: [], status: 'a_lire' })
    await updateBook(a.id, { status: 'lu' })
    expect(await wanted()).toEqual([['B', 0]])
    expect((await getBook(a.id))?.wantedPosition).toBeUndefined()
    await updateBook(q.id, { status: 'voulu' })
    expect(await wanted()).toEqual([
      ['Q', 0],
      ['B', 1],
    ])
    expect((await getBook(q.id))?.queuePosition).toBeUndefined()
  })

  it('renumbers the wanted list when a wanted book is deleted', async () => {
    await addBook({ title: 'A', authors: [], status: 'voulu' })
    const b = await addBook({ title: 'B', authors: [], status: 'voulu' })
    await addBook({ title: 'C', authors: [], status: 'voulu' })
    await deleteBook(b.id)
    expect(await wanted()).toEqual([
      ['C', 0],
      ['A', 1],
    ])
  })

  it('keeps the position when other fields change', async () => {
    const a = await addBook({ title: 'A', authors: [], status: 'voulu' })
    await addBook({ title: 'B', authors: [], status: 'voulu' })
    await updateBook(a.id, { title: 'A2' })
    expect(await wanted()).toEqual([
      ['B', 0],
      ['A2', 1],
    ])
  })
})

describe('placeInTimeline', () => {
  it('moves a book inside the timeline and keeps positions continuous', async () => {
    const a = await addBook({ title: 'A', authors: [], status: 'a_lire' })
    await addBook({ title: 'B', authors: [], status: 'a_lire' })
    await addBook({ title: 'C', authors: [], status: 'a_lire' })
    const moved = await placeInTimeline(a.id, 'queue', 2)
    expect(moved.queuePosition).toBe(2)
    expect(await queue()).toEqual([
      ['B', 0],
      ['C', 1],
      ['A', 2],
    ])
  })

  it('moves a book inside the wanted list', async () => {
    const a = await addBook({ title: 'A', authors: [], status: 'voulu' })
    await addBook({ title: 'B', authors: [], status: 'voulu' })
    await addBook({ title: 'C', authors: [], status: 'voulu' })
    await placeInTimeline(a.id, 'wanted', 0)
    expect(await wanted()).toEqual([
      ['A', 0],
      ['C', 1],
      ['B', 2],
    ])
  })

  it('brings a wanted book into the timeline at the index, as a_lire', async () => {
    await addBook({ title: 'A', authors: [], status: 'a_lire' })
    await addBook({ title: 'B', authors: [], status: 'a_lire' })
    await addBook({ title: 'V', authors: [], status: 'voulu' })
    const w = await addBook({ title: 'W', authors: [], status: 'voulu' })
    const placed = await placeInTimeline(w.id, 'queue', 1)
    expect(placed.status).toBe('a_lire')
    expect(placed.wantedPosition).toBeUndefined()
    expect(await getBook(w.id)).toEqual(placed)
    expect(await queue()).toEqual([
      ['A', 0],
      ['W', 1],
      ['B', 2],
    ])
    expect(await wanted()).toEqual([['V', 0]])
  })

  it('sends a timeline book back to the wanted list at the index, as voulu', async () => {
    await addBook({ title: 'A', authors: [], status: 'a_lire' })
    const b = await addBook({ title: 'B', authors: [], status: 'a_lire' })
    await addBook({ title: 'V', authors: [], status: 'voulu' })
    await addBook({ title: 'W', authors: [], status: 'voulu' })
    const placed = await placeInTimeline(b.id, 'wanted', 1)
    expect(placed.status).toBe('voulu')
    expect(placed.queuePosition).toBeUndefined()
    expect(await queue()).toEqual([['A', 0]])
    expect(await wanted()).toEqual([
      ['W', 0],
      ['B', 1],
      ['V', 2],
    ])
  })

  it('puts a book at the end when the index is too large', async () => {
    await addBook({ title: 'A', authors: [], status: 'a_lire' })
    const w = await addBook({ title: 'W', authors: [], status: 'voulu' })
    await placeInTimeline(w.id, 'queue', 99)
    expect(await queue()).toEqual([
      ['A', 0],
      ['W', 1],
    ])
  })

  it('refuses a book that is read, being read or abandoned', async () => {
    const read = await addBook({ title: 'R', authors: [], status: 'lu' })
    await expect(placeInTimeline(read.id, 'queue', 0)).rejects.toThrow()
    expect((await getBook(read.id))?.status).toBe('lu')
  })

  it('throws for an unknown book', async () => {
    await expect(placeInTimeline('nope', 'wanted', 0)).rejects.toThrow()
  })

  it('renumbers the timeline when a book starts', async () => {
    await addBook({ title: 'A', authors: [], status: 'a_lire' })
    const b = await addBook({ title: 'B', authors: [], status: 'a_lire' })
    await addBook({ title: 'C', authors: [], status: 'a_lire' })
    await updateBook(b.id, { status: 'en_cours' })
    expect(await queue()).toEqual([
      ['A', 0],
      ['C', 1],
    ])
  })
})

describe('reading dates', () => {
  const today = () => dayOf(new Date())

  it('dates a book when it starts and when it is finished', async () => {
    const { id } = await addBook({ title: 'A', authors: [], status: 'a_lire' })
    expect((await updateBook(id, { status: 'en_cours' })).startDate).toBe(today())
    expect(await updateBook(id, { status: 'lu' })).toMatchObject({ startDate: today(), endDate: today() })
  })

  it('starts a book added as en_cours, but leaves one added as lu without a date', async () => {
    expect((await addBook({ title: 'A', authors: [], status: 'en_cours' })).startDate).toBe(today())
    expect((await addBook({ title: 'B', authors: [], status: 'lu' })).endDate).toBeUndefined()
  })

  it('keeps the dates given with the new status', async () => {
    const { id } = await addBook({ title: 'A', authors: [] })
    expect((await updateBook(id, { status: 'lu', endDate: '2025-05-04' })).endDate).toBe('2025-05-04')
  })

  it('refuses an impossible day and an end before the start', async () => {
    const { id } = await addBook({ title: 'A', authors: [], status: 'lu' })
    await expect(updateBook(id, { endDate: '2026-02-30' })).rejects.toThrow('Invalid reading date')
    await updateBook(id, { startDate: '2026-02-10' })
    await expect(updateBook(id, { endDate: '2026-02-09' })).rejects.toThrow('ends before')
    expect((await getBook(id))?.endDate).toBeUndefined()
  })

  it('takes a planned book out of its list and puts it back without its dates', async () => {
    const a = await addBook({ title: 'A', authors: [], status: 'a_lire' })
    await addBook({ title: 'B', authors: [], status: 'a_lire' })
    expect(await placeOnBand(a.id, 0, [], '2027-01-05')).toMatchObject({ status: 'a_lire', startDate: '2027-01-05' })
    expect((await getBook(a.id))?.queuePosition).toBeUndefined()
    expect((await queue()).find(([title]) => title === 'B')).toEqual(['B', 0])
    const back = await placeInTimeline(a.id, 'queue', 0)
    expect(back.startDate).toBeUndefined()
    expect(await queue()).toEqual([['A', 0], ['B', 1]])
  })

  it('plans a wanted book, moves its plan and sends it back to the wanted list', async () => {
    const { id } = await addBook({ title: 'A', authors: [], status: 'voulu' })
    await placeOnBand(id, 0, [], '2027-01-05')
    await updateBook(id, { endDate: '2027-01-08' })
    expect(await placeOnBand(id, 0, [], '2027-02-01')).toMatchObject({ startDate: '2027-02-01', endDate: '2027-02-04' })
    const back = await placeInTimeline(id, 'wanted', 0)
    expect(back).toMatchObject({ status: 'voulu', wantedPosition: 0 })
    expect(back.endDate).toBeUndefined()
  })

  it('puts a book back in the list when its planned start is erased', async () => {
    const { id } = await addBook({ title: 'A', authors: [], status: 'a_lire' })
    await placeOnBand(id, 0, [], '2027-01-05')
    expect((await updateBook(id, { startDate: undefined })).queuePosition).toBe(0)
  })

  it('refuses to plan a book already started', async () => {
    const { id } = await addBook({ title: 'A', authors: [], status: 'en_cours' })
    await expect(placeOnBand(id, 0, [], '2027-01-05')).rejects.toThrow('cannot be planned')
  })
})

describe('placeOnBand', () => {
  it('keeps the chosen row of a started book, without touching its dates', async () => {
    const { id } = await addBook({ title: 'A', authors: [], status: 'en_cours' })
    const before = await getBook(id)
    const after = await placeOnBand(id, 2, [])
    expect(after).toEqual({ ...before, bandRow: 2 })
    expect(await getBook(id)).toEqual(after)
  })

  it('takes the choice away from the books in the way only', async () => {
    const [a, b, c] = await Promise.all(['A', 'B', 'C'].map((title) => addBook({ title, authors: [], status: 'lu' })))
    if (!a || !b || !c) {
      throw new Error('books not added')
    }
    await placeOnBand(b.id, 1, [])
    await placeOnBand(c.id, 1, [])
    await placeOnBand(a.id, 1, [b.id])
    expect((await getBook(a.id))?.bandRow).toBe(1)
    expect((await getBook(b.id))?.bandRow).toBeUndefined()
    expect((await getBook(c.id))?.bandRow).toBe(1)
  })

  it('forgets the row when the book leaves the timeline', async () => {
    const { id } = await addBook({ title: 'A', authors: [] })
    await placeOnBand(id, 3, [], '2027-01-05')
    expect((await placeInTimeline(id, 'queue', 0)).bandRow).toBeUndefined()
    await placeOnBand(id, 3, [], '2027-01-05')
    expect((await updateBook(id, { status: 'voulu' })).bandRow).toBeUndefined()
  })
})
