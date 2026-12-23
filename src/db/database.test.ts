import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { BookNookedDatabase, db, openDatabase } from './database'

beforeEach(async () => {
  await db.delete()
  await openDatabase()
})

describe('first launch', () => {
  it('creates Genre and Trope, in that order', async () => {
    const categories = await db.tagCategories.orderBy('order').toArray()
    expect(categories.map((c) => [c.name, c.order, c.shape])).toEqual([
      ['Genre', 0, 'square'],
      ['Trope', 1, 'star'],
    ])
  })

  it('creates the 30 starting tags in their categories', async () => {
    const [genre, trope] = await db.tagCategories.orderBy('order').toArray()
    expect(await db.tags.count()).toBe(30)
    expect(await db.tags.where('categoryId').equals(genre!.id).count()).toBe(12)
    expect(await db.tags.where('categoryId').equals(trope!.id).count()).toBe(18)
    const romantasy = await db.tags.where('name').equals('Romantasy').first()
    expect(romantasy?.categoryId).toBe(genre!.id)
    const tsd = await db.tags.where('name').equals('Touch her and die').first()
    expect(tsd?.categoryId).toBe(trope!.id)
  })

  it('starts with no book', async () => {
    expect(await db.books.count()).toBe(0)
  })

  it('does not seed again on the next launch', async () => {
    const someTag = await db.tags.toCollection().first()
    await db.tags.delete(someTag!.id)
    db.close()
    const reopened = new BookNookedDatabase()
    await reopened.open()
    expect(await reopened.tags.count()).toBe(29)
    expect(await reopened.tagCategories.count()).toBe(2)
    reopened.close()
    await db.open()
  })
})

describe('upgrade from version 1', () => {
  it('erases the hearts, turns the texts into blocks and keeps the rest', async () => {
    const oldSheet = { summary: '', review: 'Beau', quotes: [{ id: 'q', text: 'Citation' }], customSections: [] }
    const old = new Dexie('upgrade-test')
    old.version(1).stores({ books: 'id, status', tagCategories: 'id, order', tags: 'id, categoryId, name' })
    await old.table('books').add({ id: 'b', title: 'A', status: 'lu', rating: 4, favorite: true, sheet: oldSheet })
    old.close()
    const upgraded = new BookNookedDatabase('upgrade-test')
    expect(await upgraded.books.toArray()).toEqual([
      {
        id: 'b',
        title: 'A',
        status: 'lu',
        rating: 4,
        sheet: {
          summary: '',
          papers: [
            { id: 'review', title: 'Avis', blocks: [{ id: 'first', text: 'Beau' }] },
            { id: 'quotes', title: 'Citations', blocks: [{ id: 'q', text: 'Citation' }] },
          ],
        },
      },
    ])
    await upgraded.delete()
  })
})
