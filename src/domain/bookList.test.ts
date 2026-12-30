import { describe, expect, it } from 'vitest'
import { createBook, type NewBookInput } from './book'
import {
  authorSortKey,
  changeTab,
  defaultBookListState,
  emptyFilters,
  formatRating,
  hasActiveFilters,
  isInTab,
  matchesFilters,
  parseBookListState,
  serializeBookListState,
  sortBooks,
  sortsOf,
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
    expect(matchesFilters(b, { ...emptyFilters(), search: 'dabos' })).toBe(true)
    expect(matchesFilters(b, { ...emptyFilters(), search: 'CHRISTÉLLE' })).toBe(true)
    expect(matchesFilters(b, { ...emptyFilters(), search: 'Maas' })).toBe(false)
  })

  it('finds a title from part of it, ignoring case, accents and spaces', () => {
    const b = book('Orgueil et préjugés', { authors: ['Jane Austen'] })
    expect(matchesFilters(b, { ...emptyFilters(), search: 'PREJUGES' })).toBe(true)
    expect(matchesFilters(b, { ...emptyFilters(), search: 'orgueil  et' })).toBe(true)
    expect(matchesFilters(b, { ...emptyFilters(), search: 'Emma' })).toBe(false)
  })

  it('never matches a text spread over the title and the author', () => {
    const b = book('Emma', { authors: ['Jane Austen'] })
    expect(matchesFilters(b, { ...emptyFilters(), search: 'emmajane' })).toBe(false)
  })

  it('ignores a search made of spaces only', () => {
    expect(matchesFilters(book('a'), { ...emptyFilters(), search: '   ' })).toBe(true)
  })

  it('combines every filter', () => {
    const b = book('a', { authors: ['Sarah J. Maas'], tagIds: ['fae'] })
    const filters = { tagIds: ['fae'], search: 'maas' }
    expect(matchesFilters(b, filters)).toBe(true)
    expect(matchesFilters(b, { ...filters, search: 'hugo' })).toBe(false)
    expect(matchesFilters(b, { ...filters, tagIds: ['fae', 'x'] })).toBe(false)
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
      [
        book('none', { status: 'lu' }),
        book('low', { status: 'lu', rating: 1.5 }),
        book('top', { status: 'lu', rating: 5 }),
        book('mid', { status: 'lu', rating: 3 }),
      ],
      'rating',
    )
    expect(ids(sorted)).toEqual(['top', 'mid', 'low', 'none'])
  })

  it('treats a book that is no longer « lu » as unrated', () => {
    const sorted = sortBooks(
      [book('reread', { status: 'en_cours', rating: 5 }), book('read', { status: 'lu', rating: 2 })],
      'rating',
    )
    expect(ids(sorted)).toEqual(['read', 'reread'])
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
      book('Dune', { status: 'lu', tagIds: ['sf'] }),
      book('Babel', { status: 'lu', tagIds: ['sf'] }),
      book('Fourth Wing', { status: 'voulu', tagIds: ['sf'] }),
      book('Les Misérables', { status: 'lu' }),
    ]
    const state: BookListState = {
      tab: 'lu',
      filters: { ...emptyFilters(), tagIds: ['sf'] },
      sort: 'title',
    }
    expect(ids(visibleBooks(books, state))).toEqual(['Babel', 'Dune'])
  })
})

describe('tabCounts', () => {
  it('counts the filtered books of each tab', () => {
    const books = [
      book('a', { status: 'lu', tagIds: ['x'] }),
      book('b', { status: 'lu' }),
      book('c', { status: 'voulu', tagIds: ['x'] }),
    ]
    expect(tabCounts(books, { ...emptyFilters(), tagIds: ['x'] })).toEqual({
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
    expect(hasActiveFilters({ ...emptyFilters(), search: '  ' })).toBe(false)
    expect(hasActiveFilters({ ...emptyFilters(), tagIds: ['x'] })).toBe(true)
    expect(hasActiveFilters({ ...emptyFilters(), search: 'hugo' })).toBe(true)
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
      filters: { tagIds: ['t1', 't2'], search: 'Maas' },
      sort: 'rating',
    }
    expect(parseBookListState(serializeBookListState(state))).toEqual(state)
  })

  it('ignores unknown or malformed values', () => {
    const state = parseBookListState(new URLSearchParams('statut=lol&tri=price&tags=,a,,a'))
    expect(state).toEqual({ ...defaultBookListState(), filters: { ...emptyFilters(), tagIds: ['a'] } })
  })
})

describe('reading order', () => {
  it('is only offered for the books to read, and by default', () => {
    expect(sortsOf('a_lire').map((s) => s.key)).toContain('plan')
    expect(sortsOf('lu').map((s) => s.key)).not.toContain('plan')
    expect(parseBookListState(new URLSearchParams('statut=a_lire')).sort).toBe('plan')
    expect(parseBookListState(new URLSearchParams('statut=lu&tri=plan')).sort).toBe('createdAt')
  })

  it('comes with the TBR tab and leaves with it', () => {
    const lus: BookListState = { ...defaultBookListState(), tab: 'lu', sort: 'title' }
    const tbr = changeTab(lus, 'a_lire')
    expect(tbr.sort).toBe('plan')
    expect(changeTab(tbr, 'lu').sort).toBe('createdAt')
    expect(changeTab(lus, 'tous').sort).toBe('title')
  })
})
