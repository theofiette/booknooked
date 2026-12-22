// Reading dates of a book: a start and an end, to the day. They are
// planned or real depending on the status (« a_lire »: both planned;
// « en_cours »: real start, planned end; « lu » and « dnf »: both real).
// A day is written 'YYYY-MM-DD', without time or time zone.
// Pure functions: no dependency on React or on the database.

import type { Book, BookStatus } from './types'

/** The two reading dates of a book; both may be missing. */
export type ReadingDates = Pick<Book, 'startDate' | 'endDate'>

const MS_PER_DAY = 86_400_000

/**
 * Gives the user's calendar day.
 * In: a moment. Out: its day in the user's time zone. Effects: none.
 */
export function dayOf(moment: Date): string {
  const month = String(moment.getMonth() + 1).padStart(2, '0')
  const day = String(moment.getDate()).padStart(2, '0')
  return `${String(moment.getFullYear()).padStart(4, '0')}-${month}-${day}`
}

/**
 * Turns a day into a number, so that days can be compared and subtracted.
 * In: a day. Out: the number of days since 1970-01-01. Effects: none.
 */
export function dayToNumber(day: string): number {
  return Date.parse(`${day}T00:00:00Z`) / MS_PER_DAY
}

/**
 * Turns a number back into a day (the reverse of dayToNumber).
 * In: a whole number of days since 1970-01-01. Out: the day. Effects: none.
 */
export function numberToDay(value: number): string {
  return new Date(value * MS_PER_DAY).toISOString().slice(0, 10)
}

/**
 * Checks a day.
 * In: any value. Out: true for an existing 'YYYY-MM-DD' day from 1900 to
 * 2100. The limits refuse the years seen while one is being typed (0202)
 * and keep the timeline to a sensible length. Effects: none.
 */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const time = dayToNumber(value)
  return !Number.isNaN(time) && numberToDay(time) === value && value >= '1900' && value < '2101'
}

/**
 * Checks that a reading does not end before it starts.
 * In: the two dates. Out: true if they are in order, or if one is missing.
 * Effects: none.
 */
export function areDatesInOrder({ startDate, endDate }: ReadingDates): boolean {
  return startDate === undefined || endDate === undefined || startDate <= endDate
}

/**
 * Gives the dates of a book whose status changes.
 * In: the book before the change, its new status and the current day.
 * Out: its new dates:
 * - « voulu », « a_lire »: none (nothing is planned yet);
 * - « en_cours »: starts today and keeps a planned end still to come;
 *   coming back from « lu » or « dnf », keeps its start and loses its end;
 * - « lu », « dnf »: ends today, with its start only if it was really
 *   being read; between these two, nothing changes.
 * Effects: none.
 */
export function datesForStatus(
  book: ReadingDates & { status: BookStatus },
  status: BookStatus,
  today: string,
): ReadingDates {
  const { startDate, endDate } = book
  const wasFinished = book.status === 'lu' || book.status === 'dnf'
  if (status === book.status) {
    return { startDate, endDate }
  }
  switch (status) {
    case 'voulu':
    case 'a_lire':
      return {}
    case 'en_cours':
      return wasFinished
        ? { startDate: startDate ?? today }
        : { startDate: today, endDate: endDate !== undefined && endDate >= today ? endDate : undefined }
    case 'lu':
    case 'dnf': {
      if (wasFinished) {
        return { startDate, endDate }
      }
      const started = book.status === 'en_cours' && startDate !== undefined && startDate <= today
      return { startDate: started ? startDate : undefined, endDate: today }
    }
  }
}

/**
 * Moves planned dates to another start, keeping the length of the reading.
 * In: the current dates and the new start. Out: the new dates (still
 * without an end if there was no full plan). Effects: none.
 */
export function moveDates({ startDate, endDate }: ReadingDates, newStart: string): ReadingDates {
  if (startDate === undefined || endDate === undefined) {
    return { startDate: newStart }
  }
  const length = dayToNumber(endDate) - dayToNumber(startDate)
  return { startDate: newStart, endDate: numberToDay(dayToNumber(newStart) + length) }
}

/**
 * Names the two dates in French, planned or real according to the status.
 * In: the status. Out: the label of the start and of the end. Effects: none.
 */
export function dateLabels(status: BookStatus): { start: string; end: string } {
  switch (status) {
    case 'voulu':
    case 'a_lire':
      return { start: 'Début prévu', end: 'Fin prévue' }
    case 'en_cours':
      return { start: 'Commencé le', end: 'Fin prévue' }
    case 'lu':
      return { start: 'Commencé le', end: 'Terminé le' }
    case 'dnf':
      return { start: 'Commencé le', end: 'Arrêté le' }
  }
}
