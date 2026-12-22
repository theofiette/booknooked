import styled from 'styled-components'
import type { Book } from '../domain/types'
import { BookCover, CoverFrame } from './BookCover'

// BookGrid
// Inputs: books, in display order; onSelect, called with the book the
// user clicks.
// Output: a grid of cards (cover + title) that fills the page width.
// Every title takes the same height: a longer one is cut with « … » and
// shows in full when the mouse rests on it. The cover under the mouse is
// lifted.
// Effects: none besides calling onSelect.
export function BookGrid({ books, onSelect }: { books: readonly Book[]; onSelect: (book: Book) => void }) {
  return (
    <Grid>
      {books.map((book) => (
        <li key={book.id}>
          <Card type="button" onClick={() => onSelect(book)}>
            <BookCover url={book.coverUrl} title={book.title} size="fill" />
            <Title title={book.title}>{book.title}</Title>
          </Card>
        </li>
      ))}
    </Grid>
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

const Card = styled.button`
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

  @media (prefers-reduced-motion: reduce) {
    &:hover ${CoverFrame} {
      transform: none;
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
