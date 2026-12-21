import { describe, expect, it } from 'vitest'
import { checkCategoryName, checkTagName, pickPastelColor, takenColors } from './tagColors'
import type { Tag, TagCategory } from './types'

const palette = ['pink', 'peach', 'lemon', 'mint']

const categories: TagCategory[] = [
  { id: 'genre', name: 'Genre', color: 'pink', shape: 'circle', order: 0 },
  { id: 'trope', name: 'Trope', color: 'lemon', shape: 'star', order: 1 },
]

const tags: Tag[] = [
  { id: 't1', name: 'Romance', categoryId: 'genre' },
  { id: 't2', name: 'Slow burn', categoryId: 'trope' },
  { id: 't3', name: 'Coup de cœur', color: 'mint', shape: 'square' },
]

describe('takenColors', () => {
  it('lists category colors and free tag colors, not those of tags in a category', () => {
    expect(takenColors(categories, tags)).toEqual(['pink', 'lemon', 'mint'])
  })

  it('counts the color of a tag whose category is gone', () => {
    const orphan: Tag = { id: 'o', name: 'Orphan', categoryId: 'gone', color: 'peach' }
    expect(takenColors(categories, [orphan])).toEqual(['pink', 'lemon', 'peach'])
  })
})

describe('pickPastelColor', () => {
  it('picks the first color nobody uses', () => {
    expect(pickPastelColor(palette, ['pink', 'lemon', 'mint'])).toBe('peach')
    expect(pickPastelColor(palette, [])).toBe('pink')
  })

  it('picks the least used color once every color is taken', () => {
    expect(pickPastelColor(palette, ['pink', 'peach', 'lemon', 'mint', 'pink', 'peach'])).toBe('lemon')
  })

  it('ignores keys that are not in the palette', () => {
    expect(pickPastelColor(palette, ['old-key', 'pink'])).toBe('peach')
  })

  it('throws on an empty palette', () => {
    expect(() => pickPastelColor([], [])).toThrow()
  })
})

describe('checkTagName', () => {
  it('refuses an empty or blank name', () => {
    expect(checkTagName('   ', 'genre', tags)).toBe('empty')
  })

  it('refuses a name already used in the same category, ignoring case and accents', () => {
    expect(checkTagName('ROMANCE', 'genre', tags)).toBe('taken')
    expect(checkTagName('COUP  DE CŒUR', undefined, tags)).toBe('taken')
  })

  it('accepts the same name in another category', () => {
    expect(checkTagName('Romance', 'trope', tags)).toBeUndefined()
  })

  it('accepts a tag keeping its own name when renamed', () => {
    expect(checkTagName('romance', 'genre', tags, 't1')).toBeUndefined()
  })
})

describe('checkCategoryName', () => {
  it('refuses an empty or taken name', () => {
    expect(checkCategoryName('', categories)).toBe('empty')
    expect(checkCategoryName('genre', categories)).toBe('taken')
  })

  it('accepts a new name, or its own name', () => {
    expect(checkCategoryName('Ambiance', categories)).toBeUndefined()
    expect(checkCategoryName('Genre', categories, 'genre')).toBeUndefined()
  })
})
