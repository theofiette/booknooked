// How a tag looks: a tag of a category uses its category's color and
// shape; a free tag has its own. Pure functions, no React, no database.

import { currentColor } from './tagColors'
import type { Tag, TagCategory, TagShape } from './types'

/** The color key (in theme.tagPalette) and shape a tag is drawn with. */
export interface TagAppearance {
  color: string
  shape: TagShape
}

/** Used when data is incomplete (e.g. a category was removed meanwhile). */
export const FALLBACK_APPEARANCE: TagAppearance = { color: 'sky', shape: 'circle' }

/**
 * Finds the color and shape of a tag.
 * In: the tag and every category. Out: its category's color and shape, or
 * its own for a free tag; FALLBACK_APPEARANCE if something is missing.
 * Effects: none.
 */
export function tagAppearance(tag: Tag, categories: readonly TagCategory[]): TagAppearance {
  if (tag.categoryId !== undefined) {
    const category = categories.find((c) => c.id === tag.categoryId)
    return category ? { color: currentColor(category.color), shape: category.shape } : FALLBACK_APPEARANCE
  }
  return {
    color: currentColor(tag.color ?? FALLBACK_APPEARANCE.color),
    shape: tag.shape ?? FALLBACK_APPEARANCE.shape,
  }
}

/** A group of tags under a heading, for pickers and filters. */
export interface TagGroup {
  title: string
  tags: Tag[]
}

/**
 * Groups tags by category, for display.
 * In: the tags (already sorted as wanted) and the categories.
 * Out: one group per category that has tags, in category order, then a
 * « Tags libres » group for tags without a category. Empty groups are
 * left out. Effects: none.
 */
export function groupTags(tags: readonly Tag[], categories: readonly TagCategory[]): TagGroup[] {
  const sorted = [...categories].sort((a, b) => a.order - b.order)
  const known = new Set(sorted.map((c) => c.id))
  const groups: TagGroup[] = sorted.map((c) => ({
    title: c.name,
    tags: tags.filter((t) => t.categoryId === c.id),
  }))
  groups.push({
    title: 'Tags libres',
    tags: tags.filter((t) => t.categoryId === undefined || !known.has(t.categoryId)),
  })
  return groups.filter((g) => g.tags.length > 0)
}
