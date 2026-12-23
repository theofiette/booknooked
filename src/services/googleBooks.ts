// Google Books search (public API, with a browser key).
// Isolated here so that another source (e.g. Open Library) can be added
// later behind the same result type.

import { loadApiKey } from './apiKey'

/** What the user typed: a title, an author, or both. */
export interface BookSearchQuery {
  title: string
  author: string
}

/** One book found by the search, in the app's own shape. */
export interface BookSearchResult {
  googleBooksId: string
  title: string
  authors: string[]
  coverUrl?: string
  pageCount?: number
  language?: string
  publishedDate?: string
  description?: string
}

/** Thrown when the search cannot reach Google Books or gets an error. */
export class BookSearchError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'BookSearchError'
  }
}

/** The fetch function used for the request (replaced in tests). */
export type FetchFunction = (url: string, init?: RequestInit) => Promise<Response>

/** Options of a search; every field has a default. */
export interface SearchOptions {
  apiKey?: string // defaults to currentApiKey()
  fetchFn?: FetchFunction // defaults to the browser's fetch
  signal?: AbortSignal // aborts the request
}

/**
 * Browser API key, read at build time from VITE_GOOGLE_BOOKS_API_KEY
 * (.env.local on the dev machine, a GitHub secret for the deployment).
 * It is public by nature: Google restricts it to the app's addresses.
 * Empty when not configured: the request is then sent without a key.
 */
export const GOOGLE_BOOKS_API_KEY: string = import.meta.env.VITE_GOOGLE_BOOKS_API_KEY ?? ''

/**
 * Chooses the key used for a search.
 * In: the key saved in the settings and the build's key (read from the
 * browser and the build by default). Out: the saved key if there is one,
 * else the build's key (may be empty). Effects: none (reads localStorage).
 */
export function currentApiKey(saved = loadApiKey(), built = GOOGLE_BOOKS_API_KEY): string {
  return saved !== '' ? saved : built
}

export const GOOGLE_BOOKS_ENDPOINT = 'https://www.googleapis.com/books/v1/volumes'

/** Books asked for at each request (one "page" of results). */
export const PAGE_SIZE = 20

/** Most results shown for one search (5 pages). */
export const MAX_TOTAL_RESULTS = 100

/**
 * How the words are matched:
 * - strict: title words in titles (intitle:), author words in authors
 *   (inauthor:). Precise, but one wrong word gives nothing.
 * - relaxed: every word searched anywhere in the book, which lets Google
 *   tolerate more mistakes. Used when the strict search finds nothing.
 */
export type SearchMode = 'strict' | 'relaxed'

/** One page of results, and where the next page starts. */
export interface SearchPage {
  results: BookSearchResult[]
  mode: SearchMode // the mode that gave these results
  nextIndex: number // startIndex of the next page
  hasMore: boolean // false once MAX_TOTAL_RESULTS is reached or nothing is left
}

/**
 * Tells whether a query has something to search.
 * In: the query. Out: true if the title or the author is not blank.
 * Effects: none.
 */
export function isSearchable(query: BookSearchQuery): boolean {
  return query.title.trim() !== '' || query.author.trim() !== ''
}

/**
 * Builds the Google Books request address.
 * In: a searchable query, the match mode, the index of the first result
 * and the API key (may be empty). Out: the URL for one page of PAGE_SIZE
 * books; the key is added when not empty. Effects: none.
 */
export function buildSearchUrl(
  query: BookSearchQuery,
  mode: SearchMode = 'strict',
  startIndex = 0,
  apiKey = '',
): string {
  const titleWords = words(query.title)
  const authorWords = words(query.author)
  const terms =
    mode === 'strict'
      ? [
          ...titleWords.map((word) => `intitle:${word}`),
          ...authorWords.map((word) => `inauthor:${word}`),
        ]
      : [...titleWords, ...authorWords]
  const params = new URLSearchParams({
    q: terms.join(' '),
    startIndex: String(startIndex),
    maxResults: String(PAGE_SIZE),
    printType: 'books',
  })
  if (apiKey !== '') {
    params.set('key', apiKey)
  }
  return `${GOOGLE_BOOKS_ENDPOINT}?${params.toString()}`
}

/**
 * Searches books on Google Books: first page of results.
 * In: the query, and options (API key, fetch function, abort signal).
 * Out: the first page, from the strict search, or from the relaxed search
 * when the strict one finds nothing (empty page if the query is blank).
 * Effects: network (one or two requests). Throws BookSearchError when the
 * network or the API fails (e.g. 429, quota exceeded), and the AbortError
 * when the signal aborts.
 */
export async function searchBooks(
  query: BookSearchQuery,
  options: SearchOptions = {},
): Promise<SearchPage> {
  if (!isSearchable(query)) {
    return { results: [], mode: 'strict', nextIndex: 0, hasMore: false }
  }
  const strict = await fetchPage(query, 'strict', 0, options)
  if (strict.results.length > 0) {
    return strict
  }
  return fetchPage(query, 'relaxed', 0, options)
}

/**
 * Loads the page that follows a previous one (infinite scroll).
 * In: the same query, the previous page and the options.
 * Out: the next page, in the same mode; an empty page without request
 * when the previous one said there is nothing more. Effects: network.
 * Throws like searchBooks.
 */
export async function loadMoreBooks(
  query: BookSearchQuery,
  previous: SearchPage,
  options: SearchOptions = {},
): Promise<SearchPage> {
  if (!previous.hasMore) {
    return { ...previous, results: [] }
  }
  return fetchPage(query, previous.mode, previous.nextIndex, options)
}

/** What Google Books says of a key; 'unknown' when it could not be asked. */
export type ApiKeyCheck = 'accepted' | 'refused' | 'unknown'

/** Longest wait for the check of a key, in milliseconds. */
const KEY_CHECK_TIMEOUT = 8000

/**
 * Tests a key with a tiny search.
 * In: the key, and the fetch function (the browser's by default).
 * Out: 'refused' for a wrong key, or one not allowed at this address
 * (400, 401, 403); 'unknown' without network, after a too long wait or on
 * any other error (e.g. 429, quota exceeded). Never throws.
 * Effects: network (one request).
 */
export async function checkApiKey(
  apiKey: string,
  fetchFn: FetchFunction = (url, init) => fetch(url, init),
): Promise<ApiKeyCheck> {
  const params = new URLSearchParams({ q: 'livre', maxResults: '1', key: apiKey })
  try {
    const response = await fetchFn(`${GOOGLE_BOOKS_ENDPOINT}?${params.toString()}`, {
      signal: AbortSignal.timeout(KEY_CHECK_TIMEOUT),
    })
    if (response.ok) {
      return 'accepted'
    }
    return [400, 401, 403].includes(response.status) ? 'refused' : 'unknown'
  } catch {
    return 'unknown'
  }
}

/**
 * Appends a page of results to the ones already shown.
 * In: the results shown and the new ones. Out: a new list with the new
 * results that were not shown yet (Google may repeat a book across pages).
 * Effects: none.
 */
export function mergeResults(
  shown: readonly BookSearchResult[],
  added: readonly BookSearchResult[],
): BookSearchResult[] {
  const ids = new Set(shown.map((result) => result.googleBooksId))
  return [...shown, ...added.filter((result) => !ids.has(result.googleBooksId))]
}

/**
 * Requests one page from Google Books.
 * In: the query, the mode, the index of the first result and the options.
 * Out: the page. Effects: network. Throws like searchBooks.
 */
async function fetchPage(
  query: BookSearchQuery,
  mode: SearchMode,
  startIndex: number,
  options: SearchOptions,
): Promise<SearchPage> {
  const {
    apiKey = currentApiKey(),
    fetchFn = (url: string, init?: RequestInit) => fetch(url, init),
    signal,
  } = options
  let response: Response
  try {
    response = await fetchFn(buildSearchUrl(query, mode, startIndex, apiKey), { signal })
  } catch (error) {
    if (signal?.aborted) {
      throw error
    }
    throw new BookSearchError('Google Books is unreachable', { cause: error })
  }
  if (!response.ok) {
    throw new BookSearchError(`Google Books answered ${response.status}`)
  }
  let body: unknown
  try {
    body = await response.json()
  } catch (error) {
    throw new BookSearchError('Google Books sent invalid JSON', { cause: error })
  }
  const nextIndex = startIndex + PAGE_SIZE
  const rawCount = isRecord(body) && Array.isArray(body.items) ? body.items.length : 0
  const total = isRecord(body) && typeof body.totalItems === 'number' ? body.totalItems : undefined
  return {
    results: parseSearchResponse(body),
    mode,
    nextIndex,
    hasMore: rawCount > 0 && nextIndex < MAX_TOTAL_RESULTS && (total === undefined || nextIndex < total),
  }
}

/**
 * Reads the JSON answer of the volumes endpoint.
 * In: the decoded JSON. Out: the valid books, in order, each id once;
 * entries without an id or a title are skipped. Effects: none.
 */
export function parseSearchResponse(body: unknown): BookSearchResult[] {
  if (!isRecord(body) || !Array.isArray(body.items)) {
    return []
  }
  const seen = new Set<string>()
  const results: BookSearchResult[] = []
  for (const item of body.items) {
    const result = parseVolume(item)
    if (result && !seen.has(result.googleBooksId)) {
      seen.add(result.googleBooksId)
      results.push(result)
    }
  }
  return results
}

/**
 * Reads one volume of the answer.
 * In: one entry of `items`. Out: the book, or null if it has no id or no
 * title. Effects: none.
 */
export function parseVolume(item: unknown): BookSearchResult | null {
  if (!isRecord(item) || typeof item.id !== 'string' || !isRecord(item.volumeInfo)) {
    return null
  }
  const info = item.volumeInfo
  const title = stringOrUndefined(info.title)?.trim()
  if (!title) {
    return null
  }
  const authors = Array.isArray(info.authors)
    ? info.authors.filter((a): a is string => typeof a === 'string' && a.trim() !== '')
    : []
  const pageCount =
    typeof info.pageCount === 'number' && Number.isInteger(info.pageCount) && info.pageCount > 0
      ? info.pageCount
      : undefined
  const result: BookSearchResult = { googleBooksId: item.id, title, authors }
  const coverUrl = coverFromImageLinks(info.imageLinks)
  const language = stringOrUndefined(info.language)
  const publishedDate = stringOrUndefined(info.publishedDate)
  const description = stringOrUndefined(info.description)
  if (coverUrl) result.coverUrl = coverUrl
  if (pageCount) result.pageCount = pageCount
  if (language) result.language = language
  if (publishedDate) result.publishedDate = publishedDate
  if (description) result.description = description
  return result
}

/**
 * Picks the cover address of a volume.
 * In: the `imageLinks` object. Out: the thumbnail address over https,
 * without the page-curl effect, or undefined. Effects: none.
 */
export function coverFromImageLinks(imageLinks: unknown): string | undefined {
  if (!isRecord(imageLinks)) {
    return undefined
  }
  const url = stringOrUndefined(imageLinks.thumbnail) ?? stringOrUndefined(imageLinks.smallThumbnail)
  return url?.replace(/^http:\/\//, 'https://').replace(/&edge=curl/, '')
}

/**
 * Splits a text into words.
 * In: a text. Out: its non-empty words. Effects: none.
 */
function words(text: string): string[] {
  return text.split(/\s+/u).filter((word) => word !== '')
}

/**
 * Tells whether a JSON value is an object.
 * In: any value. Out: true for a non-null, non-array object. Effects: none.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Keeps a JSON value only if it is a non-empty string.
 * In: any value. Out: the string, or undefined. Effects: none.
 */
function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}
