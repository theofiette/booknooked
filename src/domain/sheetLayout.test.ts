import { describe, expect, it } from 'vitest'
import { emptyReadingSheet } from './book'
import { currentFastener, forgetPiece, keepOnPage, nextFastener, placeNewPiece, removePlace, resizePlace, setLook, setPlaces, stickerKey, topLevel } from './sheetLayout'
import { FASTENERS, type Fastener, type PiecePlace } from './types'

const place: PiecePlace = { x: 0.2, y: 50, width: 0.5, height: 100, level: 1 }

describe('keepOnPage', () => {
  it('brings a piece back inside the edges', () => {
    expect(keepOnPage({ ...place, x: 0.8, y: -20 }, 0.5)).toMatchObject({ x: 0.5, y: 0 })
    expect(keepOnPage({ ...place, x: -0.1 }, 0.5).x).toBe(0)
  })

  it('leaves a piece already on the page, and lets it go down freely', () => {
    expect(keepOnPage({ ...place, y: 5000 }, 0.5)).toEqual({ ...place, y: 5000 })
  })
})

describe('resizePlace', () => {
  const page = { width: 600, minPieceWidth: 150 }

  it('follows the wanted size', () => {
    expect(resizePlace(place, 360, 240.4, page)).toEqual({ ...place, width: 0.6, height: 240 })
  })

  it('stays between the minimum width and the right edge', () => {
    expect(resizePlace(place, 10, 100, page).width).toBe(0.25)
    expect(resizePlace(place, 900, 100, page).width).toBe(0.8)
    expect(resizePlace({ ...place, x: 0.9 }, 10, 100, page).width).toBeCloseTo(0.1)
  })
})

describe('layout of a sheet', () => {
  it('saves places without touching the others', () => {
    const sheet = setPlaces(setPlaces(emptyReadingSheet(), { review: place }), { [stickerKey('t')]: { ...place, level: 4 } })
    expect(sheet.places).toEqual({ review: place, 'tag:t': { ...place, level: 4 } })
    expect(topLevel(sheet.places ?? {}, 'review')).toBe(5)
    expect(topLevel(sheet.places ?? {}, 'tag:t')).toBe(4)
    expect(topLevel({}, 'review')).toBe(1)
  })

  it('glues a new piece where the user clicked, on top, without moving the others', () => {
    const saved = setPlaces(emptyReadingSheet(), { review: { ...place, y: 80, level: 3 } })
    const spot = { x: 0.9, y: 200, places: { review: place, quotes: { ...place, y: 300 } } }
    expect(placeNewPiece(saved, 'new', spot, 0.4).places).toEqual({
      review: { ...place, y: 80, level: 3 },
      quotes: { ...place, y: 300 },
      new: { x: 0.6, y: 200, width: 0.4, level: 4 },
    })
  })

  it('changes the color and the fastener separately', () => {
    const sheet = setLook(setLook(emptyReadingSheet(), 'review', { color: 'pink' }), 'review', { fastener: 'pin' })
    expect(sheet.looks).toEqual({ review: { color: 'pink', fastener: 'pin' } })
  })

  it('takes a piece off the page and keeps its look', () => {
    const sheet = setLook(setPlaces(emptyReadingSheet(), { a: place, b: place }), 'a', { color: 'pink' })
    expect(removePlace(sheet, 'a')).toMatchObject({ places: { b: place }, looks: { a: { color: 'pink' } } })
    expect(removePlace(sheet, 'a').places).not.toHaveProperty('a')
    expect(removePlace(emptyReadingSheet(), 'a')).toEqual(emptyReadingSheet())
  })

  it('forgets a piece', () => {
    const sheet = setLook(setPlaces(emptyReadingSheet(), { a: place, b: place }), 'a', { color: 'pink' })
    expect(forgetPiece(sheet, 'a')).toMatchObject({ places: { b: place }, looks: {} })
    expect(forgetPiece(emptyReadingSheet(), 'a')).toEqual(emptyReadingSheet())
  })
})

describe('currentFastener', () => {
  it('shows tape by default and for a fastener no longer offered', () => {
    expect(currentFastener('pin')).toBe('pin')
    expect(currentFastener(undefined)).toBe('tape')
    expect(currentFastener('ribbon')).toBe('tape')
    expect(currentFastener('seal')).toBe('tape')
  })
})

describe('nextFastener', () => {
  it('goes through every fastener, then back to the first', () => {
    const seen = FASTENERS.map((_, clicks) =>
      Array.from({ length: clicks }).reduce<Fastener>((fastener) => nextFastener(fastener), 'tape'),
    )
    expect(seen).toEqual(FASTENERS)
    expect(nextFastener('staple')).toBe('tape')
  })
})
