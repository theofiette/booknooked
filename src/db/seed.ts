import type { Table } from 'dexie'
import { SEED_CATEGORIES } from '../domain/seedTags'
import type { Tag, TagCategory } from '../domain/types'

/**
 * Writes the starting categories (Genre, Trope) and their 30 tags.
 * In: the two tables to fill. Out: a promise resolved when written.
 * Effects: database (adds rows). Called once, when the database is created.
 */
export async function seedTags(
  categories: Table<TagCategory, string>,
  tags: Table<Tag, string>,
): Promise<void> {
  const newCategories: TagCategory[] = []
  const newTags: Tag[] = []
  SEED_CATEGORIES.forEach((seed, order) => {
    const categoryId = crypto.randomUUID()
    newCategories.push({
      id: categoryId,
      name: seed.name,
      color: seed.color,
      shape: seed.shape,
      order,
    })
    for (const name of seed.tags) {
      newTags.push({ id: crypto.randomUUID(), name, categoryId })
    }
  })
  await categories.bulkAdd(newCategories)
  await tags.bulkAdd(newTags)
}
