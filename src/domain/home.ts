// Logic of the home page (project file, screen 1): the user's library,
// one bookcase per year, holding the books finished that year.
// Pure functions: no dependency on React or on the database.

import type { Book } from './types'

/** Year of the first bookcase: the app did not exist before. */
export const FIRST_YEAR = 2026

/**
 * TEMPORARY, to remove before the release of the v2 (with `lastShelfYear`):
 * the home page can already show the room of this year.
 */
export const PREVIEW_YEAR = 2027

/**
 * Gives the last year that has a bookcase.
 * In: the current year. Out: the current year, or PREVIEW_YEAR before it.
 * Effects: none.
 */
export function lastShelfYear(currentYear: number): number {
  return Math.max(currentYear, PREVIEW_YEAR)
}

/** The books finished during one year. */
export interface YearShelf {
  year: number
  books: Book[] // in reading order: first finished, first on the shelf
}

/**
 * Sorts the books read by year.
 * In: every book, and the current year. Out: one entry per year from
 * FIRST_YEAR to the current one, oldest first, even without any book. A book
 * finished before or after those years is in no bookcase. Only the books read (« lu ») with an end date count: an
 * abandoned book or one without a date is in no bookcase. Effects: none.
 */
export function yearShelves(books: readonly Book[], currentYear: number): YearShelf[] {
  const byYear = new Map<number, Book[]>()
  for (let year = FIRST_YEAR; year <= currentYear; year += 1) {
    byYear.set(year, [])
  }
  for (const book of books) {
    if (book.status === 'lu' && book.endDate !== undefined) {
      byYear.get(Number(book.endDate.slice(0, 4)))?.push(book)
    }
  }
  return [...byYear].map(([year, read]) => ({ year, books: read.sort(compareEnd) }))
}

/**
 * Reads the year of the home page from its address.
 * In: the text of the address, or null when there is none. Out: the year,
 * or undefined when the text is not a year of four digits. Effects: none.
 */
export function parseYear(text: string | null): number | undefined {
  return text !== null && /^\d{4}$/.test(text) ? Number(text) : undefined
}

/**
 * Orders two read books: by end date, then by title.
 * In: two books. Out: a negative, zero or positive number. Effects: none.
 */
function compareEnd(a: Book, b: Book): number {
  return (a.endDate ?? '').localeCompare(b.endDate ?? '') || a.title.localeCompare(b.title, 'fr')
}

/**
 * Gives the thickness of a book's spine from its number of pages.
 * In: the number of pages (may be unknown), the thinnest and thickest
 * spines allowed. Out: a thickness between the two; 600 pages or more give
 * the thickest, an unknown number gives the middle. Effects: none.
 */
export function spineWidth(pageCount: number | undefined, min: number, max: number): number {
  const share = pageCount === undefined ? 0.5 : Math.max(0, Math.min((pageCount - 100) / 500, 1))
  return Math.round(min + share * (max - min))
}

/** Text written on a spine. */
export interface SpineText {
  title: string
  author?: string // absent when there is no room for it
  small: boolean // true for a long title, smaller and on several lines
}

/**
 * Chooses what fits on a spine.
 * In: the title, the first author, the characters that fit on one line and
 * the longest title that fits on several. Out: the title, cut with « … »
 * if it is too long, and the author's last name only if both fit on one
 * line. Effects: none.
 */
export function spineText(title: string, author: string | undefined, lineChars: number, maxChars: number): SpineText {
  const lastName = author?.trim().split(/\s+/).at(-1)
  const fits = lastName !== undefined && lastName !== '' && title.length + 1 + lastName.length <= lineChars
  return {
    title: title.length > maxChars ? `${title.slice(0, maxChars - 1).trimEnd()}…` : title,
    ...(fits ? { author: lastName } : {}),
    small: title.length > lineChars,
  }
}
