import { describe, expect, it } from 'vitest'
import { emptyReadingSheet } from './book'
import {
  addCustomSection,
  addQuote,
  moveSection,
  orderedSections,
  removeCustomSection,
  removeQuote,
  sectionOrder,
  updateCustomSection,
  updateQuote,
} from './readingSheet'
import type { ReadingSheet } from './types'

/** A sheet with two custom sections and no saved order (old book). */
function sheetWithSections(): ReadingSheet {
  return {
    ...emptyReadingSheet(),
    customSections: [
      { id: 'c1', title: 'Personnages', content: '' },
      { id: 'c2', title: 'Playlist', content: '' },
    ],
  }
}

describe('sectionOrder', () => {
  it('gives the default order for a sheet without one', () => {
    expect(sectionOrder(emptyReadingSheet())).toEqual(['review', 'summary', 'quotes', 'tags'])
    expect(sectionOrder(sheetWithSections())).toEqual(['review', 'summary', 'quotes', 'tags', 'c1', 'c2'])
  })

  it('keeps the saved order and appends what is missing', () => {
    const sheet = { ...sheetWithSections(), sectionOrder: ['c2', 'quotes'] }
    expect(sectionOrder(sheet)).toEqual(['c2', 'quotes', 'review', 'summary', 'tags', 'c1'])
  })

  it('drops unknown keys and repeats', () => {
    const sheet = { ...sheetWithSections(), sectionOrder: ['gone', 'tags', 'tags', 'c1'] }
    expect(sectionOrder(sheet)).toEqual(['tags', 'c1', 'review', 'summary', 'quotes', 'c2'])
  })
})

describe('orderedSections', () => {
  it('returns built-in and custom sections in order', () => {
    const sheet = { ...sheetWithSections(), sectionOrder: ['c2', 'review'] }
    const sections = orderedSections(sheet)
    expect(sections[0]).toEqual({ kind: 'custom', section: { id: 'c2', title: 'Playlist', content: '' } })
    expect(sections[1]).toEqual({ kind: 'builtIn', key: 'review' })
    expect(sections).toHaveLength(6)
  })
})

describe('moveSection', () => {
  it('moves a section up and down', () => {
    const sheet = sheetWithSections()
    expect(sectionOrder(moveSection(sheet, 'quotes', 'up'))).toEqual([
      'review', 'quotes', 'summary', 'tags', 'c1', 'c2',
    ])
    expect(sectionOrder(moveSection(sheet, 'c1', 'down'))).toEqual([
      'review', 'summary', 'quotes', 'tags', 'c2', 'c1',
    ])
  })

  it('does nothing past the ends or for an unknown key', () => {
    const sheet = sheetWithSections()
    const order = sectionOrder(sheet)
    expect(sectionOrder(moveSection(sheet, 'review', 'up'))).toEqual(order)
    expect(sectionOrder(moveSection(sheet, 'c2', 'down'))).toEqual(order)
    expect(sectionOrder(moveSection(sheet, 'nope', 'up'))).toEqual(order)
  })

  it('does not modify the original sheet', () => {
    const sheet = sheetWithSections()
    moveSection(sheet, 'tags', 'up')
    expect(sheet.sectionOrder).toBeUndefined()
  })
})

describe('quotes', () => {
  it('adds a trimmed quote at the end', () => {
    const sheet = addQuote(addQuote(emptyReadingSheet(), ' Première ', 'q1'), 'Seconde', 'q2')
    expect(sheet.quotes).toEqual([
      { id: 'q1', text: 'Première' },
      { id: 'q2', text: 'Seconde' },
    ])
  })

  it('ignores an empty quote', () => {
    const sheet = emptyReadingSheet()
    expect(addQuote(sheet, '   ', 'q1')).toBe(sheet)
  })

  it('edits a quote, ignoring a blank text', () => {
    const sheet = addQuote(emptyReadingSheet(), 'Avant', 'q1')
    expect(updateQuote(sheet, 'q1', 'Après').quotes[0]?.text).toBe('Après')
    expect(updateQuote(sheet, 'q1', ' ').quotes[0]?.text).toBe('Avant')
  })

  it('removes a quote', () => {
    const sheet = addQuote(addQuote(emptyReadingSheet(), 'A', 'q1'), 'B', 'q2')
    expect(removeQuote(sheet, 'q1').quotes).toEqual([{ id: 'q2', text: 'B' }])
  })
})

describe('custom sections', () => {
  it('adds an empty section, placed last', () => {
    const sheet = addCustomSection(emptyReadingSheet(), ' Playlist ', 'c1')
    expect(sheet.customSections).toEqual([{ id: 'c1', title: 'Playlist', content: '' }])
    expect(sectionOrder(sheet).at(-1)).toBe('c1')
  })

  it('ignores a section without title', () => {
    const sheet = emptyReadingSheet()
    expect(addCustomSection(sheet, '  ', 'c1')).toBe(sheet)
  })

  it('renames a section and changes its text, keeping the title when blank', () => {
    let sheet = sheetWithSections()
    sheet = updateCustomSection(sheet, 'c1', { title: 'Héros', content: 'Texte' })
    expect(sheet.customSections[0]).toEqual({ id: 'c1', title: 'Héros', content: 'Texte' })
    sheet = updateCustomSection(sheet, 'c1', { title: ' ' })
    expect(sheet.customSections[0]?.title).toBe('Héros')
  })

  it('removes a section and its place in the order', () => {
    const sheet = removeCustomSection({ ...sheetWithSections(), sectionOrder: ['c1', 'review'] }, 'c1')
    expect(sheet.customSections.map((s) => s.id)).toEqual(['c2'])
    expect(sheet.sectionOrder).not.toContain('c1')
  })
})
