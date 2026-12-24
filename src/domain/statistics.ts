// Statistics of one year of reading, on the timeline page. Everything is
// computed from the books, nothing is saved.
// Pure functions: no dependency on React or on the database.

import { formatRating } from './bookList'
import { finishedIn, monthOf, monthsOf } from './goals'
import { languageKey, languageName } from './languages'
import { effectiveRating } from './status'
import type { Book, Tag } from './types'

/** How many tags are shown. */
const TOP_TAGS = 5

/** Books of the year that share a language or a tag. */
export interface Share {
  key: string // language code or tag id; '' = the books without a language
  name: string
  count: number
}

/** Statistics of one year. */
export interface YearStatistics {
  books: number
  pages: number // of the books whose number of pages is known
  rating?: number // average, to one decimal; absent when no book is rated
  months: { month: string; books: Book[] }[] // the twelve months, 'YYYY-MM'
  languages: Share[] // most frequent first, the books without a language last
  tags: Share[] // the five most frequent
}

/**
 * Computes the statistics of a year.
 * In: every book, every tag and the year. Out: see YearStatistics; only the
 * books read and finished that year count. Effects: none.
 */
export function yearStatistics(books: readonly Book[], tags: readonly Tag[], year: number): YearStatistics {
  const read = finishedIn(books, year)
  const ratings = read.map(effectiveRating).filter((r) => r !== undefined)
  const languages = countShares(
    read.map((b) => languageKey(b.language)).filter((key) => key !== undefined),
    capitalizedLanguage,
  )
  const withoutLanguage = read.filter((b) => languageKey(b.language) === undefined).length
  const tagNames = new Map(tags.map((t) => [t.id, t.name]))
  return {
    books: read.length,
    pages: read.reduce((sum, b) => sum + (b.pageCount ?? 0), 0),
    ...(ratings.length > 0 ? { rating: Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 } : {}),
    months: monthsOf(year).map((month) => ({ month, books: read.filter((b) => monthOf(b) === month) })),
    languages: withoutLanguage > 0 ? [...languages, { key: '', name: 'Sans langue', count: withoutLanguage }] : languages,
    tags: countShares(
      read.flatMap((b) => b.tagIds).filter((id) => tagNames.has(id)),
      (id) => tagNames.get(id) ?? id,
    ).slice(0, TOP_TAGS),
  }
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
 * Finds the first year with statistics.
 * In: every book and the current year. Out: the year of the oldest book
 * finished, or the current one. Effects: none.
 */
export function firstYearRead(books: readonly Book[], currentYear: number): number {
  return books.reduce(
    (first, b) => (b.status === 'lu' && b.endDate !== undefined ? Math.min(first, Number(b.endDate.slice(0, 4))) : first),
    currentYear,
  )
}

/**
 * Sums up a year in one sentence.
 * In: its statistics. Out: « 12 livres lus, 4 230 pages, note moyenne de
 * 4,2. », without the pages or the rating when they are unknown. Effects: none.
 */
export function yearSentence({ books, pages, rating }: YearStatistics): string {
  const parts = [books > 1 ? `${books} livres lus` : books === 1 ? '1 livre lu' : 'Aucun livre lu']
  if (pages > 0) {
    parts.push(`${pages.toLocaleString('fr-FR')} ${pages > 1 ? 'pages' : 'page'}`)
  }
  if (rating !== undefined) {
    parts.push(`note moyenne de ${formatRating(rating)}`)
  }
  return `${parts.join(', ')}.`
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
