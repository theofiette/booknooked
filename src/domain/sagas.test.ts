import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import {
  booksToOffer,
  checkSagaName,
  findSaga,
  formatVolume,
  guessSaga,
  isTotal,
  isVolume,
  parseTotal,
  parseVolume,
  readCount,
  sagaProposals,
  sagaNames,
  sagaRows,
  smallestTotal,
  totalMessage,
  volumeMessage,
  volumeOf,
  sagaToPropose,
  searchSagas,
} from './sagas'
import type { Book, Saga } from './types'

/** Builds a book. In: its title and any other field. Out: the book. Effects: none. */
function book(title: string, more: Partial<Book> = {}): Book {
  return { ...createBook({ title, authors: [] }, title, '2026-12-24T10:00:00.000Z'), ...more }
}

const saga: Saga = { id: 's', name: 'La Passe-miroir' }

/** Lists the volumes of the saga as « number:title », a missing one as « number ». */
function volumes(books: Book[], total?: number): string[] {
  const [row] = sagaRows([{ ...saga, total }], books.map((b) => ({ ...b, sagaId: 's' })))
  return (row?.volumes ?? []).map((v) => (v.book ? `${v.volume ?? '-'}:${v.book.title}` : String(v.volume)))
}

describe('isVolume', () => {
  it('accepts whole numbers and one decimal, from 0', () => {
    expect([0, 1, 1.5, 0.1, 999].every(isVolume)).toBe(true)
  })

  it('refuses anything else', () => {
    expect([-1, 1.25, 1000, Number.NaN, '1', undefined].some(isVolume)).toBe(false)
  })
})

describe('isTotal', () => {
  it('accepts whole numbers from 1 only', () => {
    expect([1, 7].every(isTotal)).toBe(true)
    expect([0, 1.5, '3'].some(isTotal)).toBe(false)
  })
})

describe('typed numbers', () => {
  it('reads a volume with a comma or a dot', () => {
    expect([' 2 ', '1,5', '1.5', ''].map(parseVolume)).toEqual([2, 1.5, 1.5, undefined])
    expect(['a', '-1', '1,25', '1000'].map(parseVolume)).toEqual([null, null, null, null])
  })

  it('reads a number of volumes', () => {
    expect(['5', '', '0', '1,5', 'x'].map(parseTotal)).toEqual([5, undefined, null, null, null])
  })

  it('writes a volume with a comma', () => {
    expect([formatVolume(1.5), formatVolume(3)]).toEqual(['1,5', '3'])
  })
})

describe('guessSaga', () => {
  it.each([
    ['Fourth Wing, tome 2 : Iron Flame', 'Fourth Wing', 2],
    ['Les Fiancés de l’hiver - Tome 1', 'Les Fiancés de l’hiver', 1],
    ['Hunger Games T2', 'Hunger Games', 2],
    ['Grisha vol. 3', 'Grisha', 3],
    ['Grisha, volume 3', 'Grisha', 3],
    ['Shatter Me #1,5', 'Shatter Me', 1.5],
    ['Iron Flame (Fourth Wing #2)', 'Fourth Wing', 2],
    ['Harry Potter (Tome 1)', 'Harry Potter', 1],
  ])('reads %s', (title, name, volume) => {
    expect(guessSaga(title)).toEqual({ name, volume })
  })

  it.each(['Emma', '1984', 'Tome 2', 'Atome 2', 'Volt 3', 'T', 'Catch 22'])('says nothing for %s', (title) => {
    expect(guessSaga(title)).toBeUndefined()
  })
})

describe('proposals', () => {
  it('leaves out a book with a saga, or whose saga was refused', () => {
    expect(sagaToPropose(book('Dune, tome 1'))).toEqual({ name: 'Dune', volume: 1 })
    expect(sagaToPropose(book('Dune, tome 1', { sagaId: 's' }))).toBeUndefined()
    expect(sagaToPropose(book('Dune, tome 1', { sagaRefused: true }))).toBeUndefined()
  })

  it('sorts them by saga, then by volume', () => {
    const books = [book('Zoo, tome 1'), book('Dune, tome 10'), book('Emma'), book('Dune, tome 2')]
    expect(sagaProposals(books).map((p) => p.book.title)).toEqual(['Dune, tome 2', 'Dune, tome 10', 'Zoo, tome 1'])
  })
})

describe('names', () => {
  it('finds a saga whatever the case, accents and spaces', () => {
    expect(findSaga([saga], 'la passe-MIROIR ')).toBe(saga)
    expect(findSaga([saga], 'Passe')).toBeUndefined()
  })

  it('refuses an empty name or the name of another saga', () => {
    const other: Saga = { id: 'o', name: 'Grisha' }
    expect(checkSagaName(' ', [saga, other], 's')).toBe('empty')
    expect(checkSagaName('grisha', [saga, other], 's')).toBe('taken')
    expect(checkSagaName('La passe-miroir', [saga, other], 's')).toBeUndefined()
  })
})

describe('smallestTotal', () => {
  it('is the highest number, or the count of volumes', () => {
    expect(smallestTotal([])).toBe(1)
    expect(smallestTotal([2, 7])).toBe(7)
    expect(smallestTotal([1, 1, 1.5, undefined, undefined])).toBe(3)
  })
})

describe('totalMessage', () => {
  it('accepts an empty text and a number the books allow', () => {
    expect([totalMessage('', [7]), totalMessage('7', [7]), totalMessage('999', [])]).toEqual([undefined, undefined, undefined])
  })

  it('gives the range otherwise', () => {
    expect(totalMessage('0', [])).toBe('Le nombre de tomes doit être compris entre 1 et 999.')
    expect(totalMessage('3', [7])).toBe('Le nombre de tomes doit être compris entre 7 et 999, à cause des livres de la saga.')
  })
})

describe('volumeMessage', () => {
  it('accepts an empty text, a whole number and one decimal', () => {
    expect(['', '0', '1,5', '12'].map(volumeMessage)).toEqual([undefined, undefined, undefined, undefined])
    expect(volumeMessage('1,55')).toBe('Le tome doit être un nombre de 0 à 999, avec une décimale au plus.')
  })
})

describe('volumeOf', () => {
  it('writes the number, with the total when it is known', () => {
    expect(volumeOf(2, 4)).toBe('Tome 2 sur 4')
    expect(volumeOf(1.5, undefined)).toBe('Tome 1,5')
    expect(volumeOf(5, 4)).toBe('Tome 5 sur 5')
    expect(volumeOf(undefined, 4)).toBeUndefined()
  })
})

describe('sagaNames', () => {
  it('sorts the names from A to Z', () => {
    expect(sagaNames([{ id: 'z', name: 'Zoo' }, { id: 'e', name: 'Émeraude' }])).toEqual(['Émeraude', 'Zoo'])
  })
})

describe('sagaRows', () => {
  it('shows the volumes missing before and between the owned ones', () => {
    expect(volumes([book('C', { volume: 4 }), book('B', { volume: 2 })])).toEqual(['1', '2:B', '3', '4:C'])
  })

  it('shows the volumes missing up to the total', () => {
    expect(volumes([book('A', { volume: 1 })], 3)).toEqual(['1:A', '2', '3'])
  })

  it('accepts 0, 1.5, twice the same number, and puts no number last', () => {
    const books = [book('Z'), book('B', { volume: 1.5 }), book('D', { volume: 1 }), book('A', { volume: 1 }), book('P', { volume: 0 })]
    expect(volumes(books)).toEqual(['0:P', '1:A', '1:D', '1.5:B', '-:Z'])
  })

  it('sorts the sagas from A to Z, with those without a book', () => {
    const sagas: Saga[] = [{ id: 'z', name: 'Zoo' }, { id: 'e', name: 'Émeraude' }, { id: 'n', name: 'Nulle' }, { id: 'a', name: 'à la croisée' }]
    const books = ['z', 'e', 'a'].map((id) => book(id, { sagaId: id }))
    expect(sagaRows(sagas, books).map((r) => r.saga.name)).toEqual(['à la croisée', 'Émeraude', 'Nulle', 'Zoo'])
  })

  it('shows every volume of a saga without a book as missing, up to its total', () => {
    expect(volumes([], 2)).toEqual(['1', '2'])
    expect(volumes([])).toEqual([])
  })
})

describe('booksToOffer', () => {
  const books = [
    book('Zoo', { authors: ['Christelle Dabos'] }),
    book('Autre', { authors: ['X'] }),
    book('Les Fiancés', { authors: ['Christelle Dabos'], googleBooksId: 'g' }),
  ]
  const titles = (text: string, results: { googleBooksId?: string; title: string; authors: string[] }[]) =>
    booksToOffer(books, text, results).map((b) => b.title)

  it('finds the books by title or author, sorted by title', () => {
    expect(titles('dabos', [])).toEqual(['Les Fiancés', 'Zoo'])
  })

  it('adds, once, the books of the library that Google Books found', () => {
    const results = [{ googleBooksId: 'g', title: 'Autre titre', authors: [] }, { title: 'ZOO', authors: ['christelle dabos'] }]
    expect(titles('zoo', results)).toEqual(['Les Fiancés', 'Zoo'])
  })
})

describe('searchSagas', () => {
  const rows = sagaRows(
    [saga, { id: 'g', name: 'Grisha' }],
    [
      book('Les Fiancés de l’hiver', { sagaId: 's', authors: ['Christelle Dabos'], volume: 2 }),
      book('L’Oiseau de feu', { sagaId: 'g', authors: ['Leigh Bardugo'] }),
    ],
  )
  const found = (text: string) => searchSagas(rows, text).map((r) => r.saga.name)

  it('looks in the name, the titles and the authors, ignoring case, accents and spaces', () => {
    expect(found('PASSE-miroir')).toEqual(['La Passe-miroir'])
    expect(found('fiances')).toEqual(['La Passe-miroir'])
    expect(found(' bardugo ')).toEqual(['Grisha'])
    expect(found('dune')).toEqual([])
  })

  it('keeps every saga, and every volume of a saga found', () => {
    expect(found(' ')).toEqual(['Grisha', 'La Passe-miroir'])
    expect(searchSagas(rows, 'fiances')[0]?.volumes).toHaveLength(2)
  })
})

describe('readCount', () => {
  /** Gives the count of a saga. In: its books and total. Out: the text. Effects: none. */
  function count(books: Book[], total?: number): string {
    const [row] = sagaRows([{ ...saga, total }], books.map((b) => ({ ...b, sagaId: 's' })))
    return row ? readCount(row) : ''
  }
  const read = (title: string, volume?: number) => book(title, { volume, status: 'lu' })

  it('counts every book read without a total', () => {
    expect(count([book('A', { volume: 1 })])).toBe('0 lu')
    expect(count([read('A', 1)])).toBe('1 lu')
    expect(count([read('A', 1), read('B', 1.5), read('C')])).toBe('3 lus')
  })

  it('counts each whole volume once beside a total', () => {
    expect(count([read('A', 1), read('B', 1.5), book('C', { volume: 2 })], 5)).toBe('1 lu sur 5')
    expect(count([read('A', 1), read('Autre édition', 1), read('C', 2)], 5)).toBe('2 lus sur 5')
  })

  it('never goes past the total', () => {
    expect(count([read('A', 1), read('B', 2), read('C', 3)], 2)).toBe('3 lus sur 3')
    expect(count([read('A', 1), read('B')], 1)).toBe('1 lu sur 1')
  })
})
