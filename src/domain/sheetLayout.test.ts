import { describe, expect, it } from 'vitest'
import { emptyReadingSheet } from './book'
import {
  anchorCorner,
  currentFastener,
  directionOf,
  forgetPiece,
  keepOnPage,
  nextFastener,
  overhang,
  placeNewPiece,
  removePlace,
  resizePlace,
  setLook,
  setPlaces,
  settleAngle,
  stickerKey,
  tidyAngle,
  topLevel,
  turnVector,
} from './sheetLayout'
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

describe('turned pieces', () => {
  it('measures what goes past the frame', () => {
    expect(overhang(300, 100, undefined, 600)).toEqual({ x: 0, y: 0 })
    expect(overhang(300, 100, 0, 600)).toEqual({ x: 0, y: 0 })
    // A quarter turn: 100 wide and 300 high.
    const quarter = overhang(300, 100, 90, 600)
    expect(quarter.x).toBeCloseTo(-100 / 600)
    expect(quarter.y).toBeCloseTo(100)
    expect(overhang(300, 100, -90, 600).y).toBeCloseTo(100)
  })

  it('keeps the whole turned piece on the page', () => {
    const over = overhang(300, 100, 90, 600)
    expect(keepOnPage({ ...place, x: -1, y: 0 }, 0.5, over)).toMatchObject({ y: 100 })
    expect(keepOnPage({ ...place, x: -1 }, 0.5, over).x).toBeCloseTo(-1 / 6)
    expect(keepOnPage({ ...place, x: 2 }, 0.5, over).x).toBeCloseTo(0.5 + 1 / 6)
  })

  it('centers a turned piece wider than the page', () => {
    expect(keepOnPage({ ...place, x: 0 }, 1, { x: 0.1, y: 0 }).x).toBeCloseTo(0)
    expect(keepOnPage({ ...place, x: 0.7 }, 0.8, { x: 0.2, y: 0 }).x).toBeCloseTo(0.1)
  })

  it('turns vectors clockwise and reads their direction', () => {
    const down = turnVector(10, 0, 90)
    expect(down.x).toBeCloseTo(0)
    expect(down.y).toBeCloseTo(10)
    expect(directionOf(0, 10)).toBeCloseTo(90)
    expect(directionOf(-10, 0)).toBeCloseTo(180)
  })

  it('writes an angle in its shortest way', () => {
    expect(tidyAngle(190)).toBe(-170)
    expect(tidyAngle(-190)).toBe(170)
    expect(tidyAngle(-180)).toBe(180)
    expect(tidyAngle(725.04)).toBe(5)
    expect(tidyAngle(-0.01)).toBe(0)
  })

  it('settles straight when almost straight', () => {
    expect(settleAngle(2.9)).toBe(0)
    expect(settleAngle(-2.9)).toBe(0)
    expect(settleAngle(358)).toBe(0)
    expect(settleAngle(3)).toBe(3)
    expect(settleAngle(-12.34)).toBe(-12.3)
  })

  it('keeps the top left corner still while the size changes', () => {
    const before = { width: 200, height: 100 }
    const after = { width: 260, height: 140 }
    const angle = 40
    const corner = (at: { x: number; y: number }, size: { width: number; height: number }) => {
      const toCorner = turnVector(-size.width / 2, -size.height / 2, angle)
      return { x: at.x * 600 + size.width / 2 + toCorner.x, y: at.y + size.height / 2 + toCorner.y }
    }
    const moved = anchorCorner(place, before, after, angle, 600)
    expect(corner(moved, after).x).toBeCloseTo(corner(place, before).x)
    expect(corner(moved, after).y).toBeCloseTo(corner(place, before).y)
    expect(anchorCorner(place, before, after, 0, 600)).toEqual({ x: place.x, y: place.y })
  })

  it('lets a turned piece be as wide as the page', () => {
    const page = { width: 600, minPieceWidth: 150 }
    expect(resizePlace({ ...place, angle: 30 }, 900, 100, page)).toMatchObject({ width: 1, angle: 30 })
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
