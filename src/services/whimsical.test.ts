import { describe, expect, it, vi } from 'vitest'
import { forgetWhimsicalChoice } from './whimsical'

describe('forgetWhimsicalChoice', () => {
  it('erases the entry of the V1, and only that one', () => {
    const removeItem = vi.fn()
    forgetWhimsicalChoice({ removeItem })
    expect(removeItem.mock.calls).toEqual([['booknooked.whimsical']])
  })

  it('does not fail when the browser blocks its storage', () => {
    const removeItem = () => {
      throw new Error('blocked')
    }
    expect(() => forgetWhimsicalChoice({ removeItem })).not.toThrow()
  })
})
