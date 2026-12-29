import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import { arrangeBooks, booksThatFit, describePlace, fitsWith, moveOnShelves, placeOnShelves, spineTitle, tagLines, turnOnShelf, varyNeighbours, type BookPlace, type Pose } from './shelves'
import type { Book } from './types'

const space = { lengths: [100, 100], minWidth: 10, maxWidth: 30, gap: 0, leanRoom: 20, clearance: 45 }
const size = { height: 40, depth: 30 }

describe('placeOnShelves', () => {
  it('has no place without books', () => {
    expect(placeOnShelves([], space)).toEqual([])
  })

  it('makes the spine follow the number of pages', () => {
    expect(placeOnShelves([50, 400, 900], space).map((p) => p?.width)).toEqual([10, 20, 30])
    expect(placeOnShelves([undefined, 0], space).map((p) => Math.round(p?.width ?? 0))).toEqual([18, 18])
  })

  it('goes on to the next shelf when one is full', () => {
    const places = placeOnShelves([700, 700, 700, 700], space)
    expect(places.map((p) => [p?.left, p?.row])).toEqual([[0, 0], [30, 0], [60, 0], [0, 1]])
  })

  it('fills shelves of different lengths, each up to its own end', () => {
    const uneven = { ...space, lengths: [40, 100, 60] }
    const places = placeOnShelves([700, 700, 700, 700, 700, 700, 700], uneven)
    expect(places.map((p) => p && [p.left, p.row])).toEqual([[0, 0], [0, 1], [30, 1], [60, 1], [0, 2], [30, 2], undefined])
  })

  it('keeps the size of the books: those without room get no place', () => {
    const places = placeOnShelves([700, 700, 700, 700, 700, 700, 700], space)
    expect(places.map((p) => p?.width)).toEqual([30, 30, 30, 30, 30, 30, undefined])
  })

  it('still finds room for a thin book once the last shelf is full', () => {
    const places = placeOnShelves([700, 700, 700, 700, 700, 700, 700, 50, 50, 50], space)
    expect(places.slice(6).map((p) => p && [p.row, p.left])).toEqual([undefined, [1, 90], [0, 90], undefined])
  })

  it('leans only the last book, with room and a neighbour', () => {
    expect(placeOnShelves([100, 100], space).map((p) => p?.leans)).toEqual([false, true])
    expect(placeOnShelves([100], space).map((p) => p?.leans)).toEqual([false])
    expect(placeOnShelves([700, 700, 700], space).map((p) => p?.leans)).toEqual([false, false, false])
  })
})

describe('arrangeBooks', () => {
  /** Books of 20 wide. In: their places, as [shelf, share of the shelf]. Out: the books. Effects: none. */
  const books = (...places: ([number, number] | null)[]) =>
    places.map((place) => ({ pageCount: 400, ...size, ...(place ? { shelf: place[0], shelfPlace: place[1] } : {}) }))
  const seen = (...places: ([number, number] | null)[]) =>
    arrangeBooks(books(...places), space).map((p) => p && [p.row, Math.round(p.left)])

  it('does as before without any chosen place', () => {
    expect(arrangeBooks(books(null, null), space)).toMatchObject(placeOnShelves([400, 400], space) as object[])
  })

  it('keeps the gaps', () => {
    expect(seen([1, 0.5], [0, 0.1])).toEqual([[1, 50], [0, 10]])
  })

  it('puts a book never moved after the others, on the first shelf with room', () => {
    expect(seen([0, 0.3], null)).toEqual([[0, 30], [0, 50]])
    expect(seen([0, 0.8], null)).toEqual([[0, 80], [1, 0]])
  })

  it('separates books that overlap, and keeps them on the shelf', () => {
    expect(seen([0, 0.5], [0, 0.6])).toEqual([[0, 50], [0, 70]])
    expect(seen([0, 0.9], [0, 0.85])).toEqual([[0, 80], [0, 60]])
  })

  it('reads a place saved as a share of its own shelf', () => {
    const uneven = { ...space, lengths: [40, 200] }
    expect(arrangeBooks(books([0, 0.25], [1, 0.25]), uneven).map((p) => p?.left)).toEqual([10, 50])
    // No room for a third book of 20 on the short shelf.
    expect(arrangeBooks(books([0, 0], [0, 0.5], [0, 0.6]), uneven).map((p) => p?.row)).toEqual([0, 0, 1])
  })

  it('closes the gaps when there is no room left', () => {
    const full = Array.from({ length: 4 }, (): [number, number] => [1, 0])
    const places = seen([0, 0], [0, 0.4], [0, 0.8], ...full, null, null, null)
    expect(places.filter((p) => p?.[0] === 0).map((p) => p?.[1]).sort((x = 0, y = 0) => x - y)).toEqual([0, 20, 40, 60, 80])
  })

  it('keeps the piles, and the books that show their cover', () => {
    const lying = { ...size, pageCount: 400, shelf: 1, shelfPlace: 0.1, shelfPose: 'lying' as const }
    const places = arrangeBooks([{ ...lying, shelfLevel: 1 }, lying, { ...lying, shelfPlace: 0.6, shelfPose: 'facing' }], space)
    expect(places.map((p) => [p?.left, p?.level, p?.under, p?.room])).toEqual([[10, 1, 20, 40], [10, 0, 0, 40], [60, 0, 0, 30]])
  })

  it('gives another shelf to books saved on one too full, then none', () => {
    const places = seen(...Array.from({ length: 11 }, (): [number, number] => [0, 0]))
    expect(places.filter((p) => p?.[0] === 0)).toHaveLength(5)
    expect(places.filter((p) => p?.[0] === 1)).toHaveLength(5)
    expect(places[10]).toBeUndefined()
  })
})

describe('the books of a full year', () => {
  /** A read book. In: its number, its fields. Out: the book. Effects: none. */
  const read = (n: number, fields: Partial<Book> = {}): Book => ({
    ...createBook({ title: `Livre ${n}`, authors: [], pageCount: 100 + ((n * 137) % 600) }, `b${n}`, '2026-01-01T10:00:00.000Z'),
    ...fields,
  })
  const sized = (book: Book) => ({ ...book, ...size })
  const tight = { ...space, gap: 1 }
  const ids = (books: readonly Book[]) => books.map((book) => book.id)

  it('leaves out those without room, and the others keep their places without them', () => {
    const poses = [undefined, 'lying', 'facing'] as const
    const some = (n: number): Partial<Book> =>
      n % 3 === 0 ? {} : { shelf: n % 2, shelfPlace: ((n * 7) % 10) / 10, shelfPose: poses[n % 5] }
    for (const fields of [() => ({}), some]) {
      for (const count of [5, 12, 30, 61]) {
        const books = Array.from({ length: count }, (_, i) => read(i, fields(i)))
        const inside = booksThatFit(books, sized, tight)
        const all = arrangeBooks(books.map(sized), tight).filter((place) => place !== undefined)
        const places = arrangeBooks(inside.map(sized), tight)
        expect(places).toEqual(all)
        expect(all.every((p) => p.left >= 0 && p.left + p.room <= (tight.lengths[p.row] ?? 0) + 1e-6)).toBe(true)
      }
    }
  })

  it('leaves out a book taken out, which can come back', () => {
    const books = [read(1), read(2, { shelfOut: true }), read(3)]
    expect(ids(booksThatFit(books, sized, space))).toEqual(['b1', 'b3'])
    expect(fitsWith(books, 'b2', sized, space)).toBe(true)
  })

  it('does not put a book back when another one would have to leave', () => {
    const books = Array.from({ length: 10 }, (_, n) => read(n, { pageCount: 400 }))
    expect(fitsWith([read(20, { pageCount: 400, shelfOut: true }), ...books], 'b20', sized, space)).toBe(false)
    expect(fitsWith([read(20, { pageCount: 400, shelfOut: true }), ...books.slice(1)], 'b20', sized, space)).toBe(true)
  })
})

/** A book 20 thick. In: its left edge, its shelf, its pose, its level in a pile. Out: its place. Effects: none. */
const put = (left: number, row = 0, pose: Pose = 'standing', level = 0): BookPlace => ({
  ...size, left, row, pose, level, width: 20, leans: false, under: 20 * level, room: pose === 'lying' ? 40 : pose === 'facing' ? 30 : 20,
})
/** In: places. Out: their left edges. Effects: none. */
const lefts = (places: readonly { left: number }[] | undefined) => places?.map((p) => p.left)

describe('moveOnShelves', () => {
  /** In: the left edges of standing books on the top shelf. Out: their places. Effects: none. */
  const shelf = (...edges: number[]) => edges.map((left) => put(left))

  it('leaves the others in place when the book falls in a gap', () => {
    expect(lefts(moveOnShelves(shelf(0, 20, 80), 0, 0, 60, space))).toEqual([50, 20, 80])
  })

  it('pushes each neighbour on its own side', () => {
    expect(lefts(moveOnShelves(shelf(0, 30, 50), 0, 0, 49, space))).toEqual([39, 19, 59])
  })

  it('stops at both ends of the shelf', () => {
    expect(lefts(moveOnShelves(shelf(50, 0), 0, 0, 22, space))).toEqual([20, 0])
    expect(lefts(moveOnShelves(shelf(0, 80), 0, 0, 210, space))).toEqual([80, 60])
  })

  it('moves every book on its own shelf, even when the bookcase is full', () => {
    const tight = { ...space, gap: 1 }
    for (const count of [5, 12, 30]) {
      const books = Array.from({ length: count }, (_, i) => ({ pageCount: 100 + ((i * 137) % 600), ...size }))
      const places = arrangeBooks(books, tight).filter((place) => place !== undefined)
      places.forEach(({ row, left, width }, i) => {
        const moved = moveOnShelves(places, i, row, left + width, tight)
        expect(moved?.[i]?.row).toBe(row)
        expect(moved?.every((p) => p.left >= 0 && p.left + p.room <= (tight.lengths[p.row] ?? 0) + 1e-6)).toBe(true)
      })
    }
  })

  it('changes shelf, and refuses a full one or one that does not exist', () => {
    expect(moveOnShelves(shelf(0, 20), 0, 1, 40, space)?.[0]).toMatchObject({ left: 30, row: 1 })
    const full = [...shelf(0, 20, 40, 60, 80), put(0, 1)]
    expect(moveOnShelves(full, 5, 0, 30, space)).toBeUndefined()
    expect(moveOnShelves(full, 5, 2, 30, space)).toBeUndefined()
  })

  it('puts a lying book on another one, until it is too high', () => {
    const piled = moveOnShelves([put(0, 1, 'lying'), put(50, 0, 'lying')], 0, 0, 60, space)
    expect(piled).toMatchObject([{ left: 50, row: 0, level: 1, under: 20 }, { left: 50, level: 0 }])
    const third = moveOnShelves([...(piled ?? []), put(0, 1, 'lying')], 2, 0, 65, space)
    expect(third?.[2]).toMatchObject({ level: 0, left: 20 })
  })

  it('does not pile a book that stands', () => {
    expect(moveOnShelves([put(0, 1), put(50, 0, 'lying')], 0, 0, 65, space)?.[0]).toMatchObject({ level: 0, left: 40 })
  })

  it('lets the pile down when a book is taken from it', () => {
    const pile = [put(0, 0, 'lying'), put(0, 0, 'lying', 1)]
    expect(moveOnShelves(pile, 0, 1, 50, space)?.[1]).toMatchObject({ level: 0, under: 0, left: 0 })
  })
})

describe('turnOnShelf', () => {
  it('goes through the three poses, around the same middle', () => {
    let places: readonly BookPlace[] = [put(40)]
    const seen = [1, 2, 3].map(() => {
      places = turnOnShelf(places, 0, space)
      return [places[0]?.pose, places[0]?.left]
    })
    expect(seen).toEqual([['lying', 30], ['facing', 35], ['standing', 40]])
  })

  it('skips a pose without room, and pushes the neighbours', () => {
    const row = [put(0), put(20), put(40), put(60)]
    expect(turnOnShelf(row, 1, space)[1]?.pose).toBe('lying')
    const full = [...row, put(80)]
    expect(turnOnShelf(full, 1, space)).toBe(full)
    expect(turnOnShelf([put(0), put(20), put(40, 0, 'facing'), put(70, 0, 'facing')], 0, space)[0]?.pose).toBe('standing')
  })

  it('takes the book out of its pile', () => {
    const pile = [put(0, 0, 'lying'), put(0, 0, 'lying', 1)]
    const [turned, other] = turnOnShelf(pile, 0, space)
    expect(turned?.pose).toBe('facing')
    expect(other).toMatchObject({ level: 0, under: 0 })
  })
})

describe('describePlace', () => {
  it('names the shelf and the book on the left', () => {
    const places = [put(40, 1), put(0, 1), put(20, 1)]
    expect(describePlace(places, ['A', 'B', 'C'], 0)).toBe('l’étagère 2, après C')
    expect(describePlace(places, ['A', 'B', 'C'], 1)).toBe('l’étagère 2, en premier')
  })

  it('names the book under it in a pile', () => {
    expect(describePlace([put(0, 0, 'lying'), put(0, 0, 'lying', 1)], ['A', 'B'], 1)).toBe('l’étagère 1, sur A')
  })
})

describe('varyNeighbours', () => {
  it('never gives the same look to two books side by side', () => {
    expect(varyNeighbours([3, 3, 3, 1], 13)).toEqual([3, 8, 3, 1])
  })
})

describe('spineTitle', () => {
  it('leaves out the subtitle', () => {
    expect(spineTitle('Babel, ou la nécessité de la violence').line).toBe('Babel')
    expect(spineTitle('Dune : le messie').line).toBe('Dune')
  })

  it('cuts in two lines of close lengths', () => {
    expect(spineTitle('Les Hauts de Hurlevent').halves).toEqual(['Les Hauts', 'de Hurlevent'])
    expect(spineTitle('Emma').halves).toEqual(['Emma', ''])
  })
})

describe('tagLines', () => {
  it('writes what is known', () => {
    expect(tagLines({ authors: ['Jane Austen'], endDate: '2026-07-15', rating: 4.5 })).toEqual([
      'Jane Austen',
      'Terminé le 15 juillet 2026',
      'Note : 4,5 / 5',
    ])
    expect(tagLines({ authors: [] })).toEqual([])
  })
})
