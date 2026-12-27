import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { dayOf } from '../domain/readingDates'
import { db, openDatabase } from './database'
import { addGoal, deleteGoal, listGoals, setGoalBox, setGoalOrder, updateGoal } from './goals'

beforeEach(async () => {
  await db.delete()
  await openDatabase()
})

const boxes = [
  { id: 'a', text: ' Relire ', done: false },
  { id: 'b', text: 'Emprunter', done: true },
]

describe('addGoal', () => {
  it('starts a number of books on the current month, without empty fields', async () => {
    const goal = await addGoal({ count: 1, period: 'month', language: 'en', tagId: undefined }, 2025)
    expect(goal).toEqual({
      id: goal.id,
      createdAt: goal.createdAt,
      count: 1,
      period: 'month',
      language: 'en',
      startMonth: dayOf(new Date()).slice(0, 7),
    })
    expect(await listGoals()).toEqual([goal])
  })

  it('puts the other goals in the year given', async () => {
    expect(await addGoal({ kind: 'book', bookId: 'b1' }, 2025)).toMatchObject({ kind: 'book', bookId: 'b1', year: 2025 })
    const list = await addGoal({ kind: 'list', name: ' Classiques ', bookIds: ['b2', 'b1', 'b2'] }, 2026)
    expect(list).toMatchObject({ name: 'Classiques', bookIds: ['b2', 'b1'], year: 2026 })
    expect(await addGoal({ kind: 'boxes', name: 'Défis', boxes }, 2026)).toMatchObject({ boxes: [{ text: 'Relire' }, { done: true }] })
  })

  it('keeps a title chosen for a goal, and drops an empty one', async () => {
    const count = await addGoal({ count: 1, period: 'year', name: ' Mon défi ' }, 2026)
    const book = await addGoal({ kind: 'book', bookId: 'b1', name: 'Enfin' }, 2026)
    expect([count.name, book.name]).toEqual(['Mon défi', 'Enfin'])
    expect('name' in (await updateGoal(count.id, { count: 1, period: 'year', name: ' ' }))).toBe(false)
  })

  it('saves nothing for an invalid goal', async () => {
    await expect(addGoal({ count: 0, period: 'year' }, 2026)).rejects.toThrow('Invalid goal')
    await expect(addGoal({ kind: 'boxes', name: 'Défis', boxes: [] }, 2026)).rejects.toThrow('Invalid goal')
    expect(await listGoals()).toEqual([])
  })
})

describe('updateGoal', () => {
  it('changes the values and keeps the first month', async () => {
    const goal = await addGoal({ count: 1, period: 'month', language: 'en' }, 2026)
    const updated = await updateGoal(goal.id, { count: 12, period: 'year', tagId: 't' })
    expect(updated).toMatchObject({ count: 12, period: 'year', tagId: 't', createdAt: goal.createdAt })
    expect('language' in updated).toBe(false)
    expect('startMonth' in updated).toBe(true)
    expect(await listGoals()).toEqual([updated])
  })

  it('keeps the year, and refuses another kind or an unknown goal', async () => {
    const goal = await addGoal({ kind: 'book', bookId: 'b1' }, 2025)
    expect(await updateGoal(goal.id, { kind: 'book', bookId: 'b2' })).toEqual({ ...goal, bookId: 'b2' })
    await expect(updateGoal(goal.id, { count: 1, period: 'year' })).rejects.toThrow('kind')
    await expect(updateGoal('nope', { count: 1, period: 'year' })).rejects.toThrow('not found')
  })
})

describe('setGoalBox', () => {
  it('ticks one box and leaves the others', async () => {
    const goal = await addGoal({ kind: 'boxes', name: 'Défis', boxes }, 2026)
    await setGoalBox(goal.id, 'a', true)
    await setGoalBox(goal.id, 'b', false)
    expect(await listGoals()).toMatchObject([{ boxes: [{ id: 'a', done: true }, { id: 'b', done: false }] }])
  })

  it('refuses a goal without boxes', async () => {
    const goal = await addGoal({ kind: 'book', bookId: 'b1' }, 2026)
    await expect(setGoalBox(goal.id, 'a', true)).rejects.toThrow('without boxes')
  })
})

describe('setGoalOrder', () => {
  it('keeps the order through a change, and puts a new goal last', async () => {
    const [a, b, c] = [
      await addGoal({ kind: 'book', bookId: 'a' }, 2026),
      await addGoal({ kind: 'book', bookId: 'b' }, 2025),
      await addGoal({ kind: 'boxes', name: 'Défis', boxes }, 2026),
    ]
    await setGoalOrder([a.id, b.id, c.id])
    await setGoalOrder([c.id, a.id])
    await updateGoal(a.id, { kind: 'book', bookId: 'z' })
    await setGoalBox(c.id, 'a', true)
    const d = await addGoal({ count: 1, period: 'year' }, 2026)
    expect((await listGoals()).map((g) => g.id)).toEqual([c.id, b.id, a.id, d.id])
  })
})

describe('deleteGoal', () => {
  it('removes the goal alone', async () => {
    const first = await addGoal({ count: 1, period: 'year' }, 2026)
    const second = await addGoal({ kind: 'book', bookId: 'b1' }, 2026)
    await deleteGoal(first.id)
    expect(await listGoals()).toEqual([second])
  })
})
