import { describe, expect, it } from 'vitest'
import { placeOnShelves, spineTitle, tagLines, varyNeighbours } from './shelves'

const space = { length: 100, rows: 2, minWidth: 10, maxWidth: 30, gap: 0, leanRoom: 20 }

describe('placeOnShelves', () => {
  it('has no place without books', () => {
    expect(placeOnShelves([], space)).toEqual([])
  })

  it('makes the spine follow the number of pages', () => {
    expect(placeOnShelves([50, 400, 900], space).map((p) => p.width)).toEqual([10, 20, 30])
    expect(placeOnShelves([undefined, 0], space).map((p) => Math.round(p.width))).toEqual([18, 18])
  })

  it('goes on to the next shelf when one is full', () => {
    const places = placeOnShelves([700, 700, 700, 700], space)
    expect(places.map((p) => [p.left, p.row])).toEqual([[0, 0], [30, 0], [60, 0], [0, 1]])
  })

  it('makes every spine thinner rather than leaving books out', () => {
    const places = placeOnShelves(Array.from({ length: 60 }, () => 700), space)
    expect(places).toHaveLength(60)
    expect(Math.max(...places.map((p) => p.row))).toBe(1)
    expect(places.every((p) => p.left + p.width <= space.length)).toBe(true)
  })

  it('leans only the last book, with room and a neighbour', () => {
    expect(placeOnShelves([100, 100], space).map((p) => p.leans)).toEqual([false, true])
    expect(placeOnShelves([100], space).map((p) => p.leans)).toEqual([false])
    expect(placeOnShelves([700, 700, 700], space).map((p) => p.leans)).toEqual([false, false, false])
  })
})

describe('varyNeighbours', () => {
  it('never gives the same look to two books side by side', () => {
    expect(varyNeighbours([3, 3, 3, 1], 13)).toEqual([3, 8, 3, 1])
  })
})

describe('spineTitle', () => {
  it('leaves out the subtitle', () => {
    expect(spineTitle('Babel, ou la nécessité de la violence').line).toBe('Babel')
    expect(spineTitle('Dune : le messie').line).toBe('Dune')
  })

  it('cuts in two lines of close lengths', () => {
    expect(spineTitle('Les Hauts de Hurlevent').halves).toEqual(['Les Hauts', 'de Hurlevent'])
    expect(spineTitle('Emma').halves).toEqual(['Emma', ''])
  })
})

describe('tagLines', () => {
  it('writes what is known', () => {
    expect(tagLines({ authors: ['Jane Austen'], endDate: '2026-07-15', rating: 4.5 })).toEqual([
      'Jane Austen',
      'Terminé le 15 juillet 2026',
      'Note : 4,5 / 5',
    ])
    expect(tagLines({ authors: [] })).toEqual([])
  })
})
