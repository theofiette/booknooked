// Automatic pastel colors and name checks for tags and categories.
// Pure functions, no React, no database: the palette keys come from the
// theme and are passed in by the caller.

import { normalizeForComparison } from './duplicates'
import type { Tag, TagCategory, TagShape } from './types'

/**
 * Colors of the neutral look (steps 2 to 9) that left the palette at step
 * 10, with the closest color that replaces each of them. Saved tags and old
 * backups may still hold these keys.
 */
const REPLACED_COLORS: Readonly<Record<string, string>> = {
  peach: 'butter',
  lavender: 'sky',
  lilac: 'pink',
  aqua: 'mint',
}

/**
 * Gives the palette key to use for a saved color.
 * In: the key stored in the database. Out: the same key, or its
 * replacement when it left the palette. Effects: none.
 */
export function currentColor(key: string): string {
  return Object.hasOwn(REPLACED_COLORS, key) ? (REPLACED_COLORS[key] ?? key) : key
}

/** Shape given to a new category or free tag (the user can change it). */
export const DEFAULT_NEW_TAG_SHAPE: TagShape = 'circle'

/**
 * Lists the color keys already taken: one per category, one per free tag.
 * In: every category and every tag. Out: the taken keys, with repeats
 * (a key used twice appears twice). Effects: none.
 */
export function takenColors(categories: readonly TagCategory[], tags: readonly Tag[]): string[] {
  const known = new Set(categories.map((c) => c.id))
  return [
    ...categories.map((c) => currentColor(c.color)),
    ...tags
      .filter((t) => t.categoryId === undefined || !known.has(t.categoryId))
      .flatMap((t) => (t.color === undefined ? [] : [currentColor(t.color)])),
  ]
}

/**
 * Picks the color of a new category or free tag.
 * In: the palette keys, in the theme's order, and the keys already taken.
 * Out: the first key not taken yet; when every key is taken, the first of
 * the least used ones. Effects: none. Throws on an empty palette.
 */
export function pickPastelColor(palette: readonly string[], taken: readonly string[]): string {
  const first = palette[0]
  if (first === undefined) {
    throw new Error('The pastel palette is empty')
  }
  const uses = new Map(palette.map((key) => [key, 0]))
  for (const key of taken) {
    const count = uses.get(key)
    if (count !== undefined) {
      uses.set(key, count + 1)
    }
  }
  let best = first
  for (const key of palette) {
    if ((uses.get(key) ?? 0) < (uses.get(best) ?? 0)) {
      best = key
    }
  }
  return best
}

/** Why a name cannot be used, or undefined when it can. */
export type NameProblem = 'empty' | 'taken' | undefined

/**
 * Checks the name of a new or renamed tag. A tag name must not be empty
 * and must be unique within its category (or among free tags), ignoring
 * case, accents and spaces.
 * In: the typed name, the tag's category id (undefined = free tag), every
 * tag, and the id of the tag being renamed (to ignore itself).
 * Out: 'empty', 'taken' or undefined. Effects: none.
 */
export function checkTagName(
  name: string,
  categoryId: string | undefined,
  tags: readonly Tag[],
  ownId?: string,
): NameProblem {
  const wanted = normalizeForComparison(name)
  if (wanted === '') {
    return 'empty'
  }
  const clash = tags.some(
    (t) => t.id !== ownId && t.categoryId === categoryId && normalizeForComparison(t.name) === wanted,
  )
  return clash ? 'taken' : undefined
}

/**
 * Checks the name of a new or renamed category: not empty, and unique
 * among categories, ignoring case, accents and spaces.
 * In: the typed name, every category, and the id of the category being
 * renamed. Out: 'empty', 'taken' or undefined. Effects: none.
 */
export function checkCategoryName(
  name: string,
  categories: readonly TagCategory[],
  ownId?: string,
): NameProblem {
  const wanted = normalizeForComparison(name)
  if (wanted === '') {
    return 'empty'
  }
  const clash = categories.some((c) => c.id !== ownId && normalizeForComparison(c.name) === wanted)
  return clash ? 'taken' : undefined
}
