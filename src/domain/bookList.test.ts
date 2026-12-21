import { describe, expect, it } from 'vitest'
import { createBook, type NewBookInput } from './book'
import {
  authorSortKey,
  defaultBookListState,
  emptyFilters,
  formatRating,
  hasActiveFilters,
  isInTab,
  languageLabel,
  libraryLanguages,
  matchesFilters,
  parseBookListState,
  serializeBookListState,
  sortBooks,
  tabCounts,
  visibleBooks,
  type BookListState,
} from './bookList'
import type { Book } from './types'

function book(id: string, input: Partial<NewBookInput> = {}, createdAt = '2026-01-01T00:00:00.000Z'): Book {
  return createBook({ title: id, authors: [], ...input }, id, createdAt)
}

const ids = (books: readonly Book[]) => books.map((b) => b.id)

describe('isInTab', () => {
  it('puts every book in « Tous »', () => {
    expect(isInTab(book('a', { status: 'dnf' }), 'tous')).toBe(true)
  })

  it('matches the status of the tab', () => {
    expect(isInTab(book('a', { status: 'lu' }), 'lu')).toBe(true)
    expect(isInTab(book('a', { status: 'lu' }), 'en_cours')).toBe(false)
  })
})

describe('matchesFilters', () => {
  it('lets every book through without filters', () => {
    expect(matchesFilters(book('a'), emptyFilters())).toBe(true)
  })

  it('requires ALL the chosen tags', () => {
    const b = book('a', { tagIds: ['romance', 'fae', 'slowburn'] })
    expect(matchesFilters(b, { ...emptyFilters(), tagIds: ['romance', 'fae'] })).toBe(true)
    expect(matchesFilters(b, { ...emptyFilters(), tagIds: ['romance', 'thriller'] })).toBe(false)
  })

  it('finds an author from part of the name, ignoring case and accents', () => {
    const b = book('a', { authors: ['Holly Black', 'Christelle Dabos'] })
    expect(matchesFilters(b, { ...emptyFilters(), author: 'dabos' })).toBe(true)
    expect(matchesFilters(b, { ...emptyFilters(), author: 'CHRISTÉLLE' })).toBe(true)
    expect(matchesFilters(b, { ...emptyFilters(), author: 'Maas' })).toBe(false)
  })

  it('ignores an author filter made of spaces only', () => {
    expect(matchesFilters(book('a'), { ...emptyFilters(), author: '   ' })).toBe(true)
  })

  it('filters on the language, whatever its case', () => {
    const b = book('a', { language: 'FR' })
    expect(matchesFilters(b, { ...emptyFilters(), language: 'fr' })).toBe(true)
    expect(matchesFilters(b, { ...emptyFilters(), language: 'en' })).toBe(false)
    expect(matchesFilters(book('b'), { ...emptyFilters(), language: 'fr' })).toBe(false)
  })

  it('keeps books rated at least the minimum, and drops unrated ones', () => {
    const filters = { ...emptyFilters(), minRating: 4 }
    expect(matchesFilters(book('a', { rating: 4 }), filters)).toBe(true)
    expect(matchesFilters(book('a', { rating: 4.5 }), filters)).toBe(true)
    expect(matchesFilters(book('a', { rating: 3.5 }), filters)).toBe(false)
    expect(matchesFilters(book('a'), filters)).toBe(false)
  })

  it('combines every filter', () => {
    const b = book('a', { authors: ['Sarah J. Maas'], language: 'en', rating: 5, tagIds: ['fae'] })
    const filters = { tagIds: ['fae'], author: 'maas', language: 'en', minRating: 4.5 }
    expect(matchesFilters(b, filters)).toBe(true)
    expect(matchesFilters(b, { ...filters, language: 'fr' })).toBe(false)
  })
})

describe('authorSortKey', () => {
  it('takes the last name', () => {
    expect(authorSortKey('Sarah J. Maas')).toBe('Maas')
    expect(authorSortKey(' Homère ')).toBe('Homère')
  })
})

describe('sortBooks', () => {
  it('sorts by title like a French reader, without changing the input', () => {
    const input = [book('Zèbre'), book('éclat'), book('Abeille'), book('Eau')]
    const sorted = sortBooks(input, 'title')
    expect(ids(sorted)).toEqual(['Abeille', 'Eau', 'éclat', 'Zèbre'])
    expect(ids(input)).toEqual(['Zèbre', 'éclat', 'Abeille', 'Eau'])
  })

  it('sorts numbers in titles naturally', () => {
    expect(ids(sortBooks([book('Tome 10'), book('Tome 2')], 'title'))).toEqual(['Tome 2', 'Tome 10'])
  })

  it('sorts by the last name of the first author, books without author last, then by title', () => {
    const sorted = sortBooks(
      [
        book('b', { authors: ['Victor Hugo'] }),
        book('nobody'),
        book('a', { authors: ['Émile Zola'] }),
        book('c', { authors: ['Albert Camus'] }),
        book('a2', { authors: ['Albert Camus'] }),
      ],
      'author',
    )
    expect(ids(sorted)).toEqual(['a2', 'c', 'b', 'a', 'nobody'])
  })

  it('sorts by rating, best first, unrated last', () => {
    const sorted = sortBooks(
      [book('none'), book('low', { rating: 1.5 }), book('top', { rating: 5 }), book('mid', { rating: 3 })],
      'rating',
    )
    expect(ids(sorted)).toEqual(['top', 'mid', 'low', 'none'])
  })

  it('sorts by date added, most recent first, ties by title', () => {
    const sorted = sortBooks(
      [
        book('old', {}, '2026-01-01T00:00:00.000Z'),
        book('new', {}, '2026-03-01T00:00:00.000Z'),
        book('b-same', {}, '2026-02-01T00:00:00.000Z'),
        book('a-same', {}, '2026-02-01T00:00:00.000Z'),
      ],
      'createdAt',
    )
    expect(ids(sorted)).toEqual(['new', 'a-same', 'b-same', 'old'])
  })
})

describe('visibleBooks', () => {
  it('applies the tab, the filters and the order', () => {
    const books = [
      book('Dune', { status: 'lu', language: 'en', rating: 4 }),
      book('Babel', { status: 'lu', language: 'en', rating: 5 }),
      book('Fourth Wing', { status: 'voulu', language: 'en' }),
      book('Les Misérables', { status: 'lu', language: 'fr', rating: 5 }),
    ]
    const state: BookListState = {
      tab: 'lu',
      filters: { ...emptyFilters(), language: 'en' },
      sort: 'title',
    }
    expect(ids(visibleBooks(books, state))).toEqual(['Babel', 'Dune'])
  })
})

describe('tabCounts', () => {
  it('counts the filtered books of each tab', () => {
    const books = [
      book('a', { status: 'lu', language: 'fr' }),
      book('b', { status: 'lu', language: 'en' }),
      book('c', { status: 'voulu', language: 'fr' }),
    ]
    expect(tabCounts(books, { ...emptyFilters(), language: 'fr' })).toEqual({
      tous: 2,
      voulu: 1,
      a_lire: 0,
      en_cours: 0,
      lu: 1,
      dnf: 0,
    })
  })
})

describe('hasActiveFilters', () => {
  it('is false for empty filters and true as soon as one is set', () => {
    expect(hasActiveFilters(emptyFilters())).toBe(false)
    expect(hasActiveFilters({ ...emptyFilters(), author: '  ' })).toBe(false)
    expect(hasActiveFilters({ ...emptyFilters(), tagIds: ['x'] })).toBe(true)
    expect(hasActiveFilters({ ...emptyFilters(), author: 'hugo' })).toBe(true)
    expect(hasActiveFilters({ ...emptyFilters(), language: 'fr' })).toBe(true)
    expect(hasActiveFilters({ ...emptyFilters(), minRating: 0.5 })).toBe(true)
  })
})

describe('languages', () => {
  it('lists distinct languages of the library, by French name', () => {
    const books = [book('a', { language: 'en' }), book('b', { language: 'FR' }), book('c'), book('d', { language: 'fr' })]
    expect(libraryLanguages(books)).toEqual(['en', 'fr'])
  })

  it('names known languages in French and shows others as capitals', () => {
    expect(languageLabel('fr')).toBe('Français')
    expect(languageLabel('en')).toBe('Anglais')
    expect(languageLabel('pt')).toBe('PT')
  })
})

describe('formatRating', () => {
  it('uses a French decimal comma', () => {
    expect(formatRating(4.5)).toBe('4,5')
    expect(formatRating(3)).toBe('3')
  })
})

describe('address state', () => {
  it('gives the default state for an empty address', () => {
    expect(parseBookListState(new URLSearchParams())).toEqual(defaultBookListState())
    expect(serializeBookListState(defaultBookListState()).toString()).toBe('')
  })

  it('round-trips a full state', () => {
    const state: BookListState = {
      tab: 'a_lire',
      filters: { tagIds: ['t1', 't2'], author: 'Maas', language: 'en', minRating: 3.5 },
      sort: 'rating',
    }
    expect(parseBookListState(serializeBookListState(state))).toEqual(state)
  })

  it('ignores unknown or malformed values', () => {
    const state = parseBookListState(new URLSearchParams('statut=lol&tri=price&note=7&tags=,a,,a'))
    expect(state).toEqual({ ...defaultBookListState(), filters: { ...emptyFilters(), tagIds: ['a'] } })
  })
})
