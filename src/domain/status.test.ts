import { describe, expect, it } from 'vitest'
import { canRate, effectiveRating, isBookStatus, STATUS_LABELS } from './status'
import { BOOK_STATUSES } from './types'

describe('STATUS_LABELS', () => {
  it('has a French label for every status', () => {
    for (const status of BOOK_STATUSES) {
      expect(STATUS_LABELS[status]).toBeTruthy()
    }
    expect(STATUS_LABELS.a_lire).toBe('TBR')
  })
})

describe('isBookStatus', () => {
  it('accepts known statuses and rejects anything else', () => {
    expect(isBookStatus('voulu')).toBe(true)
    expect(isBookStatus('dnf')).toBe(true)
    expect(isBookStatus('read')).toBe(false)
    expect(isBookStatus('toString')).toBe(false)
  })
})

describe('canRate', () => {
  it('allows rating only for a book read', () => {
    expect(BOOK_STATUSES.filter(canRate)).toEqual(['lu'])
  })
})

describe('effectiveRating', () => {
  it('counts the rating of a book read', () => {
    expect(effectiveRating({ status: 'lu', rating: 4.5 })).toBe(4.5)
  })

  it('ignores a saved rating once the book is no longer read', () => {
    expect(effectiveRating({ status: 'en_cours', rating: 4.5 })).toBeUndefined()
  })
})
