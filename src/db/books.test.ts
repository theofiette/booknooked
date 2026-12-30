import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addBlock, setBlockText } from '../domain/readingSheet'
import { addBook, deleteBook, DuplicateBookError, editReadingSheet, getBook, listBooks, placeInPlan, placeInBookcase, placeOnBand, putBackInBookcase, restoreStatus, setBookTag, updateBook } from './books'
import { dayOf } from '../domain/readingDates'
import { UNDATED } from '../domain/readingPlan'
import { db, openDatabase } from './database'

/** A month always to come. */
const LATER = '2099-01'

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

  it('keeps the last day of a book already read, and only of such a book', async () => {
    const read = await addBook({ title: 'A', authors: [], status: 'lu', endDate: '2026-03-15' })
    expect(await getBook(read.id)).toMatchObject({ status: 'lu', endDate: '2026-03-15' })
    expect(await addBook({ title: 'B', authors: [], endDate: '2026-03-15' })).not.toHaveProperty('endDate')
    await expect(addBook({ title: 'C', authors: [], status: 'lu', endDate: '2026-02-30' })).rejects.toThrow()
    expect(await listBooks()).toHaveLength(2)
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
    const left = await updateBook(a.id, { status: 'dnf' })
    expect(left.queuePosition).toBeUndefined()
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

describe('updateBook and libraries', () => {
  it('keeps the libraries noted when the status changes, and removes an emptied text', async () => {
    const { id } = await addBook({ title: 'A', authors: [], status: 'voulu' })
    await updateBook(id, { libraries: 'Marguerite Duras' })
    await updateBook(id, { status: 'a_lire' })
    await updateBook(id, { status: 'lu' })
    expect((await getBook(id))?.libraries).toBe('Marguerite Duras')
    expect(await updateBook(id, { libraries: undefined })).not.toHaveProperty('libraries')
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

describe('placeInPlan', () => {
  it('moves a book inside a list and keeps positions continuous', async () => {
    const a = await addBook({ title: 'A', authors: [] })
    await addBook({ title: 'B', authors: [] })
    await addBook({ title: 'C', authors: [] })
    expect((await placeInPlan(a.id, UNDATED, 2)).queuePosition).toBe(2)
    expect(await queue()).toEqual([
      ['B', 0],
      ['C', 1],
      ['A', 2],
    ])
  })

  it('puts a book at the end when the index is too large', async () => {
    const a = await addBook({ title: 'A', authors: [] })
    await addBook({ title: 'B', authors: [] })
    await placeInPlan(a.id, UNDATED, 99)
    expect(await queue()).toEqual([
      ['B', 0],
      ['A', 1],
    ])
  })

  it('refuses a book that is not to read, and an unknown book or slot', async () => {
    for (const status of ['voulu', 'en_cours', 'lu', 'dnf'] as const) {
      const { id } = await addBook({ title: status, authors: [], status })
      await expect(placeInPlan(id, LATER, 0)).rejects.toThrow('cannot go')
    }
    const { id } = await addBook({ title: 'A', authors: [] })
    await expect(placeInPlan(id, '2099', 0)).rejects.toThrow('cannot go')
    await expect(placeInPlan('nope', UNDATED, 0)).rejects.toThrow('not found')
  })

  it('takes a started book out of the plan', async () => {
    await addBook({ title: 'A', authors: [] })
    const b = await addBook({ title: 'B', authors: [] })
    await addBook({ title: 'C', authors: [] })
    expect((await updateBook(b.id, { status: 'en_cours' })).queuePosition).toBeUndefined()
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

  it('gives its end back to a book set back to « en_cours » by mistake', async () => {
    const { id } = await addBook({ title: 'A', authors: [], status: 'lu', endDate: '2026-03-10' })
    expect(await updateBook(id, { status: 'en_cours' })).toMatchObject({ startDate: today(), formerEndDate: '2026-03-10' })
    await updateBook(id, { rating: 4 })
    const read = await updateBook(id, { status: 'lu' })
    expect(read.endDate).toBe('2026-03-10')
    expect(read).not.toHaveProperty('startDate')
    expect(read).not.toHaveProperty('formerEndDate')
  })

  it('forgets this end when the days show another reading, or the book is no longer started', async () => {
    const { id } = await addBook({ title: 'A', authors: [], status: 'lu', endDate: '2020-03-10' })
    await updateBook(id, { status: 'en_cours' })
    await updateBook(id, { startDate: '2020-03-01' })
    expect(await getBook(id)).toHaveProperty('formerEndDate')
    await updateBook(id, { startDate: '2020-04-01' })
    expect((await updateBook(id, { status: 'lu' })).endDate).toBe(today())
    await updateBook(id, { status: 'en_cours' })
    expect(await updateBook(id, { status: 'a_lire' })).not.toHaveProperty('formerEndDate')
  })

  it('refuses the end of a book read when it is still to come', async () => {
    await expect(addBook({ title: 'A', authors: [], status: 'lu', endDate: '2099-01-01' })).rejects.toThrow('after today')
    const { id } = await addBook({ title: 'A', authors: [], status: 'lu', endDate: '2026-03-10' })
    await expect(updateBook(id, { endDate: '2099-01-01' })).rejects.toThrow('after today')
    expect((await getBook(id))?.endDate).toBe('2026-03-10')
    // One saved before this rule does not block the other changes.
    await db.books.update(id, { endDate: '2099-01-01' })
    expect((await updateBook(id, { rating: 4 })).rating).toBe(4)
  })

  it('puts a book back as it was, at its place in its list', async () => {
    const a = await addBook({ title: 'A', authors: [], status: 'a_lire' })
    await addBook({ title: 'B', authors: [], status: 'a_lire' })
    await updateBook(a.id, { status: 'lu' })
    await updateBook(a.id, { rating: 3 })
    const back = await restoreStatus(a)
    expect(back).toMatchObject({ status: 'a_lire', queuePosition: 0, rating: 3 })
    expect(back).not.toHaveProperty('endDate')
    expect(await queue()).toEqual([['A', 0], ['B', 1]])

    const c = await addBook({ title: 'C', authors: [], status: 'voulu' })
    await addBook({ title: 'D', authors: [], status: 'voulu' })
    const before = (await getBook(c.id))!
    await updateBook(c.id, { status: 'lu' })
    await restoreStatus(before)
    expect(await wanted()).toEqual([['D', 0], ['C', 1]])
    await expect(restoreStatus({ ...a, id: 'nope' })).rejects.toThrow('not found')
  })

  it('refuses an impossible day and an end before the start', async () => {
    const { id } = await addBook({ title: 'A', authors: [], status: 'lu' })
    await expect(updateBook(id, { endDate: '2026-02-30' })).rejects.toThrow('Invalid reading date')
    await updateBook(id, { startDate: '2026-02-10' })
    await expect(updateBook(id, { endDate: '2026-02-09' })).rejects.toThrow('ends before')
    expect((await getBook(id))?.endDate).toBeUndefined()
  })
})

describe('reading plan', () => {
  it('plans a book for a month and keeps one order over the whole plan', async () => {
    const a = await addBook({ title: 'A', authors: [] })
    const b = await addBook({ title: 'B', authors: [] })
    await addBook({ title: 'C', authors: [] })
    expect((await placeInPlan(b.id, LATER, 0)).plannedFor).toBe(LATER)
    await placeInPlan(a.id, LATER, 1)
    expect(await queue()).toEqual([
      ['C', 0],
      ['B', 1],
      ['A', 2],
    ])
    expect((await placeInPlan(b.id, UNDATED, 0)).plannedFor).toBeUndefined()
  })

  it('keeps the days planned by the V1 until the book is planned again', async () => {
    const { id } = await addBook({ title: 'A', authors: [] })
    await db.books.update(id, { startDate: `${LATER}-05`, endDate: `${LATER}-08` })
    expect(await updateBook(id, { title: 'A2' })).toMatchObject({ startDate: `${LATER}-05`, endDate: `${LATER}-08` })
    expect((await placeInPlan(id, LATER, 0)).startDate).toBe(`${LATER}-05`)
    const moved = await placeInPlan(id, '2099-02', 0)
    expect(moved.plannedFor).toBe('2099-02')
    expect(moved.startDate).toBeUndefined()
    expect(moved.endDate).toBeUndefined()
  })

  it('plans a book to the day, in the month of its start', async () => {
    const { id } = await addBook({ title: 'A', authors: [] })
    const days = { startDate: `${LATER}-28`, endDate: '2099-12-31' }
    expect(await updateBook(id, days)).toMatchObject({ ...days, plannedFor: LATER })
    expect((await updateBook(id, { startDate: undefined })).plannedFor).toBe('2099-12')
    const erased = await updateBook(id, { endDate: undefined })
    expect(erased).toMatchObject({ plannedFor: '2099-12' })
    expect(erased.endDate).toBeUndefined()
  })

  it('keeps the planned end of a book when it is started', async () => {
    const { id } = await addBook({ title: 'A', authors: [] })
    await updateBook(id, { startDate: `${LATER}-02`, endDate: `${LATER}-09` })
    const started = await updateBook(id, { status: 'en_cours' })
    expect(started).toMatchObject({ startDate: dayOf(new Date()), endDate: `${LATER}-09` })
  })

  it('replaces those days with the month chosen on the book page', async () => {
    const { id } = await addBook({ title: 'A', authors: [] })
    await db.books.update(id, { startDate: `${LATER}-05` })
    const planned = await updateBook(id, { plannedFor: LATER })
    expect(planned.plannedFor).toBe(LATER)
    expect(planned.startDate).toBeUndefined()
    expect((await updateBook(id, { plannedFor: undefined })).plannedFor).toBeUndefined()
    await expect(updateBook(id, { plannedFor: '2099-13' })).rejects.toThrow('Invalid plan')
  })

  it('forgets the dates of a book put back to read, and the plan of a book to buy', async () => {
    const { id } = await addBook({ title: 'A', authors: [] })
    await placeInPlan(id, LATER, 0)
    expect((await updateBook(id, { status: 'lu' })).endDate).toBe(dayOf(new Date()))
    const back = await updateBook(id, { status: 'a_lire' })
    expect(back).toMatchObject({ plannedFor: LATER, queuePosition: 0 })
    expect(back.endDate).toBeUndefined()
    expect((await updateBook(id, { status: 'voulu' })).plannedFor).toBeUndefined()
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
    const { id } = await addBook({ title: 'A', authors: [], status: 'en_cours' })
    await placeOnBand(id, 3, [])
    expect((await updateBook(id, { status: 'a_lire' })).bandRow).toBeUndefined()
  })
})

describe('placeInBookcase', () => {
  /** Adds a book finished in 2026. In: its title. Out: its id. Effects: database. */
  async function addRead(title: string): Promise<string> {
    const { id } = await addBook({ title, authors: [], status: 'lu' })
    await updateBook(id, { endDate: '2026-05-10' })
    return id
  }

  it('saves the place of each book, and nothing else', async () => {
    const id = await addRead('A')
    const before = await getBook(id)
    await placeInBookcase([{ id, shelf: 2, shelfPlace: 0.4 }])
    expect(await getBook(id)).toEqual({ ...before, shelf: 2, shelfPlace: 0.4 })
  })

  it('saves how a book is put, and forgets it when it stands again', async () => {
    const id = await addRead('A')
    const before = await getBook(id)
    await placeInBookcase([{ id, shelf: 0, shelfPlace: 0, shelfPose: 'lying', shelfLevel: 2 }])
    expect(await getBook(id)).toMatchObject({ shelfPose: 'lying', shelfLevel: 2 })
    await placeInBookcase([{ id, shelf: 0, shelfPlace: 0 }])
    expect(await getBook(id)).toEqual({ ...before, shelf: 0, shelfPlace: 0 })
  })

  it('saves nothing when a place or a book is wrong', async () => {
    const id = await addRead('A')
    const good = { id, shelf: 1, shelfPlace: 0 }
    await expect(placeInBookcase([good, { id, shelf: 0, shelfPlace: 1.5 }])).rejects.toThrow('Invalid place')
    await expect(placeInBookcase([good, { ...good, id: 'gone' }])).rejects.toThrow('Book not found')
    expect((await getBook(id))?.shelf).toBeUndefined()
  })

  it('takes books out, still read, and lets them back in', async () => {
    const [kept, gone] = [await addRead('A'), await addRead('B')]
    const before = await getBook(gone)
    await placeInBookcase([{ id: kept, shelf: 0, shelfPlace: 0 }, { id: gone, shelf: 0, shelfPlace: 0.5, shelfPose: 'lying' }])
    await placeInBookcase([{ id: kept, shelf: 0, shelfPlace: 0 }], [gone])
    expect(await getBook(gone)).toEqual({ ...before, shelfOut: true })
    expect(await getBook(kept)).toMatchObject({ shelf: 0, shelfPlace: 0 })
    await putBackInBookcase(gone)
    expect(await getBook(gone)).toEqual(before)
    await expect(placeInBookcase([{ id: kept, shelf: 1, shelfPlace: 0 }], ['missing'])).rejects.toThrow('Book not found')
    expect((await getBook(kept))?.shelf).toBe(0)
    await expect(putBackInBookcase('missing')).rejects.toThrow('Book not found')
  })

  it('forgets that a book was taken out when it changes year or is no longer read', async () => {
    const id = await addRead('A')
    await placeInBookcase([], [id])
    expect((await updateBook(id, { rating: 4 })).shelfOut).toBe(true)
    expect((await updateBook(id, { endDate: '2025-01-02' })).shelfOut).toBeUndefined()
  })

  it('forgets the place when the book changes year or is no longer read', async () => {
    const id = await addRead('A')
    await placeInBookcase([{ id, shelf: 1, shelfPlace: 0.2 }])
    expect((await updateBook(id, { endDate: '2026-06-01' })).shelf).toBe(1)
    const moved = await updateBook(id, { endDate: '2025-01-02' })
    expect([moved.shelf, moved.shelfPlace]).toEqual([undefined, undefined])
    await placeInBookcase([{ id, shelf: 1, shelfPlace: 0.2 }])
    expect((await updateBook(id, { status: 'dnf' })).shelf).toBeUndefined()
  })
})
