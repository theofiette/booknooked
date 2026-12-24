import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import { busiestLabel, monthStatistics, parseMonth, withoutDateSentence, yearsRead, yearStatistics } from './statistics'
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

  it('keeps the five best rated books, the last finished first between equals', () => {
    const books = [
      read('old 5', '2026-01-05', { rating: 5 }),
      read('4', '2026-06-01', { rating: 4 }),
      read('same day B', '2026-05-01', { rating: 5 }),
      read('same day A', '2026-05-01', { rating: 5 }),
      read('4.5', '2026-02-01', { rating: 4.5 }),
      read('3', '2026-12-01', { rating: 3 }),
      read('not rated', '2026-12-02'),
    ]
    expect(yearStatistics(books, tags, 2026).best.map((b) => b.title)).toEqual(['same day A', 'same day B', 'old 5', '4.5', '4'])
  })

  it('keeps the five authors most read, from two books', () => {
    const by = (author: string, count: number) =>
      Array.from({ length: count }, (_, i) => read(`${author}${i}`, '2026-05-01', { authors: [author, author] }))
    const books = [...by('Zoé', 3), ...['F', 'E', 'D', 'C', 'B'].flatMap((a) => by(a, 2)), ...by('Once', 1)]
    expect(yearStatistics(books, tags, 2026).authors.map((a) => [a.name, a.count])).toEqual([
      ['Zoé', 3],
      ['B', 2],
      ['C', 2],
      ['D', 2],
      ['E', 2],
    ])
  })

  it('names one busiest month or two equal ones, not three', () => {
    const busiest = (...days: string[]) => yearStatistics(days.map((d) => read(d, d)), tags, 2026).busiest
    expect(busiest()).toBeUndefined()
    expect(busiest('2026-07-01', '2026-07-02', '2026-08-01')).toEqual({ months: ['2026-07'], books: 2 })
    expect(busiest('2026-07-01', '2026-08-01')).toEqual({ months: ['2026-07', '2026-08'], books: 1 })
    expect(busiest('2026-07-01', '2026-08-01', '2026-09-01')).toBeUndefined()
  })
})

describe('monthStatistics', () => {
  it('counts only the books of the month, first finished first, with three tags', () => {
    const books = [
      read('b', '2026-07-20', { pageCount: 200, rating: 4, tagIds: ['a', 'b', 'c', 'd'] }),
      read('a', '2026-07-02', { pageCount: 100, rating: 5, tagIds: ['d'] }),
      read('other month', '2026-08-01', { pageCount: 999, rating: 1 }),
      read('other year', '2025-07-02', { pageCount: 999, rating: 1 }),
    ]
    const result = monthStatistics(books, tags, '2026-07')
    expect(result).toMatchObject({ pages: 300, rating: 4.5, best: { title: 'a' } })
    expect(result.books.map((b) => b.title)).toEqual(['a', 'b'])
    expect(result.tags.map((t) => t.name)).toEqual(['D', 'A', 'B'])
  })

  it('has a best rated book only from two rated ones', () => {
    const books = [read('a', '2026-07-02', { rating: 5 }), read('b', '2026-07-03')]
    expect(monthStatistics(books, tags, '2026-07')).not.toHaveProperty('best')
    expect(monthStatistics([], tags, '2026-07')).toEqual({ books: [], pages: 0, tags: [] })
  })
})

describe('busiestLabel', () => {
  it('names the months and the books of each', () => {
    expect(busiestLabel({ months: ['2026-07'], books: 8 })).toBe('juillet (8)')
    expect(busiestLabel({ months: ['2026-07', '2026-08'], books: 8 })).toBe('juillet et août (8)')
  })
})

describe('yearsRead', () => {
  it('lists the current year and those of the books read, latest first', () => {
    const books = [read('a', '2023-02-01'), read('b', '2025-02-01'), read('c', '2025-03-01'), read('d', undefined)]
    expect(yearsRead([...books, read('dnf', '2020-02-01', { status: 'dnf' })], 2026)).toEqual([2026, 2025, 2023])
  })
})

describe('parseMonth', () => {
  it('reads a month of the year, or nothing', () => {
    expect(parseMonth('07', 2025)).toBe('2025-07')
    expect(['7', '00', '13', '', null].map((text) => parseMonth(text, 2025))).toEqual(Array(5).fill(undefined))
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
