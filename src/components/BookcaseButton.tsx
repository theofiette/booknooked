import { useState } from 'react'
import styled from 'styled-components'
import { placeInBookcase, putBackInBookcase } from '../db/books'
import { lastShelfYear, yearShelves } from '../domain/home'
import { roomOfYear } from '../domain/room'
import type { Book } from '../domain/types'
import { hasRoomInCase, placesInCase } from '../theme/room/space'
import { TextButton } from './Button'

// BookcaseButton
// Inputs: book, a book; books, all the books; onSave, which follows a change
// of the database already started and shows an error if it fails.
// The words say « meuble », since « bibliothèque » is also all her books.
// Output: a button that takes the book out of the bookcase of the home page,
// or puts it back; a message when the bookcase is too full for it. Nothing
// for a book that belongs to no bookcase: not read, or without an end date.
// Effects: database (the place of the book in the bookcase).
export function BookcaseButton({
  book,
  books,
  onSave,
}: {
  book: Book
  books: readonly Book[]
  onSave: (change: Promise<unknown>) => Promise<unknown>
}) {
  const [currentYear] = useState(() => new Date().getFullYear())
  const [refused, setRefused] = useState(false)
  const shelf = yearShelves(books, lastShelfYear(currentYear)).find((s) => s.books.some((b) => b.id === book.id))
  if (!shelf) {
    return null
  }
  const room = roomOfYear(shelf.year)
  const places = placesInCase(shelf.books, room)
  const inside = places.some(({ id }) => id === book.id)

  // change
  // In: nothing. Out: nothing. Effects: database: takes the book out, or puts
  // it back; shows a message when there is no room. The others stay where they
  // are, and those waiting for room stay out: the place left is hers to give.
  function change() {
    if (!shelf) {
      return
    }
    if (inside) {
      setRefused(false)
      const kept = places.filter(({ id }) => id !== book.id)
      const out = shelf.books.map(({ id }) => id).filter((id) => !kept.some((place) => place.id === id))
      void onSave(placeInBookcase(kept, out))
    } else if (hasRoomInCase(shelf.books, book.id, room)) {
      setRefused(false)
      void onSave(putBackInBookcase(book.id))
    } else {
      setRefused(true)
    }
  }

  return (
    <div>
      <Action type="button" onClick={change}>
        {inside ? 'Retirer du meuble' : 'Remettre dans le meuble'}
      </Action>
      {refused && !inside && <Refusal role="alert">Pas assez de place dans le meuble de {shelf.year}.</Refusal>}
    </div>
  )
}

const Action = styled(TextButton)`
  text-align: left;
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const Refusal = styled.p`
  margin: ${({ theme }) => theme.spacing.xs} 0 0;
  color: ${({ theme }) => theme.text.error};
  font-size: ${({ theme }) => theme.fontSizes.small};
`
