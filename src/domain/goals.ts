// Logic of the reading goals: their name, the books that count, and their
// place on the quilt of the Objectifs page.
// Pure functions: no dependency on React or on the database.

import { languageKey, languageName } from './languages'
import type { Book, BoxesGoal, BookGoal, CountGoal, Goal, GoalPeriod, ListGoal } from './types'

/** What the user chooses for a goal; the rest is set by the database. */
export type GoalInput =
  | Pick<CountGoal, 'kind' | 'count' | 'period' | 'language' | 'tagId'>
  | Pick<BookGoal, 'kind' | 'bookId'>
  | Pick<ListGoal, 'kind' | 'name' | 'bookIds'>
  | Pick<BoxesGoal, 'kind' | 'name' | 'boxes'>

/** Highest number of books of a goal. */
export const MAX_COUNT = 999

/**
 * Reads the number of books of a goal as typed.
 * In: the text. Out: a whole number from 1 to MAX_COUNT, or null. Effects: none.
 */
export function parseGoalCount(text: string): number | null {
  const value = /^\d+$/.test(text.trim()) ? Number(text.trim()) : 0
  return value >= 1 && value <= MAX_COUNT ? value : null
}

/**
 * Tells whether the values of a goal can be saved.
 * In: the values. Out: false for a number that is not from 1 to MAX_COUNT, a
 * language and a tag together, an empty name, or nothing to read or to tick.
 * Effects: none.
 */
export function isGoalInput(input: GoalInput): boolean {
  switch (input.kind) {
    case undefined:
      return parseGoalCount(String(input.count)) !== null && (input.language === undefined || input.tagId === undefined)
    case 'book':
      return input.bookId !== ''
    case 'list':
      return input.name.trim() !== '' && input.bookIds.length > 0
    case 'boxes':
      return input.name.trim() !== '' && input.boxes.length > 0 && input.boxes.every((b) => b.text.trim() !== '')
  }
}

const PERIOD_WORDS: Readonly<Record<GoalPeriod, string>> = { month: 'par mois', year: 'par an' }

/**
 * Names a goal that counts books.
 * In: the goal and the name of its tag, if it has one that still exists. Out:
 * « 1 livre en anglais par mois », « 50 livres par an », « 2 livres
 * « Fantasy » par mois ». Effects: none.
 */
export function countGoalName(
  goal: Pick<CountGoal, 'count' | 'period' | 'language'>,
  tagName: string | undefined,
): string {
  const words = [goal.count === 1 ? '1 livre' : `${goal.count} livres`]
  if (goal.language !== undefined) {
    words.push(`en ${languageName(goal.language)}`)
  } else if (tagName !== undefined) {
    words.push(`« ${tagName} »`)
  }
  return [...words, PERIOD_WORDS[goal.period]].join(' ')
}

/**
 * Finds the first year a goal is shown.
 * In: the goal. Out: a year. Effects: none.
 */
function firstYear(goal: Goal): number {
  return goal.kind === undefined ? Number(goal.startMonth.slice(0, 4)) : goal.year
}

/**
 * Lists the goals of one year.
 * In: every goal and the year. Out: those that count books, from the year of
 * their creation; the others in their own year only; same order. Effects: none.
 */
export function goalsOfYear(goals: readonly Goal[], year: number): Goal[] {
  return goals.filter((g) => (g.kind === undefined ? firstYear(g) <= year : g.year === year))
}

/**
 * Finds the first year the arrows of the page lead to.
 * In: every goal and the current year. Out: the year of the first goal, or the
 * current one. Effects: none.
 */
export function firstGoalYear(goals: readonly Goal[], currentYear: number): number {
  return Math.min(currentYear, ...goals.map(firstYear))
}

/** One month of a monthly goal. */
export interface GoalMonth {
  month: string // 'YYYY-MM'
  books: Book[] // those that count, first finished first
  state: 'before' | 'past' | 'current' | 'future' // before = before the goal began
  reached: boolean
}

/** A goal that counts books, over one year. */
export interface CountProgress {
  books: Book[] // those that count, first finished first
  months: GoalMonth[] // empty for a yearly goal
  withoutLanguage: number // books read that year whose language is unknown; 0 unless the goal has a language
}

/**
 * Computes a goal that counts books, over one year. A yearly goal counts from
 * January 1st, even when it was created later; a monthly one starts on the
 * month of its creation.
 * In: the goal, every book, the year and the current day. Out: see
 * CountProgress. Only the books read count, in the period of their end date.
 * Effects: none.
 */
export function countProgress(goal: CountGoal, books: readonly Book[], year: number, today: string): CountProgress {
  const monthly = goal.period === 'month'
  const read = finishedIn(books, year).filter((b) => !monthly || monthOf(b) >= goal.startMonth)
  const counted = read.filter((b) => matches(goal, b))
  const currentMonth = today.slice(0, 7)
  return {
    books: counted,
    months: monthly
      ? monthsOf(year).map((month) => {
          const inMonth = counted.filter((b) => monthOf(b) === month)
          return {
            month,
            books: inMonth,
            state: monthState(month, goal.startMonth, currentMonth),
            reached: inMonth.length >= goal.count,
          }
        })
      : [],
    withoutLanguage: goal.language === undefined ? 0 : read.filter((b) => languageKey(b.language) === undefined).length,
  }
}

/** How the books of a month share its box. */
export interface MonthPlaces {
  empty: number // places of the books still to read
  columns: number // of small covers; 1 = covers of the usual size, one over the other
}

/**
 * Shares the box of a month between its books and the places still empty.
 * In: the month, the number of books of the goal and the most places drawn
 * when the books are fewer. Out: see MonthPlaces. Two books of a goal of one
 * overlap; more places become a small grid, as wide as it is high. Effects: none.
 */
export function monthPlaces(month: Pick<GoalMonth, 'books' | 'state'>, count: number, most: number): MonthPlaces {
  const read = month.books.length
  const empty = month.state === 'before' ? 0 : Math.max(0, Math.min(count, most) - read)
  const places = read + empty
  return { empty, columns: places <= 1 || (places === 2 && count === 1) ? 1 : Math.ceil(Math.sqrt(places)) }
}

/**
 * Sums up the months of a goal.
 * In: its months. Out: « 8 mois sur 10 »: those reached, out of those begun,
 * the current one included. Effects: none.
 */
export function monthsSummary(months: readonly GoalMonth[]): string {
  const begun = months.filter((m) => m.state === 'past' || m.state === 'current')
  return `${begun.filter((m) => m.reached).length} mois sur ${begun.length}`
}

/** Places a month in time. In: the month, the first one of the goal and the
 * current one. Out: its state. Effects: none. */
function monthState(month: string, start: string, current: string): GoalMonth['state'] {
  if (month < start) {
    return 'before'
  }
  if (month === current) {
    return 'current'
  }
  return month < current ? 'past' : 'future'
}

/** Lists the months of a year. In: the year. Out: twelve 'YYYY-MM'. Effects: none. */
function monthsOf(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)
}

/**
 * Lists the books read during a year, first finished first.
 * In: any books and the year. Out: the books « lu » with an end date in it. Effects: none.
 */
function finishedIn(books: readonly Book[], year: number): Book[] {
  return books
    .filter((b) => b.status === 'lu' && b.endDate?.startsWith(`${year}-`))
    .sort((a, b) => (a.endDate ?? '').localeCompare(b.endDate ?? '') || a.title.localeCompare(b.title, 'fr'))
}

/** Gives the month a book was finished. In: a book. Out: 'YYYY-MM', or ''. Effects: none. */
function monthOf(book: Book): string {
  return book.endDate?.slice(0, 7) ?? ''
}

/** Tells whether a book read counts for a goal. In: both. Out: true or
 * false. Effects: none. */
function matches(goal: CountGoal, book: Book): boolean {
  if (goal.language !== undefined) {
    return languageKey(book.language) === goal.language
  }
  return goal.tagId === undefined || book.tagIds.includes(goal.tagId)
}

/**
 * Finds the books of a list.
 * In: their ids and every book. Out: the books that still exist, in the order
 * of the list. Effects: none.
 */
export function booksOfIds(ids: readonly string[], books: readonly Book[]): Book[] {
  const byId = new Map(books.map((b) => [b.id, b]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

/** Columns of the quilt. */
export const QUILT_COLUMNS = 12

/** A piece of the quilt: a goal, or plain fabric to fill a row. */
export interface QuiltPatch {
  goal?: Goal
  columns: number // out of QUILT_COLUMNS
}

/**
 * Lays the goals out on the quilt. A yearly number of books takes a row; the
 * others go two by two, the wide ones (months, list) beside the narrow ones
 * (one book, boxes) when they follow each other.
 * In: the goals, in order. Out: the patches, row after row, each row being
 * full: plain fabric completes a goal left alone. Effects: none.
 */
export function quiltPatches(goals: readonly Goal[]): QuiltPatch[] {
  const rows: QuiltPatch[][] = []
  let open: { row: QuiltPatch[]; goal: Goal } | undefined
  for (const goal of goals) {
    if (goal.kind === undefined && goal.period === 'year') {
      rows.push([{ goal, columns: QUILT_COLUMNS }])
    } else if (open === undefined) {
      const columns = halfColumns(goal)
      const row = [{ goal, columns }, { columns: QUILT_COLUMNS - columns }]
      rows.push(row)
      open = { row, goal }
    } else {
      const same = halfColumns(open.goal) === halfColumns(goal)
      const columns = same ? QUILT_COLUMNS / 2 : halfColumns(open.goal)
      open.row.splice(0, 2, { goal: open.goal, columns }, { goal, columns: QUILT_COLUMNS - columns })
      open = undefined
    }
  }
  return rows.flat()
}

/** Gives the width of a goal that shares its row. In: the goal. Out: its
 * columns. Effects: none. */
function halfColumns(goal: Goal): number {
  return goal.kind === undefined || goal.kind === 'list' ? 7 : 5
}
