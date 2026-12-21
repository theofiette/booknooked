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
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useState, type ReactNode } from 'react'
import styled from 'styled-components'
import { BookPreviewModal } from '../components/BookPreviewModal'
import { PageTitle } from '../components/PageTitle'
import { DraggedTimelineRow, SortableTimelineRow } from '../components/TimelineBookRow'
import { placeInQueue, updateBook } from '../db/books'
import { moveBook, moveId, newestFirst, timelineColumns, zoneOf, type TimelineColumns, type TimelineZone } from '../domain/timeline'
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

// TimelinePage
// Inputs: none.
// Output: the reading timeline page (#/chronologie): « À lire », the
// books to read in planned order, then « Voulus », the wanted books
// (most recent first). A book is dragged by its grip: inside « À lire »
// to change the order, from « Voulus » into « À lire » to plan it (it
// becomes « a_lire » at that place), and back to « Voulus » to unplan it.
// « Commencer » sets a planned book to « en_cours », which removes it.
// A click on a title opens the book preview.
// Effects: database (live reads; saves each drop and « Commencer »).
export function TimelinePage() {
  const books = useBooks()
  const tags = useTags()
  const categories = useTagCategories()
  const [pending, setPending] = useState<PendingColumns | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [openBookId, setOpenBookId] = useState<string | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const sensors = useSensors(
    // A small move is needed before a drag starts, so a click stays a click.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  if (!books || !tags || !categories) {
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
  const activeBook = activeId ? byId.get(activeId) : undefined
  const openBook = openBookId ? byId.get(openBookId) : undefined

  // titleOf
  // In: a dnd-kit id. Out: the title of that book, or the id itself.
  // Effects: none.
  function titleOf(id: UniqueIdentifier): string {
    return byId.get(String(id))?.title ?? String(id)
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
  function handleDragStart({ active }: DragStartEvent) {
    setSaveFailed(false)
    setActiveId(String(active.id))
    setPending({ books: loadedBooks, columns: saved })
  }

  // handleDragOver
  // In: the dnd-kit event. Out: nothing.
  // Effects: when the book passes into the other list, moves it there on
  // screen (nothing is saved before the drop).
  function handleDragOver({ active, over }: DragOverEvent) {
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
    setPending({ books: loadedBooks, columns: moveBook(columns, id, to, index, newestFirst(loadedBooks)) })
  }

  // handleDragEnd
  // In: the dnd-kit event. Out: nothing.
  // Effects: database: saves the new place of the book (or its return to
  // « voulu »); keeps the new order on screen until the database answers.
  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null)
    const id = String(active.id)
    const zone = zoneOf(columns, id)
    if (!over || !zone) {
      setPending(null)
      return
    }
    let final = columns
    if (zone === 'queue' && zoneOfTarget(columns, over.id) === 'queue') {
      const overIndex = columns.queue.indexOf(String(over.id))
      const target = overIndex >= 0 ? overIndex : columns.queue.length - 1
      final = { ...columns, queue: moveId(columns.queue, id, target) }
    }
    setPending({ books: loadedBooks, columns: final })
    void persist(id, zone, final)
  }

  // persist
  // In: the book id, the list it was dropped in and the final columns.
  // Out: a promise resolved when saved. Effects: database, only if the
  // book actually changed list or place; shows an error if the save fails.
  async function persist(id: string, zone: TimelineZone, final: TimelineColumns) {
    try {
      if (zone === 'queue') {
        const index = final.queue.indexOf(id)
        if (saved.queue.indexOf(id) !== index) {
          await placeInQueue(id, index)
        } else {
          setPending(null)
        }
      } else if (saved.queue.includes(id)) {
        await updateBook(id, { status: 'voulu' })
      } else {
        setPending(null)
      }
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
      <PageTitle>Chronologie</PageTitle>
      {saveFailed && <ErrorText role="alert">La modification a échoué. Réessaie.</ErrorText>}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveId(null)
          setPending(null)
        }}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              'Pour déplacer un livre, appuie sur Espace, puis utilise les flèches. Appuie de nouveau sur Espace pour le déposer, ou sur Échap pour annuler.',
          },
        }}
      >
        <Section>
          <SectionTitle>À lire</SectionTitle>
          <TimelineList zone="queue" ids={columns.queue} empty="Glisse ici un livre voulu pour prévoir de le lire.">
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
          {activeBook && (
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
  max-width: ${({ theme }) => theme.layout.contentMaxWidth};

  /* The title's own margin is replaced by the gap above. */
  & h1 {
    margin-bottom: 0;
  }
`

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const SectionTitle = styled.h2`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const List = styled.ul<{ $over: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
  min-height: ${({ theme }) => theme.layout.dropZoneMinHeight};
  margin: 0;
  padding: ${({ theme }) => theme.spacing.xs};
  border: ${({ theme }) => theme.layout.dropZoneBorderWidth} dashed ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme, $over }) => ($over ? theme.colors.dropZone : 'none')};
  list-style: none;
`

const EmptyItem = styled.li`
  margin: auto;
  padding: ${({ theme }) => theme.spacing.md};
  color: ${({ theme }) => theme.colors.textMuted};
  text-align: center;
`

const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.textMuted};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.error};
`
