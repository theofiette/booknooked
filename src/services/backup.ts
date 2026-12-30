// JSON backup of the whole library: building the file, checking a file
// before an import, and the download. The database itself is read and
// replaced by db/library.ts.

import { isDay } from '../domain/readingDates'
import { isMonth, isPlan } from '../domain/readingPlan'
import { isValidRating } from '../domain/rating'
import { QUOTES_PAPER, REVIEW_PAPER } from '../domain/readingSheet'
import { isTotal, isVolume } from '../domain/sagas'
import { convertOldSheet, type OldReadingSheet } from '../domain/oldSheet'
import { isBookStatus } from '../domain/status'
import {
  FASTENERS,
  PAPER_KINDS,
  RETIRED_FASTENERS,
  SCHEMA_VERSION,
  TAG_SHAPES,
  type BackupFile,
  type Book,
  type Fastener,
  type Goal,
  type GoalBox,
  type PaperKind,
  type PieceLook,
  type PiecePlace,
  type ReadingSheet,
  type RetiredFastener,
  type Saga,
  type SheetImage,
  type SheetPaper,
  type StoredImage,
  type Tag,
  type TagCategory,
  type TagShape,
  type TextBlock,
} from '../domain/types'

/** Thrown when a file is not a usable BookNooked backup. */
export class InvalidBackupError extends Error {
  /**
   * In: what is wrong, in English, for the console. Out: the error.
   * Effects: none.
   */
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'InvalidBackupError'
  }
}

/** Everything a backup holds besides its header. */
type BackupTables = Omit<BackupFile, 'app' | 'schemaVersion' | 'exportedAt'>

/** A backup as it was read, with nothing checked yet: of any version. The
 * sagas and the goals are absent before version 3. */
export type RawBackup = Omit<BackupFile, keyof BackupTables> &
  Record<'books' | 'tagCategories' | 'tags' | 'images', unknown[]> &
  Partial<Record<'sagas' | 'goals', unknown[]>>

/**
 * Builds the content of a backup.
 * In: the whole library and the current date. Out: the backup, which
 * holds the six tables and nothing else (never the Google Books key).
 * Effects: none.
 */
export function buildBackup(
  data: BackupTables,
  now: Date,
): BackupFile {
  return {
    app: 'booknooked',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    books: data.books,
    tagCategories: data.tagCategories,
    tags: data.tags,
    images: data.images,
    sagas: data.sagas,
    goals: data.goals,
  }
}

/**
 * Names a backup file.
 * In: the current date. Out: e.g. 'booknooked-2026-12-22.json', with the
 * date in the user's time zone. Effects: none.
 */
export function backupFileName(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `booknooked-${now.getFullYear()}-${month}-${day}.json`
}

/**
 * Names the file of the copy made before the v2.
 * In: the date of the copy. Out: e.g. 'booknooked-avant-v2-2026-12-31.json'.
 * Effects: none.
 */
export function safetyCopyFileName(copiedAt: Date): string {
  return backupFileName(copiedAt).replace('booknooked-', 'booknooked-avant-v2-')
}

/**
 * Reads and checks the text of a backup file.
 * In: the file's text. Out: the backup. Effects: none. Throws
 * InvalidBackupError on invalid JSON, another app's file, an unknown schema
 * version, an id used twice in a table, or a single invalid item.
 * An id that matches no tag or no saga is accepted: the app ignores it, and
 * refusing it could make the user's only backup unusable.
 */
export function parseBackup(text: string): BackupFile {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    throw new InvalidBackupError('Not a JSON file', { cause: error })
  }
  if (!isRecord(value) || value.app !== 'booknooked') {
    throw new InvalidBackupError('Not a BookNooked backup')
  }
  const version = value.schemaVersion
  const old = version === 1
  if (!old && version !== 2 && version !== SCHEMA_VERSION) {
    throw new InvalidBackupError(`Unsupported schema version: ${String(version)}`)
  }
  if (!isDate(value.exportedAt)) {
    throw new InvalidBackupError('Invalid export date')
  }
  return {
    app: 'booknooked',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: value.exportedAt,
    books: old
      ? checkTable(value.books, 'books', isOldBook).map(convertOldBook)
      : checkTable(value.books, 'books', isBook),
    tagCategories: checkTable(value.tagCategories, 'tagCategories', isTagCategory),
    tags: checkTable(value.tags, 'tags', isTag),
    // Absent from the files saved before pictures existed.
    images: value.images === undefined ? [] : checkTable(value.images, 'images', isStoredImage),
    // Added by version 3.
    sagas: version === SCHEMA_VERSION ? checkTable(value.sagas, 'sagas', isSaga) : [],
    goals: version === SCHEMA_VERSION ? checkTable(value.goals, 'goals', isGoal) : [],
  }
}

/**
 * Downloads a backup.
 * In: the backup and the file name. Out: nothing.
 * Effects: the browser saves the file (through a temporary link).
 */
export function downloadBackup(backup: RawBackup, fileName: string): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // Freed a bit later: some browsers read the address after the click.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Checks one table of the file.
 * In: the raw value, the table's name (for the error) and the check of
 * one item. Out: the items. Effects: none. Throws InvalidBackupError if
 * it is not a list, or if an item is invalid or reuses an id.
 */
function checkTable<T extends { id: string }>(
  value: unknown,
  name: string,
  isItem: (item: unknown) => item is T,
): T[] {
  if (!Array.isArray(value)) {
    throw new InvalidBackupError(`Missing table: ${name}`)
  }
  const ids = new Set<string>()
  return value.map((item: unknown, index) => {
    if (!isItem(item)) {
      throw new InvalidBackupError(`Invalid item in ${name} at index ${index}`)
    }
    if (ids.has(item.id)) {
      throw new InvalidBackupError(`Id used twice in ${name}: ${item.id}`)
    }
    ids.add(item.id)
    return item
  })
}

/** A book of a version 1 file. */
type OldBook = Omit<Book, 'sheet'> & { sheet: OldReadingSheet }

/** Checks a book. In: any value. Out: true for a valid Book. Effects: none. */
function isBook(value: unknown): value is Book {
  return hasBookFields(value) && isReadingSheet(value.sheet)
}

/** Checks a share of a length. In: any value. Out: true from 0 to 1. Effects: none. */
function isShare(value: unknown): value is number {
  return isNumber(value) && value >= 0 && value <= 1
}

/** Checks a book of a version 1 file. In: any value. Out: true if valid. Effects: none. */
function isOldBook(value: unknown): value is OldBook {
  return hasBookFields(value) && isOldReadingSheet(value.sheet)
}

/**
 * Checks everything in a book but its reading sheet.
 * In: any value. Out: true if valid. Effects: none.
 */
function hasBookFields(value: unknown): value is Omit<Book, 'sheet'> & { sheet?: unknown } {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isString(value.title) &&
    isListOf(value.authors, isString) &&
    isString(value.status) &&
    isBookStatus(value.status) &&
    isListOf(value.tagIds, isString) &&
    isDate(value.createdAt) &&
    isDate(value.updatedAt) &&
    isOptional(value.googleBooksId, isString) &&
    isOptional(value.coverUrl, isString) &&
    isOptional(value.pageCount, isNumber) &&
    isOptional(value.language, isString) &&
    isOptional(value.publishedDate, isString) &&
    isOptional(value.description, isString) &&
    isOptional(value.queuePosition, isPosition) &&
    isOptional(value.wantedPosition, isPosition) &&
    isOptional(value.plannedFor, isPlan) &&
    isOptional(value.sagaId, isId) &&
    isOptional(value.volume, isVolume) &&
    isOptional(value.sagaRefused, (r): r is true => r === true) &&
    isOptional(value.libraries, isString) &&
    isOptional(value.shelf, isPosition) &&
    isOptional(value.shelfPlace, isShare) &&
    isOptional(value.shelfPose, (p): p is 'lying' | 'facing' => p === 'lying' || p === 'facing') &&
    isOptional(value.shelfLevel, isPosition) &&
    isOptional(value.shelfOut, (o): o is true => o === true) &&
    isOptional(value.bandRow, isPosition) &&
    isOptional(value.startDate, isDay) &&
    isOptional(value.endDate, isDay) &&
    isOptional(value.formerEndDate, isDay) &&
    isOptional(value.rating, (r): r is number => isNumber(r) && isValidRating(r))
  )
}

/**
 * Brings a book of a version 1 file up to date: its sheet becomes papers
 * and blocks, and the heart of the oldest files is dropped.
 * In: the old book. Out: a current one. Effects: none.
 */
function convertOldBook(book: OldBook): Book {
  const copy: Book & { favorite?: unknown } = { ...book, sheet: convertOldSheet(book.sheet) }
  delete copy.favorite
  return copy
}

/** Checks a reading sheet. In: any value. Out: true if valid. Effects: none. */
function isReadingSheet(value: unknown): value is ReadingSheet {
  return (
    isRecord(value) &&
    hasSheetLayout(value) &&
    isListOf(value.papers, isSheetPaper) &&
    // An id used twice would write two papers at once.
    new Set(value.papers.map((p) => p.id)).size === value.papers.length
  )
}

/** Checks a sheet of a version 1 file. In: any value. Out: true if valid. Effects: none. */
function isOldReadingSheet(value: unknown): value is OldReadingSheet {
  return (
    isRecord(value) &&
    hasSheetLayout(value) &&
    isString(value.review) &&
    isListOf(value.quotes, isTextBlock) &&
    isListOf(value.customSections, isCustomSection) &&
    isOptional(value.sectionOrder, (order): order is string[] => isListOf(order, isString)) &&
    isOptional(value.removedSections, (keys): keys is string[] => isListOf(keys, isBuiltIn))
  )
}

/**
 * Checks what a sheet has in every version: summary, pictures, places and
 * looks.
 * In: the sheet. Out: true if valid. Effects: none.
 */
function hasSheetLayout(value: Record<string, unknown>): boolean {
  return (
    isString(value.summary) &&
    isOptional(value.images, (images): images is SheetImage[] => isListOf(images, isSheetImage)) &&
    isOptional(value.places, (places): places is Record<string, PiecePlace> => isRecordOf(places, isPiecePlace)) &&
    isOptional(value.looks, (looks): looks is Record<string, PieceLook> => isRecordOf(looks, isPieceLook))
  )
}

/** Checks a paper. In: any value. Out: true if valid, each block with its own id. Effects: none. */
function isSheetPaper(value: unknown): value is SheetPaper {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isString(value.title) &&
    isListOf(value.blocks, isTextBlock) &&
    new Set(value.blocks.map((b) => b.id)).size === value.blocks.length
  )
}

/** Checks a block of text, or an old quote. In: any value. Out: true if valid. Effects: none. */
function isTextBlock(value: unknown): value is TextBlock {
  return isRecord(value) && isId(value.id) && isString(value.text) && isOptional(value.place, isPiecePlace)
}

/** Checks a section of a version 1 file. In: any value. Out: true if valid. Effects: none. */
function isCustomSection(value: unknown): value is OldReadingSheet['customSections'][number] {
  return isRecord(value) && isId(value.id) && isString(value.title) && isString(value.content)
}

/** Checks a picture of a sheet. In: any value. Out: true if valid. Effects: none. */
function isSheetImage(value: unknown): value is SheetImage {
  return isRecord(value) && isId(value.id) && isString(value.caption)
}

/** Checks a place on the page. In: any value. Out: true if valid. Effects: none. */
function isPiecePlace(value: unknown): value is PiecePlace {
  return (
    isRecord(value) &&
    isNumber(value.x) &&
    isNumber(value.y) &&
    isNumber(value.level) &&
    isOptional(value.width, isNumber) &&
    isOptional(value.height, isNumber) &&
    isOptional(value.angle, isNumber)
  )
}

/** Checks the look of a paper. In: any value. Out: true if valid. Effects: none. */
function isPieceLook(value: unknown): value is PieceLook {
  return (
    isRecord(value) &&
    isOptional(value.color, isString) &&
    isOptional(value.paper, (p): p is PaperKind => PAPER_KINDS.some((known) => known === p)) &&
    isOptional(value.fastener, (f): f is Fastener | RetiredFastener =>
      [...FASTENERS, ...RETIRED_FASTENERS].some((known) => known === f),
    )
  )
}

/** Checks a section deleted in a version 1 file. In: any value. Out: true if known. Effects: none. */
function isBuiltIn(value: unknown): value is string {
  return value === REVIEW_PAPER || value === QUOTES_PAPER
}

/** Checks a stored picture. In: any value. Out: true if valid. Effects: none. */
function isStoredImage(value: unknown): value is StoredImage {
  return isRecord(value) && isId(value.id) && isId(value.bookId) && isString(value.dataUrl) && value.dataUrl.startsWith('data:image/')
}

/** Checks a saga. In: any value. Out: true if valid. Effects: none. */
function isSaga(value: unknown): value is Saga {
  return isRecord(value) && isId(value.id) && isId(value.name) && isOptional(value.total, isTotal)
}

/** Checks a goal, of any kind. In: any value. Out: true if valid. Effects: none. */
function isGoal(value: unknown): value is Goal {
  if (!isRecord(value) || !isId(value.id) || !isDate(value.createdAt) || !isOptional(value.order, isPosition)) {
    return false
  }
  if (value.kind === undefined) {
    return (
      isPosition(value.count) &&
      value.count > 0 &&
      (value.period === 'month' || value.period === 'year') &&
      isOptional(value.language, isId) &&
      isOptional(value.tagId, isId) &&
      isMonth(value.startMonth) &&
      isOptional(value.name, isId)
    )
  }
  if (!isPosition(value.year)) {
    return false
  }
  switch (value.kind) {
    case 'book':
      return isId(value.bookId) && isOptional(value.name, isId)
    case 'list':
      return isString(value.name) && isListOf(value.bookIds, isId)
    case 'boxes':
      return isString(value.name) && isListOf(value.boxes, isGoalBox)
    default:
      return false
  }
}

/** Checks a box of a goal. In: any value. Out: true if valid. Effects: none. */
function isGoalBox(value: unknown): value is GoalBox {
  return isRecord(value) && isId(value.id) && isString(value.text) && typeof value.done === 'boolean'
}

/** Checks a tag category. In: any value. Out: true if valid. Effects: none. */
function isTagCategory(value: unknown): value is TagCategory {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isString(value.name) &&
    isString(value.color) &&
    isShape(value.shape) &&
    isNumber(value.order)
  )
}

/** Checks a tag. In: any value. Out: true if valid. Effects: none. */
function isTag(value: unknown): value is Tag {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isString(value.name) &&
    isOptional(value.categoryId, isString) &&
    isOptional(value.color, isString) &&
    isOptional(value.shape, isShape)
  )
}

/** Checks a tag shape. In: any value. Out: true if known. Effects: none. */
function isShape(value: unknown): value is TagShape {
  return TAG_SHAPES.some((shape) => shape === value)
}

/** Checks an object. In: any value. Out: true for a non-array object. Effects: none. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Checks an object used as a dictionary.
 * In: any value and the check of one entry. Out: true for an object whose
 * entries are all valid. Effects: none.
 */
function isRecordOf<T>(value: unknown, check: (v: unknown) => v is T): value is Record<string, T> {
  return isRecord(value) && Object.values(value).every(check)
}

/** Checks a text. In: any value. Out: true for a string. Effects: none. */
function isString(value: unknown): value is string {
  return typeof value === 'string'
}

/** Checks an id. In: any value. Out: true for a non-empty string. Effects: none. */
function isId(value: unknown): value is string {
  return isString(value) && value !== ''
}

/** Checks a number. In: any value. Out: true for a finite number. Effects: none. */
function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** Checks a list position. In: any value. Out: true for 0, 1, 2… Effects: none. */
function isPosition(value: unknown): value is number {
  return isNumber(value) && Number.isInteger(value) && value >= 0
}

/** Checks a date. In: any value. Out: true for a readable date text. Effects: none. */
function isDate(value: unknown): value is string {
  return isString(value) && !Number.isNaN(Date.parse(value))
}

/**
 * Checks an optional field.
 * In: its value and the check to apply when present. Out: true if absent
 * or valid. Effects: none.
 */
function isOptional<T>(value: unknown, check: (v: unknown) => v is T): value is T | undefined {
  return value === undefined || check(value)
}

/**
 * Checks a list.
 * In: any value and the check of one item. Out: true for an array of
 * valid items. Effects: none.
 */
function isListOf<T>(value: unknown, check: (v: unknown) => v is T): value is T[] {
  return Array.isArray(value) && value.every(check)
}
