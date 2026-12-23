import { describe, expect, it } from 'vitest'
import { listReturn, parseListPlace, type BookPageState } from './listReturn'

const place = { scroll: 700, tagsOpen: true }

describe('parseListPlace', () => {
  it('reads a place', () => {
    expect(parseListPlace(place)).toEqual(place)
  })

  it('ignores anything else', () => {
    expect(parseListPlace(null)).toBeUndefined()
    expect(parseListPlace('700')).toBeUndefined()
    expect(parseListPlace({ scroll: '700', tagsOpen: true })).toBeUndefined()
    expect(parseListPlace({ scroll: 700 })).toBeUndefined()
  })
})

describe('listReturn', () => {
  it('leads back to the list as it was left', () => {
    const state: BookPageState = { listSearch: '?statut=lu&tri=title', place }
    expect(listReturn(state)).toEqual({ to: '/livres?statut=lu&tri=title', state: place })
  })

  it('leads to the plain list when the book was opened from elsewhere', () => {
    expect(listReturn(null)).toEqual({ to: '/livres' })
    expect(listReturn({ place })).toEqual({ to: '/livres' })
  })
})
