import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import {
  arrowTarget,
  compareReadingOrder,
  dropPreview,
  insertInList,
  isMonth,
  isPlan,
  monthName,
  monthOfDates,
  moveBook,
  planColumns,
  planMonths,
  positionUpdates,
  shortMonthName,
  slotOf,
  slotOfBook,
  UNDATED,
} from './readingPlan'
import type { Book } from './types'

describe('isMonth and isPlan', () => {
  it('accepts a month', () => {
    expect([isMonth('2026-12'), isPlan('2026-12')]).toEqual([true, true])
  })

  it('accepts a whole year as a plan only', () => {
    expect([isMonth('2027'), isPlan('2027')]).toEqual([false, true])
  })

  it('refuses anything else', () => {
    for (const value of ['2026-13', '2026-1', '2026-00', '2026-12-24', '0202', '2101', '', 2026, undefined]) {
      expect([isMonth(value), isPlan(value)]).toEqual([false, false])
    }
  })
})

const NOW = '2026-12-24T10:00:00.000Z'

/** Builds a book. In: its id and other fields. Out: the book. Effects: none. */
function book(id: string, fields: Partial<Book> = {}): Book {
  return { ...createBook({ title: id, authors: [] }, id, NOW), ...fields }
}

const DECEMBER = '2026-12'

describe('slotOfBook', () => {
  it('puts a book to read in its month, or in none', () => {
    expect(slotOfBook(book('a', { plannedFor: '2027-01' }), DECEMBER)).toBe('2027-01')
    expect(slotOfBook(book('a', { plannedFor: DECEMBER }), DECEMBER)).toBe(DECEMBER)
    expect(slotOfBook(book('a'), DECEMBER)).toBe(UNDATED)
    expect(slotOfBook(book('a', { plannedFor: '2027' }), DECEMBER)).toBe(UNDATED)
  })

  it('gives a book back to those without a month once its month is over', () => {
    expect(slotOfBook(book('a', { plannedFor: DECEMBER }), '2027-01')).toBe(UNDATED)
    expect(slotOfBook(book('a', { startDate: '2026-11-02' }), DECEMBER)).toBe(UNDATED)
  })

  it('keeps a reading planned to the day until its end is over', () => {
    const across = book('a', { plannedFor: DECEMBER, startDate: '2026-12-28', endDate: '2027-01-05' })
    expect(slotOfBook(across, DECEMBER)).toBe(DECEMBER)
    expect(slotOfBook(across, '2027-01')).toBe('2027-01')
    expect(slotOfBook(across, '2027-02')).toBe(UNDATED)
  })

  it('finds the month of two dates', () => {
    expect(monthOfDates({ startDate: '2026-12-28', endDate: '2027-01-05' })).toBe(DECEMBER)
    expect(monthOfDates({ endDate: '2027-01-05' })).toBe('2027-01')
    expect(monthOfDates({})).toBeUndefined()
  })

  it('uses the month of the start planned by the V1', () => {
    expect(slotOfBook(book('a', { startDate: '2027-01-02' }), DECEMBER)).toBe('2027-01')
    expect(slotOfBook(book('a', { startDate: '2027-01-02', plannedFor: '2027-03' }), DECEMBER)).toBe('2027-03')
  })

  it('leaves out every book that is not to read', () => {
    for (const status of ['voulu', 'en_cours', 'lu', 'dnf'] as const) {
      expect(slotOfBook(book('a', { status, plannedFor: '2027-01' }), DECEMBER)).toBeUndefined()
    }
  })
})

describe('planMonths', () => {
  it('goes from the current month to December of the next year', () => {
    const months = planMonths([], '2026-11')
    expect(months.slice(0, 3)).toEqual(['2026-11', '2026-12', '2027-01'])
    expect(months.at(-1)).toBe('2027-12')
    expect(months).toHaveLength(14)
  })

  it('goes further when a book is planned later', () => {
    expect(planMonths([book('a', { plannedFor: '2028-02' })], DECEMBER).at(-1)).toBe('2028-02')
  })
})

describe('planColumns', () => {
  const library = [
    book('late', { plannedFor: '2027-01', queuePosition: 3 }),
    book('early', { plannedFor: '2027-01', queuePosition: 1 }),
    book('v1', { startDate: '2027-01-02' }),
    book('undated', { queuePosition: 2 }),
    book('over', { plannedFor: '2026-10', queuePosition: 0 }),
    book('now', { plannedFor: DECEMBER }),
    book('buy', { status: 'voulu' }),
    book('read', { status: 'lu', plannedFor: '2027-01' }),
  ]

  it('sorts the books to read in their lists, in saved order', () => {
    const columns = planColumns(library, DECEMBER)
    expect(columns[DECEMBER]).toEqual(['now'])
    expect(columns['2027-01']).toEqual(['early', 'late', 'v1'])
    expect(columns['2027-02']).toEqual([])
    expect(columns[UNDATED]).toEqual(['over', 'undated'])
    expect(slotOf(columns, 'buy')).toBeUndefined()
    expect(slotOf(columns, 'read')).toBeUndefined()
  })

  it('reads month after month, then the books without a month', () => {
    const order = library.filter((b) => b.status === 'a_lire').sort((a, b) => compareReadingOrder(a, b, DECEMBER))
    expect(order.map((b) => b.id)).toEqual(['now', 'early', 'late', 'v1', 'over', 'undated'])
  })

  it('moves a book to another list and previews a drop', () => {
    const moved = moveBook(planColumns(library, DECEMBER), 'undated', '2027-01', 1)
    expect(moved['2027-01']).toEqual(['early', 'undated', 'late', 'v1'])
    expect(moved[UNDATED]).toEqual(['over'])
    expect(dropPreview(moved, 'undated', 'v1')['2027-01']).toEqual(['early', 'late', 'v1', 'undated'])
    expect(dropPreview(moved, 'undated', '2027-01')['2027-01']).toEqual(['early', 'late', 'v1', 'undated'])
    expect(dropPreview(moved, 'undated', 'now')).toBe(moved)
    expect(dropPreview(moved, 'undated', undefined)).toBe(moved)
  })
})

describe('arrowTarget', () => {
  // Two months of 200 pixels and one cut by the edge of the band, with two
  // covers a row, left of the other books.
  const columns = { '2027-01': ['a', 'b', 'c'], '2027-02': [], '2027-03': [], [UNDATED]: ['d', 'e'] }
  const places: Record<string, [number, number]> = {
    '2027-01': [0, 0], '2027-02': [200, 0], '2027-03': [400, 0], [UNDATED]: [500, 0],
    a: [10, 10], b: [90, 10], c: [10, 110], d: [510, 10], e: [590, 10],
  }
  const go = (id: string, key: string) =>
    arrowTarget(columns, id, key, (x) => {
      const [left, top] = places[x] ?? [0, 0]
      return Object.hasOwn(columns, x) ? { left, top, width: 200, height: 200 } : { left, top, width: 60, height: 90 }
    })

  it('follows the order, then goes to the month beside', () => {
    expect([go('a', 'ArrowRight'), go('b', 'ArrowRight'), go('c', 'ArrowRight')]).toEqual(['b', 'c', '2027-02'])
    expect([go('b', 'ArrowLeft'), go('a', 'ArrowLeft'), go('e', 'ArrowRight')]).toEqual(['a', undefined, undefined])
  })

  it('follows the rows, then goes between the months and the books beside them', () => {
    expect([go('b', 'ArrowDown'), go('c', 'ArrowUp'), go('c', 'ArrowDown')]).toEqual(['c', 'a', 'd'])
    expect([go('d', 'ArrowUp'), go('d', 'ArrowLeft'), go('e', 'ArrowLeft'), go('d', 'ArrowDown')]).toEqual(['2027-02', '2027-02', 'd', undefined])
  })

  it('ignores the other keys', () => {
    expect(go('a', 'Tab')).toBeUndefined()
  })
})

describe('insertInList', () => {
  it('puts a book at its place in the slot, inside the order of the whole plan', () => {
    expect(insertInList(['a', 'x', 'b', 'y'], ['a', 'b'], 'n', 1)).toEqual(['a', 'x', 'n', 'b', 'y'])
    expect(insertInList(['a', 'x', 'b', 'y'], ['a', 'b'], 'n', 9)).toEqual(['a', 'x', 'b', 'n', 'y'])
    expect(insertInList(['a', 'x'], [], 'a', 0)).toEqual(['x', 'a'])
  })
})

describe('positionUpdates', () => {
  it('gives only the positions that change', () => {
    const saved: Record<string, number> = { a: 0, b: 2 }
    expect(positionUpdates(['a', 'b', 'c'], (id) => saved[id])).toEqual([{ id: 'b', position: 1 }, { id: 'c', position: 2 }])
  })
})

describe('shortMonthName', () => {
  it('names a month in a few letters', () => {
    expect(['2026-02', '2026-05', '2026-12'].map(shortMonthName)).toEqual(['Févr.', 'Mai', 'Déc.'])
  })
})

describe('monthName', () => {
  it('names a month in French', () => {
    expect(['2026-02', '2026-12'].map(monthName)).toEqual(['Février', 'Décembre'])
  })
})
