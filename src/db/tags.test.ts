import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBook, getBook } from './books'
import { db, openDatabase } from './database'
import {
  addTag,
  addTagCategory,
  deleteTag,
  deleteTagCategory,
  listTagCategories,
  listTags,
  updateTag,
  updateTagCategory,
} from './tags'

beforeEach(async () => {
  await db.delete()
  await openDatabase()
})

/** Finds a starting tag by name. */
async function tagNamed(name: string) {
  const tag = await db.tags.where('name').equals(name).first()
  if (!tag) throw new Error(`missing tag ${name}`)
  return tag
}

describe('categories', () => {
  it('lists categories by order', async () => {
    expect((await listTagCategories()).map((c) => c.name)).toEqual(['Genre', 'Trope'])
  })

  it('adds a new category after the existing ones', async () => {
    const ambiance = await addTagCategory({ name: 'Ambiance', color: 'mint', shape: 'square' })
    expect(ambiance.order).toBe(2)
    expect((await listTagCategories()).map((c) => c.name)).toEqual(['Genre', 'Trope', 'Ambiance'])
  })

  it('renames a category and changes its color and shape', async () => {
    const [genre] = await listTagCategories()
    const updated = await updateTagCategory(genre!.id, { name: 'Genres', color: 'sky', shape: 'triangle' })
    expect(updated).toMatchObject({ name: 'Genres', color: 'sky', shape: 'triangle', order: 0 })
    expect(await db.tagCategories.get(genre!.id)).toEqual(updated)
  })

  it('throws when updating an unknown category', async () => {
    await expect(updateTagCategory('nope', { name: 'X' })).rejects.toThrow('not found')
  })
})

describe('deleteTagCategory', () => {
  it('deleteTags: deletes the category, its tags, and removes them from books', async () => {
    const [genre] = await listTagCategories()
    const romance = await tagNamed('Romance')
    const slowBurn = await tagNamed('Slow burn')
    const book = await addBook({ title: 'A', authors: [], tagIds: [romance.id, slowBurn.id] })
    await deleteTagCategory(genre!.id, 'deleteTags')
    expect(await db.tagCategories.get(genre!.id)).toBeUndefined()
    expect(await db.tags.where('categoryId').equals(genre!.id).count()).toBe(0)
    expect(await db.tags.count()).toBe(18)
    expect((await getBook(book.id))?.tagIds).toEqual([slowBurn.id])
  })

  it('keepAsFreeTags: turns its tags into free tags with its color and shape', async () => {
    const [genre] = await listTagCategories()
    const romance = await tagNamed('Romance')
    const book = await addBook({ title: 'A', authors: [], tagIds: [romance.id] })
    await deleteTagCategory(genre!.id, 'keepAsFreeTags')
    expect(await db.tagCategories.get(genre!.id)).toBeUndefined()
    expect(await db.tags.count()).toBe(30)
    expect(await db.tags.get(romance.id)).toEqual({
      id: romance.id,
      name: 'Romance',
      color: genre!.color,
      shape: genre!.shape,
    })
    expect((await getBook(book.id))?.tagIds).toEqual([romance.id])
  })
})

describe('tags', () => {
  it('lists all tags by name', async () => {
    const tags = await listTags()
    expect(tags).toHaveLength(30)
    const names = tags.map((t) => t.name)
    expect(names).toEqual([...names].sort())
  })

  it('adds a tag to an existing category', async () => {
    const [, trope] = await listTagCategories()
    const tag = await addTag({ name: 'Mafia', categoryId: trope!.id })
    expect(await db.tags.get(tag.id)).toEqual({ id: tag.id, name: 'Mafia', categoryId: trope!.id })
  })

  it('refuses a tag in an unknown category', async () => {
    await expect(addTag({ name: 'X', categoryId: 'nope' })).rejects.toThrow('not found')
  })

  it('adds a free tag with its own color and shape', async () => {
    const tag = await addTag({ name: 'Coup de cœur', color: 'peach', shape: 'star' })
    expect(tag.categoryId).toBeUndefined()
    expect(await db.tags.get(tag.id)).toEqual({ id: tag.id, name: 'Coup de cœur', color: 'peach', shape: 'star' })
  })

  it('renames a tag', async () => {
    const fae = await tagNamed('Fae')
    expect((await updateTag(fae.id, { name: 'Faë' })).name).toBe('Faë')
  })

  it('changes the color and shape of a free tag', async () => {
    const tag = await addTag({ name: 'Découverte', color: 'peach', shape: 'star' })
    expect(await updateTag(tag.id, { color: 'mint', shape: 'circle' })).toMatchObject({ color: 'mint', shape: 'circle' })
  })

  it('refuses a color on a tag that belongs to a category', async () => {
    const fae = await tagNamed('Fae')
    await expect(updateTag(fae.id, { color: 'mint' })).rejects.toThrow("category's color")
  })

  it('throws when updating an unknown tag', async () => {
    await expect(updateTag('nope', { name: 'X' })).rejects.toThrow('not found')
  })

  it('deleteTag removes the tag from every book', async () => {
    const fae = await tagNamed('Fae')
    const romance = await tagNamed('Romance')
    const a = await addBook({ title: 'A', authors: [], tagIds: [fae.id, romance.id] })
    const b = await addBook({ title: 'B', authors: [], tagIds: [fae.id] })
    const c = await addBook({ title: 'C', authors: [], tagIds: [romance.id] })
    await deleteTag(fae.id)
    expect(await db.tags.get(fae.id)).toBeUndefined()
    expect((await getBook(a.id))?.tagIds).toEqual([romance.id])
    expect((await getBook(b.id))?.tagIds).toEqual([])
    expect((await getBook(c.id))?.tagIds).toEqual([romance.id])
  })
})
