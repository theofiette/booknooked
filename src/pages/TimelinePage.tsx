import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  pointerWithin,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import styled from 'styled-components'
import { serifTitle } from '../theme/mixins'
import { AddBookHeader } from '../components/AddBookHeader'
import { BookPreviewModal } from '../components/BookPreviewModal'
import { BAND_ID, bookOfBandId, ReadingBand, type ReadingBandHandle } from '../components/ReadingBand'
import { DraggedBook, DraggedTimelineRow, SortableTimelineRow } from '../components/TimelineBookRow'
import { placeInTimeline, planReading, updateBook } from '../db/books'
import { dayOf, dayToNumber, numberToDay } from '../domain/readingDates'
import { moveBook, moveId, timelineColumns, zoneOf, type TimelineColumns, type TimelineZone } from '../domain/timeline'
import type { Book } from '../domain/types'
import { useBooks } from '../hooks/useBooks'
import { useTagCategories, useTags } from '../hooks/useTags'

/** Columns shown while a drag runs or its save is pending, with the
 * books they were computed from: once the database sends new books,
 * they are dropped and the saved order shows. */
interface PendingColumns {
  books: readonly Book[]
  columns: TimelineColumns
}

// bandFirst
// In: the dnd-kit positions during a drag. Out: the target under the
// dragged book: the horizontal timeline when the pointer is over it, or
// else the closest list or book. With the keyboard there is no pointer:
// only the lists can be reached (dates are typed in the book preview).
// Effects: none.
const bandFirst: CollisionDetection = (args) => {
  const onBand = pointerWithin(args).filter((c) => c.id === BAND_ID)
  if (onBand.length > 0) {
    return onBand
  }
  return closestCorners({ ...args, droppableContainers: args.droppableContainers.filter((c) => c.id !== BAND_ID) })
}

/** Days under the pointer during a drag with the mouse or a finger. */
interface DragPointer {
  grabbedDay: string // where the drag began
  day: string // now
}

// TimelinePage
// Inputs: none.
// Output: the reading timeline page (#/chronologie), with its « + Ajouter
// un livre » button: the horizontal timeline of dated books, then « À
// lire », the books to read without a date, in order, then « Voulus », the
// wanted books in the order chosen by the user. A book is dragged by its
// grip: inside a list to change its order, onto the timeline to plan its
// start, from « Voulus » into « À lire » and back. A planned book is
// dragged along the timeline to change its dates, or down into a list to
// erase them. « Commencer » sets a book to « en_cours », starting today.
// A click on a title opens the book preview, where dates can be typed.
// Effects: database (live reads; saves each drop and « Commencer »).
export function TimelinePage() {
  const books = useBooks()
  const tags = useTags()
  const categories = useTagCategories()
  const [overBand, setOverBand] = useState(false)
  const [pending, setPending] = useState<PendingColumns | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [openBookId, setOpenBookId] = useState<string | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [today] = useState(() => dayOf(new Date()))
  const band = useRef<ReadingBandHandle>(null)
  const [pointer, setPointer] = useState<DragPointer | null>(null)
  const sensors = useSensors(
    // A small move is needed before a drag starts, so a click stays a click.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  // Follows the pointer during a drag: the day under it depends on the
  // scroll of the timeline, which dnd-kit's own distances do not give.
  const dragging = activeId !== null
  useEffect(() => {
    if (!dragging) {
      return
    }
    const follow = (e: PointerEvent) => {
      const day = band.current?.dayAt(e.clientX)
      setPointer((p) => (p && day !== undefined && p.day !== day ? { ...p, day } : p))
    }
    window.addEventListener('pointermove', follow)
    return () => window.removeEventListener('pointermove', follow)
  }, [dragging])

  if (!books || !tags || !categories) {
    return (
      <Page>
        <AddBookHeader title="Chronologie" />
        <Muted role="status">Chargement…</Muted>
      </Page>
    )
  }

  const loadedBooks = books
  const saved = timelineColumns(loadedBooks)
  const columns = pending && pending.books === loadedBooks ? pending.columns : saved
  const byId = new Map(loadedBooks.map((b) => [b.id, b]))
  const movedOnBand = activeId ? bookOfBandId(activeId) : undefined
  const activeBook = activeId ? byId.get(movedOnBand ?? activeId) : undefined
  const dropDay = activeBook && overBand && pointer ? plannedStart(activeBook, movedOnBand !== undefined, pointer) : undefined
  const openBook = openBookId ? byId.get(openBookId) : undefined

  // titleOf
  // In: a dnd-kit id. Out: the title of that book, or the id itself.
  // Effects: none.
  function titleOf(id: UniqueIdentifier): string {
    return byId.get(bookOfBandId(String(id)) ?? String(id))?.title ?? String(id)
  }

  // zoneOfTarget
  // In: the id of what the pointer is over: a list or a book.
  // Out: the list it belongs to, or undefined. Effects: none.
  function zoneOfTarget(current: TimelineColumns, id: UniqueIdentifier): TimelineZone | undefined {
    return id === 'queue' || id === 'wanted' ? id : zoneOf(current, String(id))
  }

  // handleDragStart
  // In: the dnd-kit event. Out: nothing.
  // Effects: shows the dragged copy; freezes the columns during the drag.
  function handleDragStart({ active, activatorEvent }: DragStartEvent) {
    const day = activatorEvent instanceof PointerEvent ? band.current?.dayAt(activatorEvent.clientX) : undefined
    setPointer(day === undefined ? null : { grabbedDay: day, day })
    setOverBand(false)
    setSaveFailed(false)
    setActiveId(String(active.id))
    setPending({ books: loadedBooks, columns: saved })
  }

  // handleDragOver
  // In: the dnd-kit event. Out: nothing.
  // Effects: when the book passes into the other list, moves it there on
  // screen (nothing is saved before the drop).
  function handleDragOver({ active, over }: DragOverEvent) {
    setOverBand(over?.id === BAND_ID)
    if (!over) {
      return
    }
    const id = String(active.id)
    const from = zoneOf(columns, id)
    const to = zoneOfTarget(columns, over.id)
    if (!from || !to || from === to) {
      return
    }
    let index = columns[to].length
    const overIndex = columns[to].indexOf(String(over.id))
    if (overIndex >= 0) {
      const dragged = active.rect.current.translated
      const below = dragged !== null && dragged.top > over.rect.top + over.rect.height / 2
      index = overIndex + (below ? 1 : 0)
    }
    setPending({ books: loadedBooks, columns: moveBook(columns, id, to, index) })
  }

  // handleDragEnd
  // In: the dnd-kit event. Out: nothing.
  // Effects: database: saves the new place of the book (or its return to
  // « voulu »); keeps the new order on screen until the database answers.
  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null)
    setOverBand(false)
    const id = String(active.id)
    if (activeBook && over?.id === BAND_ID) {
      if (dropDay !== undefined && dropDay !== activeBook.startDate) {
        // Out of its list on screen until the database answers.
        const without = (ids: string[]) => ids.filter((x) => x !== activeBook.id)
        setPending({ books: loadedBooks, columns: { queue: without(columns.queue), wanted: without(columns.wanted) } })
        void saveDrop(() => planReading(activeBook.id, dropDay))
      }
      return
    }
    if (activeBook && movedOnBand !== undefined) {
      const target = over ? zoneOfTarget(columns, over.id) : undefined
      if (over && target) {
        const overIndex = columns[target].indexOf(String(over.id))
        const index = overIndex >= 0 ? overIndex : columns[target].length
        void saveDrop(() => placeInTimeline(activeBook.id, target, index))
      }
      return
    }
    const zone = zoneOf(columns, id)
    if (!over || !zone) {
      setPending(null)
      return
    }
    let final = columns
    if (zoneOfTarget(columns, over.id) === zone) {
      const overIndex = columns[zone].indexOf(String(over.id))
      const target = overIndex >= 0 ? overIndex : columns[zone].length - 1
      final = { ...columns, [zone]: moveId(columns[zone], id, target) }
    }
    setPending({ books: loadedBooks, columns: final })
    void persist(id, zone, final)
  }

  // persist
  // In: the book id, the list it was dropped in and the final columns.
  // Out: a promise resolved when saved. Effects: database, only if the
  // book actually changed list or place; shows an error if the save fails.
  async function persist(id: string, zone: TimelineZone, final: TimelineColumns) {
    const index = final[zone].indexOf(id)
    if (saved[zone].indexOf(id) === index) {
      setPending(null)
      return
    }
    await saveDrop(() => placeInTimeline(id, zone, index))
  }

  // saveDrop
  // In: the save to run. Out: a promise resolved when done. Effects:
  // database; if the save fails, goes back to the saved order and shows
  // an error.
  async function saveDrop(save: () => Promise<Book>) {
    try {
      await save()
    } catch (error) {
      console.error('Could not save the timeline', error)
      setPending(null)
      setSaveFailed(true)
    }
  }

  // start
  // In: a planned book. Out: nothing.
  // Effects: database: sets it to « en_cours », which takes it out of the
  // timeline and renumbers the others; shows an error if the save fails.
  async function start(book: Book) {
    setSaveFailed(false)
    try {
      await updateBook(book.id, { status: 'en_cours' })
    } catch (error) {
      console.error('Could not start the book', error)
      setSaveFailed(true)
    }
  }

  // Screen reader messages, in French (dnd-kit's own are in English).
  const announcements: Announcements = {
    onDragStart: ({ active }) => `${titleOf(active.id)} est attrapé.`,
    onDragOver: ({ active, over }) =>
      over ? `${titleOf(active.id)} est au-dessus de ${describeTarget(over.id)}.` : `${titleOf(active.id)} n’est plus au-dessus d’une liste.`,
    onDragEnd: ({ active, over }) =>
      over ? `${titleOf(active.id)} est déposé sur ${describeTarget(over.id)}.` : `${titleOf(active.id)} est lâché hors des listes.`,
    onDragCancel: ({ active }) => `Déplacement de ${titleOf(active.id)} annulé.`,
  }

  // describeTarget
  // In: the id of a list or a book. Out: its French name for the
  // announcements. Effects: none.
  function describeTarget(id: UniqueIdentifier): string {
    if (id === BAND_ID) {
      return 'la frise'
    }
    if (id === 'queue') {
      return 'la liste À lire'
    }
    if (id === 'wanted') {
      return 'la liste Voulus'
    }
    return titleOf(id)
  }

  const rowsOf = (ids: readonly string[]) =>
    ids.map((id) => byId.get(id)).filter((b): b is Book => b !== undefined)

  return (
    <Page>
      <AddBookHeader title="Chronologie" />
      {saveFailed && <ErrorText role="alert">La modification a échoué. Réessayer.</ErrorText>}
      <DndContext
        sensors={sensors}
        collisionDetection={bandFirst}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveId(null)
          setOverBand(false)
          setPending(null)
        }}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              'Pour déplacer un livre, appuyer sur Espace, puis utiliser les flèches. Appuyer de nouveau sur Espace pour le déposer, ou sur Échap pour annuler.',
          },
        }}
      >
        <ReadingBand ref={band} books={loadedBooks} today={today} dropDay={dropDay} onOpen={(b) => setOpenBookId(b.id)} />
        <Section>
          <SectionTitle>À lire</SectionTitle>
          <TimelineList zone="queue" ids={columns.queue} empty="Glisser ici un livre voulu pour prévoir de le lire.">
            {rowsOf(columns.queue).map((book, index) => (
              <SortableTimelineRow
                key={book.id}
                book={book}
                place={index + 1}
                onOpen={(b) => setOpenBookId(b.id)}
                onStart={(b) => void start(b)}
              />
            ))}
          </TimelineList>
        </Section>
        <Section>
          <SectionTitle>Voulus</SectionTitle>
          <TimelineList zone="wanted" ids={columns.wanted} empty="Aucun livre voulu pour l’instant.">
            {rowsOf(columns.wanted).map((book) => (
              <SortableTimelineRow key={book.id} book={book} onOpen={(b) => setOpenBookId(b.id)} />
            ))}
          </TimelineList>
        </Section>
        <DragOverlay>
          {activeBook && (overBand || movedOnBand !== undefined) && <DraggedBook book={activeBook} />}
          {activeBook && !overBand && movedOnBand === undefined && (
            <DraggedTimelineRow
              book={activeBook}
              place={columns.queue.includes(activeBook.id) ? columns.queue.indexOf(activeBook.id) + 1 : undefined}
            />
          )}
        </DragOverlay>
      </DndContext>

      {openBook && (
        <BookPreviewModal book={openBook} tags={tags} categories={categories} onClose={() => setOpenBookId(null)} />
      )}
    </Page>
  )
}

/**
 * Gives the start of a book dropped on the timeline.
 * In: the book, true if it was already on the timeline, and the days
 * under the pointer. Out: the day under the pointer for a book coming from
 * a list; for a book already there, its start moved by as many days as
 * the pointer. Effects: none.
 */
function plannedStart(book: Book, onBand: boolean, { grabbedDay, day }: DragPointer): string {
  if (!onBand || book.startDate === undefined) {
    return day
  }
  return numberToDay(dayToNumber(book.startDate) + dayToNumber(day) - dayToNumber(grabbedDay))
}

// TimelineList
// Inputs: zone, the list ('queue' or 'wanted'); ids, its book ids in
// display order; empty, the message shown when it has no book; children,
// its rows.
// Output: a list that accepts dropped books, even when empty, and is
// outlined while a book is dragged over it.
// Effects: none (registers the list as a drop target with dnd-kit).
function TimelineList({
  zone,
  ids,
  empty,
  children,
}: {
  zone: TimelineZone
  ids: readonly string[]
  empty: string
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id: zone })
  return (
    <SortableContext id={zone} items={[...ids]} strategy={verticalListSortingStrategy}>
      <List ref={setNodeRef} $over={isOver}>
        {children}
        {ids.length === 0 && <EmptyItem>{empty}</EmptyItem>}
      </List>
    </SortableContext>
  )
}

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.lg};

  /* The title's own margin is replaced by the gap above. */
  & h1 {
    margin-bottom: 0;
  }
`

const Section = styled.section`
  max-width: ${({ theme }) => theme.layout.contentMaxWidth};
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const SectionTitle = styled.h2`
  margin: 0;
  ${serifTitle}
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
`

const List = styled.ul<{ $over: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
  min-height: ${({ theme }) => theme.layout.dropZoneMinHeight};
  margin: 0;
  padding: ${({ theme }) => theme.spacing.xs};
  border: ${({ theme }) => theme.layout.dropZoneBorderWidth} dashed ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme, $over }) => ($over ? theme.surface.dropZone : 'none')};
  list-style: none;
`

const EmptyItem = styled.li`
  margin: auto;
  padding: ${({ theme }) => theme.spacing.md};
  color: ${({ theme }) => theme.text.muted};
  text-align: center;
`

const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.error};
`
