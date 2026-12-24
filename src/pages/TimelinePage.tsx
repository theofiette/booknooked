import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DroppableContainer,
  MeasuringStrategy,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import styled from 'styled-components'
import { bookPath } from '../app/routes'
import { serifTitle } from '../theme/mixins'
import { PageTitle } from '../components/PageTitle'
import { BAND_ID, bookOfBandId, everyFrame, ReadingBand, type BandDrop, type ReadingBandHandle } from '../components/ReadingBand'
import { DraggedBook, DraggedTimelineRow, SortableTimelineRow } from '../components/TimelineBookRow'
import { placeInTimeline, placeOnBand, updateBook } from '../db/books'
import { bandSpan } from '../domain/readingBand'
import { dayOf, dayToNumber, moveDates, numberToDay } from '../domain/readingDates'
import { dropPreview, moveBook, timelineColumns, zoneOf, type TimelineColumns, type TimelineZone } from '../domain/timeline'
import type { Book, BookStatus } from '../domain/types'
import { useBooks } from '../hooks/useBooks'

/** Columns shown while a drag runs or its save is pending, with the
 * books they were computed from: once the database sends new books,
 * they are dropped and the saved order shows. */
interface PendingColumns {
  books: readonly Book[]
  columns: TimelineColumns
}

// bandFirst
// In: the dnd-kit positions during a drag. Out: the target under the
// pointer: the horizontal timeline, or else the closest row of the closest
// list (the list itself when it is empty). With the keyboard there is no
// pointer: only the lists can be reached (dates are typed in the book
// page). A book already started stays on the timeline: no list accepts it.
// Effects: none.
const bandFirst: CollisionDetection = (args) => {
  const { pointerCoordinates: pointer, droppableContainers, droppableRects } = args
  const lists = droppableContainers.filter((c) => c.id !== BAND_ID)
  if (!pointer) {
    return closestCorners({ ...args, droppableContainers: lists })
  }
  const band = droppableRects.get(BAND_ID)
  if (band && gap(pointer.x, band.left, band.right) === 0 && gap(pointer.y, band.top, band.bottom) === 0) {
    return [{ id: BAND_ID }]
  }
  if (args.active.data.current?.bandOnly === true) {
    return []
  }
  const closest = (targets: DroppableContainer[], distance: (rect: { left: number; right: number; top: number; height: number }) => number) =>
    targets
      .flatMap((c) => {
        const rect = droppableRects.get(c.id)
        return rect ? [{ id: c.id, distance: distance(rect) }] : []
      })
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 1)
  const zones = lists.filter((c) => c.id === 'queue' || c.id === 'wanted')
  const [zone] = closest(zones, (rect) => gap(pointer.x, rect.left, rect.right))
  const rows = lists.filter((c) => listOfRow(c) === zone?.id)
  const row = closest(rows, (rect) => Math.abs(pointer.y - rect.top - rect.height / 2))
  return row.length > 0 || !zone ? row : [zone]
}

/** Distance from a position to a segment, 0 inside. In: the position and
 * the two ends. Out: the distance. Effects: none. */
function gap(x: number, start: number, end: number): number {
  return Math.max(start - x, x - end, 0)
}

/** Finds the list of a row. In: a dnd-kit target. Out: the id of its list,
 * undefined for a target that is not a row. Effects: none. */
function listOfRow(target: DroppableContainer): unknown {
  const sortable: unknown = target.data.current?.sortable
  return typeof sortable === 'object' && sortable !== null && 'containerId' in sortable ? sortable.containerId : undefined
}

/** Days and row under the pointer during a drag with the mouse or a finger. */
interface DragPointer {
  grabbedDay: string // where the drag began
  day: string // now
  row: number // now, 0 = top
}

// TimelinePage
// Inputs: none.
// Output: the reading timeline page (#/chronologie), with its « + Ajouter
// un livre » button: the horizontal timeline of dated books, and under it,
// side by side, « TBR », the books to read without a date, in order, and
// « À acheter », the wanted books in the order chosen by the user. A book is dragged by its
// grip: inside a list to change its order, onto the timeline to plan its
// start and choose its row, from « À acheter » into « TBR » and back. A planned book is
// dragged along the timeline to change its dates, by the end of its bar to
// choose its last day, or down into a list to erase them. « Commencer »
// sets a book to « en_cours », starting today; « Terminer », to « lu ».
// A click on a title opens the book page, where dates can be typed.
// Effects: database (live reads; saves each drop and « Commencer »);
// navigation to the book page.
export function TimelinePage() {
  const books = useBooks()
  const navigate = useNavigate()
  const [overId, setOverId] = useState<string | null>(null)
  const [pending, setPending] = useState<PendingColumns | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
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
  const overBand = overId === BAND_ID
  const overBandRef = useRef(false)
  useEffect(() => {
    overBandRef.current = overBand
  }, [overBand])
  useEffect(() => {
    if (!dragging) {
      return
    }
    let x: number | null = null
    let y = 0
    let awayFromEdges = false // see below
    const aim = () => {
      const day = x === null ? undefined : band.current?.dayAt(x)
      const row = band.current?.rowAt(y)
      if (day !== undefined && row !== undefined) {
        setPointer((p) => (p && (p.day !== day || p.row !== row) ? { ...p, day, row } : p))
      }
    }
    const follow = (e: PointerEvent) => {
      x = e.clientX
      y = e.clientY
      aim()
    }
    // Held near an edge, the timeline scrolls. The grips of « TBR » are
    // right under its left edge: a book that comes straight up from there
    // must not send it to the past, so it scrolls only once the pointer has
    // been away from the edges.
    const stop = everyFrame((seconds) => {
      if (x === null || !overBandRef.current) {
        awayFromEdges = false
        return
      }
      if (!band.current?.scrollNear(x, awayFromEdges ? seconds : 0)) {
        awayFromEdges = true
      }
      aim() // the page itself may also have scrolled under the pointer
    })
    window.addEventListener('pointermove', follow)
    return () => {
      stop()
      window.removeEventListener('pointermove', follow)
    }
  }, [dragging])

  if (!books) {
    return (
      <Page>
        <PageTitle>Chronologie</PageTitle>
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
  const drop = activeBook && overBand && pointer ? landing(activeBook, movedOnBand !== undefined, pointer, today) : undefined

  // Place numbers follow the drag: they show the order after a drop.
  const places = (activeId && overId ? dropPreview(columns, activeId, overId) : columns).queue

  // openBook
  // In: a book. Out: nothing. Effects: navigation to its page; the
  // horizontal timeline will show the same days on the way back.
  function openBook(book: Book) {
    band.current?.keepPlace()
    void navigate(bookPath(book.id))
  }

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
    setPointer(day === undefined ? null : { grabbedDay: day, day, row: 0 })
    setOverId(null)
    setSaveFailed(false)
    setActiveId(String(active.id))
    setPending({ books: loadedBooks, columns: saved })
  }

  // handleDragOver
  // In: the dnd-kit event. Out: nothing.
  // Effects: when the book passes into the other list, moves it there on
  // screen (nothing is saved before the drop).
  function handleDragOver({ active, over }: DragOverEvent) {
    setOverId(over ? String(over.id) : null)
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
    setActiveId(null) // overId stays: a drop on the timeline is not animated
    const id = String(active.id)
    if (activeBook && over?.id === BAND_ID) {
      const day = drop?.movesDates ? numberToDay(drop.span.start) : undefined
      if (drop && (drop.row !== activeBook.bandRow || (day !== undefined && day !== activeBook.startDate))) {
        // Out of its list on screen until the database answers.
        const without = (ids: string[]) => ids.filter((x) => x !== activeBook.id)
        setPending({ books: loadedBooks, columns: { queue: without(columns.queue), wanted: without(columns.wanted) } })
        const inTheWay = band.current?.inTheWay(drop.span, drop.row) ?? []
        void saveDrop(() => placeOnBand(activeBook.id, drop.row, inTheWay, day))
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
    const final = dropPreview(columns, id, String(over.id))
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
  // In: the save to run. Out: a promise: true if it was saved. Effects:
  // database; if the save fails, goes back to the saved order and shows
  // an error.
  async function saveDrop(save: () => Promise<Book>): Promise<boolean> {
    try {
      await save()
      return true
    } catch (error) {
      console.error('Could not save the timeline', error)
      setPending(null)
      setSaveFailed(true)
      return false
    }
  }

  // planEnd
  // In: a planned book and its new last day. Out: a promise: true if it
  // was saved. Effects: database; shows an error if the save fails.
  function planEnd(book: Book, endDate: string): Promise<boolean> {
    setSaveFailed(false)
    return saveDrop(() => updateBook(book.id, { endDate }))
  }

  // changeStatus
  // In: a book and its new status (« Commencer », « Terminer »). Out:
  // nothing. Effects: database: saves the status, with today as the first
  // or last day; shows an error if the save fails.
  async function changeStatus(book: Book, status: BookStatus) {
    setSaveFailed(false)
    try {
      await updateBook(book.id, { status })
    } catch (error) {
      console.error('Could not change the status of the book', error)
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
      return 'la liste TBR'
    }
    if (id === 'wanted') {
      return 'la liste À acheter'
    }
    return titleOf(id)
  }

  const rowsOf = (ids: readonly string[]) =>
    ids.map((id) => byId.get(id)).filter((b): b is Book => b !== undefined)

  return (
    <Page>
      <PageTitle>Chronologie</PageTitle>
      {saveFailed && <ErrorText role="alert">La modification a échoué. Réessayer.</ErrorText>}
      <DndContext
        sensors={sensors}
        collisionDetection={bandFirst}
        // Rows change list during a drag: their places are always measured again.
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveId(null)
          setOverId(null)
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
        <ReadingBand
          ref={band}
          books={loadedBooks}
          today={today}
          drop={drop}
          onOpen={(b) => openBook(b)}
          onPlanEnd={planEnd}
          onStatus={(b, status) => void changeStatus(b, status)}
        />
        <Lists>
          <Section>
            <SectionTitle>TBR</SectionTitle>
            <TimelineList zone="queue" ids={columns.queue} empty="Aucun livre TBR pour l’instant.">
              {rowsOf(columns.queue).map((book) => (
                <SortableTimelineRow
                  key={book.id}
                  book={book}
                  place={places.indexOf(book.id) + 1}
                  onOpen={(b) => openBook(b)}
                  onStart={(b) => void changeStatus(b, 'en_cours')}
                />
              ))}
            </TimelineList>
          </Section>
          <Section>
            <SectionTitle>À acheter</SectionTitle>
            <TimelineList zone="wanted" ids={columns.wanted} empty="Aucun livre à acheter pour l’instant.">
              {rowsOf(columns.wanted).map((book) => (
                <SortableTimelineRow key={book.id} book={book} onOpen={(b) => openBook(b)} />
              ))}
            </TimelineList>
          </Section>
        </Lists>
        {/* Dropped on the timeline, the book is already in place: no flight back. */}
        <DragOverlay dropAnimation={overBand ? null : undefined}>
          {activeBook && (overBand || movedOnBand !== undefined) && (
            <DraggedBook book={activeBook} day={drop?.movesDates ? numberToDay(drop.span.start) : undefined} />
          )}
          {activeBook && !overBand && movedOnBand === undefined && (
            <DraggedTimelineRow
              book={activeBook}
              place={places.includes(activeBook.id) ? places.indexOf(activeBook.id) + 1 : undefined}
            />
          )}
        </DragOverlay>
      </DndContext>
    </Page>
  )
}

/**
 * Tells where a book dragged over the timeline would land.
 * In: the book, true if it was already on the timeline, what is under the
 * pointer, and today. Out: its days and its row. A book coming from a list
 * starts on the day under the pointer; a planned book already there moves
 * by as many days as the pointer; a book already started keeps its days.
 * Undefined if the book cannot be on the timeline. Effects: none.
 */
function landing(book: Book, onBand: boolean, { grabbedDay, day, row }: DragPointer, today: string): BandDrop | undefined {
  const movesDates = book.status === 'voulu' || book.status === 'a_lire'
  let moved = book
  if (movesDates) {
    const start =
      onBand && book.startDate !== undefined
        ? numberToDay(dayToNumber(book.startDate) + dayToNumber(day) - dayToNumber(grabbedDay))
        : day
    moved = { ...book, status: 'a_lire', ...moveDates(book, start) }
  }
  const span = bandSpan(moved, today)
  return span && { span, row, movesDates }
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

// Both lists touch the horizontal timeline, so that a drag stays short.
const Lists = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: ${({ theme }) => theme.spacing.lg};
`

const Section = styled.section`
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
