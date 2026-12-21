import { describe, expect, it } from 'vitest'
import {
  BookSearchError,
  buildSearchUrl,
  coverFromImageLinks,
  isSearchable,
  parseSearchResponse,
  parseVolume,
  searchBooks,
  type FetchFunction,
} from './googleBooks'

// Simulated answers, shaped like the real Google Books volumes endpoint.
const frenchVolume = {
  kind: 'books#volume',
  id: 'fr123',
  volumeInfo: {
    title: 'Les Fiancés de l’hiver',
    authors: ['Christelle Dabos'],
    publishedDate: '2013-06-06',
    description: 'Sous son unique paire de lunettes…',
    pageCount: 528,
    language: 'fr',
    imageLinks: {
      smallThumbnail: 'http://books.google.com/books/content?id=fr123&printsec=frontcover&img=1&zoom=5&edge=curl&source=gbs_api',
      thumbnail: 'http://books.google.com/books/content?id=fr123&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api',
    },
  },
}
const englishVolume = {
  id: 'en456',
  volumeInfo: { title: 'Fourth Wing', authors: ['Rebecca Yarros'], language: 'en', publishedDate: '2023' },
}

/** Builds a fake fetch that records the URL and returns the given answer. */
function fakeFetch(body: unknown, status = 200): FetchFunction & { calls: string[] } {
  const calls: string[] = []
  const fn = async (url: string) => {
    calls.push(url)
    return new Response(JSON.stringify(body), { status })
  }
  return Object.assign(fn, { calls })
}

describe('isSearchable', () => {
  it('needs a title or an author', () => {
    expect(isSearchable({ title: ' ', author: '' })).toBe(false)
    expect(isSearchable({ title: 'Dune', author: '' })).toBe(true)
    expect(isSearchable({ title: '', author: 'Herbert' })).toBe(true)
  })
})

describe('buildSearchUrl', () => {
  it('searches each title word in titles and each author word in authors', () => {
    const url = new URL(buildSearchUrl({ title: ' La  Passe-miroir ', author: 'Dabos' }))
    expect(url.origin + url.pathname).toBe('https://www.googleapis.com/books/v1/volumes')
    expect(url.searchParams.get('q')).toBe('intitle:La intitle:Passe-miroir inauthor:Dabos')
    expect(url.searchParams.get('maxResults')).toBe('20')
    expect(url.searchParams.get('printType')).toBe('books')
  })

  it('adds the API key only when there is one', () => {
    expect(new URL(buildSearchUrl({ title: 'Dune', author: '' }, 'k1')).searchParams.get('key')).toBe('k1')
    expect(new URL(buildSearchUrl({ title: 'Dune', author: '' }, '')).searchParams.has('key')).toBe(false)
  })

  it('works with an author only', () => {
    const url = new URL(buildSearchUrl({ title: '', author: 'Sarah J. Maas' }))
    expect(url.searchParams.get('q')).toBe('inauthor:Sarah inauthor:J. inauthor:Maas')
  })
})

describe('coverFromImageLinks', () => {
  it('uses the thumbnail over https without the curl effect', () => {
    expect(coverFromImageLinks(frenchVolume.volumeInfo.imageLinks)).toBe(
      'https://books.google.com/books/content?id=fr123&printsec=frontcover&img=1&zoom=1&source=gbs_api',
    )
  })
  it('falls back on the small thumbnail, or nothing', () => {
    expect(coverFromImageLinks({ smallThumbnail: 'https://x/s.jpg' })).toBe('https://x/s.jpg')
    expect(coverFromImageLinks(undefined)).toBeUndefined()
  })
})

describe('parseVolume', () => {
  it('reads every useful field of a French book', () => {
    expect(parseVolume(frenchVolume)).toEqual({
      googleBooksId: 'fr123',
      title: 'Les Fiancés de l’hiver',
      authors: ['Christelle Dabos'],
      coverUrl: 'https://books.google.com/books/content?id=fr123&printsec=frontcover&img=1&zoom=1&source=gbs_api',
      pageCount: 528,
      language: 'fr',
      publishedDate: '2013-06-06',
      description: 'Sous son unique paire de lunettes…',
    })
  })

  it('leaves missing fields absent', () => {
    expect(parseVolume(englishVolume)).toEqual({
      googleBooksId: 'en456',
      title: 'Fourth Wing',
      authors: ['Rebecca Yarros'],
      language: 'en',
      publishedDate: '2023',
    })
  })

  it('accepts a book without authors', () => {
    expect(parseVolume({ id: 'x', volumeInfo: { title: 'Anonyme' } })?.authors).toEqual([])
  })

  it('rejects entries without id or title, and odd values', () => {
    expect(parseVolume({ volumeInfo: { title: 'X' } })).toBeNull()
    expect(parseVolume({ id: 'x', volumeInfo: { title: '  ' } })).toBeNull()
    expect(parseVolume({ id: 'x' })).toBeNull()
    expect(parseVolume('nope')).toBeNull()
    expect(parseVolume({ id: 'x', volumeInfo: { title: 'X', pageCount: 0, authors: [1, 'A'] } })).toEqual({
      googleBooksId: 'x',
      title: 'X',
      authors: ['A'],
    })
  })
})

describe('parseSearchResponse', () => {
  it('returns an empty list when there is no result', () => {
    expect(parseSearchResponse({ kind: 'books#volumes', totalItems: 0 })).toEqual([])
    expect(parseSearchResponse(null)).toEqual([])
  })

  it('keeps each id once and skips invalid entries', () => {
    const results = parseSearchResponse({ items: [frenchVolume, { id: 'bad' }, englishVolume, frenchVolume] })
    expect(results.map((r) => r.googleBooksId)).toEqual(['fr123', 'en456'])
  })
})

describe('searchBooks', () => {
  it('calls Google Books and returns the parsed results', async () => {
    const fetchFn = fakeFetch({ items: [frenchVolume, englishVolume] })
    const results = await searchBooks({ title: 'fiancés', author: '' }, { apiKey: '', fetchFn })
    expect(fetchFn.calls).toHaveLength(1)
    expect(fetchFn.calls[0]).toContain('intitle%3Afianc%C3%A9s')
    expect(results).toHaveLength(2)
    expect(new URL(fetchFn.calls[0] ?? '').searchParams.has('key')).toBe(false)
  })

  it('sends the API key when one is given', async () => {
    const fetchFn = fakeFetch({ items: [] })
    await searchBooks({ title: 'dune', author: '' }, { apiKey: 'abc123', fetchFn })
    expect(new URL(fetchFn.calls[0] ?? '').searchParams.get('key')).toBe('abc123')
  })

  it('does not call the network for a blank query', async () => {
    const fetchFn = fakeFetch({ items: [] })
    expect(await searchBooks({ title: '', author: ' ' }, { fetchFn })).toEqual([])
    expect(fetchFn.calls).toHaveLength(0)
  })

  it('throws BookSearchError when the API answers an error', async () => {
    await expect(searchBooks({ title: 'x', author: '' }, { fetchFn: fakeFetch({ error: {} }, 429) })).rejects.toBeInstanceOf(
      BookSearchError,
    )
  })

  it('throws BookSearchError when the network fails', async () => {
    const offline: FetchFunction = async () => {
      throw new TypeError('Failed to fetch')
    }
    await expect(searchBooks({ title: 'x', author: '' }, { fetchFn: offline })).rejects.toBeInstanceOf(BookSearchError)
  })

  it('throws BookSearchError on invalid JSON', async () => {
    const broken: FetchFunction = async () => new Response('<html>', { status: 200 })
    await expect(searchBooks({ title: 'x', author: '' }, { fetchFn: broken })).rejects.toBeInstanceOf(BookSearchError)
  })

  it('lets an abort through unchanged', async () => {
    const controller = new AbortController()
    const abortError = new DOMException('Aborted', 'AbortError')
    const aborting: FetchFunction = async () => {
      controller.abort()
      throw abortError
    }
    await expect(searchBooks({ title: 'x', author: '' }, { fetchFn: aborting, signal: controller.signal })).rejects.toBe(abortError)
  })
})
