// Rating of a book: from 0.5 to 5 by half stars, or no rating at all.
// Pure functions, no React, no database.

/** Number of stars drawn. */
export const STAR_COUNT = 5

/** Smallest step between two ratings (a half star). */
export const RATING_STEP = 0.5

/** How much of one star is filled. */
export type StarFill = 'full' | 'half' | 'empty'

/** Which half of a star the user picked. */
export type StarHalf = 'left' | 'right'

/**
 * Tells whether a number is a valid rating.
 * In: any number. Out: true for 0.5, 1, 1.5 … 5. Effects: none.
 */
export function isValidRating(value: number): boolean {
  return (
    Number.isFinite(value) &&
    value >= RATING_STEP &&
    value <= STAR_COUNT &&
    Number.isInteger(value / RATING_STEP)
  )
}

/**
 * Gives the rating chosen by a click on half a star.
 * In: the star's index (0 for the first star) and the half clicked.
 * Out: the rating, e.g. index 2 + 'left' = 2.5, index 2 + 'right' = 3.
 * Effects: none. Throws on an index outside 0 … STAR_COUNT - 1.
 */
export function ratingForStar(index: number, half: StarHalf): number {
  if (!Number.isInteger(index) || index < 0 || index >= STAR_COUNT) {
    throw new Error(`Star index out of range: ${index}`)
  }
  return half === 'left' ? index + RATING_STEP : index + 1
}

/**
 * Tells how much of a star is filled for a rating.
 * In: the rating (undefined = not rated) and the star's index (0-based).
 * Out: 'full', 'half' or 'empty'. Effects: none.
 */
export function starFill(rating: number | undefined, index: number): StarFill {
  if (rating === undefined || rating <= index) {
    return 'empty'
  }
  return rating >= index + 1 ? 'full' : 'half'
}

/**
 * Lists every possible rating, lowest first.
 * In: nothing. Out: [0.5, 1, 1.5 … 5]. Effects: none.
 */
export function allRatings(): number[] {
  return Array.from({ length: STAR_COUNT / RATING_STEP }, (_, i) => (i + 1) * RATING_STEP)
}
