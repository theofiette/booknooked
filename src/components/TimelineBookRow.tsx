import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { HTMLAttributes } from 'react'
import styled from 'styled-components'
import type { Book } from '../domain/types'
import { BookCover } from './BookCover'
import { TextButton } from './Button'
import { DayTag } from './DayTag'
import { Icon } from './Icon'

/** What a timeline row shows besides the book itself. */
interface RowOptions {
  place?: number // 1-based place in the timeline; absent for a wanted book
  onOpen: (book: Book) => void // click on the title: open the book page
  onStart?: (book: Book) => void // « Commencer »; absent for a wanted book
}

// SortableTimelineRow
// Inputs: book, the book shown; place, its 1-based place in the timeline
// (absent for a wanted book); onOpen, called when the user clicks the
// title; onStart, called by « Commencer » (absent for a wanted book).
// Output: a list item that can be dragged by its grip (three lines), with the
// mouse or the keyboard (Espace to pick up, arrows to move, Espace to
// drop, Échap to cancel). While dragged, it stays as a faded placeholder.
// Effects: none besides calling the callbacks (the page saves the drop).
export function SortableTimelineRow({ book, ...options }: RowOptions & { book: Book }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: book.id,
  })
  return (
    <Item
      ref={setNodeRef}
      $placeholder={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <TimelineRowContent
        book={book}
        {...options}
        handleRef={setActivatorNodeRef}
        handleProps={{ ...attributes, ...listeners }}
      />
    </Item>
  )
}

// DraggedTimelineRow
// Inputs: book, the book being dragged; place, its place in the timeline
// if it has one.
// Output: a copy of the row that follows the pointer during a drag (shown
// in dnd-kit's DragOverlay, above the page).
// Effects: none.
export function DraggedTimelineRow({ book, place }: { book: Book; place?: number }) {
  return (
    <Floating>
      <TimelineRowContent book={book} place={place} onOpen={() => undefined} />
    </Floating>
  )
}

// DraggedBook
// Inputs: book, the book being dragged on the horizontal timeline; day, the
// day it would start if dropped now, if any.
// Output: its cover alone, following the pointer, so that the days under
// it stay visible, with the day aimed at just above.
// Effects: none.
export function DraggedBook({ book, day }: { book: Book; day: string | undefined }) {
  return (
    <FloatingCover>
      {day !== undefined && <DayTag day={day} />}
      <BookCover url={book.coverUrl} title={book.title} size="thumb" />
    </FloatingCover>
  )
}

// TimelineRowContent
// Inputs: the row options; handleRef and handleProps, given by dnd-kit to
// turn the grip into the drag handle (absent on the dragged copy).
// Output: the grip, the place number, the cover, the title (a button that
// opens the book page), the authors and, under them in « TBR »,
// « Commencer ».
// Effects: none besides calling the callbacks.
function TimelineRowContent({
  book,
  place,
  onOpen,
  onStart,
  handleRef,
  handleProps,
}: RowOptions & {
  book: Book
  handleRef?: (element: HTMLElement | null) => void
  handleProps?: HTMLAttributes<HTMLElement>
}) {
  return (
    <Row>
      <Handle ref={handleRef} type="button" aria-label={`Déplacer ${book.title}`} {...handleProps}>
        <Icon name="dragHandle" />
      </Handle>
      {place !== undefined && <Place aria-hidden="true">{place}</Place>}
      <BookCover url={book.coverUrl} title={book.title} size="thumb" />
      <Text>
        <TitleButton type="button" title={book.title} onClick={() => onOpen(book)}>
          {book.title}
        </TitleButton>
        <Muted>{book.authors.join(', ') || 'Auteur inconnu'}</Muted>
        {onStart && (
          <StartButton type="button" aria-label={`Commencer ${book.title}`} onClick={() => onStart(book)}>
            Commencer
          </StartButton>
        )}
      </Text>
    </Row>
  )
}

const Item = styled.li<{ $placeholder: boolean }>`
  position: relative;
  border-radius: ${({ theme }) => theme.radii.control};
  opacity: ${({ theme, $placeholder }) => ($placeholder ? theme.opacity.dragSource : 1)};
`

const Floating = styled.div`
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.surface.windowSolid};
  box-shadow: ${({ theme }) => theme.shadows.coverLifted};
  cursor: grabbing;
`

const FloatingCover = styled.div`
  position: relative;
  width: fit-content;
  cursor: grabbing;
`

const Row = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
  padding: ${({ theme }) => theme.spacing.sm};
`

// touch-action: none lets a finger drag the grip instead of scrolling.
const Handle = styled.button`
  align-self: stretch;
  padding: 0 ${({ theme }) => theme.spacing.xs};
  border: none;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: none;
  color: ${({ theme }) => theme.text.muted};
  font: inherit;
  font-size: ${({ theme }) => theme.fontSizes.icon};
  cursor: grab;
  touch-action: none;

  &:hover,
  &:focus-visible {
    color: ${({ theme }) => theme.text.main};
    background: ${({ theme }) => theme.surface.hover};
  }
`

const Place = styled.span`
  min-width: ${({ theme }) => theme.layout.queueNumberWidth};
  color: ${({ theme }) => theme.text.muted};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  text-align: right;
`

const Text = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
`

const TitleButton = styled.button`
  padding: 0;
  overflow: hidden;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    text-decoration: underline;
  }
`

const Muted = styled.span`
  overflow: hidden;
  color: ${({ theme }) => theme.text.muted};
  text-overflow: ellipsis;
  white-space: nowrap;
`

const StartButton = styled(TextButton)`
  align-self: flex-start;
  margin-top: ${({ theme }) => theme.spacing.xs};
  font-size: ${({ theme }) => theme.fontSizes.small};
`
