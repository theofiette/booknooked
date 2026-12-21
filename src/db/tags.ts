import { removeUndefined } from '../domain/book'
import type { Tag, TagCategory, TagShape } from '../domain/types'
import { db } from './database'

/** Fields given when a category is created. */
export interface NewTagCategoryInput {
  name: string
  color: string
  shape: TagShape
}

/** Fields that callers may change on a category. */
export type TagCategoryChanges = Partial<NewTagCategoryInput>

/**
 * Fields given when a tag is created: either a category, or (free tag)
 * its own color and shape.
 */
export type NewTagInput =
  | { name: string; categoryId: string }
  | { name: string; color: string; shape: TagShape }

/** Fields that callers may change on a tag. */
export type TagChanges = Partial<Pick<Tag, 'name' | 'color' | 'shape'>>

/** What to do with a category's tags when the category is deleted. */
export type CategoryDeletionMode = 'deleteTags' | 'keepAsFreeTags'

/**
 * Reads every tag category.
 * In: nothing. Out: categories sorted by their order. Effects: none.
 */
export async function listTagCategories(): Promise<TagCategory[]> {
  return db.tagCategories.orderBy('order').toArray()
}

/**
 * Reads every tag.
 * In: nothing. Out: all tags, sorted by name. Effects: none.
 */
export async function listTags(): Promise<Tag[]> {
  return db.tags.orderBy('name').toArray()
}

/**
 * Creates a category, placed after the existing ones.
 * In: its name, color key and shape. Out: the saved category.
 * Effects: database.
 */
export async function addTagCategory(input: NewTagCategoryInput): Promise<TagCategory> {
  return db.transaction('rw', db.tagCategories, async () => {
    const last = await db.tagCategories.orderBy('order').last()
    const category: TagCategory = {
      id: crypto.randomUUID(),
      name: input.name,
      color: input.color,
      shape: input.shape,
      order: last ? last.order + 1 : 0,
    }
    await db.tagCategories.add(category)
    return category
  })
}

/**
 * Renames a category or changes its color or shape.
 * In: the category id and the changes. Out: the updated category.
 * Effects: database. Throws if the category does not exist.
 */
export async function updateTagCategory(
  id: string,
  changes: TagCategoryChanges,
): Promise<TagCategory> {
  return db.transaction('rw', db.tagCategories, async () => {
    const current = await db.tagCategories.get(id)
    if (!current) {
      throw new Error(`Tag category not found: ${id}`)
    }
    const updated: TagCategory = { ...current, ...removeUndefined(changes) }
    await db.tagCategories.put(updated)
    return updated
  })
}

/**
 * Deletes a category (the confirmation and the choice are asked by the
 * interface).
 * In: the category id and what to do with its tags: delete them (they are
 * also removed from every book) or keep them as free tags, with the
 * category's color and shape. Out: a promise resolved when done.
 * Effects: database. Nothing happens if the category does not exist.
 */
export async function deleteTagCategory(
  id: string,
  mode: CategoryDeletionMode,
): Promise<void> {
  await db.transaction('rw', db.tagCategories, db.tags, db.books, async () => {
    const category = await db.tagCategories.get(id)
    if (!category) {
      return
    }
    const tags = await db.tags.where('categoryId').equals(id).toArray()
    for (const tag of tags) {
      if (mode === 'deleteTags') {
        await removeTagEverywhere(tag.id)
      } else {
        await db.tags.put({
          id: tag.id,
          name: tag.name,
          color: category.color,
          shape: category.shape,
        })
      }
    }
    await db.tagCategories.delete(id)
  })
}

/**
 * Creates a tag in a category, or a free tag.
 * In: its name and either a categoryId, or a color key and a shape.
 * Out: the saved tag, available for every book. Effects: database.
 * Throws if the category does not exist.
 */
export async function addTag(input: NewTagInput): Promise<Tag> {
  return db.transaction('rw', db.tagCategories, db.tags, async () => {
    let tag: Tag
    if ('categoryId' in input) {
      if (!(await db.tagCategories.get(input.categoryId))) {
        throw new Error(`Tag category not found: ${input.categoryId}`)
      }
      tag = { id: crypto.randomUUID(), name: input.name, categoryId: input.categoryId }
    } else {
      tag = {
        id: crypto.randomUUID(),
        name: input.name,
        color: input.color,
        shape: input.shape,
      }
    }
    await db.tags.add(tag)
    return tag
  })
}

/**
 * Renames a tag, or changes the color or shape of a free tag.
 * In: the tag id and the changes. Out: the updated tag. Effects: database.
 * Throws if the tag does not exist, or if a color or shape is given for a
 * tag that belongs to a category (it uses its category's).
 */
export async function updateTag(id: string, changes: TagChanges): Promise<Tag> {
  return db.transaction('rw', db.tags, async () => {
    const current = await db.tags.get(id)
    if (!current) {
      throw new Error(`Tag not found: ${id}`)
    }
    const cleaned = removeUndefined(changes)
    if (current.categoryId !== undefined && (cleaned.color !== undefined || cleaned.shape !== undefined)) {
      throw new Error(`Tag ${id} uses its category's color and shape`)
    }
    const updated: Tag = { ...current, ...cleaned }
    await db.tags.put(updated)
    return updated
  })
}

/**
 * Deletes a tag (the confirmation is asked by the interface).
 * In: the tag id. Out: a promise resolved when done.
 * Effects: database; the tag is also removed from every book.
 */
export async function deleteTag(id: string): Promise<void> {
  await db.transaction('rw', db.tags, db.books, async () => {
    await removeTagEverywhere(id)
  })
}

/**
 * Deletes a tag and removes it from every book that has it.
 * In: the tag id. Out: a promise resolved when done.
 * Effects: database. Must run inside a 'rw' transaction on tags and books.
 */
async function removeTagEverywhere(tagId: string): Promise<void> {
  const now = new Date().toISOString()
  await db.books
    .where('tagIds')
    .equals(tagId)
    .modify((book) => {
      book.tagIds = book.tagIds.filter((t) => t !== tagId)
      book.updatedAt = now
    })
  await db.tags.delete(tagId)
}
