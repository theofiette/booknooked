import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBook, deleteBook, DuplicateBookError, getBook, listBooks } from './books'
import { db, openDatabase } from './database'
import { addToSaga, createSaga, deleteSaga, DuplicateSagaError, listSagas, refuseSaga, setBookSaga, updateSaga } from './sagas'

beforeEach(async () => {
  await db.delete()
  await openDatabase()
})

/** Adds a book in a saga. In: its title, the saga and the volume. Out: the book. Effects: database. */
async function bookIn(title: string, saga: string, volume?: number) {
  return setBookSaga((await addBook({ title, authors: [] })).id, saga, volume)
}

describe('setBookSaga', () => {
  it('creates the saga, then reuses it whatever the case and accents', async () => {
    const a = await bookIn('A', ' Émeraude ', 1)
    const b = await bookIn('B', 'emeraude', 1.5)
    expect(await listSagas()).toEqual([{ id: a.sagaId, name: 'Émeraude' }])
    expect(await getBook(b.id)).toMatchObject({ sagaId: a.sagaId, volume: 1.5 })
  })

  it('takes a book out with its number, and keeps the saga left empty', async () => {
    const a = await bookIn('A', 'Dune', 1)
    const out = await setBookSaga(a.id, '', 2)
    expect('sagaId' in out || 'volume' in out).toBe(false)
    expect((await listSagas()).map((s) => s.name)).toEqual(['Dune'])
  })

  it('saves nothing for an invalid number or an unknown book', async () => {
    const a = await addBook({ title: 'A', authors: [] })
    await expect(setBookSaga(a.id, 'Dune', 1.25)).rejects.toThrow('Invalid volume')
    await expect(setBookSaga('nope', 'Dune')).rejects.toThrow('not found')
    expect(await listSagas()).toEqual([])
  })
})

describe('refuseSaga', () => {
  it('remembers the refusal', async () => {
    const a = await addBook({ title: 'Dune, tome 1', authors: [] })
    await refuseSaga(a.id)
    expect((await getBook(a.id))?.sagaRefused).toBe(true)
  })
})

describe('updateSaga', () => {
  it('changes the name and the total, then forgets the total', async () => {
    const id = (await bookIn('A', 'Dune')).sagaId!
    expect(await updateSaga(id, { name: ' Cycle de Dune ', total: 6 })).toEqual({ id, name: 'Cycle de Dune', total: 6 })
    await updateSaga(id, { name: 'dune', total: undefined })
    expect(await listSagas()).toEqual([{ id, name: 'dune' }])
  })

  it('refuses the name of another saga, and invalid values', async () => {
    const id = (await bookIn('A', 'Dune')).sagaId!
    await bookIn('B', 'Grisha')
    await expect(updateSaga(id, { name: 'GRISHA' })).rejects.toBeInstanceOf(DuplicateSagaError)
    await expect(updateSaga(id, { name: ' ' })).rejects.toThrow('Invalid')
    await expect(updateSaga(id, { name: 'Dune', total: 0 })).rejects.toThrow('Invalid')
    await expect(updateSaga('nope', { name: 'X' })).rejects.toThrow('not found')
    expect((await listSagas()).map((s) => s.name).sort()).toEqual(['Dune', 'Grisha'])
  })
})

describe('deleteBook', () => {
  it('keeps the saga of its last book', async () => {
    await deleteBook((await bookIn('A', 'Dune', 1)).id)
    expect(await listSagas()).toHaveLength(1)
  })
})

describe('createSaga', () => {
  it('creates a saga without any book', async () => {
    const saga = await createSaga({ name: ' Dune ', total: 6 }, [])
    expect(await listSagas()).toEqual([{ id: saga.id, name: 'Dune', total: 6 }])
  })

  it('takes books of the library, even from another saga, and adds new ones', async () => {
    const a = await bookIn('A', 'Autre', 4)
    const input = { title: 'B', authors: ['X'], status: 'lu' } as const
    const saga = await createSaga({ name: 'Dune' }, [{ bookId: a.id, volume: 1 }, { input: { ...input, authors: ['X'] } }])
    const books = await listBooks()
    expect(books).toHaveLength(2)
    expect(books.find((b) => b.title === 'A')).toMatchObject({ sagaId: saga.id, volume: 1 })
    expect(books.find((b) => b.title === 'B')).toMatchObject({ sagaId: saga.id, status: 'lu' })
    expect('volume' in books.find((b) => b.title === 'B')!).toBe(false)
  })

  it('puts a new book to read at the end of the reading plan', async () => {
    await addBook({ title: 'A', authors: [] })
    await createSaga({ name: 'Dune' }, [{ input: { title: 'B', authors: [] }, volume: 1 }])
    expect((await listBooks()).find((b) => b.title === 'B')).toMatchObject({ status: 'a_lire', queuePosition: 1 })
  })

  it('saves nothing when a name, a number or a book is wrong', async () => {
    const a = await bookIn('A', 'Autre')
    const fresh = { input: { title: 'New', authors: [] } }
    await expect(createSaga({ name: 'AUTRE' }, [fresh])).rejects.toBeInstanceOf(DuplicateSagaError)
    await expect(createSaga({ name: ' ' }, [fresh])).rejects.toThrow('Invalid')
    await expect(createSaga({ name: 'Dune' }, [fresh, { bookId: a.id, volume: 1.25 }])).rejects.toThrow('Invalid volume')
    await expect(createSaga({ name: 'Dune' }, [fresh, { bookId: 'nope' }])).rejects.toThrow('not found')
    await expect(createSaga({ name: 'Dune' }, [fresh, { input: { title: 'a', authors: [] } }])).rejects.toBeInstanceOf(
      DuplicateBookError,
    )
    expect((await listSagas()).map((s) => s.name)).toEqual(['Autre'])
    expect(await listBooks()).toHaveLength(1)
  })
})

describe('addToSaga', () => {
  it('adds a new book to the library and to the saga', async () => {
    const saga = await createSaga({ name: 'Dune' }, [])
    await addToSaga(saga.id, [{ input: { title: 'B', authors: [] }, volume: 2 }])
    expect(await listBooks()).toMatchObject([{ title: 'B', sagaId: saga.id, volume: 2 }])
    await expect(addToSaga('nope', [])).rejects.toThrow('not found')
  })
})

describe('deleteSaga', () => {
  it('keeps the books, without saga or number, and the other sagas', async () => {
    const a = await bookIn('A', 'Dune', 1)
    const b = await bookIn('B', 'Autre', 2)
    await deleteSaga(a.sagaId!)
    expect((await listSagas()).map((s) => s.name)).toEqual(['Autre'])
    const kept = (await getBook(a.id))!
    expect('sagaId' in kept || 'volume' in kept).toBe(false)
    expect(await getBook(b.id)).toMatchObject({ sagaId: b.sagaId, volume: 2 })
  })
})
