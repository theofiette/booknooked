import { describe, expect, it } from 'vitest'
import { parisCatalogUrl } from './parisLibraries'

describe('parisCatalogUrl', () => {
  it('searches the title in the catalog', () => {
    expect(parisCatalogUrl('Fourth Wing')).toBe('https://bibliotheques.paris.fr/search.aspx?query=Fourth%20Wing')
  })

  it('keeps accents and special characters inside the search', () => {
    const title = 'Orgueil & Préjugés, tome #1 : où ?'
    const url = new URL(parisCatalogUrl(title))
    expect(url.searchParams.get('query')).toBe(title)
    expect([...url.searchParams.keys()]).toEqual(['query'])
    expect(url.hash).toBe('')
  })
})
