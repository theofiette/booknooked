// Logic of the book list page (project file, screen 2): status tabs,
// combined filters, sorting, and how they are kept in the address.
// Pure functions: no dependency on React or on the database.

import { normalizeForComparison } from './duplicates'
import type { Book, BookStatus } from './types'

/** A status tab: every book, or one status. */
export type BookListTab = 'tous' | BookStatus

/** The tabs, in display order, with their French labels. */
export const BOOK_LIST_TABS: readonly { tab: BookListTab; label: string }[] = [
  { tab: 'tous', label: 'Tous' },
  { tab: 'en_cours', label: 'En cours' },
  { tab: 'lu', label: 'Lus' },
  { tab: 'dnf', label: 'DNF' },
  { tab: 'voulu', label: 'Voulus' },
  { tab: 'a_lire', label: 'À lire' },
]

/** Sort orders offered to the user (directions: see sortBooks). */
export type BookSortKey = 'title' | 'author' | 'rating' | 'createdAt'

/** The sort orders, in display order, with their French labels. */
export const BOOK_SORTS: readonly { key: BookSortKey; label: string }[] = [
  { key: 'createdAt', label: 'Date d’ajout' },
  { key: 'title', label: 'Titre' },
  { key: 'author', label: 'Auteur' },
  { key: 'rating', label: 'Note' },
]

/** Combined filters: a book must match every filter that is set. */
export interface BookFilters {
  tagIds: string[] // the book must have ALL of them (validated decision)
  author: string // part of an author's name; '' = any author
  language: string // exact language code; '' = any language
  minRating?: number // books without a rating are left out when set
}

/** Everything the list page keeps in its address. */
export interface BookListState {
  tab: BookListTab
  filters: BookFilters
  sort: BookSortKey
}

export const DEFAULT_SORT: BookSortKey = 'createdAt'

/**
 * Builds the starting state of the list page.
 * In: nothing. Out: tab « Tous », no filter, sorted by date added.
 * Effects: none.
 */
export function defaultBookListState(): BookListState {
  return { tab: 'tous', filters: emptyFilters(), sort: DEFAULT_SORT }
}

/**
 * Builds a filter set that lets every book through.
 * In: nothing. Out: empty filters. Effects: none.
 */
export function emptyFilters(): BookFilters {
  return { tagIds: [], author: '', language: '' }
}

/**
 * Tells whether at least one filter is set.
 * In: the filters. Out: true if some books may be hidden by them.
 * Effects: none.
 */
export function hasActiveFilters(filters: BookFilters): boolean {
  return (
    filters.tagIds.length > 0 ||
    filters.author.trim() !== '' ||
    filters.language !== '' ||
    filters.minRating !== undefined
  )
}

/**
 * Tells whether a book belongs to a tab.
 * In: the book and the tab. Out: true for every book in « Tous », else
 * true when the statuses match. Effects: none.
 */
export function isInTab(book: Book, tab: BookListTab): boolean {
  return tab === 'tous' || book.status === tab
}

/**
 * Tells whether a book passes every filter.
 * In: the book and the filters. Out: true if it has all the chosen tags,
 * an author containing the typed text (case, accents and spaces ignored),
 * the chosen language, and at least the minimum rating. Effects: none.
 */
export function matchesFilters(book: Book, filters: BookFilters): boolean {
  if (!filters.tagIds.every((id) => book.tagIds.includes(id))) {
    return false
  }
  const author = normalizeForComparison(filters.author)
  if (author !== '' && !book.authors.some((a) => normalizeForComparison(a).includes(author))) {
    return false
  }
  if (filters.language !== '' && normalizeLanguage(book.language) !== filters.language) {
    return false
  }
  if (filters.minRating !== undefined && (book.rating ?? 0) < filters.minRating) {
    return false
  }
  return true
}

/**
 * Compares two texts the way a French reader expects (case and accents
 * ignored, « é » next to « e »).
 * In: two texts. Out: negative, zero or positive, like strcmp. Effects: none.
 */
function compareText(a: string, b: string): number {
  return a.localeCompare(b, 'fr', { sensitivity: 'base', numeric: true })
}

/**
 * Gives the part of an author's name used to sort by author: the last
 * word, i.e. the last name for « Prénom Nom » (Google Books' format).
 * In: a full name such as « Sarah J. Maas ». Out: « Maas ». Effects: none.
 */
export function authorSortKey(name: string): string {
  const words = name.trim().split(/\s+/u)
  return words[words.length - 1] ?? ''
}

/**
 * Sorts books without changing the given array.
 * In: the books and the sort key. Out: a new sorted array.
 * - title: A → Z;
 * - author: A → Z on the first author's last name (books without an
 *   author last);
 * - rating: best first, books without a rating last;
 * - createdAt: most recently added first.
 * Ties are broken by title, then by id, so the order never jumps.
 * Effects: none.
 */
export function sortBooks(books: readonly Book[], key: BookSortKey): Book[] {
  const byTitle = (a: Book, b: Book) => compareText(a.title, b.title) || compareText(a.id, b.id)
  const primary: Record<BookSortKey, (a: Book, b: Book) => number> = {
    title: () => 0,
    author: (a, b) => {
      const authorA = a.authors[0]
      const authorB = b.authors[0]
      if (authorA === undefined || authorB === undefined) {
        return (authorA === undefined ? 1 : 0) - (authorB === undefined ? 1 : 0)
      }
      return compareText(authorSortKey(authorA), authorSortKey(authorB)) || compareText(authorA, authorB)
    },
    rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
    createdAt: (a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0),
  }
  return [...books].sort((a, b) => primary[key](a, b) || byTitle(a, b))
}

/**
 * Computes the books shown by the list page.
 * In: every book and the page state. Out: the books of the tab that pass
 * every filter, in the chosen order. Effects: none.
 */
export function visibleBooks(books: readonly Book[], state: BookListState): Book[] {
  return sortBooks(
    books.filter((book) => isInTab(book, state.tab) && matchesFilters(book, state.filters)),
    state.sort,
  )
}

/**
 * Counts the books of each tab that pass the filters, so each tab shows
 * how many books it would display.
 * In: every book and the filters. Out: one count per tab. Effects: none.
 */
export function tabCounts(books: readonly Book[], filters: BookFilters): Record<BookListTab, number> {
  const counts: Record<BookListTab, number> = { tous: 0, voulu: 0, a_lire: 0, en_cours: 0, lu: 0, dnf: 0 }
  for (const book of books) {
    if (matchesFilters(book, filters)) {
      counts.tous += 1
      counts[book.status] += 1
    }
  }
  return counts
}

/**
 * Normalizes a language code so that « FR » and « fr » are the same.
 * In: a code, possibly missing. Out: the trimmed lowercase code, or ''.
 * Effects: none.
 */
export function normalizeLanguage(language: string | undefined): string {
  return (language ?? '').trim().toLowerCase()
}

/** French names of the most common language codes. */
const LANGUAGE_LABELS: Readonly<Record<string, string>> = {
  fr: 'Français',
  en: 'Anglais',
  es: 'Espagnol',
  de: 'Allemand',
  it: 'Italien',
  ja: 'Japonais',
}

/**
 * Gives the name shown for a language code.
 * In: a normalized code. Out: its French name when known, else the code
 * in capitals (e.g. « PT »). Effects: none.
 */
export function languageLabel(code: string): string {
  return LANGUAGE_LABELS[code] ?? code.toUpperCase()
}

/**
 * Lists the languages used in the library, for the language filter.
 * In: every book. Out: distinct normalized codes, sorted by their French
 * name; books without a language are ignored. Effects: none.
 */
export function libraryLanguages(books: readonly Book[]): string[] {
  const codes = new Set(books.map((b) => normalizeLanguage(b.language)).filter((c) => c !== ''))
  return [...codes].sort((a, b) => compareText(languageLabel(a), languageLabel(b)))
}

/** Minimum ratings offered by the filter: 0.5, 1, … 5. */
export const MIN_RATING_CHOICES: readonly number[] = Array.from({ length: 10 }, (_, i) => (i + 1) / 2)

/**
 * Writes a rating the French way.
 * In: a rating such as 4.5. Out: « 4,5 ». Effects: none.
 */
export function formatRating(rating: number): string {
  return String(rating).replace('.', ',')
}

/** Names of the address parameters (#/livres?statut=lu&tri=title…). */
const PARAMS = {
  tab: 'statut',
  tags: 'tags',
  author: 'auteur',
  language: 'langue',
  minRating: 'note',
  sort: 'tri',
} as const

/**
 * Reads the page state from the address, so that the browser's « back »
 * button brings the user back to the same tab, filters and order.
 * In: the query parameters. Out: the state; unknown or malformed values
 * fall back to their default. Effects: none.
 */
export function parseBookListState(params: URLSearchParams): BookListState {
  const state = defaultBookListState()
  const tab = params.get(PARAMS.tab)
  const found = BOOK_LIST_TABS.find((t) => t.tab === tab)
  if (found) {
    state.tab = found.tab
  }
  const sort = params.get(PARAMS.sort)
  const foundSort = BOOK_SORTS.find((s) => s.key === sort)
  if (foundSort) {
    state.sort = foundSort.key
  }
  const tags = params.get(PARAMS.tags)
  if (tags) {
    state.filters.tagIds = [...new Set(tags.split(',').filter((id) => id !== ''))]
  }
  state.filters.author = params.get(PARAMS.author) ?? ''
  state.filters.language = normalizeLanguage(params.get(PARAMS.language) ?? '')
  const rating = Number(params.get(PARAMS.minRating))
  if (MIN_RATING_CHOICES.includes(rating)) {
    state.filters.minRating = rating
  }
  return state
}

/**
 * Writes the page state into query parameters; default values are left
 * out so that a fresh list has a clean address.
 * In: the state. Out: the parameters. Effects: none.
 */
export function serializeBookListState(state: BookListState): URLSearchParams {
  const params = new URLSearchParams()
  if (state.tab !== 'tous') {
    params.set(PARAMS.tab, state.tab)
  }
  if (state.filters.tagIds.length > 0) {
    params.set(PARAMS.tags, state.filters.tagIds.join(','))
  }
  if (state.filters.author !== '') {
    params.set(PARAMS.author, state.filters.author)
  }
  if (state.filters.language !== '') {
    params.set(PARAMS.language, state.filters.language)
  }
  if (state.filters.minRating !== undefined) {
    params.set(PARAMS.minRating, String(state.filters.minRating))
  }
  if (state.sort !== DEFAULT_SORT) {
    params.set(PARAMS.sort, state.sort)
  }
  return params
}
