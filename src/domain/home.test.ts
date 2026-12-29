import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import { lastShelfYear, parseYear, spineText, spineWidth, yearShelves } from './home'
import type { Book, BookStatus } from './types'

/** Builds a book. In: its title, status and end. Out: the book. Effects: none. */
function book(title: string, status: BookStatus, endDate?: string): Book {
  const made = createBook({ title, authors: [], status }, title, '2026-01-01T10:00:00.000Z')
  return endDate === undefined ? made : { ...made, endDate }
}

/** Sums up the shelves as [year, titles]. */
const summary = (books: Book[]) => yearShelves(books, 2026).map((s) => [s.year, s.books.map((b) => b.title)])

describe('yearShelves', () => {
  it('has every year since 2026, even empty', () => {
    expect(summary([])).toEqual([[2026, []]])
    expect(yearShelves([book('A', 'lu', '2028-01-01')], 2028).map((s) => [s.year, s.books.length])).toEqual([
      [2026, 0],
      [2027, 0],
      [2028, 1],
    ])
  })

  it('has no year before 2026 nor after the current one', () => {
    expect(summary([book('A', 'lu', '2025-12-31'), book('B', 'lu', '2027-01-01')])).toEqual([[2026, []]])
  })

  it('puts each read book in the year it was finished, in reading order', () => {
    const books = [
      book('C', 'lu', '2026-03-01'),
      book('B', 'lu', '2026-01-01'),
      book('Au', 'lu', '2026-01-01'),
    ]
    expect(summary(books)).toEqual([
      [2026, ['Au', 'B', 'C']],
    ])
  })

  it('leaves out books without a date, unfinished or abandoned', () => {
    const books = [book('A', 'lu'), book('B', 'en_cours', '2026-12-30'), book('C', 'dnf', '2026-02-01')]
    expect(summary(books)).toEqual([[2026, []]])
  })
})

describe('lastShelfYear', () => {
  it('shows 2027 before its time, then follows the current year', () => {
    expect(lastShelfYear(2026)).toBe(2027)
    expect(lastShelfYear(2027)).toBe(2027)
    expect(lastShelfYear(2028)).toBe(2028)
  })
})

describe('spineWidth', () => {
  it('follows the number of pages, within the limits', () => {
    expect(spineWidth(50, 30, 60)).toBe(30)
    expect(spineWidth(350, 30, 60)).toBe(45)
    expect(spineWidth(2000, 30, 60)).toBe(60)
    expect(spineWidth(undefined, 30, 60)).toBe(45)
  })
})

describe('spineText', () => {
  it('adds the last name of the author when there is room', () => {
    expect(spineText('Dracula', 'Bram Stoker', 20, 40)).toEqual({ title: 'Dracula', author: 'Stoker', small: false })
    expect(spineText('La Dame blanche', 'Wilkie Collins', 20, 40)).toEqual({ title: 'La Dame blanche', small: false })
    expect(spineText('Dracula', undefined, 20, 40)).toEqual({ title: 'Dracula', small: false })
  })

  it('writes a long title smaller, and cuts a very long one', () => {
    expect(spineText('Alice au pays des merveilles', 'Lewis Carroll', 20, 40).small).toBe(true)
    expect(spineText('A'.repeat(50), undefined, 20, 40).title).toBe(`${'A'.repeat(39)}…`)
  })
})

describe('parseYear', () => {
  it('reads a year', () => {
    expect(parseYear('2025')).toBe(2025)
  })

  it('ignores anything else', () => {
    for (const text of [null, '', '25', '20255', '2025.5', ' 2025', 'abcd']) {
      expect(parseYear(text)).toBeUndefined()
    }
  })
})
