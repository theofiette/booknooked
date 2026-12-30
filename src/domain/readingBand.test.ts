import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import { bandMonths, bandSpan, booksInTheWay, edgeScroll, monthLabel, placeOnRows, placePlanned, plannedSpans, pulledDays, roomOnRow, spanLabel, type BandSpan } from './readingBand'
import { dayToNumber, numberToDay } from './readingDates'
import type { Book } from './types'

const TODAY = '2026-12-22'
const ROOM = { cover: 5, title: 10 }

/** Builds a book. In: its title and other fields. Out: the book. Effects: none. */
function book(title: string, fields: Partial<Book> = {}): Book {
  return { ...createBook({ title, authors: [] }, title, `${TODAY}T10:00:00.000Z`), ...fields }
}

/** Gives a book's days as text. In: the book. Out: [start, end] or undefined. Effects: none. */
function days(b: Book): [string, string] | undefined {
  const span = bandSpan(b, TODAY)
  return span && [numberToDay(span.start), numberToDay(span.end)]
}

describe('bandSpan', () => {
  it('leaves out books to buy or to read, and books without a date', () => {
    expect(days(book('A'))).toBeUndefined()
    expect(days(book('A', { status: 'a_lire', startDate: TODAY, endDate: TODAY }))).toBeUndefined()
    expect(days(book('A', { status: 'lu' }))).toBeUndefined()
  })

  it('makes a book being read last until today or its planned end', () => {
    expect(days(book('A', { status: 'en_cours' }))).toEqual([TODAY, TODAY])
    expect(days(book('A', { status: 'en_cours', startDate: '2026-12-01', endDate: '2026-12-10' }))).toEqual(['2026-12-01', TODAY])
    expect(days(book('A', { status: 'en_cours', startDate: '2026-12-01', endDate: '2027-01-10' }))).toEqual(['2026-12-01', '2027-01-10'])
  })

  it('shows a read book with a single date on that day', () => {
    expect(days(book('A', { status: 'lu', endDate: '2026-05-04' }))).toEqual(['2026-05-04', '2026-05-04'])
  })
})

describe('plannedSpans', () => {
  const plan = (title: string, plannedFor?: string, queuePosition?: number) =>
    book(title, { status: 'a_lire', plannedFor, queuePosition })
  const spans = (books: Book[], today = TODAY) =>
    plannedSpans(books, today).map((s) => [s.book.title, numberToDay(s.start), numberToDay(s.end)])

  it('shares a month between its books, in reading order', () => {
    expect(spans([plan('B', '2027-01', 2), plan('A', '2027-01', 1)])).toEqual([
      ['A', '2027-01-01', '2027-01-15'],
      ['B', '2027-01-16', '2027-01-31'],
    ])
  })

  it('only uses the days left in the current month, or its last day', () => {
    expect(spans([plan('A', '2026-12')])).toEqual([['A', '2026-12-23', '2026-12-31']])
    expect(spans([plan('A', '2026-12')], '2026-12-31')).toEqual([['A', '2026-12-31', '2026-12-31']])
  })

  it('leaves out books without a month, late, or not to read', () => {
    expect(spans([plan('A'), plan('B', '2026-11'), book('C', { status: 'lu', endDate: TODAY })])).toEqual([])
  })

  it('draws a book planned to the day on its dates, beside those that share the month', () => {
    const dated = (title: string, fields: Partial<Book>) => ({ ...plan(title, '2027-01', 0), ...fields })
    expect(spans([dated('A', { startDate: '2027-01-05', endDate: '2027-02-02' }), plan('B', '2027-01', 1)])).toEqual([
      ['A', '2027-01-05', '2027-02-02'],
      ['B', '2027-01-01', '2027-01-31'],
    ])
    expect(spans([dated('A', { endDate: '2027-01-09' })])).toEqual([['A', '2027-01-09', '2027-01-09']])
  })

  it('gives each book at least a day when a month has more books than days', () => {
    const many = Array.from({ length: 12 }, (_, i) => plan(`Livre ${i}`, '2026-12', i))
    expect(plannedSpans(many, TODAY)).toHaveLength(12)
    expect(plannedSpans(many, TODAY).every((s) => s.end >= s.start && numberToDay(s.end) <= '2026-12-31')).toBe(true)
  })
})

describe('pulledDays', () => {
  const pull = (start: number, end: number, part: 'start' | 'end' | 'both', moved: number) => {
    const days = pulledDays({ start, end }, part, moved, 100)
    return [days.start, days.end]
  }

  it('moves the whole bar or one of its ends', () => {
    expect(pull(110, 115, 'both', 3)).toEqual([113, 118])
    expect(pull(110, 115, 'start', -3)).toEqual([107, 115])
    expect(pull(110, 115, 'end', 3)).toEqual([110, 118])
  })

  it('never plans in the past, nor an end before its start', () => {
    expect(pull(110, 115, 'both', -30)).toEqual([100, 105])
    expect(pull(110, 115, 'start', -30)).toEqual([100, 115])
    expect(pull(110, 115, 'start', 30)).toEqual([115, 115])
    expect(pull(110, 115, 'end', -30)).toEqual([110, 110])
    expect(pull(90, 105, 'end', -30)).toEqual([90, 100]) // a book being read
  })

  it('lets a late plan move forward only', () => {
    expect(pull(95, 97, 'both', -5)).toEqual([95, 97])
    expect(pull(95, 97, 'both', 6)).toEqual([101, 103])
  })
})

describe('placePlanned', () => {
  const span = (title: string, start: number, end: number): BandSpan => ({ book: book(title), start, end })

  it('puts planned books on the free rows without moving the readings', () => {
    const placed = placeOnRows([span('A', 0, 3), span('B', 3, 9)], ROOM) // A takes days 0-4, B days 3-9
    const planned = placePlanned(placed, [span('C', 4, 4), span('D', 5, 5), span('E', 10, 30)], ROOM)
    expect(planned.map((p) => [p.book.title, p.row])).toEqual([['C', 2], ['D', 0], ['E', 0]])
  })
})

describe('bandMonths', () => {
  it('goes from one month before to five after, across years', () => {
    const months = bandMonths([], TODAY)
    expect(months.map((m) => numberToDay(m.start))).toEqual([
      '2026-11-01', '2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01', '2027-05-01',
    ])
    expect(months[3]?.length).toBe(28)
  })

  it('reaches every book', () => {
    const span = bandSpan(book('A', { status: 'lu', startDate: '2026-03-31', endDate: '2026-04-02' }), TODAY)
    expect(numberToDay(bandMonths(span ? [span] : [], TODAY)[0]?.start ?? 0)).toBe('2026-02-01')
  })
})

describe('placeOnRows', () => {
  const span = (title: string, start: number, end: number): BandSpan => ({ book: book(title), start, end })

  it('puts overlapping books on different rows and reuses a free row', () => {
    const placed = placeOnRows([span('C', 21, 30), span('A', 0, 20), span('B', 10, 40)], ROOM)
    expect(placed.map((p) => [p.book.title, p.row])).toEqual([['A', 0], ['B', 1], ['C', 0]])
  })

  it('leaves room for the cover of a short reading, not for its title', () => {
    expect(placeOnRows([span('A', 0, 0), span('B', 4, 4), span('C', 5, 5)], ROOM).map((p) => p.row)).toEqual([0, 1, 0])
  })

  it('keeps the title of a book being read', () => {
    const reading = { ...span('A', 0, 0), book: book('A', { status: 'en_cours' }) }
    expect(placeOnRows([reading, span('B', 9, 9), span('C', 10, 10)], ROOM).map((p) => p.row)).toEqual([0, 1, 0])
  })

  it('tells the days left before the next book of the row', () => {
    const placed = placeOnRows([span('A', 0, 2), span('B', 1, 3), span('C', 7, 8)], ROOM)
    expect(placed.map((p) => [p.book.title, roomOnRow(p, placed)])).toEqual([['A', 7], ['B', Infinity], ['C', Infinity]])
  })
})

describe('labels', () => {
  it('writes months and dates in French', () => {
    expect(monthLabel(dayToNumber(TODAY))).toBe('décembre 2026')
    const label = (fields: Partial<Book>) => {
      const span = bandSpan(book('A', fields), TODAY)
      return span && spanLabel(span)
    }
    expect(label({ status: 'en_cours', startDate: '2026-12-20', endDate: '2027-01-05' })).toBe('20 déc. – 5 janv.')
    expect(label({ status: 'en_cours', startDate: '2026-12-02' })).toBe('Depuis le 2 déc.')
    expect(label({ status: 'en_cours' })).toBe('En cours')
    expect(label({ status: 'lu', endDate: '2026-05-04' })).toBe('4 mai')
  })
})

describe('edgeScroll', () => {
  it('is still away from the edges', () => {
    expect(edgeScroll(500, 100, 900, 50)).toBe(0)
    expect(edgeScroll(150, 100, 900, 50)).toBe(0)
    expect(edgeScroll(850, 100, 900, 50)).toBe(0)
  })

  it('goes faster closer to an edge, up to full speed', () => {
    expect(edgeScroll(125, 100, 900, 50)).toBe(-0.5)
    expect(edgeScroll(875, 100, 900, 50)).toBe(0.5)
    expect(edgeScroll(0, 100, 900, 50)).toBe(-1)
    expect(edgeScroll(1200, 100, 900, 50)).toBe(1)
  })
})

describe('chosen rows', () => {
  const span = (title: string, start: number, end: number, bandRow?: number): BandSpan => ({
    book: book(title, bandRow === undefined ? {} : { bandRow }),
    start,
    end,
  })
  const rows = (spans: BandSpan[]) => Object.fromEntries(placeOnRows(spans, ROOM).map((s) => [s.book.title, s.row]))

  it('keeps the chosen row and puts the others around it', () => {
    expect(rows([span('A', 0, 9), span('B', 2, 8, 0), span('C', 3, 4, 3)])).toEqual({ A: 1, B: 0, C: 3 })
  })

  it('moves a book whose chosen row is taken to the highest free row', () => {
    expect(rows([span('A', 0, 9, 1), span('B', 2, 8, 1)])).toEqual({ A: 1, B: 0 })
  })

  it('finds only the books that chose the row on the same days', () => {
    const others = [span('same', 8, 12, 1), span('close', 14, 14, 1), span('later', 20, 22, 1), span('auto', 8, 12), span('other', 8, 12, 2)]
    // « close » starts after the last day, but the short book needs 5 days on screen.
    expect(booksInTheWay(others, span('new', 10, 10), 1, ROOM)).toEqual(['same', 'close'])
    expect(booksInTheWay([span('new', 10, 10, 1)], span('new', 10, 10), 1, ROOM)).toEqual([])
  })
})
