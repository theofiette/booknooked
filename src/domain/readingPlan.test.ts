import { describe, expect, it } from 'vitest'
import { isMonth, isPlan } from './readingPlan'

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
