import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import { firstYearRead, withoutDateSentence, yearSentence, yearStatistics } from './statistics'
import type { Book, Tag } from './types'

/** Builds a book read. In: its title, its last day, other values. Out: the book. Effects: none. */
function read(title: string, endDate: string | undefined, more: Partial<Book> = {}): Book {
  return { ...createBook({ title, authors: [] }, title, '2026-01-01T10:00:00.000Z'), status: 'lu', endDate, ...more }
}

const tags: Tag[] = ['A', 'B', 'C', 'D', 'E', 'F'].map((name) => ({ id: name.toLowerCase(), name }))

describe('yearStatistics', () => {
  it('counts only the books read and finished that year', () => {
    const books = [
      read('a', '2026-01-31', { pageCount: 300, rating: 4 }),
      read('b', '2026-01-02', { rating: 4.5 }),
      read('c', '2026-12-31', { pageCount: 100, rating: 5 }),
      read('old', '2025-12-31', { pageCount: 999 }),
      read('no date', undefined, { pageCount: 999 }),
      read('abandoned', '2026-03-01', { status: 'dnf', pageCount: 999 }),
      read('reading', '2026-03-01', { status: 'en_cours', pageCount: 999 }),
    ]
    const result = yearStatistics(books, tags, 2026)
    expect(result).toMatchObject({ books: 3, pages: 400, rating: 4.5 })
    expect(result.months).toHaveLength(12)
    expect(result.months.filter((m) => m.books.length > 0).map((m) => [m.month, m.books.map((b) => b.title)])).toEqual([
      ['2026-01', ['b', 'a']],
      ['2026-12', ['c']],
    ])
  })

  it('rounds the average rating to one decimal and leaves it out without any', () => {
    const rated = [4, 4, 4.5].map((rating, i) => read(String(i), '2026-05-01', { rating }))
    expect(yearStatistics(rated, tags, 2026).rating).toBe(4.2)
    expect(yearStatistics([read('a', '2026-05-01')], tags, 2026)).not.toHaveProperty('rating')
  })

  it('groups the languages by main code, the unknown one last', () => {
    const books = [undefined, undefined, undefined, 'en-US', 'en', 'fr'].map((language, i) =>
      read(String(i), '2026-05-01', { language }),
    )
    expect(yearStatistics(books, tags, 2026).languages).toEqual([
      { key: 'en', name: 'Anglais', count: 2 },
      { key: 'fr', name: 'Français', count: 1 },
      { key: '', name: 'Sans langue', count: 3 },
    ])
  })

  it('keeps the five most frequent tags, by name between equals, without the deleted ones', () => {
    const books = [
      read('1', '2026-05-01', { tagIds: ['f', 'e', 'd', 'deleted'] }),
      read('2', '2026-05-02', { tagIds: ['f', 'c', 'b', 'a', 'deleted'] }),
    ]
    expect(yearStatistics(books, tags, 2026).tags.map((t) => [t.name, t.count])).toEqual([
      ['F', 2],
      ['A', 1],
      ['B', 1],
      ['C', 1],
      ['D', 1],
    ])
  })
})

describe('firstYearRead', () => {
  it('finds the oldest year of a book read, or the current one', () => {
    expect(firstYearRead([read('a', '2024-02-01'), read('b', '2025-02-01')], 2026)).toBe(2024)
    expect(firstYearRead([read('a', '2020-02-01', { status: 'dnf' }), read('b', undefined)], 2026)).toBe(2026)
  })
})

describe('yearSentence', () => {
  it('leaves out what is unknown', () => {
    const sentence = (books: Book[]) => yearSentence(yearStatistics(books, tags, 2026)).replace(/\s/g, ' ')
    expect(sentence([])).toBe('Aucun livre lu.')
    expect(sentence([read('a', '2026-05-01')])).toBe('1 livre lu.')
    expect(
      sentence([read('a', '2026-05-01', { pageCount: 4000, rating: 4 }), read('b', '2026-05-02', { pageCount: 230, rating: 4.5 })]),
    ).toBe('2 livres lus, 4 230 pages, note moyenne de 4,3.')
  })
})

describe('withoutDateSentence', () => {
  it('counts the books read without an end date', () => {
    expect(withoutDateSentence([read('a', '2026-05-01'), read('b', undefined, { status: 'dnf' })])).toBeUndefined()
    expect(withoutDateSentence([read('a', undefined)])).toBe('1 livre lu sans date de fin n’est compté dans aucune année.')
    expect(withoutDateSentence([read('a', undefined), read('b', undefined)])).toBe(
      '2 livres lus sans date de fin ne sont comptés dans aucune année.',
    )
  })
})
