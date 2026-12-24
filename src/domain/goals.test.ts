import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import {
  booksOfIds,
  countGoalName,
  countProgress,
  firstGoalYear,
  goalsOfYear,
  isGoalInput,
  monthPlaces,
  monthsSummary,
  parseGoalCount,
  quiltPatches,
} from './goals'
import type { Book, BookGoal, BoxesGoal, CountGoal, ListGoal } from './types'

const createdAt = '2026-03-10T10:00:00.000Z'
const monthly: CountGoal = { id: 'm', count: 1, period: 'month', language: 'en', startMonth: '2026-03', createdAt }
const yearly: CountGoal = { id: 'y', count: 50, period: 'year', startMonth: '2026-03', createdAt }
const one: BookGoal = { id: 'o', kind: 'book', year: 2026, bookId: 'b', createdAt }
const list: ListGoal = { id: 'l', kind: 'list', year: 2025, name: 'Classiques', bookIds: ['b'], createdAt }
const boxes: BoxesGoal = { id: 'x', kind: 'boxes', year: 2026, name: 'Défis', boxes: [], createdAt }

/** Builds a book read. In: its title, its last day, other values. Out: the book. Effects: none. */
function read(title: string, endDate: string, more: Partial<Book> = {}): Book {
  return { ...createBook({ title, authors: [] }, title, createdAt), status: 'lu', endDate, ...more }
}

describe('parseGoalCount', () => {
  it('reads a whole number from 1 to 999', () => {
    expect([' 12 ', '999', '0', '1000', '1,5', '-2', ''].map(parseGoalCount)).toEqual([12, 999, null, null, null, null, null])
  })
})

describe('isGoalInput', () => {
  it('refuses what cannot be a goal', () => {
    expect(isGoalInput({ count: 1, period: 'month', language: 'en' })).toBe(true)
    expect(isGoalInput({ count: 0, period: 'month' })).toBe(false)
    expect(isGoalInput({ count: 1, period: 'month', language: 'en', tagId: 't' })).toBe(false)
    expect(isGoalInput({ kind: 'book', bookId: '' })).toBe(false)
    expect(isGoalInput({ kind: 'list', name: ' ', bookIds: ['b'] })).toBe(false)
    expect(isGoalInput({ kind: 'list', name: 'A', bookIds: [] })).toBe(false)
    expect(isGoalInput({ kind: 'boxes', name: 'A', boxes: [{ id: '1', text: ' ', done: false }] })).toBe(false)
  })
})

describe('countGoalName', () => {
  it('writes the goal in French', () => {
    expect(countGoalName(monthly, undefined)).toBe('1 livre en anglais par mois')
    expect(countGoalName(yearly, undefined)).toBe('50 livres par an')
    expect(countGoalName({ count: 2, period: 'month' }, 'Fantasy')).toBe('2 livres « Fantasy » par mois')
  })
})

describe('goalsOfYear and firstGoalYear', () => {
  it('shows a number of books from its first year, the others in theirs', () => {
    const goals = [monthly, one, list]
    expect([2025, 2026, 2027].map((year) => goalsOfYear(goals, year))).toEqual([[list], [monthly, one], [monthly]])
    expect(firstGoalYear(goals, 2027)).toBe(2025)
    expect(firstGoalYear([], 2027)).toBe(2027)
  })
})

describe('countProgress', () => {
  it('counts the books read in the language, month by month from the first one', () => {
    const books = [
      read('Too early', '2026-02-10', { language: 'en' }),
      read('March', '2026-03-31', { language: 'en-US' }),
      read('French', '2026-04-02', { language: 'fr' }),
      read('Unknown', '2026-04-03'),
      read('Dropped', '2026-05-01', { language: 'en', status: 'dnf' }),
      read('Last year', '2025-03-02', { language: 'en' }),
    ]
    const { books: counted, months, withoutLanguage } = countProgress(monthly, books, 2026, '2026-05-20')
    expect(counted.map((b) => b.title)).toEqual(['March'])
    expect(withoutLanguage).toBe(1)
    expect(months).toHaveLength(12)
    expect(months.map((m) => m.state).slice(0, 6)).toEqual(['before', 'before', 'past', 'past', 'current', 'future'])
    expect(months.filter((m) => m.reached).map((m) => m.month)).toEqual(['2026-03'])
    expect(monthsSummary(months)).toBe('1 mois sur 3')
  })

  it('counts a whole year from January, in the order of reading, by tag', () => {
    const books = [read('B', '2026-02-10', { tagIds: ['t'] }), read('A', '2026-01-05', { tagIds: ['t'] }), read('C', '2026-01-06')]
    const progress = countProgress({ ...yearly, tagId: 't' }, books, 2026, '2026-05-20')
    expect(progress.books.map((b) => b.title)).toEqual(['A', 'B'])
    expect(progress).toMatchObject({ months: [], withoutLanguage: 0 })
    expect(countProgress(yearly, books, 2026, '2026-05-20').books).toHaveLength(3)
  })
})

describe('monthPlaces', () => {
  it('overlaps two books of a goal of one, and makes a grid of more places', () => {
    const month = (n: number, state: 'before' | 'past' = 'past') => ({ state, books: Array.from({ length: n }, () => read('A', '2026-03-01')) })
    expect(monthPlaces(month(0, 'before'), 3, 4)).toEqual({ empty: 0, columns: 1 })
    expect(monthPlaces(month(0), 1, 4)).toEqual({ empty: 1, columns: 1 })
    expect(monthPlaces(month(2), 1, 4)).toEqual({ empty: 0, columns: 1 })
    expect(monthPlaces(month(1), 3, 4)).toEqual({ empty: 2, columns: 2 })
    expect(monthPlaces(month(5), 3, 4)).toEqual({ empty: 0, columns: 3 })
    expect(monthPlaces(month(0), 20, 4)).toEqual({ empty: 4, columns: 2 })
  })
})

describe('booksOfIds', () => {
  it('keeps the order of the list and skips the deleted books', () => {
    const a = read('A', '2026-01-01')
    const b = read('B', '2026-01-01')
    expect(booksOfIds(['B', 'gone', 'A'], [a, b])).toEqual([b, a])
  })
})

describe('quiltPatches', () => {
  /** Shortens patches for the tests. In: the patches. Out: goal ids and widths. Effects: none. */
  const short = (goals: Parameters<typeof quiltPatches>[0]) => quiltPatches(goals).map((p) => `${p.goal?.id ?? '-'}${p.columns}`)

  it('pairs a wide goal with a narrow one, even around a yearly one', () => {
    expect(short([monthly, boxes, yearly, list, one])).toEqual(['m7', 'x5', 'y12', 'l7', 'o5'])
    expect(short([one, yearly, monthly])).toEqual(['o5', 'm7', 'y12'])
  })

  it('shares a row between two goals of the same width, and completes a goal left alone', () => {
    expect(short([monthly, list, one])).toEqual(['m6', 'l6', 'o5', '-7'])
    expect(short([])).toEqual([])
  })
})
