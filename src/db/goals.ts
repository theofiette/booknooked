import { removeUndefined } from '../domain/book'
import { isGoalInput, placeGoals, sortGoals, type GoalInput } from '../domain/goals'
import { dayOf } from '../domain/readingDates'
import type { Goal } from '../domain/types'
import { db } from './database'

/**
 * Reads every goal.
 * In: nothing. Out: all goals, in the order of the page (see sortGoals).
 * Effects: none (read only).
 */
export async function listGoals(): Promise<Goal[]> {
  return sortGoals(await db.goals.toArray())
}

/**
 * Saves the order of the goals of one page.
 * In: their ids, in their new order. Out: a promise resolved when saved.
 * Effects: database: gives a rank to every goal, so that those of the other
 * years keep their place.
 */
export async function setGoalOrder(ids: readonly string[]): Promise<void> {
  await db.transaction('rw', db.goals, async () => {
    const goals = await listGoals()
    const ranks = new Map(placeGoals(goals.map((g) => g.id), ids).map((id, order) => [id, order]))
    await db.goals.bulkPut(goals.map((goal) => ({ ...goal, order: ranks.get(goal.id) })))
  })
}

/**
 * Creates a goal. One that counts books starts on the current month.
 * In: its values, and the year of the other goals. Out: the saved goal.
 * Effects: database. Throws if a value is invalid.
 */
export async function addGoal(input: GoalInput, year: number): Promise<Goal> {
  const values = cleanInput(input)
  const now = new Date()
  const base = { id: crypto.randomUUID(), createdAt: now.toISOString() }
  const goal: Goal =
    values.kind === undefined
      ? { ...values, ...base, startMonth: dayOf(now).slice(0, 7) }
      : { ...values, ...base, year }
  await db.goals.add(goal)
  return goal
}

/**
 * Changes a goal, for the past months too. Its kind, its first month, its year
 * and its place stay.
 * In: its id and all its values. Out: the updated goal. Effects: database.
 * Throws if the goal does not exist or is of another kind, or if a value is invalid.
 */
export async function updateGoal(id: string, input: GoalInput): Promise<Goal> {
  const values = cleanInput(input)
  return db.transaction('rw', db.goals, async () => {
    const current = await getGoal(id)
    const base = removeUndefined({ id, createdAt: current.createdAt, order: current.order })
    let updated: Goal
    if (current.kind === undefined && values.kind === undefined) {
      updated = { ...values, ...base, startMonth: current.startMonth }
    } else if (current.kind !== undefined && values.kind === current.kind) {
      updated = { ...values, ...base, year: current.year }
    } else {
      throw new Error('A goal cannot change its kind')
    }
    await db.goals.put(updated)
    return updated
  })
}

/**
 * Ticks or unticks a box of a goal.
 * In: the id of the goal, the id of the box, and whether it is done. Out: a
 * promise resolved when saved. Effects: database. Throws if the goal has no
 * boxes or does not exist; an unknown box changes nothing.
 */
export async function setGoalBox(id: string, boxId: string, done: boolean): Promise<void> {
  await db.transaction('rw', db.goals, async () => {
    const goal = await getGoal(id)
    if (goal.kind !== 'boxes') {
      throw new Error(`Goal without boxes: ${id}`)
    }
    await db.goals.put({ ...goal, boxes: goal.boxes.map((b) => (b.id === boxId ? { ...b, done } : b)) })
  })
}

/**
 * Deletes a goal (the confirmation is asked by the interface).
 * In: its id. Out: a promise resolved when done. Effects: database.
 */
export async function deleteGoal(id: string): Promise<void> {
  await db.goals.delete(id)
}

/** Reads a goal. In: its id. Out: the goal. Effects: none (read only). Throws
 * if it does not exist. */
async function getGoal(id: string): Promise<Goal> {
  const goal = await db.goals.get(id)
  if (!goal) {
    throw new Error(`Goal not found: ${id}`)
  }
  return goal
}

/**
 * Prepares the values of a goal for the database.
 * In: the values. Out: the same with trimmed texts, each book once, and
 * without empty fields. Effects: none. Throws if a value is invalid.
 */
function cleanInput(input: GoalInput): GoalInput {
  if (!isGoalInput(input)) {
    throw new Error('Invalid goal')
  }
  switch (input.kind) {
    case undefined: {
      const { count, period, language, tagId } = input
      return removeUndefined({ count, period, language, tagId, name: cleanName(input.name) })
    }
    case 'book':
      return removeUndefined({ kind: 'book' as const, bookId: input.bookId, name: cleanName(input.name) })
    case 'list':
      return { kind: 'list', name: input.name.trim(), bookIds: [...new Set(input.bookIds)] }
    case 'boxes':
      return {
        kind: 'boxes',
        name: input.name.trim(),
        boxes: input.boxes.map(({ id, text, done }) => ({ id, text: text.trim(), done })),
      }
  }
}

/** Prepares a title that may be left empty. In: the title. Out: the same,
 * trimmed, or undefined if nothing is left. Effects: none. */
function cleanName(name: string | undefined): string | undefined {
  return name?.trim() || undefined
}
