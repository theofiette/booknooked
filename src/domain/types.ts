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

/** A picture glued on the reading sheet; the picture itself is in the
 * images table, under the same id. */
export interface SheetImage {
  id: string // UUID
  caption: string // may be empty
}

/** Where a piece is glued on the page of the reading sheet. Sizes across
 * are shares of the page's width (0 to 1), to follow the window. */
export interface PiecePlace {
  x: number // left edge, share of the page
  y: number // top edge, in pixels
  width?: number // share of the page; absent for a tag sticker
  height?: number // smallest height, in pixels; a longer text goes past it
  level: number // the highest is on top
}

/** What holds a paper on the page. */
export type Fastener = 'tape' | 'ribbon' | 'pin'

/** Every fastener, in the order of the clicks. */
export const FASTENERS: readonly Fastener[] = ['tape', 'ribbon', 'pin']

/** Papers glued in the notebook: plain, ruled with a red margin, squared
 * and torn, or kraft ticket. */
export type PaperKind = 'tint' | 'ruled' | 'grid' | 'kraft'

/** Every paper, in the order offered to the user. */
export const PAPER_KINDS: readonly PaperKind[] = ['tint', 'ruled', 'grid', 'kraft']

/** Look of a paper chosen by the user; absent = the usual look. */
export interface PieceLook {
  color?: string // key of theme.paper.colors
  paper?: PaperKind
  fastener?: Fastener // absent = tape
}

/** The sections every new sheet starts with. */
export type BuiltInSection = 'review' | 'quotes'

/** Built-in sections in their default order. */
export const BUILT_IN_SECTIONS: readonly BuiltInSection[] = ['review', 'quotes']

/** The reading sheet, stored inside its book. */
export interface ReadingSheet {
  summary: string // no longer shown; kept so that old texts and backups stay readable
  review: string // overall opinion
  quotes: Quote[]
  customSections: CustomSection[]
  images?: SheetImage[] // absent = none
  // Free layout. The keys are 'review', 'quotes', a custom
  // section id, an image id, or 'tag:' and a tag id (see
  // domain/sheetLayout.ts). A piece without a place is laid out by the page.
  places?: Record<string, PiecePlace>
  looks?: Record<string, PieceLook>
  // Order of the papers not placed yet: 'review', 'quotes' and custom section ids. Optional: absent on books saved before step 5,
  // where the default order applies (see domain/readingSheet.ts).
  sectionOrder?: string[]
  removedSections?: BuiltInSection[] // built-in sections deleted by the user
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

/** A picture, stored in its own table. */
export interface StoredImage {
  id: string // UUID, the same as in the sheet
  bookId: string
  dataUrl: string // 'data:image/jpeg;base64,…'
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
  images: StoredImage[]
}
