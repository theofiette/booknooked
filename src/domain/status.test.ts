import { describe, expect, it } from 'vitest'
import { isBookStatus, STATUS_LABELS } from './status'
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
