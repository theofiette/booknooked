import { describe, expect, it } from 'vitest'
import { allRatings, isValidRating, ratingForStar, starFill } from './rating'

describe('isValidRating', () => {
  it('accepts half steps from 0.5 to 5', () => {
    for (const value of [0.5, 1, 2.5, 4.5, 5]) {
      expect(isValidRating(value)).toBe(true)
    }
  })

  it('refuses 0, values above 5, other steps and NaN', () => {
    for (const value of [0, -0.5, 5.5, 3.2, 1.25, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(isValidRating(value)).toBe(false)
    }
  })
})

describe('ratingForStar', () => {
  it('gives a half star for the left half and a whole star for the right half', () => {
    expect(ratingForStar(0, 'left')).toBe(0.5)
    expect(ratingForStar(0, 'right')).toBe(1)
    expect(ratingForStar(2, 'left')).toBe(2.5)
    expect(ratingForStar(4, 'right')).toBe(5)
  })

  it('always gives a valid rating', () => {
    for (let i = 0; i < 5; i++) {
      expect(isValidRating(ratingForStar(i, 'left'))).toBe(true)
      expect(isValidRating(ratingForStar(i, 'right'))).toBe(true)
    }
  })

  it('throws on an index out of range', () => {
    expect(() => ratingForStar(5, 'left')).toThrow()
    expect(() => ratingForStar(-1, 'right')).toThrow()
    expect(() => ratingForStar(1.5, 'right')).toThrow()
  })
})

describe('starFill', () => {
  it('leaves every star empty without a rating', () => {
    expect([0, 1, 2, 3, 4].map((i) => starFill(undefined, i))).toEqual([
      'empty', 'empty', 'empty', 'empty', 'empty',
    ])
  })

  it('draws 3.5 as three full stars, a half star, then an empty one', () => {
    expect([0, 1, 2, 3, 4].map((i) => starFill(3.5, i))).toEqual([
      'full', 'full', 'full', 'half', 'empty',
    ])
  })

  it('draws 0.5 and 5', () => {
    expect(starFill(0.5, 0)).toBe('half')
    expect(starFill(0.5, 1)).toBe('empty')
    expect([0, 1, 2, 3, 4].every((i) => starFill(5, i) === 'full')).toBe(true)
  })
})

describe('allRatings', () => {
  it('lists the ten ratings in order', () => {
    expect(allRatings()).toEqual([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5])
  })
})
