import { useRef, useState } from 'react'
import styled, { useTheme } from 'styled-components'
import { isSheetEmpty } from '../domain/readingSheet'
import type { Book, Tag, TagCategory } from '../domain/types'
import { effectiveRating } from '../domain/status'
import { BookCover, CoverFrame } from './BookCover'
import { RatingStars } from './RatingStars'
import { PeekFrame, SheetPeek } from './SheetPeek'

// BookGrid
// Inputs: books, in display order; showRating, true to show the stars of
// the rated books; tags and categories, for the tags glued on the sheets;
// onSelect, called with the book the user clicks.
// Output: a grid of cards that fills the page width.
// Effects: none besides calling onSelect.
export function BookGrid({
  books,
  showRating,
  tags,
  categories,
  onSelect,
}: {
  books: readonly Book[]
  showRating: boolean
  tags: readonly Tag[]
  categories: readonly TagCategory[]
  onSelect: (book: Book) => void
}) {
  return (
    <Grid>
      {books.map((book) => (
        <BookCard
          key={book.id}
          book={book}
          showRating={showRating}
          tags={tags}
          categories={categories}
          onSelect={onSelect}
        />
      ))}
    </Grid>
  )
}

// BookCard
// Inputs: book; showRating, true to show its stars if it is rated; tags and
// categories, for the tags glued on its sheet; onSelect, called with the
// book when it is clicked.
// Output: the cover, the title, then the stars. Every title takes the same
// height: a longer one is cut with « … » and shows in full when the mouse
// rests on it. Under the mouse (or the keyboard focus), the cover is lifted
// and the reading sheet, in miniature, slides out of it, unless it is empty.
// Effects: database (reads the pictures of the sheet while it is out).
function BookCard({
  book,
  showRating,
  tags,
  categories,
  onSelect,
}: {
  book: Book
  showRating: boolean
  tags: readonly Tag[]
  categories: readonly TagCategory[]
  onSelect: (book: Book) => void
}) {
  const item = useRef<HTMLLIElement>(null)
  // The sheet while it is out: the width it has on the book's page, in
  // pixels, and its tilt, in degrees; null while it is put away: it is not
  // drawn.
  const [sheetOut, setSheetOut] = useState<{ width: number; tilt: number } | null>(null)
  const theme = useTheme()
  const rating = showRating ? effectiveRating(book) : undefined
  const hasSheet = !isSheetEmpty(book.sheet)

  // takeOut
  // In: nothing. Out: nothing. Effects: draws the sheet, as wide as on the
  // book's page (this grid, less the left column and the gap beside it) and
  // with a new random tilt. Does nothing if it is already out.
  function takeOut() {
    const page = item.current?.parentElement?.clientWidth
    if (hasSheet && page !== undefined && sheetOut === null) {
      setSheetOut({
        width: page - Number.parseFloat(theme.layout.sheetAsideWidth) - Number.parseFloat(theme.spacing.xl),
        tilt: (Math.random() * 2 - 1) * theme.layout.peekMaxTilt,
      })
    }
  }

  return (
    <Item ref={item} onPointerEnter={takeOut} onFocus={takeOut}>
      {hasSheet && (
        <PeekFrame
          inert
          style={{ rotate: `${sheetOut?.tilt ?? 0}deg` }}
          onTransitionEnd={(e) => {
            // Back behind the cover: no longer needed.
            if (e.target === e.currentTarget && getComputedStyle(e.currentTarget).visibility === 'hidden') {
              setSheetOut(null)
            }
          }}
        >
          {sheetOut && <SheetPeek book={book} tags={tags} categories={categories} pageWidth={sheetOut.width} />}
        </PeekFrame>
      )}
      <Card type="button" onClick={() => onSelect(book)}>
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
  isolation: isolate; /* keeps the sheet between the page and the cover */

  &:hover,
  &:focus-within {
    z-index: 1;
  }

  & > ${PeekFrame} {
    transition:
      transform ${({ theme }) => theme.motion.lift},
      visibility ${({ theme }) => theme.motion.lift};
  }

  &:hover > ${PeekFrame},
  &:has(:focus-visible) > ${PeekFrame} {
    visibility: visible;
    transform: ${({ theme }) => theme.transforms.peekOut};
  }

  @media (prefers-reduced-motion: reduce) {
    & > ${PeekFrame} {
      display: none;
    }
  }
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
