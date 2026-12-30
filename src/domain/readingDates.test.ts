import { describe, expect, it } from 'vitest'
import { areDatesInOrder, datesForStatus, dayOf, dayToNumber, isDay, numberToDay } from './readingDates'

const TODAY = '2026-12-22'

describe('days', () => {
  it('gives the local day of a moment', () => {
    expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })

  it('goes from a day to a number and back, across a leap day', () => {
    expect(dayToNumber('2028-03-01') - dayToNumber('2028-02-28')).toBe(2)
    expect(numberToDay(dayToNumber('2028-02-29'))).toBe('2028-02-29')
  })

  it('accepts real days only', () => {
    expect(isDay('2026-12-22')).toBe(true)
    for (const bad of ['2026-02-30', '2026-13-01', '0202-01-01', '2101-01-01', '2026-1-1', '', 5, undefined]) {
      expect(isDay(bad)).toBe(false)
    }
  })

  it('checks the order of the dates', () => {
    expect(areDatesInOrder({ startDate: TODAY, endDate: TODAY })).toBe(true)
    expect(areDatesInOrder({ endDate: TODAY })).toBe(true)
    expect(areDatesInOrder({ startDate: TODAY, endDate: '2026-12-21' })).toBe(false)
  })
})

describe('datesForStatus', () => {
  it('starts a planned book today and keeps an end still to come', () => {
    const plan = { status: 'a_lire', startDate: '2027-01-02', endDate: '2027-01-10' } as const
    expect(datesForStatus(plan, 'en_cours', TODAY)).toEqual({ startDate: TODAY, endDate: '2027-01-10' })
    const late = { status: 'a_lire', startDate: '2026-12-01', endDate: '2026-12-10' } as const
    expect(datesForStatus(late, 'en_cours', TODAY)).toEqual({ startDate: TODAY })
  })

  it('ends a book being read today, whatever was planned', () => {
    const reading = { status: 'en_cours', startDate: '2026-12-01', endDate: '2027-01-10' } as const
    expect(datesForStatus(reading, 'lu', TODAY)).toEqual({ startDate: '2026-12-01', endDate: TODAY })
    expect(datesForStatus(reading, 'dnf', TODAY)).toEqual({ startDate: '2026-12-01', endDate: TODAY })
  })

  it('does not take a planned start for a real one', () => {
    const plan = { status: 'a_lire', startDate: '2026-12-01' } as const
    expect(datesForStatus(plan, 'lu', TODAY)).toEqual({ endDate: TODAY })
  })

  it('keeps the start of a book marked as read by mistake', () => {
    const read = { status: 'lu', startDate: '2026-12-01', endDate: TODAY } as const
    expect(datesForStatus(read, 'en_cours', TODAY)).toEqual({ startDate: '2026-12-01', formerEndDate: TODAY })
    expect(datesForStatus(read, 'dnf', TODAY)).toEqual({ startDate: '2026-12-01', endDate: TODAY })
  })

  it('gives its former end back to a book read, then set back to « en_cours »', () => {
    const again = { status: 'en_cours', startDate: '2026-03-01', formerEndDate: '2026-03-10' } as const
    expect(datesForStatus(again, 'lu', TODAY)).toEqual({ startDate: '2026-03-01', endDate: '2026-03-10' })
    expect(datesForStatus({ ...again, startDate: TODAY }, 'lu', TODAY)).toEqual({ endDate: '2026-03-10' })
    expect(datesForStatus(again, 'dnf', TODAY)).toEqual({ startDate: '2026-03-01', endDate: TODAY })
    expect(datesForStatus({ ...again, formerEndDate: '2099-01-01' }, 'lu', TODAY).endDate).toBe(TODAY)
  })

  it('does not keep the end of a book given up', () => {
    const dropped = { status: 'dnf', startDate: '2026-03-01', endDate: '2026-03-10' } as const
    expect(datesForStatus(dropped, 'en_cours', TODAY)).toEqual({ startDate: '2026-03-01' })
    expect(datesForStatus(dropped, 'lu', TODAY).endDate).toBe('2026-03-10')
    expect(datesForStatus({ ...dropped, endDate: '2099-01-01' }, 'lu', TODAY).endDate).toBe(TODAY)
  })

  it('clears the dates of a book that is no longer started', () => {
    const reading = { status: 'en_cours', startDate: '2026-12-01' } as const
    expect(datesForStatus(reading, 'a_lire', TODAY)).toEqual({})
    expect(datesForStatus(reading, 'voulu', TODAY)).toEqual({})
  })
})
