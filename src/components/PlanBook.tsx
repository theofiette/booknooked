import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import styled from 'styled-components'
import type { Book } from '../domain/types'
import { BookCover, CoverFrame } from './BookCover'
import type { WindowPoint } from './FloatingPanel'

// PlanBook
// Inputs: book, the book shown; selected, true to outline it; onSelect,
// called on a click or on Entrée, with where its panel goes.
// Output: a list item: the cover alone, which is dragged with the mouse or the
// keyboard (Espace to pick up, arrows to move, Espace to drop, Échap to
// cancel). While dragged, it stays as a faded placeholder.
// Effects: none besides calling onSelect (the page saves the drop).
export function PlanBook({
  book,
  selected,
  onSelect,
}: {
  book: Book
  selected: boolean
  onSelect: (book: Book, at: WindowPoint) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: book.id })
  return (
    <Item
      ref={setNodeRef}
      $placeholder={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <CoverButton
        type="button"
        title={book.title}
        {...attributes}
        {...listeners}
        aria-label={`${book.title}, ${book.authors.join(', ') || 'Auteur inconnu'}`}
        aria-haspopup="dialog"
        aria-expanded={selected}
        $selected={selected}
        onClick={(e) => {
          const { right, top } = e.currentTarget.getBoundingClientRect()
          onSelect(book, { x: right, y: top })
        }}
      >
        <BookCover url={book.coverUrl} title={book.title} size="plan" />
      </CoverButton>
    </Item>
  )
}

// DraggedPlanBook
// Inputs: book, the book being dragged.
// Output: its cover, following the pointer (shown in dnd-kit's DragOverlay).
// Effects: none.
export function DraggedPlanBook({ book }: { book: Book }) {
  return (
    <Floating>
      <BookCover url={book.coverUrl} title={book.title} size="plan" />
    </Floating>
  )
}

const Item = styled.li<{ $placeholder: boolean }>`
  height: fit-content;
  opacity: ${({ theme, $placeholder }) => ($placeholder ? theme.opacity.dragSource : 1)};
`

// touch-action: none lets a finger drag the cover instead of scrolling.
const CoverButton = styled.button<{ $selected: boolean }>`
  display: block;
  padding: 0;
  border: none;
  border-radius: ${({ theme }) => theme.radii.cover};
  outline: ${({ theme, $selected }) => ($selected ? `${theme.layout.selectedOutline} solid ${theme.line.strong}` : 'none')};
  outline-offset: ${({ theme }) => theme.layout.focusOffset};
  background: none;
  font: inherit;
  text-align: left;
  cursor: grab;
  touch-action: none;

  &:focus-visible {
    outline: ${({ theme }) => theme.layout.focusWidth} solid ${({ theme }) => theme.line.strong};
  }
`

const Floating = styled.div`
  width: fit-content;
  cursor: grabbing;

  ${CoverFrame} {
    box-shadow: ${({ theme }) => theme.shadows.coverLifted};
  }
`
