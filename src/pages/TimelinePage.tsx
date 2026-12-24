import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import styled from 'styled-components'
import { bookPath } from '../app/routes'
import { BookCover } from '../components/BookCover'
import { PageTitle } from '../components/PageTitle'
import { BAND_ID, ReadingBand, type ReadingBandHandle } from '../components/ReadingBand'
import { ReadingPlan } from '../components/ReadingPlan'
import { placeOnBand, updateBook } from '../db/books'
import { bandSpan } from '../domain/readingBand'
import { dayOf } from '../domain/readingDates'
import type { Book, BookStatus } from '../domain/types'
import { useBooks } from '../hooks/useBooks'

// bandOnly
// In: the dnd-kit positions during a drag. Out: the timeline when the
// pointer is over it, else nothing. Effects: none.
const bandOnly: CollisionDetection = ({ pointerCoordinates: pointer, droppableRects }) => {
  const band = droppableRects.get(BAND_ID)
  const over =
    pointer && band && pointer.x >= band.left && pointer.x <= band.right && pointer.y >= band.top && pointer.y <= band.bottom
  return over ? [{ id: BAND_ID }] : []
}

// TimelinePage
// Inputs: none.
// Output: the reading timeline page (#/chronologie): the horizontal timeline
// of the books read, abandoned or being read. A book is dragged to another
// row; planned books show through on it; the end of the bar of a book being read is dragged to plan its last day. « Terminer » sets
// it to « lu ». A click on a book opens its page, where dates can be typed.
// Under it, the reading plan (see ReadingPlan).
// Effects: database (live reads; saves each drop and « Terminer »);
// navigation to the book page.
export function TimelinePage() {
  const books = useBooks()
  const navigate = useNavigate()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [overBand, setOverBand] = useState(false)
  const [row, setRow] = useState(0) // row under the pointer during a drag, 0 = top
  const [saveFailed, setSaveFailed] = useState(false)
  const [today] = useState(() => dayOf(new Date()))
  const band = useRef<ReadingBandHandle>(null)
  // A small move is needed before a drag starts, so a click stays a click.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  // Follows the pointer during a drag, to know the row under it.
  const dragging = activeId !== null
  useEffect(() => {
    if (!dragging) {
      return
    }
    const follow = (e: PointerEvent) => setRow(band.current?.rowAt(e.clientY) ?? 0)
    window.addEventListener('pointermove', follow)
    return () => window.removeEventListener('pointermove', follow)
  }, [dragging])

  if (!books) {
    return (
      <Page>
        <PageTitle>Chronologie</PageTitle>
        <Muted role="status">Chargement…</Muted>
      </Page>
    )
  }

  const active = books.find((b) => b.id === activeId)
  const span = active && bandSpan(active, today)
  const drop = span && overBand ? { span, row } : undefined

  // openBook
  // In: a book. Out: nothing. Effects: navigation to its page; the
  // horizontal timeline will show the same days on the way back.
  function openBook(book: Book) {
    band.current?.keepPlace()
    void navigate(bookPath(book.id))
  }

  // handleDragStart
  // In: the dnd-kit event. Out: nothing. Effects: shows the dragged cover.
  function handleDragStart({ active: { id }, activatorEvent }: DragStartEvent) {
    if (activatorEvent instanceof PointerEvent) {
      setRow(band.current?.rowAt(activatorEvent.clientY) ?? 0)
    }
    setSaveFailed(false)
    setActiveId(String(id))
  }

  // handleDragEnd
  // In: nothing. Out: nothing. Effects: database: saves the new row of the book.
  function handleDragEnd() {
    setActiveId(null) // overBand stays: a drop on the timeline is not animated
    if (active && drop && drop.row !== active.bandRow) {
      const inTheWay = band.current?.inTheWay(drop.span, drop.row) ?? []
      void save(() => placeOnBand(active.id, drop.row, inTheWay))
    }
  }

  // save
  // In: the save to run. Out: a promise: true if it was saved. Effects:
  // database; shows an error if the save fails.
  async function save(run: () => Promise<Book>): Promise<boolean> {
    setSaveFailed(false)
    try {
      await run()
      return true
    } catch (error) {
      console.error('Could not save the timeline', error)
      setSaveFailed(true)
      return false
    }
  }

  // titleOf
  // In: a dnd-kit id. Out: the title of that book. Effects: none.
  const titleOf = (id: UniqueIdentifier) => books.find((b) => b.id === id)?.title ?? String(id)

  // Screen reader messages, in French (dnd-kit's own are in English).
  const announcements: Announcements = {
    onDragStart: ({ active: { id } }) => `${titleOf(id)} est attrapé.`,
    onDragOver: ({ active: { id }, over }) =>
      over ? `${titleOf(id)} est au-dessus de la frise.` : `${titleOf(id)} n’est plus au-dessus de la frise.`,
    onDragEnd: ({ active: { id }, over }) =>
      over ? `${titleOf(id)} est déposé sur la frise.` : `${titleOf(id)} est lâché hors de la frise.`,
    onDragCancel: ({ active: { id } }) => `Déplacement de ${titleOf(id)} annulé.`,
  }

  return (
    <Page>
      {saveFailed && <ErrorText role="alert">La modification a échoué. Réessayer.</ErrorText>}
      <DndContext
        sensors={sensors}
        collisionDetection={bandOnly}
        onDragStart={handleDragStart}
        onDragOver={({ over }) => setOverBand(over !== null)}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
        accessibility={{ announcements }}
      >
        <ReadingBand
          ref={band}
          title={<PageTitle>Chronologie</PageTitle>}
          books={books}
          today={today}
          drop={drop}
          onOpen={openBook}
          onPlanEnd={(book, endDate) => save(() => updateBook(book.id, { endDate }))}
          onStatus={(book, status: BookStatus) => void save(() => updateBook(book.id, { status }))}
        />
        {/* Dropped on the timeline, the book is already in place: no flight back. */}
        <DragOverlay dropAnimation={overBand ? null : undefined}>
          {active && (
            <FloatingCover>
              <BookCover url={active.coverUrl} title={active.title} size="thumb" />
            </FloatingCover>
          )}
        </DragOverlay>
      </DndContext>
      <ReadingPlan books={books} />
    </Page>
  )
}

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};

  /* The title's own margin is replaced by the gaps around it. */
  & h1 {
    margin-bottom: 0;
  }
`

const FloatingCover = styled.div`
  width: fit-content;
  cursor: grabbing;
`

const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.error};
`
