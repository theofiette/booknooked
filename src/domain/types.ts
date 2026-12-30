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
  // Turn around its center, in degrees, clockwise (-180 to 180). Absent =
  // never turned: a paper or a picture then has its small usual tilt.
  angle?: number
}

/** What holds a paper on the page. */
export type Fastener = 'tape' | 'pin' | 'clip' | 'binder' | 'staple'

/** Every fastener, in the order of the clicks. */
export const FASTENERS: readonly Fastener[] = ['tape', 'pin', 'clip', 'binder', 'staple']

/** Fasteners no longer offered. Saved data may still hold them: they are
 * shown as tape (see currentFastener in domain/sheetLayout.ts). */
export type RetiredFastener = 'ribbon' | 'seal'

export const RETIRED_FASTENERS: readonly RetiredFastener[] = ['ribbon', 'seal']

/** Papers glued in the notebook: plain, ruled with a red margin, squared
 * and torn, or kraft ticket. */
export type PaperKind = 'tint' | 'ruled' | 'grid' | 'kraft'

/** Every paper, in the order offered to the user. */
export const PAPER_KINDS: readonly PaperKind[] = ['tint', 'ruled', 'grid', 'kraft']

/** Look of a paper chosen by the user; absent = the usual look. */
export interface PieceLook {
  color?: string // key of theme.paper.colors
  paper?: PaperKind
  fastener?: Fastener | RetiredFastener // absent = tape
}

/** A text written on a paper. */
export interface TextBlock {
  id: string // unique in its paper
  text: string
  // Where it is on the paper, as a paper is on the page: shares of the
  // paper's width across, pixels down. Absent = laid out by the paper.
  place?: PiecePlace
}

/** A paper of the reading sheet. All papers work the same way. */
export interface SheetPaper {
  id: string // 'review', 'quotes' (see domain/readingSheet.ts) or a UUID
  title: string
  blocks: TextBlock[]
}

/** The reading sheet, stored inside its book. */
export interface ReadingSheet {
  summary: string // no longer shown; kept so that old texts and backups stay readable
  papers: SheetPaper[] // in the order they are laid out before being moved
  images?: SheetImage[] // absent = none
  // Free layout. The keys are a paper id, an image id, or 'tag:' and a tag
  // id (see domain/sheetLayout.ts). A piece without a place is laid out by
  // the page.
  places?: Record<string, PiecePlace>
  looks?: Record<string, PieceLook>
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
  // Month ('YYYY-MM') or year ('YYYY') the book is planned for.
  // (see domain/readingPlan.ts); absent = not planned this way.
  plannedFor?: string
  queuePosition?: number // order in the timeline, only when status = 'a_lire' without startDate
  wantedPosition?: number // order in the wanted list, only when status = 'voulu'
  sagaId?: string // absent = in no saga
  volume?: number // number in the saga, such as 1.5; only with sagaId
  sagaRefused?: true // the user refused the saga guessed from the title
  libraries?: string // libraries that have the book, free text
  // Place chosen in the bookcase of the home page; absent = placed by the app.
  shelf?: number // 0 = top
  shelfPlace?: number // left edge of the book, share of the shelf's length (0 to 1); only with shelf
  shelfPose?: 'lying' | 'facing' // absent = standing, spine out; only with shelf
  shelfLevel?: number // lying books with the same place make a pile; absent = on the shelf itself
  shelfOut?: true // read, but kept out of the bookcase; never with shelf
  bandRow?: number // row chosen on the horizontal timeline, 0 = top; absent = placed by the app
  // Reading dates, 'YYYY-MM-DD'. Planned or real depending on the status
  // (see domain/readingDates.ts); absent = not known, or not planned.
  startDate?: string
  endDate?: string
  // End of the reading of a book set back from « lu » to « en_cours »: it
  // comes back with « lu ». Only when status = 'en_cours'.
  formerEndDate?: string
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

/** A series of books. It exists as long as one book is in it. */
export interface Saga {
  id: string // UUID
  name: string // unique, whatever the case, accents and spaces
  total?: number // number of volumes, typed by the user; absent = unknown
}

/** What a goal counts over. */
export type GoalPeriod = 'month' | 'year'

/** What every reading goal has. */
interface GoalBase {
  id: string // UUID
  createdAt: string // ISO 8601
  order?: number // rank on the page, once the user has moved a goal; absent = after the others
}

/** A number of books, over and over until it is deleted. The only goal that
 * existed at first: it has no kind, so that it stays readable. */
export interface CountGoal extends GoalBase {
  kind?: undefined
  count: number // 1 or more
  period: GoalPeriod
  // At most one of the two; both absent = any book.
  language?: string // ISO code, lowercase: 'fr', 'en'…
  tagId?: string // may be a tag deleted since: the user then picks another one
  startMonth: string // 'YYYY-MM', month of its creation
  name?: string // title chosen by the user; absent = named by the app
}

/** One book to read during a year. */
export interface BookGoal extends GoalBase {
  kind: 'book'
  year: number
  bookId: string // may be a book deleted since: the user then picks another one
  name?: string // title chosen by the user; absent = named by the app
}

/** A list of books to read during a year. */
export interface ListGoal extends GoalBase {
  kind: 'list'
  year: number
  name: string
  bookIds: string[] // in the order chosen; a book deleted since is ignored
}

/** A box ticked by hand, with its text. */
export interface GoalBox {
  id: string // unique in its goal
  text: string
  done: boolean
}

/** Boxes to tick by hand during a year. */
export interface BoxesGoal extends GoalBase {
  kind: 'boxes'
  year: number
  name: string
  boxes: GoalBox[]
}

/** A reading goal. */
export type Goal = CountGoal | BookGoal | ListGoal | BoxesGoal

/** Current version of the data model, written in every export. Version 1
 * had no blocks of text (see domain/oldSheet.ts), version 2 neither sagas nor goals. */
export const SCHEMA_VERSION = 3

export interface BackupFile {
  app: 'booknooked'
  schemaVersion: number
  exportedAt: string
  books: Book[]
  tagCategories: TagCategory[]
  tags: Tag[]
  images: StoredImage[]
  sagas: Saga[]
  goals: Goal[]
}
