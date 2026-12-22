// Data model of BookNooked, as defined in the project file ("Modèle de données").
// Pure types: no dependency on React or on the database.

/** Reading status of a book. */
export type BookStatus = 'voulu' | 'a_lire' | 'en_cours' | 'lu' | 'dnf'

/** Every status, in the order the project file lists them. */
export const BOOK_STATUSES: readonly BookStatus[] = [
  'voulu',
  'a_lire',
  'en_cours',
  'lu',
  'dnf',
]

/** A quote saved in a reading sheet (no page number, by decision). */
export interface Quote {
  id: string // UUID
  text: string
}

/** A section of the reading sheet with a title chosen by the user. */
export interface CustomSection {
  id: string // UUID
  title: string
  content: string
}

/** The reading sheet, stored inside its book. */
export interface ReadingSheet {
  summary: string // summary written by the user
  review: string // overall opinion
  quotes: Quote[]
  customSections: CustomSection[]
  // Display order of the sections: 'review', 'summary', 'quotes', 'tags'
  // and custom section ids. Optional: absent on books saved before step 5,
  // where the default order applies (see domain/readingSheet.ts).
  sectionOrder?: string[]
}

export interface Book {
  id: string // UUID
  googleBooksId?: string // absent for a manual entry
  title: string
  authors: string[]
  coverUrl?: string
  pageCount?: number
  language?: string // ISO code: 'fr', 'en'…
  publishedDate?: string
  description?: string // publisher's summary (Google Books)
  status: BookStatus
  queuePosition?: number // order in the timeline, only when status = 'a_lire' without startDate
  wantedPosition?: number // order in the wanted list, only when status = 'voulu'
  // Reading dates, 'YYYY-MM-DD'. Planned or real depending on the status
  // (see domain/readingDates.ts); absent = not known, or not planned.
  startDate?: string
  endDate?: string
  rating?: number // 0.5 to 5 by steps of 0.5; absent = not rated
  favorite: boolean
  tagIds: string[]
  sheet: ReadingSheet
  createdAt: string // ISO 8601
  updatedAt: string // ISO 8601
}

/** Paper shape of a tag. The keys date from the neutral look and stay as
 * they are in saved data: circle = pill, triangle = label with an eyelet,
 * star = torn paper, square = notched ticket. */
export type TagShape = 'triangle' | 'star' | 'circle' | 'square'

export const TAG_SHAPES: readonly TagShape[] = [
  'triangle',
  'star',
  'circle',
  'square',
]

export interface TagCategory {
  id: string // UUID
  name: string // 'Genre', 'Trope', or created by the user
  color: string // key of theme.tagPalette, shared by all its tags
  shape: TagShape // shared by all its tags
  order: number
}

export interface Tag {
  id: string // UUID
  name: string
  categoryId?: string // absent = free tag (e.g. « Coup de cœur »)
  color?: string // free tags only; others use their category's color
  shape?: TagShape // free tags only; others use their category's shape
}

/** Current version of the data model, written in every export. */
export const SCHEMA_VERSION = 1

export interface BackupFile {
  app: 'booknooked'
  schemaVersion: number
  exportedAt: string
  books: Book[]
  tagCategories: TagCategory[]
  tags: Tag[]
}
