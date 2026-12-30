import { startingPapers } from './readingSheet'
import type { Book, BookStatus, ReadingSheet } from './types'

/** Fields given when a book is created; the rest gets default values. */
export interface NewBookInput {
  googleBooksId?: string
  title: string
  authors: string[]
  coverUrl?: string
  pageCount?: number
  language?: string
  publishedDate?: string
  description?: string
  status?: BookStatus // defaults to 'a_lire'
  endDate?: string // 'YYYY-MM-DD', only kept for a book already read
  rating?: number
  tagIds?: string[]
}

/** Place of a book in the bookcase of the home page. */
type ShelfField = 'shelf' | 'shelfPlace' | 'shelfPose' | 'shelfLevel' | 'shelfOut'

/** Fields that callers may change on an existing book. */
export type BookChanges = Partial<
  Omit<Book, 'id' | 'createdAt' | 'updatedAt' | 'queuePosition' | 'wantedPosition' | 'bandRow' | 'formerEndDate' | ShelfField>
>

/** Status proposed by default when a book is added (validated decision). */
export const DEFAULT_STATUS: BookStatus = 'a_lire'

/**
 * Builds an empty reading sheet.
 * In: nothing. Out: a new sheet with its two starting papers, empty.
 * Effects: none.
 */
export function emptyReadingSheet(): ReadingSheet {
  return { summary: '', papers: startingPapers() }
}

/**
 * Builds a complete Book from the user's input.
 * In: the input, the new id and the current ISO time.
 * Out: a Book with defaults (status 'a_lire', no tags, empty sheet)
 * and no queuePosition nor wantedPosition (the database sets them).
 * Effects: none.
 */
export function createBook(input: NewBookInput, id: string, now: string): Book {
  return removeUndefined({
    id,
    googleBooksId: input.googleBooksId,
    title: input.title,
    authors: [...input.authors],
    coverUrl: input.coverUrl,
    pageCount: input.pageCount,
    language: input.language,
    publishedDate: input.publishedDate,
    description: input.description,
    status: input.status ?? DEFAULT_STATUS,
    endDate: input.status === 'lu' ? input.endDate : undefined,
    rating: input.rating,
    tagIds: [...new Set(input.tagIds ?? [])],
    sheet: emptyReadingSheet(),
    createdAt: now,
    updatedAt: now,
  })
}

/**
 * Applies changes to a book.
 * In: the current book, the changes and the current ISO time.
 * Out: a new Book; a change set to undefined removes that optional field,
 * duplicate tag ids are dropped, updatedAt is refreshed. queuePosition,
 * wantedPosition, bandRow and the shelf fields are kept as is (the database
 * handles them). Effects: none.
 */
export function applyBookChanges(book: Book, changes: BookChanges, now: string): Book {
  const merged: Book = { ...book, ...changes, updatedAt: now }
  merged.tagIds = [...new Set(merged.tagIds)]
  return removeUndefined(merged)
}

/**
 * Extracts the year of a publication date.
 * In: a date such as '2013', '2013-06' or '2013-06-06' (may be missing).
 * Out: the four-digit year, or undefined if there is none. Effects: none.
 */
export function publicationYear(date: string | undefined): string | undefined {
  return date?.match(/^\d{4}/)?.[0]
}

/**
 * Writes a publication date in French.
 * In: a date such as '2013', '2013-06' or '2013-06-06', or a text typed by the
 * user. Out: « 2013 », « juin 2013 » or « 6 juin 2013 »; any other text as it
 * is. Effects: none.
 */
export function publicationDate(date: string): string {
  const [, month, day] = date.match(/^\d{4}-(\d{2})(?:-(\d{2}))?$/) ?? []
  const time = Date.parse(date)
  if (month === undefined || Number.isNaN(time)) {
    return date
  }
  return new Date(time).toLocaleDateString('fr-FR', {
    ...(day === undefined ? {} : { day: 'numeric' }),
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Returns a copy of an object without its undefined properties, so that
 * absent optional fields are really absent in IndexedDB.
 * In: any object. Out: a shallow copy. Effects: none.
 */
export function removeUndefined<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined),
  ) as T
}
