import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBook, deleteBook, getBook } from './books'
import { db, openDatabase } from './database'
import { DuplicateSagaError, listSagas, refuseSaga, setBookSaga, updateSaga } from './sagas'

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

  it('takes a book out with its number, and deletes the saga left empty', async () => {
    const a = await bookIn('A', 'Dune', 1)
    const out = await setBookSaga(a.id, '', 2)
    expect('sagaId' in out || 'volume' in out).toBe(false)
    expect(await listSagas()).toEqual([])
  })

  it('keeps the old saga while another book is in it', async () => {
    const a = await bookIn('A', 'Dune', 1)
    await bookIn('B', 'Dune', 2)
    await setBookSaga(a.id, 'Autre')
    expect((await listSagas()).map((s) => s.name).sort()).toEqual(['Autre', 'Dune'])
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
  it('deletes the saga with its last book only', async () => {
    const a = await bookIn('A', 'Dune', 1)
    const b = await bookIn('B', 'Dune', 2)
    await deleteBook(a.id)
    expect(await listSagas()).toHaveLength(1)
    await deleteBook(b.id)
    expect(await listSagas()).toEqual([])
  })
})
