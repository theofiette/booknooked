// Fixed variety: gives each book or tag its own look among a few (tilt,
// color of a fake cover), always the same one. Pure, no React, no database.

/**
 * Picks a position in a list of looks from a text.
 * In: the text (e.g. a tag's name) and the number of looks (at least 1).
 * Out: a whole number from 0 to count - 1, always the same for the same
 * text. Effects: none.
 */
export function stableIndex(text: string, count: number): number {
  // Same idea as a small string hash in C: h = h * 31 + c, kept on 32 bits.
  let hash = 0
  for (let i = 0; i < text.length; i += 1) {
    hash = (Math.imul(hash, 31) + text.charCodeAt(i)) >>> 0
  }
  return hash % count
}

/**
 * Picks the look of a text among a list.
 * In: the text and the looks (not empty). Out: one of the looks, always
 * the same for the same text. Effects: none. Throws on an empty list.
 */
export function stablePick<T>(text: string, looks: readonly T[]): T {
  return pickAt(looks, looks.length === 0 ? 0 : stableIndex(text, looks.length))
}

/**
 * Reads a list in a loop: after the last item comes the first again.
 * In: the list (not empty) and a position from 0. Out: the item.
 * Effects: none. Throws on an empty list.
 */
export function pickAt<T>(looks: readonly T[], position: number): T {
  if (looks.length === 0) {
    throw new Error('No look to pick from')
  }
  return looks[position % looks.length] as T
}
