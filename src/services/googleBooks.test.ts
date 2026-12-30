import { describe, expect, it } from 'vitest'
import {
  BookSearchError,
  buildSearchUrl,
  checkApiKey,
  coverFromImageLinks,
  isSearchable,
  loadMoreBooks,
  mergeResults,
  parseSearchResponse,
  parseVolume,
  searchBooks,
  searchBooksByText,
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
    expect(url.searchParams.get('startIndex')).toBe('0')
    expect(url.searchParams.get('printType')).toBe('books')
  })

  it('adds the API key only when there is one', () => {
    expect(new URL(buildSearchUrl({ title: 'Dune', author: '' }, 'strict', 0, 'k1')).searchParams.get('key')).toBe('k1')
    expect(new URL(buildSearchUrl({ title: 'Dune', author: '' }, 'strict', 0, '')).searchParams.has('key')).toBe(false)
  })

  it('searches every word anywhere in relaxed mode, from the given index', () => {
    const url = new URL(buildSearchUrl({ title: 'pasee mirroir', author: 'dabos' }, 'relaxed', 40))
    expect(url.searchParams.get('q')).toBe('pasee mirroir dabos')
    expect(url.searchParams.get('startIndex')).toBe('40')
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

/** Builds a page of n fake volumes with ids prefix0, prefix1… */
function volumes(prefix: string, n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, volumeInfo: { title: `Livre ${i}` } }))
}

/** Fake fetch answering according to the request URL. */
function routedFetch(answer: (url: URL) => unknown): FetchFunction & { calls: URL[] } {
  const calls: URL[] = []
  const fn = async (url: string) => {
    const parsed = new URL(url)
    calls.push(parsed)
    return new Response(JSON.stringify(answer(parsed)), { status: 200 })
  }
  return Object.assign(fn, { calls })
}

describe('searchBooksByText', () => {
  it('searches the words anywhere, in one request', async () => {
    const fetchFn = routedFetch(() => ({ totalItems: 1, items: [frenchVolume] }))
    const page = await searchBooksByText('dabos hiver', { apiKey: '', fetchFn })
    expect(fetchFn.calls.map((u) => u.searchParams.get('q'))).toEqual(['dabos hiver'])
    expect(page.results.map((r) => r.googleBooksId)).toEqual(['fr123'])
  })

  it('does not call the network for a blank text', async () => {
    const fetchFn = fakeFetch({ items: [] })
    expect((await searchBooksByText(' ', { fetchFn })).results).toEqual([])
    expect(fetchFn.calls).toHaveLength(0)
  })
})

describe('searchBooks', () => {
  it('calls Google Books in strict mode and returns the first page', async () => {
    const fetchFn = routedFetch(() => ({ totalItems: 2, items: [frenchVolume, englishVolume] }))
    const page = await searchBooks({ title: 'fiancés', author: '' }, { apiKey: '', fetchFn })
    expect(fetchFn.calls).toHaveLength(1)
    expect(fetchFn.calls[0]?.searchParams.get('q')).toBe('intitle:fiancés')
    expect(fetchFn.calls[0]?.searchParams.has('key')).toBe(false)
    expect(page.results).toHaveLength(2)
    expect(page.mode).toBe('strict')
    expect(page.hasMore).toBe(false)
  })

  it('finds books from an author name only', async () => {
    const fetchFn = routedFetch(() => ({ totalItems: 1, items: [frenchVolume] }))
    const page = await searchBooks({ title: '', author: 'Christelle Dabos' }, { apiKey: '', fetchFn })
    expect(fetchFn.calls[0]?.searchParams.get('q')).toBe('inauthor:Christelle inauthor:Dabos')
    expect(page.results[0]?.authors).toEqual(['Christelle Dabos'])
  })

  it('sends the API key when one is given', async () => {
    const fetchFn = routedFetch(() => ({ items: [] }))
    await searchBooks({ title: 'dune', author: '' }, { apiKey: 'abc123', fetchFn })
    expect(fetchFn.calls[0]?.searchParams.get('key')).toBe('abc123')
  })

  it('falls back on the relaxed search when the strict one finds nothing', async () => {
    const fetchFn = routedFetch((url) =>
      url.searchParams.get('q')?.includes('intitle:') ? { totalItems: 0 } : { totalItems: 1, items: [frenchVolume] },
    )
    const page = await searchBooks({ title: 'fiancés hivre', author: 'dabo' }, { apiKey: '', fetchFn })
    expect(fetchFn.calls.map((u) => u.searchParams.get('q'))).toEqual([
      'intitle:fiancés intitle:hivre inauthor:dabo',
      'fiancés hivre dabo',
    ])
    expect(page.mode).toBe('relaxed')
    expect(page.results.map((r) => r.googleBooksId)).toEqual(['fr123'])
  })

  it('says there is more when a full page is returned', async () => {
    const fetchFn = routedFetch(() => ({ totalItems: 500, items: volumes('a', 20) }))
    const page = await searchBooks({ title: 'amour', author: '' }, { apiKey: '', fetchFn })
    expect(page.hasMore).toBe(true)
    expect(page.nextIndex).toBe(20)
  })

  it('does not call the network for a blank query', async () => {
    const fetchFn = fakeFetch({ items: [] })
    const page = await searchBooks({ title: '', author: ' ' }, { fetchFn })
    expect(page.results).toEqual([])
    expect(page.hasMore).toBe(false)
    expect(fetchFn.calls).toHaveLength(0)
  })

  it('throws BookSearchError when the API answers an error', async () => {
    await expect(
      searchBooks({ title: 'x', author: '' }, { fetchFn: fakeFetch({ error: {} }, 429) }),
    ).rejects.toBeInstanceOf(BookSearchError)
  })

  it('throws BookSearchError when the network fails', async () => {
    const offline: FetchFunction = async () => {
      throw new TypeError('Failed to fetch')
    }
    await expect(searchBooks({ title: 'x', author: '' }, { fetchFn: offline })).rejects.toBeInstanceOf(
      BookSearchError,
    )
  })

  it('throws BookSearchError on invalid JSON', async () => {
    const broken: FetchFunction = async () => new Response('<html>', { status: 200 })
    await expect(searchBooks({ title: 'x', author: '' }, { fetchFn: broken })).rejects.toBeInstanceOf(
      BookSearchError,
    )
  })

  it('lets an abort through unchanged', async () => {
    const controller = new AbortController()
    const abortError = new DOMException('Aborted', 'AbortError')
    const aborting: FetchFunction = async () => {
      controller.abort()
      throw abortError
    }
    await expect(
      searchBooks({ title: 'x', author: '' }, { fetchFn: aborting, signal: controller.signal }),
    ).rejects.toBe(abortError)
  })
})

describe('loadMoreBooks', () => {
  it('loads pages of 20 in the same mode, and stops at 100 results', async () => {
    const fetchFn = routedFetch((url) => ({
      totalItems: 1000,
      items: volumes(`p${url.searchParams.get('startIndex')}-`, 20),
    }))
    const query = { title: 'amour', author: '' }
    let page = await searchBooks(query, { apiKey: '', fetchFn })
    let shown = page.results
    while (page.hasMore) {
      page = await loadMoreBooks(query, page, { apiKey: '', fetchFn })
      shown = mergeResults(shown, page.results)
    }
    expect(shown).toHaveLength(100)
    expect(fetchFn.calls.map((u) => u.searchParams.get('startIndex'))).toEqual(['0', '20', '40', '60', '80'])
    expect(fetchFn.calls.every((u) => u.searchParams.get('q') === 'intitle:amour')).toBe(true)
  })

  it('keeps the relaxed mode of the first page', async () => {
    const fetchFn = routedFetch(() => ({ totalItems: 50, items: volumes('r', 20) }))
    const first = { results: [], mode: 'relaxed' as const, nextIndex: 20, hasMore: true }
    await loadMoreBooks({ title: 'amour', author: '' }, first, { apiKey: '', fetchFn })
    expect(fetchFn.calls[0]?.searchParams.get('q')).toBe('amour')
    expect(fetchFn.calls[0]?.searchParams.get('startIndex')).toBe('20')
  })

  it('stops when Google has no more results', async () => {
    const fetchFn = routedFetch(() => ({ totalItems: 25, items: volumes('x', 5) }))
    const first = { results: [], mode: 'strict' as const, nextIndex: 20, hasMore: true }
    const next = await loadMoreBooks({ title: 'amour', author: '' }, first, { apiKey: '', fetchFn })
    expect(next.hasMore).toBe(false)
    const none = await loadMoreBooks({ title: 'amour', author: '' }, next, { apiKey: '', fetchFn })
    expect(none.results).toEqual([])
    expect(fetchFn.calls).toHaveLength(1)
  })
})

describe('mergeResults', () => {
  it('appends only the books not shown yet', () => {
    const a = parseSearchResponse({ items: [frenchVolume] })
    const b = parseSearchResponse({ items: [frenchVolume, englishVolume] })
    expect(mergeResults(a, b).map((r) => r.googleBooksId)).toEqual(['fr123', 'en456'])
  })
})

describe('checkApiKey', () => {
  it('accepts a key that Google accepts, and sends that key', async () => {
    const fetchFn = fakeFetch({ items: [] })
    expect(await checkApiKey('k 1', fetchFn)).toBe('accepted')
    expect(new URL(fetchFn.calls[0]!).searchParams.get('key')).toBe('k 1')
  })

  it('refuses a wrong or forbidden key', async () => {
    for (const status of [400, 401, 403]) {
      expect(await checkApiKey('k1', fakeFetch({}, status))).toBe('refused')
    }
  })

  it('does not judge the key on another error or without network', async () => {
    expect(await checkApiKey('k1', fakeFetch({}, 429))).toBe('unknown')
    expect(await checkApiKey('k1', fakeFetch({}, 503))).toBe('unknown')
    expect(await checkApiKey('k1', () => Promise.reject(new TypeError('offline')))).toBe('unknown')
  })
})
