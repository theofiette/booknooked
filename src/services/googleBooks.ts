// Google Books search (public API, no key in V1).
// Isolated here so that another source (e.g. Open Library) can be added
// later behind the same result type.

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
  apiKey?: string // defaults to GOOGLE_BOOKS_API_KEY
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

export const GOOGLE_BOOKS_ENDPOINT = 'https://www.googleapis.com/books/v1/volumes'

/** Number of results asked for (the API's maximum is 40). */
export const MAX_RESULTS = 20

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
 * In: a searchable query and the API key (may be empty). Out: the URL;
 * every word of the title is searched in titles (intitle:) and every word
 * of the author in authors (inauthor:); the key is added when not empty.
 * Effects: none.
 */
export function buildSearchUrl(query: BookSearchQuery, apiKey = ''): string {
  const terms = [
    ...words(query.title).map((word) => `intitle:${word}`),
    ...words(query.author).map((word) => `inauthor:${word}`),
  ]
  const params = new URLSearchParams({
    q: terms.join(' '),
    maxResults: String(MAX_RESULTS),
    printType: 'books',
  })
  if (apiKey !== '') {
    params.set('key', apiKey)
  }
  return `${GOOGLE_BOOKS_ENDPOINT}?${params.toString()}`
}

/**
 * Searches books on Google Books.
 * In: the query, and options (API key, fetch function, abort signal).
 * Out: the books found (empty list if none, or if the query is blank),
 * without duplicate ids. Effects: network. Throws BookSearchError when the
 * network or the API fails (e.g. 429, quota exceeded), and the AbortError
 * when the signal aborts.
 */
export async function searchBooks(
  query: BookSearchQuery,
  options: SearchOptions = {},
): Promise<BookSearchResult[]> {
  const {
    apiKey = GOOGLE_BOOKS_API_KEY,
    fetchFn = (url: string, init?: RequestInit) => fetch(url, init),
    signal,
  } = options
  if (!isSearchable(query)) {
    return []
  }
  let response: Response
  try {
    response = await fetchFn(buildSearchUrl(query, apiKey), { signal })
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
  return parseSearchResponse(body)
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
