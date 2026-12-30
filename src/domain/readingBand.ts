// Logic of the horizontal timeline (« frise »): which days each book
// covers, the months to draw and the row of each book. Days are numbers
// here (see dayToNumber). Pure functions: no React, no database.

import { dayToNumber, numberToDay } from './readingDates'
import { planColumns, UNDATED } from './readingPlan'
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

/** Days that a book takes on screen, however short its reading. */
export interface BandRoom {
  cover: number // its cover alone
  title: number // its cover and the start of its title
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
 * timeline: a book to buy or to read, or one without any useful date. A book being
 * read lasts at least until today, and starts today if its start is
 * unknown; a book with a single date covers that day. Effects: none.
 */
export function bandSpan(book: Book, today: string): BandSpan | undefined {
  const { status, startDate, endDate } = book
  let start: string | undefined
  let end: string | undefined
  if (status === 'en_cours') {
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
 * Gives the days where the planned books are drawn on the timeline. A book
 * planned to the day covers its dates, a single date covering that day. The
 * others only have a month: they share it in equal parts, in reading order;
 * those of the current month share the days left after today.
 * In: the whole library and today. Out: a span per book to read with a
 * month, month after month. Effects: none.
 */
export function plannedSpans(books: readonly Book[], today: string): BandSpan[] {
  const byId = new Map(books.map((b) => [b.id, b]))
  return Object.entries(planColumns(books, today.slice(0, 7))).flatMap(([month, ids]) => {
    if (month === UNDATED) {
      return []
    }
    const planned = ids.map((id) => byId.get(id)).filter((b): b is Book => b !== undefined)
    const sharing = planned.filter((b) => !hasDays(b))
    const first = dayToNumber(`${month}-01`)
    const end = monthStart(monthIndex(first) + 1) // the day after its last one
    const from = Math.min(Math.max(first, dayToNumber(today) + 1), end - 1)
    const day = (index: number) => from + Math.floor((index * (end - from)) / sharing.length)
    return planned.map((book) => {
      const start = book.startDate ?? book.endDate
      if (start !== undefined) {
        return { book, start: dayToNumber(start), end: dayToNumber(book.endDate ?? start) }
      }
      const index = sharing.indexOf(book)
      return { book, start: day(index), end: Math.max(day(index), day(index + 1) - 1) }
    })
  })
}

/** Tells whether a book has a date, planned or real. In: the book. Out: true
 * or false. Effects: none. */
function hasDays({ startDate, endDate }: Book): boolean {
  return startDate !== undefined || endDate !== undefined
}

/** What the pointer pulls: one end of a bar, or the whole bar. */
export type PulledPart = 'start' | 'end' | 'both'

/**
 * Gives the days of a bar being pulled.
 * In: its first and last days before the gesture, the part pulled, the
 * number of days the pointer moved, and today. Out: its new days. Nothing is
 * planned in the past: a start does not go before today (or before where it
 * was, if it is already late), an end stays after the start and not before
 * today. Effects: none.
 */
export function pulledDays(
  { start, end }: { start: number; end: number },
  part: PulledPart,
  moved: number,
  today: number,
): { start: number; end: number } {
  const earliest = Math.min(today, start)
  switch (part) {
    case 'start':
      return { start: Math.min(end, Math.max(earliest, start + moved)), end }
    case 'end':
      return { start, end: Math.max(start, today, end + moved) }
    case 'both': {
      const shift = Math.max(moved, earliest - start)
      return { start: start + shift, end: end + shift }
    }
  }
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
 * Gives each book a row, so that no reading or cover overlaps another. A
 * title may have no room left (see roomOnRow).
 * In: the spans, and the days a book takes on screen. Out: the spans from
 * the earliest start.
 * A book keeps the row chosen by the user (bandRow); the others, and a
 * book whose chosen row is already taken on those days, go to the highest
 * free row. Effects: none.
 */
export function placeOnRows(spans: readonly BandSpan[], room: BandRoom): PlacedSpan[] {
  const sorted = [...spans].sort(
    (a, b) => a.start - b.start || a.end - b.end || a.book.title.localeCompare(b.book.title, 'fr'),
  )
  const rows: BandSpan[][] = [] // the spans already on each row
  const isFree = (span: BandSpan, row: number) => !(rows[row] ?? []).some((s) => overlap(s, span, room))
  const rowOf = new Map<BandSpan, number>()
  const place = (span: BandSpan, row: number) => {
    ;(rows[row] ??= []).push(span)
    rowOf.set(span, row)
  }
  for (const span of sorted) {
    const chosen = span.book.bandRow
    if (chosen !== undefined && isFree(span, chosen)) {
      place(span, chosen)
    }
  }
  return sorted.map((span) => {
    if (!rowOf.has(span)) {
      let row = 0
      while (!isFree(span, row)) {
        row += 1
      }
      place(span, row)
    }
    return { ...span, row: rowOf.get(span) ?? 0 }
  })
}

/**
 * Gives each planned book a row, without moving any reading.
 * In: the readings already placed, the planned spans, and the days a book
 * takes on screen. Out: the planned spans, each on the highest free row. Effects: none.
 */
export function placePlanned(
  placed: readonly PlacedSpan[],
  planned: readonly BandSpan[],
  room: BandRoom,
): PlacedSpan[] {
  const result: PlacedSpan[] = []
  for (const span of planned) {
    const isTaken = (row: number) =>
      placed.some((s) => s.row === row && overlap(s, span, room)) ||
      result.some((s) => s.row === row && overlap(s, span, room))
    let row = 0
    while (isTaken(row)) {
      row += 1
    }
    result.push({ ...span, row })
  }
  return result
}

/**
 * Finds the books that must leave a row to make room for another one.
 * In: every span, the span to put there, its row, and the days a book
 * takes on screen. Out: the ids of the other books that chose
 * this row and share days with it. Effects: none.
 */
export function booksInTheWay(spans: readonly BandSpan[], span: BandSpan, row: number, room: BandRoom): string[] {
  return spans
    .filter((s) => s.book.id !== span.book.id && s.book.bandRow === row && overlap(s, span, room))
    .map((s) => s.book.id)
}

/** Tells whether two books would touch on the same row. In: their spans and
 * the days a book takes on screen. Out: true or false. Effects: none. */
function overlap(a: BandSpan, b: BandSpan, room: BandRoom): boolean {
  return a.start < dayAfter(b, room) && b.start < dayAfter(a, room)
}

/**
 * Gives the first day left free by a book on its row. A book being read
 * always keeps the room of its title, where « Terminer » is.
 * In: its span and the days a book takes on screen. Out: the day. Effects: none.
 */
export function dayAfter({ book, start, end }: BandSpan, room: BandRoom): number {
  return Math.max(end + 1, start + (book.status === 'en_cours' ? room.title : room.cover))
}

/**
 * Tells how many days a book can take on its row before the next one.
 * In: the book and every book placed, itself included. Out: the days from
 * its start to the next book of its row, Infinity if it is the last. Effects: none.
 */
export function roomOnRow(span: PlacedSpan, placed: readonly PlacedSpan[]): number {
  return placed.reduce(
    (days, s) => (s.row === span.row && s.start > span.start ? Math.min(days, s.start - span.start) : days),
    Infinity,
  )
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
  return format(day, monthFormat)
}

/**
 * Names a day in French, without its year.
 * In: a day. Out: e.g. '5 janv.'. Effects: none.
 */
export function dayLabel(day: number): string {
  return format(day, dayFormat)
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
  return start === end ? dayLabel(start) : `${dayLabel(start)} – ${dayLabel(end)}`
}

// Built once: creating a formatter is slow, and the timeline writes one or
// two dates per book each time it is drawn.
const monthFormat = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Formats a day in French. In: the day, the formatter. Out: text. Effects: none. */
function format(day: number, formatter: Intl.DateTimeFormat): string {
  return formatter.format(new Date(`${numberToDay(day)}T00:00:00Z`))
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
