import { describe, expect, it } from 'vitest'
import { emptyReadingSheet } from './book'
import { convertOldSheet, type OldReadingSheet } from './oldSheet'

const empty: OldReadingSheet = { summary: '', review: '', quotes: [], customSections: [] }

describe('convertOldSheet', () => {
  it('turns an empty sheet into a new one', () => {
    expect(convertOldSheet(empty)).toEqual(emptyReadingSheet())
  })

  it('keeps every text, one block per quote, and the pictures, places and looks', () => {
    const layout = {
      images: [{ id: 'i', caption: 'Pemberley' }],
      places: { quotes: { x: 0, y: 10, level: 1 } },
      looks: { c: { color: 'pink' } },
    }
    const sheet = convertOldSheet({
      ...empty,
      ...layout,
      summary: 'Résumé',
      review: 'Beau',
      quotes: [
        { id: 'q1', text: 'Une' },
        { id: 'q2', text: 'Deux' },
      ],
      customSections: [{ id: 'c', title: 'Personnages', content: 'Darcy' }],
    })
    expect(sheet).toEqual({
      ...layout,
      summary: 'Résumé',
      papers: [
        { id: 'review', title: 'Avis', blocks: [{ id: 'first', text: 'Beau' }] },
        {
          id: 'quotes',
          title: 'Citations',
          blocks: [
            { id: 'q1', text: 'Une' },
            { id: 'q2', text: 'Deux' },
          ],
        },
        { id: 'c', title: 'Personnages', blocks: [{ id: 'first', text: 'Darcy' }] },
      ],
    })
  })

  it('follows the saved order, puts the missing papers last and leaves out the deleted ones', () => {
    const sheet = convertOldSheet({
      ...empty,
      customSections: [
        { id: 'c1', title: 'A', content: '' },
        { id: 'c2', title: 'B', content: '' },
      ],
      sectionOrder: ['gone', 'c2', 'review'],
      removedSections: ['quotes'],
    })
    expect(sheet.papers.map((p) => p.id)).toEqual(['c2', 'review', 'c1'])
  })
})
