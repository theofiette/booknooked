import { describe, expect, it } from 'vitest'
import { FALLBACK_APPEARANCE, groupTags, tagAppearance } from './tagAppearance'
import type { Tag, TagCategory } from './types'

const genre: TagCategory = { id: 'g', name: 'Genre', color: 'pink', shape: 'circle', order: 0 }
const trope: TagCategory = { id: 't', name: 'Trope', color: 'lavender', shape: 'star', order: 1 }

describe('tagAppearance', () => {
  it('uses the category color and shape', () => {
    expect(tagAppearance({ id: '1', name: 'Romance', categoryId: 'g' }, [genre, trope])).toEqual({
      color: 'pink',
      shape: 'circle',
    })
  })

  it('uses the own color and shape of a free tag', () => {
    expect(tagAppearance({ id: '1', name: 'Coup de cœur', color: 'mint', shape: 'square' }, [genre])).toEqual({
      color: 'mint',
      shape: 'square',
    })
  })

  it('falls back when the category is missing', () => {
    expect(tagAppearance({ id: '1', name: 'X', categoryId: 'gone' }, [genre])).toEqual(FALLBACK_APPEARANCE)
  })
})

describe('tagAppearance with a color of the old palette', () => {
  it('uses the color that replaces it', () => {
    expect(tagAppearance({ id: '1', name: 'Fae', categoryId: 't' }, [trope]).color).toBe('sky')
    expect(tagAppearance({ id: '2', name: 'Libre', color: 'aqua', shape: 'star' }, []).color).toBe('mint')
  })
})

describe('groupTags', () => {
  it('groups by category order, free tags last, empty groups dropped', () => {
    const tags: Tag[] = [
      { id: '1', name: 'Coup de cœur', color: 'mint', shape: 'square' },
      { id: '2', name: 'Fae', categoryId: 't' },
      { id: '3', name: 'Orphan', categoryId: 'gone' },
    ]
    expect(groupTags(tags, [trope, genre])).toEqual([
      { title: 'Trope', tags: [tags[1]] },
      { title: 'Tags libres', tags: [tags[0], tags[2]] },
    ])
  })
})
