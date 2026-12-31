import { describe, expect, it } from 'vitest'
import { addNav, bookPath, bottomNav, isBookPage, mainNav, paths, sagasPath } from './routes'

describe('routes', () => {
  it('uses the addresses from the project file', () => {
    expect(paths).toEqual({
      home: '/',
      books: '/livres',
      book: '/livres/:id',
      plan: '/tbr',
      goals: '/objectifs',
      timeline: '/chronologie',
      addBook: '/ajouter',
      settings: '/reglages',
    })
  })

  it('shows the sagas in the book list page', () => {
    expect(sagasPath).toBe('/livres?vue=sagas')
  })

  it('lists the main pages in the sidebar, settings apart at the bottom', () => {
    expect(mainNav.map((item) => item.path)).toEqual([
      '/',
      '/livres',
      '/tbr',
      '/objectifs',
      '/chronologie',
    ])
    expect(bottomNav.map((item) => item.path)).toEqual(['/reglages'])
  })

  it('keeps the add-a-book page in a tab of its own', () => {
    expect(addNav.path).toBe(paths.addBook)
    expect(mainNav).not.toContain(addNav)
  })

  it('has a unique label for each sidebar link', () => {
    const labels = [...mainNav, addNav, ...bottomNav].map((item) => item.label)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('builds a book page address from an id', () => {
    expect(bookPath('abc-123')).toBe('/livres/abc-123')
  })

  it('encodes unsafe characters in a book id', () => {
    expect(bookPath('a/b')).toBe('/livres/a%2Fb')
  })

  it('tells the page of a book from the others', () => {
    expect(isBookPage(bookPath('abc'))).toBe(true)
    expect([paths.home, paths.books, paths.addBook].some(isBookPage)).toBe(false)
  })
})
