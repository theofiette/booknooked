// Logic of the reading goals: their name and the books that count.
// Pure functions: no dependency on React or on the database.

import { languageKey, languageName } from './languages'
import type { Book, BoxesGoal, BookGoal, CountGoal, Goal, GoalPeriod, ListGoal, Tag } from './types'

/** What the user chooses for a goal; the rest is set by the database. */
export type GoalInput =
  | Pick<CountGoal, 'kind' | 'count' | 'period' | 'language' | 'tagId' | 'name'>
  | Pick<BookGoal, 'kind' | 'bookId' | 'name'>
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
 * Names any goal: the title chosen by the user, or else the name given by the app.
 * In: the goal, every book and every tag. Out: « Mon défi », « 50 livres par
 * an », « Lire Emma », or « Lire un livre » if the book was deleted. Effects: none.
 */
export function goalName(
  goal: Goal,
  books: readonly Pick<Book, 'id' | 'title'>[],
  tags: readonly Pick<Tag, 'id' | 'name'>[],
): string {
  switch (goal.kind) {
    case undefined:
      return goal.name ?? countGoalName(goal, tags.find((t) => t.id === goal.tagId)?.name)
    case 'book':
      return goal.name ?? `Lire ${books.find((b) => b.id === goal.bookId)?.title ?? 'un livre'}`
    case 'list':
    case 'boxes':
      return goal.name
  }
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

/**
 * Puts the goals in the order of the page.
 * In: any goals. Out: a new list: those the user placed, by rank, then the
 * others, oldest first. Effects: none.
 */
export function sortGoals(goals: readonly Goal[]): Goal[] {
  const rank = (goal: Goal) => goal.order ?? Infinity
  return [...goals].sort((a, b) => (rank(a) === rank(b) ? a.createdAt.localeCompare(b.createdAt) : rank(a) - rank(b)))
}

/**
 * Applies a new order of the goals of one page to all the goals.
 * In: the ids of every goal, in order, and those of the page, in their new
 * order. Out: every id: the ones of the page share the places they had, the
 * others do not move. Effects: none.
 */
export function placeGoals(all: readonly string[], page: readonly string[]): string[] {
  const moved = page.filter((id) => all.includes(id))
  let next = 0
  return all.map((id) => (moved.includes(id) ? (moved[next++] ?? id) : id))
}

/**
 * Moves an item of a list.
 * In: the ids, the one to move, and the one whose place it takes. Out: a new
 * list, or the same one if an id is not in it. Effects: none.
 */
export function moveGoal(ids: readonly string[], id: string, target: string): readonly string[] {
  const from = ids.indexOf(id)
  const to = ids.indexOf(target)
  return from < 0 || to < 0 || from === to ? ids : ids.filter((other) => other !== id).toSpliced(to, 0, id)
}

/**
 * Finds the goals that take the whole width of the sheet. The others go two
 * by two, in order; one without a neighbor takes the whole width too.
 * In: for each goal, in order, whether it needs the whole width. Out: the same
 * list, with true for those left alone. Effects: none.
 */
export function wideGoals(needs: readonly boolean[]): boolean[] {
  const wide = [...needs]
  let i = 0
  while (i < needs.length) {
    const pair = !needs[i] && needs[i + 1] === false
    wide[i] = !pair
    i += pair ? 2 : 1
  }
  return wide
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

/**
 * Lists the months of a year.
 * In: the year. Out: twelve 'YYYY-MM'. Effects: none.
 */
export function monthsOf(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)
}

/**
 * Lists the books read during a year, first finished first.
 * In: any books and the year. Out: the books « lu » with an end date in it. Effects: none.
 */
export function finishedIn(books: readonly Book[], year: number): Book[] {
  return books
    .filter((b) => b.status === 'lu' && b.endDate?.startsWith(`${year}-`))
    .sort((a, b) => (a.endDate ?? '').localeCompare(b.endDate ?? '') || a.title.localeCompare(b.title, 'fr'))
}

/**
 * Gives the month a book was finished.
 * In: a book. Out: 'YYYY-MM', or ''. Effects: none.
 */
export function monthOf(book: Book): string {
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
