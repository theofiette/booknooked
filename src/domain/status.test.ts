import { describe, expect, it } from 'vitest'
import { canBorrow, canRate, effectiveRating, isBookStatus, STATUS_LABELS, STATUS_STEPS } from './status'
import { BOOK_STATUSES } from './types'

describe('STATUS_LABELS', () => {
  it('has a French label for every status', () => {
    for (const status of BOOK_STATUSES) {
      expect(STATUS_LABELS[status]).toBeTruthy()
    }
    expect(STATUS_LABELS.a_lire).toBe('TBR')
  })
})

describe('STATUS_STEPS', () => {
  it('offers the next step first, then giving up', () => {
    const steps = (status: (typeof BOOK_STATUSES)[number]) => STATUS_STEPS[status].map((s) => s.status)
    expect(steps('voulu')).toEqual(['a_lire'])
    expect(steps('a_lire')).toEqual(['en_cours', 'dnf'])
    expect(steps('en_cours')).toEqual(['lu', 'dnf'])
    expect([...steps('lu'), ...steps('dnf')]).toEqual([])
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

describe('canBorrow', () => {
  it('allows the libraries only for a book not started', () => {
    expect(BOOK_STATUSES.filter(canBorrow).sort()).toEqual(['a_lire', 'voulu'])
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
