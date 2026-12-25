// Logic of the sagas: the number of a volume, the saga guessed from a title,
// and the rows of the Sagas view with their missing volumes.
// Pure functions: no dependency on React or on the database.

import { emptyFilters, matchesFilters } from './bookList'
import { findDuplicate, normalizeForComparison, type BookIdentity } from './duplicates'
import type { NameProblem } from './tagColors'
import type { Book, Saga } from './types'

/** Highest volume number, and highest number of volumes. */
const MAX_VOLUME = 999

/**
 * Checks a volume number.
 * In: any value. Out: true from 0 to 999, with at most one decimal (1.5).
 * Effects: none.
 */
export function isVolume(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= MAX_VOLUME && Math.round(value * 10) / 10 === value
}

/**
 * Checks a number of volumes.
 * In: any value. Out: true for a whole number from 1 to 999. Effects: none.
 */
export function isTotal(value: unknown): value is number {
  return isVolume(value) && Number.isInteger(value) && value >= 1
}

/**
 * Reads a volume number as typed.
 * In: the text, with a comma or a dot. Out: the number, undefined when the
 * text is empty, null when it is not a volume number. Effects: none.
 */
export function parseVolume(text: string): number | undefined | null {
  const trimmed = text.trim()
  if (trimmed === '') {
    return undefined
  }
  const value = /^\d+([.,]\d)?$/.test(trimmed) ? Number(trimmed.replace(',', '.')) : Number.NaN
  return isVolume(value) ? value : null
}

/**
 * Reads a number of volumes as typed.
 * In: the text. Out: the number, undefined when the text is empty, null when
 * it is not a number of volumes. Effects: none.
 */
export function parseTotal(text: string): number | undefined | null {
  const value = parseVolume(text)
  return value === undefined || isTotal(value) ? value : null
}

/**
 * Gives the smallest number of volumes a saga can have with its books.
 * In: the volume number of each book, undefined = without a number. Out: the
 * highest number, or the count of volumes if it is higher (a number used twice
 * counts once, and one such as 1.5 does not count); at least 1. Effects: none.
 */
export function smallestTotal(volumes: readonly (number | undefined)[]): number {
  const numbered = volumes.filter((v) => v !== undefined)
  const whole = new Set(numbered.filter((v) => Number.isInteger(v) && v >= 1))
  return Math.max(1, ...numbered.map(Math.floor), whole.size + volumes.length - numbered.length)
}

/**
 * Checks a number of volumes typed for a saga.
 * In: the text, and the volume number of each book of the saga. Out: the
 * French message to show, or undefined when it is right (empty included).
 * Effects: none.
 */
export function totalMessage(text: string, volumes: readonly (number | undefined)[]): string | undefined {
  const total = parseTotal(text)
  const min = smallestTotal(volumes)
  if (total === undefined || (total !== null && total >= min)) {
    return undefined
  }
  const range = `Le nombre de tomes doit être compris entre ${min} et ${MAX_VOLUME}`
  return min === 1 ? `${range}.` : `${range}, à cause des livres de la saga.`
}

/**
 * Checks a volume number typed for a book.
 * In: the text. Out: the French message to show, or undefined when it is right
 * (empty included). Effects: none.
 */
export function volumeMessage(text: string): string | undefined {
  return parseVolume(text) === null
    ? `Le tome doit être un nombre de 0 à ${MAX_VOLUME}, avec une décimale au plus.`
    : undefined
}

/**
 * Writes the place of a book in its saga.
 * In: the number of the book and the number of volumes, if they are known.
 * Out: « Tome 2 sur 4 », « Tome 1,5 », or undefined without a number. The total
 * is never lower than the number. Effects: none.
 */
export function volumeOf(volume: number | undefined, total: number | undefined): string | undefined {
  if (volume === undefined) {
    return undefined
  }
  const number = `Tome ${formatVolume(volume)}`
  return total === undefined ? number : `${number} sur ${Math.max(total, Math.floor(volume))}`
}

/**
 * Lists the names of the sagas, to suggest them.
 * In: the sagas. Out: their names, from A to Z. Effects: none.
 */
export function sagaNames(sagas: readonly Saga[]): string[] {
  return sagas.map((s) => s.name).sort(compareNames)
}

/**
 * Writes a volume number the French way.
 * In: a number such as 1.5. Out: « 1,5 ». Effects: none.
 */
export function formatVolume(volume: number): string {
  return String(volume).replace('.', ',')
}

/** A saga guessed from a title. */
export interface SagaGuess {
  name: string
  volume: number
}

/** « tome 2 », « T2 », « vol. 2 », « volume 2 » or « #2 », after something that is
 * neither a letter nor a digit. */
const VOLUME_IN_TITLE = /(?:^|[^\p{L}\p{N}])(?:tome\s*|t(?=\d)|vol(?:ume|\.)\s*|#\s*)(\d+(?:[.,]\d)?)(?![\p{L}\p{N}])/iu

/**
 * Guesses the saga of a book from its title.
 * In: the title, such as « Fourth Wing, tome 2 : Iron Flame ». Out: the text
 * before the number (« Fourth Wing ») and the number, or undefined. When the
 * number is in a parenthesis, as in « Iron Flame (Fourth Wing #2) », the name
 * is what comes before it in the parenthesis. Effects: none.
 */
export function guessSaga(title: string): SagaGuess | undefined {
  const match = VOLUME_IN_TITLE.exec(title)
  if (!match?.[1]) {
    return undefined
  }
  const before = title.slice(0, match.index)
  const open = Math.max(before.lastIndexOf('('), before.lastIndexOf('['))
  const inside = before.slice(open + 1)
  const trim = (text: string) => text.replace(/^[\s,;:.–—-]+|[\s,;:.–—([-]+$/gu, '')
  const name = trim(open >= 0 && !/[)\]]/.test(inside) && trim(inside) !== '' ? inside : before)
  const volume = parseVolume(match[1])
  return name === '' || volume === undefined || volume === null ? undefined : { name, volume }
}

/**
 * Gives the saga to propose for a book.
 * In: the book. Out: the guess, or undefined when it already has a saga, when
 * the user refused it, or when the title says nothing. Effects: none.
 */
export function sagaToPropose(book: Book): SagaGuess | undefined {
  return book.sagaId !== undefined || book.sagaRefused ? undefined : guessSaga(book.title)
}

/**
 * Finds a saga by name, whatever the case, accents and spaces.
 * In: the sagas and a name. Out: the saga, or undefined. Effects: none.
 */
export function findSaga(sagas: readonly Saga[], name: string): Saga | undefined {
  const wanted = normalizeForComparison(name)
  return sagas.find((s) => normalizeForComparison(s.name) === wanted)
}

/** One volume of a row: a book, or a missing one. */
export type SagaVolume = { volume?: number; book: Book } | { volume: number; book?: undefined }

/** A saga with its volumes, in order. */
export interface SagaRow {
  saga: Saga
  volumes: SagaVolume[]
}

/**
 * Builds the rows of the Sagas view.
 * In: every saga and every book. Out: every saga, even without a book,
 * from A to Z. Their volumes are in order, those without a number last. A volume
 * is missing when no book has its number, from 1 to the highest number
 * owned or to the total typed by the user. Effects: none.
 */
export function sagaRows(sagas: readonly Saga[], books: readonly Book[]): SagaRow[] {
  return sagas
    .map((saga) => ({ saga, volumes: volumesOf(saga, books.filter((b) => b.sagaId === saga.id)) }))
    .sort((a, b) => compareNames(a.saga.name, b.saga.name))
}

/** Lists the volumes of one saga. In: the saga and its books. Out: see sagaRows. Effects: none. */
function volumesOf(saga: Saga, books: readonly Book[]): SagaVolume[] {
  const owned = new Set(books.map((b) => b.volume))
  const highest = Math.max(saga.total ?? 0, ...books.map((b) => Math.floor(b.volume ?? 0)))
  const volumes: SagaVolume[] = books.map((book) => ({ volume: book.volume, book }))
  for (let volume = 1; volume <= highest; volume += 1) {
    if (!owned.has(volume)) {
      volumes.push({ volume })
    }
  }
  const rank = (v: SagaVolume) => v.volume ?? Number.MAX_VALUE
  return volumes.sort((a, b) => rank(a) - rank(b) || (a.book?.title ?? '').localeCompare(b.book?.title ?? '', 'fr'))
}

/**
 * Keeps the rows of the Sagas view that match a search.
 * In: the rows and the typed text. Out: the sagas with the text in their
 * name, or in the title or an author of one of their books (case, accents and
 * spaces ignored); all of them for an empty text. Effects: none.
 */
export function searchSagas(rows: readonly SagaRow[], text: string): SagaRow[] {
  const search = normalizeForComparison(text)
  return rows.filter(({ saga, volumes }) =>
    [saga.name, ...volumes.flatMap(({ book }) => (book ? [book.title, ...book.authors] : []))].some((t) =>
      normalizeForComparison(t).includes(search),
    ),
  )
}

/**
 * Finds the books of the library to offer for a saga.
 * In: every book, the typed text and the books found by Google Books. Out:
 * the books with the text in their title or an author, and those Google Books
 * found, by title. Effects: none.
 */
export function booksToOffer(books: readonly Book[], text: string, results: readonly BookIdentity[]): Book[] {
  const found = new Set(books.filter((b) => matchesFilters(b, { ...emptyFilters(), search: text })))
  for (const result of results) {
    const book = findDuplicate(result, books)
    if (book) {
      found.add(book)
    }
  }
  return [...found].sort((a, b) => compareNames(a.title, b.title))
}

/**
 * Counts the volumes read of a saga.
 * In: a row of the Sagas view. Out: « 3 lus » or, when the user typed a
 * number of volumes, « 1 lu sur 5 ». Beside a total, a volume counts once, and
 * one such as 1.5 does not count: it is not one of the five. Effects: none.
 */
export function readCount({ saga, volumes }: SagaRow): string {
  const read = volumes.filter((v) => v.book?.status === 'lu').map((v) => v.volume)
  if (saga.total === undefined) {
    return `${read.length} ${read.length > 1 ? 'lus' : 'lu'}`
  }
  const whole = volumes.flatMap((v) => (v.volume !== undefined && Number.isInteger(v.volume) ? [v.volume] : []))
  const total = Math.max(saga.total, ...whole)
  const numbered = new Set(read.filter((v) => v !== undefined && Number.isInteger(v) && v >= 1)).size
  const unnumbered = read.filter((v) => v === undefined).length
  const count = Math.min(numbered + unnumbered, total)
  return `${count} ${count > 1 ? 'lus' : 'lu'} sur ${total}`
}

/** A book and the saga guessed from its title. */
export interface SagaProposal {
  book: Book
  guess: SagaGuess
}

/**
 * Lists the sagas to confirm on the Sagas view.
 * In: every book. Out: the books whose title gives a saga, by saga, then by
 * volume. Effects: none.
 */
export function sagaProposals(books: readonly Book[]): SagaProposal[] {
  return books
    .flatMap((book) => {
      const guess = sagaToPropose(book)
      return guess ? [{ book, guess }] : []
    })
    .sort((a, b) => compareNames(a.guess.name, b.guess.name) || a.guess.volume - b.guess.volume)
}

/**
 * Checks the name of a new or renamed saga: not empty, and unique, ignoring case,
 * accents and spaces.
 * In: the typed name, every saga, and the id of the saga being renamed, if any.
 * Out: 'empty', 'taken' or undefined. Effects: none.
 */
export function checkSagaName(name: string, sagas: readonly Saga[], ownId?: string): NameProblem {
  if (normalizeForComparison(name) === '') {
    return 'empty'
  }
  return findSaga(sagas.filter((s) => s.id !== ownId), name) ? 'taken' : undefined
}

/** Compares two names from A to Z. In: the names. Out: a sort order. Effects: none. */
function compareNames(a: string, b: string): number {
  return a.localeCompare(b, 'fr', { sensitivity: 'base', numeric: true })
}
