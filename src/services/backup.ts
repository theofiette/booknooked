// JSON backup of the whole library: building the file, checking a file
// before an import, and the download. The database itself is read and
// replaced by db/library.ts.

import { isDay } from '../domain/readingDates'
import { isValidRating } from '../domain/rating'
import { isBookStatus } from '../domain/status'
import {
  BUILT_IN_SECTIONS,
  FASTENERS,
  PAPER_KINDS,
  SCHEMA_VERSION,
  TAG_SHAPES,
  type BackupFile,
  type Book,
  type BuiltInSection,
  type CustomSection,
  type Fastener,
  type PaperKind,
  type PieceLook,
  type PiecePlace,
  type Quote,
  type ReadingSheet,
  type SheetImage,
  type StoredImage,
  type Tag,
  type TagCategory,
  type TagShape,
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

/**
 * Builds the content of a backup.
 * In: the whole library and the current date. Out: the backup, which
 * holds the four tables and nothing else (never the Google Books key).
 * Effects: none.
 */
export function buildBackup(
  data: Pick<BackupFile, 'books' | 'tagCategories' | 'tags' | 'images'>,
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
 * Reads and checks the text of a backup file.
 * In: the file's text. Out: the backup. Effects: none. Throws
 * InvalidBackupError on invalid JSON, another app's file, another schema
 * version, an id used twice in a table, or a single invalid item.
 * A tag id that matches no tag is accepted: the app ignores it, and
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
  if (value.schemaVersion !== SCHEMA_VERSION) {
    throw new InvalidBackupError(`Unsupported schema version: ${String(value.schemaVersion)}`)
  }
  if (!isDate(value.exportedAt)) {
    throw new InvalidBackupError('Invalid export date')
  }
  return {
    app: 'booknooked',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: value.exportedAt,
    books: checkTable(value.books, 'books', isBook).map(withoutFavorite),
    tagCategories: checkTable(value.tagCategories, 'tagCategories', isTagCategory),
    tags: checkTable(value.tags, 'tags', isTag),
    // Absent from the files saved before pictures existed.
    images: value.images === undefined ? [] : checkTable(value.images, 'images', isStoredImage),
  }
}

/**
 * Downloads a backup.
 * In: the backup and the file name. Out: nothing.
 * Effects: the browser saves the file (through a temporary link).
 */
export function downloadBackup(backup: BackupFile, fileName: string): void {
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

/** Checks a book. In: any value. Out: true for a valid Book. Effects: none. */
function isBook(value: unknown): value is Book {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isString(value.title) &&
    isListOf(value.authors, isString) &&
    isString(value.status) &&
    isBookStatus(value.status) &&
    isListOf(value.tagIds, isString) &&
    isReadingSheet(value.sheet) &&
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
    isOptional(value.startDate, isDay) &&
    isOptional(value.endDate, isDay) &&
    isOptional(value.rating, (r): r is number => isNumber(r) && isValidRating(r))
  )
}

/**
 * Removes the heart of the files saved before favorites were dropped.
 * In: a book. Out: the same book without it. Effects: none.
 */
function withoutFavorite(book: Book): Book {
  const copy: Book & { favorite?: unknown } = { ...book }
  delete copy.favorite
  return copy
}

/** Checks a reading sheet. In: any value. Out: true if valid. Effects: none. */
function isReadingSheet(value: unknown): value is ReadingSheet {
  return (
    isRecord(value) &&
    isString(value.summary) &&
    isString(value.review) &&
    isListOf(value.quotes, isQuote) &&
    isListOf(value.customSections, isCustomSection) &&
    isOptional(value.images, (images): images is SheetImage[] => isListOf(images, isSheetImage)) &&
    isOptional(value.places, (places): places is Record<string, PiecePlace> => isRecordOf(places, isPiecePlace)) &&
    isOptional(value.looks, (looks): looks is Record<string, PieceLook> => isRecordOf(looks, isPieceLook)) &&
    isOptional(value.sectionOrder, (order): order is string[] => isListOf(order, isString)) &&
    isOptional(value.removedSections, (keys): keys is BuiltInSection[] => isListOf(keys, isBuiltIn))
  )
}

/** Checks a quote. In: any value. Out: true if valid. Effects: none. */
function isQuote(value: unknown): value is Quote {
  return isRecord(value) && isId(value.id) && isString(value.text)
}

/** Checks a custom section. In: any value. Out: true if valid. Effects: none. */
function isCustomSection(value: unknown): value is CustomSection {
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
    isOptional(value.height, isNumber)
  )
}

/** Checks the look of a paper. In: any value. Out: true if valid. Effects: none. */
function isPieceLook(value: unknown): value is PieceLook {
  return (
    isRecord(value) &&
    isOptional(value.color, isString) &&
    isOptional(value.paper, (p): p is PaperKind => PAPER_KINDS.some((known) => known === p)) &&
    isOptional(value.fastener, (f): f is Fastener => FASTENERS.some((known) => known === f))
  )
}

/** Checks a built-in section. In: any value. Out: true if known. Effects: none. */
function isBuiltIn(value: unknown): value is BuiltInSection {
  return BUILT_IN_SECTIONS.some((key) => key === value)
}

/** Checks a stored picture. In: any value. Out: true if valid. Effects: none. */
function isStoredImage(value: unknown): value is StoredImage {
  return isRecord(value) && isId(value.id) && isId(value.bookId) && isString(value.dataUrl) && value.dataUrl.startsWith('data:image/')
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
