import { describe, expect, it } from 'vitest'
import { emptyReadingSheet } from './book'
import {
  addCustomSection,
  addQuote,
  isSheetEmpty,
  addSheetImage,
  orderedSections,
  removeBuiltInSection,
  removeCustomSection,
  removeQuote,
  removeSheetImage,
  restoreBuiltInSection,
  sectionOrder,
  setImageCaption,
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
    expect(sectionOrder(emptyReadingSheet())).toEqual(['review', 'quotes'])
    expect(sectionOrder(sheetWithSections())).toEqual(['review', 'quotes', 'c1', 'c2'])
  })

  it('keeps the saved order and appends what is missing', () => {
    const sheet = { ...sheetWithSections(), sectionOrder: ['c2', 'quotes'] }
    expect(sectionOrder(sheet)).toEqual(['c2', 'quotes', 'review', 'c1'])
  })

  it('drops unknown keys (tags and the summary were sections once) and repeats', () => {
    const sheet = { ...sheetWithSections(), sectionOrder: ['gone', 'tags', 'summary', 'c1', 'c1'] }
    expect(sectionOrder(sheet)).toEqual(['c1', 'review', 'quotes', 'c2'])
  })
})

describe('orderedSections', () => {
  it('returns built-in and custom sections in order', () => {
    const sheet = { ...sheetWithSections(), sectionOrder: ['c2', 'review'] }
    const sections = orderedSections(sheet)
    expect(sections[0]).toEqual({ kind: 'custom', section: { id: 'c2', title: 'Playlist', content: '' } })
    expect(sections[1]).toEqual({ kind: 'builtIn', key: 'review' })
    expect(sections).toHaveLength(4)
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

describe('built-in sections', () => {
  it('deletes one with its text, its place and its look', () => {
    const full: ReadingSheet = {
      ...addQuote({ ...emptyReadingSheet(), review: 'Beau' }, 'A', 'q1'),
      places: { review: { x: 0, y: 0, level: 1 }, quotes: { x: 0, y: 90, level: 2 } },
      looks: { review: { paper: 'grid' } },
    }
    const sheet = removeBuiltInSection(full, 'review')
    expect(sectionOrder(sheet)).toEqual(['quotes'])
    expect(sheet).toMatchObject({ review: '', looks: {}, places: { quotes: { y: 90 } } })
    expect(sheet.quotes).toHaveLength(1)
    const empty = removeBuiltInSection(sheet, 'quotes')
    expect(sectionOrder(empty)).toEqual([])
    expect(empty.quotes).toEqual([])
  })

  it('puts one back, empty and last', () => {
    const sheet = removeBuiltInSection(sheetWithSections(), 'review')
    expect(sectionOrder(restoreBuiltInSection(sheet, 'review'))).toEqual(['quotes', 'c1', 'c2', 'review'])
  })
})

describe('pictures', () => {
  it('adds a picture, changes its caption and removes it with its place', () => {
    let sheet = addSheetImage(addSheetImage(emptyReadingSheet(), 'i1'), 'i2')
    sheet = setImageCaption(sheet, 'i1', 'Pemberley')
    expect(sheet.images).toEqual([{ id: 'i1', caption: 'Pemberley' }, { id: 'i2', caption: '' }])
    sheet = removeSheetImage({ ...sheet, places: { i1: { x: 0, y: 0, level: 1 } } }, 'i1')
    expect(sheet.images).toEqual([{ id: 'i2', caption: '' }])
    expect(sheet.places).toEqual({})
  })
})

describe('isSheetEmpty', () => {
  const empty = { summary: '', review: '', quotes: [], customSections: [] }

  it('is true without any content, even with papers and tags on the page', () => {
    expect(isSheetEmpty(empty)).toBe(true)
    expect(
      isSheetEmpty({
        ...empty,
        review: ' \n',
        customSections: [{ id: 'c', title: 'Lieux', content: '' }],
        images: [],
        places: { 'tag:t': { x: 0, y: 0, level: 1 } },
      }),
    ).toBe(true)
  })

  it('is false as soon as a text, a quote or a picture is there', () => {
    expect(isSheetEmpty({ ...empty, review: 'Bien' })).toBe(false)
    expect(isSheetEmpty({ ...empty, quotes: [{ id: 'q', text: 'Un' }] })).toBe(false)
    expect(isSheetEmpty({ ...empty, customSections: [{ id: 'c', title: 'Lieux', content: 'Bath' }] })).toBe(false)
    expect(isSheetEmpty({ ...empty, images: [{ id: 'i', caption: '' }] })).toBe(false)
  })
})
