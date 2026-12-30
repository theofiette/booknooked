import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import { findDuplicate, normalizeForComparison } from './duplicates'

const now = '2026-12-21T00:00:00.000Z'
const passeMiroir = createBook(
  { title: 'Les Fiancés de l’hiver', authors: ['Christelle Dabos'], googleBooksId: 'g1' },
  'b1',
  now,
)
const fourthWing = createBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'] }, 'b2', now)
const library = [passeMiroir, fourthWing]

describe('normalizeForComparison', () => {
  it('ignores case, accents and spaces', () => {
    expect(normalizeForComparison('  Les Fiancés  de\tl’Hiver ')).toBe("lesfiancesdel'hiver")
    expect(normalizeForComparison('ÉLÉONORE')).toBe(normalizeForComparison('eleonore'))
  })

  it('ignores how an apostrophe, œ and æ are typed', () => {
    expect(normalizeForComparison('L’Étranger')).toBe(normalizeForComparison("l'etranger"))
    expect(normalizeForComparison('Le Cœur')).toBe(normalizeForComparison('le coeur'))
    expect(normalizeForComparison('Ænéide')).toBe(normalizeForComparison('aeneide'))
  })
})

describe('findDuplicate', () => {
  it('matches the same Google Books id, whatever the title', () => {
    expect(findDuplicate({ googleBooksId: 'g1', title: 'Autre', authors: [] }, library)).toBe(
      passeMiroir,
    )
  })

  it('matches the same title and first author, ignoring case, accents and spaces', () => {
    expect(
      findDuplicate({ title: 'les fiances de l’hiver', authors: ['christelle  dabos'] }, library),
    ).toBe(passeMiroir)
    expect(findDuplicate({ title: 'FOURTHWING', authors: ['Rebecca Yarros', 'X'] }, library)).toBe(
      fourthWing,
    )
  })

  it('matches a title typed with the other apostrophe', () => {
    expect(findDuplicate({ title: "Les Fiancés de l'hiver", authors: ['Christelle Dabos'] }, library)).toBe(passeMiroir)
  })

  it('does not match the same title by another first author', () => {
    expect(findDuplicate({ title: 'Fourth Wing', authors: ['Someone Else'] }, library)).toBeUndefined()
  })

  it('only compares the first author', () => {
    expect(
      findDuplicate({ title: 'Fourth Wing', authors: ['X', 'Rebecca Yarros'] }, library),
    ).toBeUndefined()
  })

  it('does not match a different Google Books id with a different title', () => {
    expect(findDuplicate({ googleBooksId: 'g9', title: 'Dune', authors: ['Frank Herbert'] }, library)).toBeUndefined()
  })

  it('compares the new title of a changed book, not the one seen before', () => {
    const before = createBook({ title: 'Dune', authors: ['Frank Herbert'] }, 'b3', now)
    const candidate = { title: 'Dune', authors: ['Frank Herbert'] }
    expect(findDuplicate(candidate, [before])).toBe(before)
    const after = { ...before, title: 'Le Messie de Dune' }
    expect(findDuplicate(candidate, [after])).toBeUndefined()
    expect(findDuplicate({ ...candidate, title: 'le messie de dune' }, [after])).toBe(after)
  })

  it('returns undefined in an empty library', () => {
    expect(findDuplicate({ title: 'Dune', authors: [] }, [])).toBeUndefined()
  })
})
