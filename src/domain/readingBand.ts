// Logic of the horizontal timeline (« frise »): which days each book
// covers, the months to draw and the row of each book. Days are numbers
// here (see dayToNumber). Pure functions: no React, no database.

import { dayToNumber, numberToDay } from './readingDates'
import type { Book } from './types'

/** Days covered by a book, first and last included. */
export interface BandSpan {
  book: Book
  start: number
  end: number
}

/** A span with its row, 0 being the top one. */
export interface PlacedSpan extends BandSpan {
  row: number
}

/** A month drawn on the timeline. */
export interface BandMonth {
  start: number // its first day
  length: number // its number of days
}

const MONTHS_BEFORE = 1
const MONTHS_AFTER = 5

/**
 * Gives the days a book covers on the timeline.
 * In: the book and today. Out: its span, or undefined if it is not on the
 * timeline: a wanted book, or one without any useful date. A book being
 * read lasts at least until today, and starts today if its start is
 * unknown; a book with a single date covers that day. Effects: none.
 */
export function bandSpan(book: Book, today: string): BandSpan | undefined {
  const { status, startDate, endDate } = book
  let start: string | undefined
  let end: string | undefined
  if (status === 'a_lire') {
    start = startDate
    end = endDate ?? startDate
  } else if (status === 'en_cours') {
    start = startDate ?? today
    end = endDate !== undefined && endDate > today ? endDate : today
  } else if (status === 'lu' || status === 'dnf') {
    start = startDate ?? endDate
    end = endDate ?? startDate
  }
  if (start === undefined || end === undefined) {
    return undefined
  }
  return { book, start: dayToNumber(start), end: Math.max(dayToNumber(start), dayToNumber(end)) }
}

/**
 * Lists the months to draw.
 * In: the spans shown and today. Out: whole months in order, from the one
 * before the earliest day to five after the latest, today being always
 * included, so there is room to plan. Effects: none.
 */
export function bandMonths(spans: readonly BandSpan[], today: string): BandMonth[] {
  const now = dayToNumber(today)
  const first = monthIndex(spans.reduce((min, s) => Math.min(min, s.start), now)) - MONTHS_BEFORE
  const last = monthIndex(spans.reduce((max, s) => Math.max(max, s.end), now)) + MONTHS_AFTER
  const months: BandMonth[] = []
  for (let i = first; i <= last; i += 1) {
    const start = monthStart(i)
    months.push({ start, length: monthStart(i + 1) - start })
  }
  return months
}

/**
 * Gives each book a row, so that two books never overlap.
 * In: the spans, and the number of days the shortest one takes on screen
 * (room for its cover and title). Out: the spans from the earliest start,
 * each on the highest free row. Effects: none.
 */
export function placeOnRows(spans: readonly BandSpan[], minDays: number): PlacedSpan[] {
  const freeFrom: number[] = [] // for each row, the first free day
  return [...spans]
    .sort((a, b) => a.start - b.start || a.end - b.end || a.book.title.localeCompare(b.book.title, 'fr'))
    .map((span) => {
      const found = freeFrom.findIndex((day) => day <= span.start)
      const row = found >= 0 ? found : freeFrom.length
      freeFrom[row] = Math.max(span.end + 1, span.start + minDays)
      return { ...span, row }
    })
}

/**
 * Tells how fast the timeline scrolls while a drag is held near its left
 * or right edge.
 * In: the position of the pointer, those of the two edges, and the width of
 * the zone that scrolls along each edge, all in pixels. Out: from -1 (full
 * speed to the left) to 1 (full speed to the right), 0 away from the
 * edges; past an edge, full speed. Effects: none.
 */
export function edgeScroll(x: number, left: number, right: number, zone: number): number {
  const depth = x < left + zone ? x - (left + zone) : Math.max(0, x - (right - zone))
  return Math.max(-1, Math.min(1, depth / zone))
}

/**
 * Names a month in French.
 * In: a day of the month. Out: e.g. 'décembre 2026'. Effects: none.
 */
export function monthLabel(day: number): string {
  return format(day, { month: 'long', year: 'numeric' })
}

/**
 * Names a day in French, without its year.
 * In: a day. Out: e.g. '5 janv.'. Effects: none.
 */
export function dayLabel(day: number): string {
  return format(day, { day: 'numeric', month: 'short' })
}

/**
 * Sums up the dates of a book in French.
 * In: its span. Out: '5 janv. – 12 janv.', 'Depuis le 5 janv.' for a book
 * being read without a planned end, or a single day. Effects: none.
 */
export function spanLabel({ book, start, end }: BandSpan): string {
  if (book.status === 'en_cours' && book.endDate === undefined) {
    return book.startDate === undefined ? 'En cours' : `Depuis le ${dayLabel(start)}`
  }
  if (book.status === 'a_lire' && book.endDate === undefined) {
    return `Dès le ${dayLabel(start)}`
  }
  return start === end ? dayLabel(start) : `${dayLabel(start)} – ${dayLabel(end)}`
}

/** Formats a day in French. In: the day, the options. Out: text. Effects: none. */
function format(day: number, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' }).format(
    new Date(`${numberToDay(day)}T00:00:00Z`),
  )
}

/** Numbers the months. In: a day. Out: months since year 0. Effects: none. */
function monthIndex(day: number): number {
  const [year = 0, month = 1] = numberToDay(day).split('-').map(Number)
  return year * 12 + month - 1
}

/** Finds a month's first day. In: its index. Out: the day. Effects: none. */
function monthStart(index: number): number {
  const month = String((index % 12) + 1).padStart(2, '0')
  return dayToNumber(`${Math.floor(index / 12)}-${month}-01`)
}
