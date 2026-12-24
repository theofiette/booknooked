// Statistics of a year or a month of reading, on the timeline page.
// Everything is computed from the books, nothing is saved: a book added or
// corrected later also changes the past years.
// Pure functions: no dependency on React or on the database.

import { finishedIn, monthOf, monthsOf } from './goals'
import { languageKey, languageName } from './languages'
import { monthName } from './readingPlan'
import { effectiveRating } from './status'
import type { Book, Tag } from './types'

/** How many tags are shown for a year, then for a month. */
const YEAR_TAGS = 5
const MONTH_TAGS = 3

/** How many of the best rated books and of the authors are shown. */
const TOP_BOOKS = 5
const TOP_AUTHORS = 5

/** An author counts among the most read from this number of books. */
const AUTHOR_MIN_BOOKS = 2

/** A month has a best rated book from this number of rated books. */
const BEST_MIN_RATED = 2

/** Above this number of months at the top, no month is the busiest. */
const BUSIEST_MAX_MONTHS = 2

/** Books that share a language, an author or a tag. */
export interface Share {
  key: string // language code, author or tag id; '' = the books without a language
  name: string
  count: number
}

/** What a year and a month both show. */
interface Totals {
  pages: number // of the books whose number of pages is known
  rating?: number // average, to one decimal; absent when no book is rated
  tags: Share[] // the most frequent ones
}

/** Statistics of one year. */
export interface YearStatistics extends Totals {
  books: number
  months: { month: string; books: Book[] }[] // the twelve months, 'YYYY-MM'
  busiest?: { months: string[]; books: number } // one month or two equal ones, and the books of each
  best: Book[] // the best rated books, at most five
  languages: Share[] // most frequent first, the books without a language last
  authors: Share[] // the most read, at most five
}

/** Statistics of one month. */
export interface MonthStatistics extends Totals {
  books: Book[] // first finished first
  best?: Book // the best rated, once two books are rated
}

/**
 * Computes the statistics of a year.
 * In: every book, every tag and the year. Out: see YearStatistics; only the
 * books read and finished that year count. Effects: none.
 */
export function yearStatistics(books: readonly Book[], tags: readonly Tag[], year: number): YearStatistics {
  const read = finishedIn(books, year)
  const months = monthsOf(year).map((month) => ({ month, books: read.filter((b) => monthOf(b) === month) }))
  const busiest = busiestMonths(months)
  const languages = countShares(
    read.map((b) => languageKey(b.language)).filter((key) => key !== undefined),
    capitalizedLanguage,
  )
  const withoutLanguage = read.filter((b) => languageKey(b.language) === undefined).length
  return {
    ...totals(read, tags, YEAR_TAGS),
    books: read.length,
    months,
    ...(busiest ? { busiest } : {}),
    best: bestRated(read).slice(0, TOP_BOOKS),
    languages: withoutLanguage > 0 ? [...languages, { key: '', name: 'Sans langue', count: withoutLanguage }] : languages,
    authors: countShares(
      read.flatMap((b) => [...new Set(b.authors)]),
      (author) => author,
    )
      .filter(({ count }) => count >= AUTHOR_MIN_BOOKS)
      .slice(0, TOP_AUTHORS),
  }
}

/**
 * Computes the statistics of a month.
 * In: every book, every tag and the month, 'YYYY-MM'. Out: see
 * MonthStatistics; only the books read and finished that month count.
 * Effects: none.
 */
export function monthStatistics(books: readonly Book[], tags: readonly Tag[], month: string): MonthStatistics {
  const read = finishedIn(books, Number(month.slice(0, 4))).filter((b) => monthOf(b) === month)
  const rated = bestRated(read)
  const best = rated.length >= BEST_MIN_RATED ? rated[0] : undefined
  return { ...totals(read, tags, MONTH_TAGS), books: read, ...(best ? { best } : {}) }
}

/** Adds up books read. In: these books, every tag, and how many tags to keep.
 * Out: see Totals; deleted tags are left out. Effects: none. */
function totals(read: readonly Book[], tags: readonly Tag[], topTags: number): Totals {
  const ratings = read.map(effectiveRating).filter((r) => r !== undefined)
  const tagNames = new Map(tags.map((t) => [t.id, t.name]))
  return {
    pages: read.reduce((sum, b) => sum + (b.pageCount ?? 0), 0),
    ...(ratings.length > 0 ? { rating: Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 } : {}),
    tags: countShares(
      read.flatMap((b) => b.tagIds).filter((id) => tagNames.has(id)),
      (id) => tagNames.get(id) ?? id,
    ).slice(0, topTags),
  }
}

/** Orders the rated books. In: books read. Out: those with a rating, best
 * first; between equals, the last finished first. Effects: none. */
function bestRated(read: readonly Book[]): Book[] {
  return read
    .filter((b) => effectiveRating(b) !== undefined)
    .sort(
      (a, b) =>
        (effectiveRating(b) ?? 0) - (effectiveRating(a) ?? 0) ||
        (b.endDate ?? '').localeCompare(a.endDate ?? '') ||
        a.title.localeCompare(b.title, 'fr'),
    )
}

/** Finds the months with the most books. In: the months of a year. Out: one
 * month or two equal ones; undefined without any book, or when more months
 * are equal. Effects: none. */
function busiestMonths(months: YearStatistics['months']): YearStatistics['busiest'] {
  const books = Math.max(...months.map((m) => m.books.length))
  const top = months.filter((m) => m.books.length === books).map((m) => m.month)
  return books > 0 && top.length <= BUSIEST_MAX_MONTHS ? { months: top, books } : undefined
}

/**
 * Names the busiest months.
 * In: these months and the books of each. Out: « juillet (8) », or
 * « juillet et août (8) ». Effects: none.
 */
export function busiestLabel({ months, books }: { months: readonly string[]; books: number }): string {
  return `${months.map((m) => monthName(m).toLowerCase()).join(' et ')} (${books})`
}

/** Counts equal keys. In: the keys, and what names a key. Out: each one with
 * its count, most frequent first, then by name. Effects: none. */
function countShares(keys: readonly string[], nameOf: (key: string) => string): Share[] {
  const counts = new Map<string, number>()
  for (const key of keys) {
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts]
    .map(([key, count]) => ({ key, name: nameOf(key), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'))
}

/** Names a language at the start of a line. In: its code. Out: « Anglais »
 * for 'en'. Effects: none. */
function capitalizedLanguage(key: string): string {
  const name = languageName(key)
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/**
 * Lists the years that have a sheet.
 * In: every book and the current year. Out: the current year and those of
 * the books read, latest first. Effects: none.
 */
export function yearsRead(books: readonly Book[], currentYear: number): number[] {
  const years = books.filter((b) => b.status === 'lu' && b.endDate !== undefined).map((b) => Number(b.endDate?.slice(0, 4)))
  return [...new Set([currentYear, ...years])].sort((a, b) => b - a)
}

/**
 * Reads the month of the statistics from the address.
 * In: the text of the address, or null when there is none, and the year.
 * Out: 'YYYY-MM', or undefined when the text is not '01' to '12'. Effects: none.
 */
export function parseMonth(text: string | null, year: number): string | undefined {
  return monthsOf(year).find((month) => month.slice(5) === text)
}

/**
 * Tells how many books read have no end date: they are in no year.
 * In: every book. Out: « 3 livres lus sans date de fin ne sont comptés dans
 * aucune année. », or undefined when there is none. Effects: none.
 */
export function withoutDateSentence(books: readonly Book[]): string | undefined {
  const count = books.filter((b) => b.status === 'lu' && b.endDate === undefined).length
  if (count === 0) {
    return undefined
  }
  return count === 1
    ? '1 livre lu sans date de fin n’est compté dans aucune année.'
    : `${count} livres lus sans date de fin ne sont comptés dans aucune année.`
}
