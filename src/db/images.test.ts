import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBook, deleteBook, getBook } from './books'
import { db, openDatabase } from './database'
import { addImage, deleteImage, getImage, listImages } from './images'

const PICTURE = 'data:image/jpeg;base64,AAAA'

beforeEach(async () => {
  await db.delete()
  await openDatabase()
})

describe('pictures of a reading sheet', () => {
  it('adds a picture to the sheet and to its own table', async () => {
    const { id } = await addBook({ title: 'A', authors: [] })
    const imageId = await addImage(id, PICTURE)
    expect((await getBook(id))?.sheet.images).toEqual([{ id: imageId, caption: '' }])
    expect(await listImages(id)).toEqual([{ id: imageId, bookId: id, dataUrl: PICTURE }])
  })

  it('reads one picture', async () => {
    const { id } = await addBook({ title: 'A', authors: [] })
    const imageId = await addImage(id, PICTURE)
    expect(await getImage(imageId)).toEqual({ id: imageId, bookId: id, dataUrl: PICTURE })
    expect(await getImage('nope')).toBeUndefined()
  })

  it('saves nothing for an unknown book', async () => {
    await expect(addImage('nope', PICTURE)).rejects.toThrow('Book not found')
    expect(await db.images.count()).toBe(0)
  })

  it('deletes one picture and keeps the others', async () => {
    const { id } = await addBook({ title: 'A', authors: [] })
    const first = await addImage(id, PICTURE)
    const second = await addImage(id, PICTURE)
    await deleteImage(id, first)
    expect((await getBook(id))?.sheet.images?.map((i) => i.id)).toEqual([second])
    expect((await listImages(id)).map((i) => i.id)).toEqual([second])
  })

  it('deletes the pictures with their book only', async () => {
    const a = await addBook({ title: 'A', authors: [] })
    const b = await addBook({ title: 'B', authors: [] })
    await addImage(a.id, PICTURE)
    await addImage(b.id, PICTURE)
    await deleteBook(a.id)
    expect((await db.images.toArray()).map((i) => i.bookId)).toEqual([b.id])
  })
})
