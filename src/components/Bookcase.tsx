import styled, { useTheme } from 'styled-components'
import { spineText, spineWidth } from '../domain/home'
import type { Book } from '../domain/types'
import { stableIndex, stablePick } from '../domain/variety'

// Bookcase
// Inputs: books, the books of one year in reading order; label, its name
// for screen readers; onOpen, called when the user clicks a book.
// Output: the books standing on shelves, spines out, filling each shelf
// from left to right; more shelves appear when they are needed.
// Effects: none besides calling onOpen.
export function Bookcase({
  books,
  label,
  onOpen,
}: {
  books: readonly Book[]
  label: string
  onOpen: (book: Book) => void
}) {
  return (
    <Case>
      <Shelves aria-label={label}>
        {books.map((book) => (
          <Slot key={book.id}>
            <Spine book={book} onOpen={onOpen} />
          </Slot>
        ))}
      </Shelves>
    </Case>
  )
}

// Spine
// Inputs: book; onOpen, called on a click.
// Output: the book seen from its spine, with its title, and its author
// if there is room, read from bottom to top, as on French books. The thickness follows the number
// of pages. Google Books gives no picture of the spine: its color, height
// and lines are picked from the title, always the same for a given book.
// Effects: none besides calling onOpen.
function Spine({ book, onOpen }: { book: Book; onOpen: (book: Book) => void }) {
  const theme = useTheme()
  const { spineMinWidth, spineMaxWidth, spineHeights, spineTitleChars, spineTitleMax } = theme.layout
  const text = spineText(book.title, book.authors[0], spineTitleChars, spineTitleMax)
  const colors = stablePick(book.title, theme.spines)
  return (
    <SpineButton
      type="button"
      title={book.title}
      aria-label={[book.title, ...book.authors].join(', ')}
      onClick={() => onOpen(book)}
      $lined={stableIndex(`${book.title} lines`, 2) === 0}
      style={{
        width: spineWidth(book.pageCount, spineMinWidth, spineMaxWidth),
        height: stablePick(`${book.title} height`, spineHeights),
        background: `${theme.spineShade}, ${colors.background}`,
        color: colors.text,
      }}
    >
      <Name $small={text.small}>{text.title}</Name>
      {text.author && <Author>{text.author}</Author>}
    </SpineButton>
  )
}

const Case = styled.div`
  padding: ${({ theme }) => theme.layout.casePadding};
  border-radius: ${({ theme }) => theme.radii.notebook};
  background: ${({ theme }) => theme.paper.kraft};
  box-shadow: ${({ theme }) => theme.shadows.notebook};
`

// The boards are painted behind the books, one per shelf height, so an
// empty bookcase still shows its shelves.
const Shelves = styled.ul`
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  min-height: ${({ theme }) => theme.layout.shelfHeight * theme.layout.minShelves}px;
  margin: 0;
  padding: 0 ${({ theme }) => theme.spacing.md};
  background: ${({ theme }) => theme.shelfBoards};
  list-style: none;
`

const Slot = styled.li`
  display: flex;
  align-items: flex-end;
  height: ${({ theme }) => theme.layout.shelfHeight}px;
  padding-bottom: ${({ theme }) => theme.layout.shelfBoardHeight}px;
`

const SpineButton = styled.button<{ $lined: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.sm};
  overflow: hidden;
  padding: ${({ theme }) => theme.layout.spinePadding};
  border: none;
  border-radius: ${({ theme }) => theme.radii.spine};
  box-shadow: ${({ theme }) => theme.shadows.spine};
  font-family: ${({ theme }) => theme.fonts.title};
  font-size: ${({ theme }) => theme.fontSizes.body};
  line-height: ${({ theme }) => theme.lineHeights.title};
  text-align: left;
  writing-mode: vertical-rl;
  text-orientation: sideways;
  transform: rotate(180deg);
  transition: transform ${({ theme }) => theme.motion.lift};
  cursor: pointer;

  &:hover,
  &:focus-visible {
    transform: rotate(180deg) ${({ theme }) => theme.transforms.spineLifted};
  }

  /* Double lines at the head and the foot of some spines. */
  &::before,
  &::after {
    content: ${({ $lined }) => ($lined ? "''" : 'none')};
    position: absolute;
    right: 0;
    left: 0;
    height: ${({ theme }) => theme.layout.spineLinesHeight};
    border-top: 1px solid currentColor;
    border-bottom: 1px solid currentColor;
  }

  &::before {
    top: ${({ theme }) => theme.layout.spineLinesInset};
  }

  &::after {
    bottom: ${({ theme }) => theme.layout.spineLinesInset};
  }
`

const Name = styled.span<{ $small: boolean }>`
  font-size: ${({ theme, $small }) => ($small ? theme.fontSizes.small : 'inherit')};
  text-wrap: balance;
  white-space: ${({ $small }) => ($small ? 'normal' : 'nowrap')};
`

const Author = styled.span`
  font-family: ${({ theme }) => theme.fonts.body};
  font-size: ${({ theme }) => theme.fontSizes.label};
  white-space: nowrap;
`
