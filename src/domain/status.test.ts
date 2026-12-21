import { describe, expect, it } from 'vitest'
import { canRateAndFavorite, effectiveRating, isBookStatus, isEffectiveFavorite, STATUS_LABELS } from './status'
import { BOOK_STATUSES } from './types'

describe('STATUS_LABELS', () => {
  it('has a French label for every status', () => {
    for (const status of BOOK_STATUSES) {
      expect(STATUS_LABELS[status]).toBeTruthy()
    }
    expect(STATUS_LABELS.a_lire).toBe('À lire')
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

describe('canRateAndFavorite', () => {
  it('allows rating and favorites only for a book read', () => {
    expect(BOOK_STATUSES.filter(canRateAndFavorite)).toEqual(['lu'])
  })
})

describe('effectiveRating / isEffectiveFavorite', () => {
  it('counts the rating and heart of a book read', () => {
    expect(effectiveRating({ status: 'lu', rating: 4.5 })).toBe(4.5)
    expect(isEffectiveFavorite({ status: 'lu', favorite: true })).toBe(true)
  })

  it('ignores a saved rating and heart once the book is no longer read', () => {
    expect(effectiveRating({ status: 'en_cours', rating: 4.5 })).toBeUndefined()
    expect(isEffectiveFavorite({ status: 'dnf', favorite: true })).toBe(false)
  })
})
