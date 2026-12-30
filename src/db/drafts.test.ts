import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DRAFT_PREFIX, keepDraft, type DraftStorage } from '../services/drafts'
import { addBook, getBook } from './books'
import { db, openDatabase } from './database'
import { restoreDrafts } from './drafts'
import { addImage } from './images'

beforeEach(async () => {
  await db.delete()
  await openDatabase()
})

/** Builds a storage kept in memory. In: its entries. */
function memoryStorage(entries: Map<string, string>): DraftStorage {
  return {
    getItem: (name) => entries.get(name) ?? null,
    setItem: (name, value) => void entries.set(name, value),
    removeItem: (name) => void entries.delete(name),
    key: (index) => [...entries.keys()][index] ?? null,
    get length() {
      return entries.size
    },
  }
}

/** Builds the entry of a draft. In: its ids and text. Out: name and content. */
function entry(bookId: string, paperId: string, blockId: string, text: string): [string, string] {
  return [`${DRAFT_PREFIX}${JSON.stringify([bookId, paperId, blockId])}`, JSON.stringify({ bookId, paperId, blockId, text })]
}

describe('restoreDrafts', () => {
  it('puts every draft back in its book, then erases it', async () => {
    const book = await addBook({ title: 'A', authors: [] })
    const texts = ['Adoré', 'Citation']
    const entries = new Map(
      book.sheet.papers.flatMap((p, i) => p.blocks.map((b) => entry(book.id, p.id, b.id, texts[i] ?? ''))),
    )
    expect(entries.size).toBe(2)
    await restoreDrafts(memoryStorage(entries))
    const saved = await getBook(book.id)
    expect(saved?.sheet.papers.map((p) => p.blocks[0]?.text)).toEqual(texts)
    expect(entries.size).toBe(0)
  })

  it('erases a draft whose book or text no longer exists', async () => {
    const book = await addBook({ title: 'A', authors: [] })
    const entries = new Map([entry('gone', 'review', 't', 'x'), entry(book.id, 'review', 'gone', 'x')])
    await restoreDrafts(memoryStorage(entries))
    expect(entries.size).toBe(0)
    expect((await getBook(book.id))?.sheet).toEqual(book.sheet)
  })

  it('puts back the libraries, and an emptied field too', async () => {
    const book = await addBook({ title: 'A', authors: [] })
    const storage = memoryStorage(new Map())
    keepDraft({ bookId: book.id, field: 'libraries', text: ' Italie ' }, storage)
    await restoreDrafts(storage)
    expect((await getBook(book.id))?.libraries).toBe('Italie')
    keepDraft({ bookId: book.id, field: 'libraries', text: '' }, storage)
    await restoreDrafts(storage)
    expect((await getBook(book.id))?.libraries).toBeUndefined()
    expect(storage.length).toBe(0)
  })

  it('puts back the caption of a picture', async () => {
    const book = await addBook({ title: 'A', authors: [] })
    const imageId = await addImage(book.id, 'data:image/webp;base64,x')
    const storage = memoryStorage(new Map())
    keepDraft({ bookId: book.id, captionOf: imageId, text: ' Carte ' }, storage)
    keepDraft({ bookId: book.id, captionOf: 'gone', text: 'x' }, storage)
    await restoreDrafts(storage)
    expect((await getBook(book.id))?.sheet.images?.map((i) => i.caption)).toEqual(['Carte'])
    expect(storage.length).toBe(0)
  })

  it('keeps a draft that could not be saved', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const book = await addBook({ title: 'A', authors: [] })
    const broken = vi.spyOn(db.books, 'put').mockRejectedValue(new Error('disk full'))
    const entries = new Map(book.sheet.papers.slice(0, 1).flatMap((p) => p.blocks.map((b) => entry(book.id, p.id, b.id, 'x'))))
    await restoreDrafts(memoryStorage(entries))
    expect(entries.size).toBe(1)
    broken.mockRestore()
    log.mockRestore()
  })
})
