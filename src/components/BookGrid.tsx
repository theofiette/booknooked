import { useState } from 'react'
import styled from 'styled-components'
import { sheetPreview } from '../domain/sheetPreview'
import type { Book } from '../domain/types'
import { effectiveRating } from '../domain/status'
import { BookCover, CoverFrame } from './BookCover'
import { RatingStars } from './RatingStars'
import { PeekFrame, SheetPeek } from './SheetPeek'

// BookGrid
// Inputs: books, in display order; showRating, true to show the stars of
// the rated books; onSelect, called with the book the user clicks.
// Output: a grid of cards that fills the page width.
// Effects: none besides calling onSelect.
export function BookGrid({
  books,
  showRating,
  onSelect,
}: {
  books: readonly Book[]
  showRating: boolean
  onSelect: (book: Book) => void
}) {
  return (
    <Grid>
      {books.map((book) => (
        <BookCard key={book.id} book={book} showRating={showRating} onSelect={onSelect} />
      ))}
    </Grid>
  )
}

// BookCard
// Inputs: book; showRating, true to show its stars if it is rated;
// onSelect, called with the book when it is clicked.
// Output: the cover, the title, then the stars. Every title takes the same
// height: a longer one is cut with « … » and shows in full when the mouse
// rests on it. Under the mouse (or the keyboard focus), the cover is lifted
// and the top of the reading sheet slides out of it, if something is
// written or glued there.
// Effects: database (reads the picture of the sheet, on the first hover).
function BookCard({
  book,
  showRating,
  onSelect,
}: {
  book: Book
  showRating: boolean
  onSelect: (book: Book) => void
}) {
  // True from the first hover on.
  const [reached, setReached] = useState(false)
  const rating = showRating ? effectiveRating(book) : undefined
  const preview = sheetPreview(book.sheet)
  return (
    <Item>
      <Card
        type="button"
        onClick={() => onSelect(book)}
        onPointerEnter={() => setReached(true)}
        onFocus={() => setReached(true)}
      >
        {preview && <SheetPeek preview={preview} bookId={book.id} load={reached} />}
        <BookCover url={book.coverUrl} title={book.title} size="fill" />
        <Title title={book.title}>{book.title}</Title>
        {rating !== undefined && <RatingStars rating={rating} />}
      </Card>
    </Item>
  )
}

const Grid = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(${({ theme }) => theme.layout.bookGridColumnMin}, 1fr));
  gap: ${({ theme }) => theme.spacing.lg};
  margin: 0;
  padding: 0;
  list-style: none;
`

// The book under the mouse is above its neighbors, which its sheet covers.
const Item = styled.li`
  position: relative;

  &:hover,
  &:focus-within {
    z-index: 1;
  }
`

const Card = styled.button`
  position: relative;
  isolation: isolate; /* keeps the sheet between the page and the cover */
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  width: 100%;
  padding: 0;
  border: none;
  border-radius: ${({ theme }) => theme.radii.control};
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;

  /* Under the mouse, the book is lifted and slightly turned. */
  & ${CoverFrame} {
    transition:
      transform ${({ theme }) => theme.motion.lift},
      box-shadow ${({ theme }) => theme.motion.lift};
  }

  &:hover ${CoverFrame} {
    box-shadow: ${({ theme }) => theme.shadows.coverLifted};
    transform: ${({ theme }) => theme.transforms.coverLifted};
  }

  & ${PeekFrame} {
    transition:
      transform ${({ theme }) => theme.motion.lift},
      visibility ${({ theme }) => theme.motion.lift};
  }

  &:hover ${PeekFrame},
  &:focus-visible ${PeekFrame} {
    visibility: visible;
    transform: ${({ theme }) => theme.transforms.peekOut};
  }

  @media (prefers-reduced-motion: reduce) {
    &:hover ${CoverFrame} {
      transform: none;
    }

    & ${PeekFrame} {
      display: none;
    }
  }
`

// Fixed height of gridTitleLines lines; very long words are broken so
// they never overflow the card.
const Title = styled.span`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${({ theme }) => theme.layout.gridTitleLines};
  height: calc(${({ theme }) => theme.layout.gridTitleLines} * ${({ theme }) => theme.lineHeights.body}em);
  overflow: hidden;
  overflow-wrap: anywhere;
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`
