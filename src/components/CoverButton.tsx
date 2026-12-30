import styled from 'styled-components'
import type { Book } from '../domain/types'
import { BookCover } from './BookCover'

// CoverButton
// Inputs: book; size, see BookCover; onOpen, called with the book on a click.
// Output: its cover, as a button. Effects: none besides calling onOpen.
export function CoverButton({
  book,
  size,
  onOpen,
}: {
  book: Book
  size: 'band' | 'plan' | 'preview'
  onOpen: (book: Book) => void
}) {
  return (
    <Cover type="button" title={book.title} aria-label={book.title} onClick={() => onOpen(book)}>
      <BookCover url={book.coverUrl} title={book.title} size={size} />
    </Cover>
  )
}

const Cover = styled.button`
  display: block;
  flex: none;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
`
