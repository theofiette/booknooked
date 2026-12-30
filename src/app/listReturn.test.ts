import { describe, expect, it } from 'vitest'
import { listReturn, parseScrollPlace, parseListPlace, parseSagasPlace, parseSagaTarget, type AddedBookPageState, type BookPageState, type GoalBookPageState, type HomeBookPageState, type SagaBookPageState, type TimelineBookPageState } from './listReturn'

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

describe('parseSagasPlace', () => {
  it('reads a place and ignores anything else', () => {
    expect(parseSagasPlace({ search: 'dune', scroll: 300 })).toEqual({ search: 'dune', scroll: 300 })
    expect(parseSagasPlace({ scroll: 300 })).toBeUndefined()
    expect(parseSagasPlace(null)).toBeUndefined()
    expect(parseSagasPlace({ search: '', scroll: '300' })).toBeUndefined()
  })
})

describe('parseSagaTarget', () => {
  it('reads the saga to show and ignores anything else', () => {
    expect(parseSagaTarget({ sagaId: 's' })).toBe('s')
    expect(parseSagaTarget({ search: '', scroll: 0 })).toBeUndefined()
    expect(parseSagaTarget(null)).toBeUndefined()
  })
})

describe('listReturn', () => {
  it('leads back to the list as it was left', () => {
    const state: BookPageState = { listSearch: '?statut=lu&tri=title', place }
    expect(listReturn(state)).toEqual({ to: '/livres?statut=lu&tri=title', state: place })
  })

  it('leads back to the search of the add-a-book page', () => {
    const state: AddedBookPageState = { addSearch: '?titre=dune&statut=lu' }
    expect(listReturn(state)).toEqual({ to: '/ajouter?titre=dune&statut=lu' })
    expect(listReturn({ addSearch: '' })).toEqual({ to: '/ajouter' })
  })

  it('leads back to the Objectifs page as it was left', () => {
    const state: GoalBookPageState = { goalsSearch: '?annee=2026', goalsPlace: { scroll: 300 } }
    expect(listReturn(state)).toEqual({ to: '/objectifs?annee=2026', state: { scroll: 300 } })
    expect(parseScrollPlace({ scroll: '300' })).toBeUndefined()
  })

  it('leads back to the statistics as they were left', () => {
    const state: TimelineBookPageState = { timelineSearch: '?vue=statistiques&annee=2025', timelinePlace: { scroll: 300 } }
    expect(listReturn(state)).toEqual({ to: '/chronologie?vue=statistiques&annee=2025', state: { scroll: 300 } })
  })

  it('leads back to the timeline as it was left', () => {
    const state: TimelineBookPageState = { timelineSearch: '', timelinePlace: { scroll: 120 } }
    expect(listReturn(state)).toEqual({ to: '/chronologie', state: { scroll: 120 } })
  })

  it('leads back to the home page, on the same year', () => {
    const state: HomeBookPageState = { homeSearch: '?annee=2025' }
    expect(listReturn(state)).toEqual({ to: '/?annee=2025' })
    expect(listReturn({ homeSearch: '' })).toEqual({ to: '/' })
  })

  it('leads back to the Sagas view as it was left', () => {
    const state: SagaBookPageState = { sagasPlace: { search: 'dune', scroll: 300 } }
    expect(listReturn(state)).toEqual({ to: '/livres?vue=sagas', state: { search: 'dune', scroll: 300 } })
  })

  it('leads to the plain list when the book was opened from elsewhere', () => {
    expect(listReturn(null)).toEqual({ to: '/livres' })
    expect(listReturn({ place })).toEqual({ to: '/livres' })
  })
})
