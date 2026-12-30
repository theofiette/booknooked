import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type ClientRect,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DroppableContainer,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { rectSortingStrategy, SortableContext } from '@dnd-kit/sortable'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import styled, { useTheme } from 'styled-components'
import { TextButton } from './Button'
import { FloatingPanel, type WindowPoint } from './FloatingPanel'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { DraggedPlanBook, PlanBook } from './PlanBook'
import { placeInPlan, updateBook } from '../db/books'
import { dayOf } from '../domain/readingDates'
import {
  arrowTarget,
  dropPreview,
  monthName,
  moveBook,
  planColumns,
  slotOf,
  UNDATED,
  type PlanColumns,
  type PlanSlot,
} from '../domain/readingPlan'
import type { Book } from '../domain/types'
import { serifTitle } from '../theme/mixins'

/** Columns shown while a drag runs or its save is pending, with the
 * books they were computed from: once the database sends new books,
 * they are dropped and the saved order shows. */
interface PendingColumns {
  books: readonly Book[]
  columns: PlanColumns
}

/** The selected book, and where its panel goes. */
interface Selection {
  id: string
  at: WindowPoint
}

/** Keys of a drag: Entrée is left out, since it selects the book. */
const DRAG_KEYS = { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] }

// ReadingPlan
// Inputs: books, the whole library.
// Output: « TBR », under the timeline, only about the books to read: a
// band of months, from the current one, scrolled with the mouse or the
// arrows, and beside it, on a slightly darker ground, the books without a month, always visible. A
// cover is dragged, with the mouse or the keyboard, to a month, back to
// the books without one, or inside a list to change its order. A click on a cover selects
// it: a small panel gives its title, its authors and « Commencer », which
// sets it to « en_cours »: it leaves the plan for the timeline.
// Effects: database (saves each drop and « Commencer »).
export function ReadingPlan({ books }: { books: readonly Book[] }) {
  const theme = useTheme()
  const [thisMonth] = useState(() => dayOf(new Date()).slice(0, 7))
  const [pending, setPending] = useState<PendingColumns | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const band = useRef<HTMLDivElement>(null)
  // What is on screen, for the keyboard: dnd-kit keeps the function it got
  // when the drag started.
  const shown = useRef<PlanColumns>({})
  const moveWithArrows: KeyboardCoordinateGetter = (event, { active, context: { droppableRects, over } }) => {
    // Inside a list, the columns only change at the drop: until then, the
    // book is at the place of the one it is over.
    const at = over && slotOf(shown.current, String(over.id)) !== undefined ? over.id : active
    const target = arrowTarget(shown.current, String(at), event.code, (id) => droppableRects.get(id))
    const rect = target === undefined ? undefined : droppableRects.get(target)
    if (!rect) {
      return undefined
    }
    event.preventDefault()
    return { x: rect.left, y: rect.top }
  }
  const sensors = useSensors(
    // A small move is needed before a drag starts, so a click stays a click.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: moveWithArrows, keyboardCodes: DRAG_KEYS }),
  )

  const saved = planColumns(books, thisMonth)
  const columns = pending?.books === books ? pending.columns : saved
  useLayoutEffect(() => {
    shown.current = columns
  })

  const byId = new Map(books.map((b) => [b.id, b]))
  const activeBook = activeId === null ? undefined : byId.get(activeId)
  const selectedBook = selection === null ? undefined : byId.get(selection.id)

  // scrollMonths
  // In: -1 for the previous month, 1 for the next one. Out: nothing.
  // Effects: scrolls the band, smoothly unless the system asks to reduce motion.
  function scrollMonths(step: -1 | 1) {
    const element = band.current
    if (!element) {
      return
    }
    const width = theme.layout.planMonthWidth
    const month = step === 1 ? Math.floor(element.scrollLeft / width + 0.1) + 1 : Math.ceil(element.scrollLeft / width - 0.1) - 1
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollTo({ left: month * width, behavior: still ? 'auto' : 'smooth' })
  }

  // slotOfTarget
  // In: the columns and the id of what is under the dragged book: a slot or
  // a book. Out: the slot, or undefined. Effects: none.
  function slotOfTarget(current: PlanColumns, id: UniqueIdentifier): PlanSlot | undefined {
    return Object.hasOwn(current, id) ? String(id) : slotOf(current, String(id))
  }

  // aim
  // In: the dnd-kit positions during a drag. Out: the closest book of the list
  // under the pointer (the list itself when it is empty); nothing outside the
  // lists. With the keyboard, there is no pointer: the target whose top left
  // corner was reached (see moveWithArrows). Effects: none.
  const aim: CollisionDetection = (args) => {
    const { pointerCoordinates: pointer, droppableContainers, droppableRects } = args
    if (!pointer) {
      const { left, top } = args.collisionRect
      const apart = (c: DroppableContainer) => {
        const rect = droppableRects.get(c.id)
        return rect ? Math.hypot(rect.left - left, rect.top - top) : Infinity
      }
      return [...droppableContainers].sort((a, b) => apart(a) - apart(b)).slice(0, 1)
    }
    // Months scrolled out of the band have a place on screen too: only the
    // visible part of the band counts.
    const view = band.current?.getBoundingClientRect()
    const inBand = view !== undefined && inside(pointer, view)
    const list = droppableContainers.find((c) => {
      const rect = droppableRects.get(c.id)
      return Object.hasOwn(columns, c.id) && rect && inside(pointer, rect) && (c.id === UNDATED || inBand)
    })
    if (!list) {
      return []
    }
    const distance = (c: DroppableContainer) => {
      const rect = droppableRects.get(c.id)
      return rect ? Math.hypot(pointer.x - rect.left - rect.width / 2, pointer.y - rect.top - rect.height / 2) : Infinity
    }
    const [closest] = droppableContainers
      .filter((c) => columns[list.id]?.includes(String(c.id)))
      .sort((a, b) => distance(a) - distance(b))
    return [{ id: closest?.id ?? list.id }]
  }

  // handleDragStart
  // In: the dnd-kit event. Out: nothing.
  // Effects: shows the dragged copy; freezes the columns during the drag.
  function handleDragStart({ active }: DragStartEvent) {
    setSaveFailed(false)
    setSelection(null)
    setActiveId(String(active.id))
    setPending({ books: books, columns: saved })
  }

  // handleDragOver
  // In: the dnd-kit event. Out: nothing.
  // Effects: when the book passes into another list, moves it there on
  // screen (nothing is saved before the drop).
  function handleDragOver({ active, over }: DragOverEvent) {
    if (!over) {
      return
    }
    const id = String(active.id)
    const from = slotOf(columns, id)
    const to = slotOfTarget(columns, over.id)
    if (from === undefined || to === undefined || from === to) {
      return
    }
    const ids = columns[to] ?? []
    const overIndex = ids.indexOf(String(over.id))
    const dragged = active.rect.current.translated
    const after = dragged !== null && (dragged.left > over.rect.left + over.rect.width / 2 || dragged.top > over.rect.top + over.rect.height / 2)
    const index = overIndex < 0 ? ids.length : overIndex + (after ? 1 : 0)
    setPending({ books: books, columns: moveBook(columns, id, to, index) })
  }

  // handleDragEnd
  // In: the dnd-kit event. Out: nothing.
  // Effects: database: saves the new place of the book, if it changed; keeps
  // the new order on screen until the database answers.
  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null)
    const id = String(active.id)
    const slot = slotOf(columns, id)
    if (!over || slot === undefined) {
      setPending(null)
      return
    }
    const final = dropPreview(columns, id, String(over.id))
    const index = final[slot]?.indexOf(id) ?? 0
    if (saved[slot]?.indexOf(id) === index) {
      setPending(null)
      return
    }
    setPending({ books: books, columns: final })
    void save(() => placeInPlan(id, slot, index))
  }

  // save
  // In: the save to run. Out: a promise resolved when done. Effects:
  // database; if the save fails, goes back to the saved order and shows
  // an error.
  async function save(run: () => Promise<Book>) {
    setSaveFailed(false)
    try {
      await run()
    } catch (error) {
      console.error('Could not save the reading plan', error)
      setPending(null)
      setSaveFailed(true)
    }
  }

  // titleOf
  // In: a dnd-kit id. Out: the title of that book, or the id itself.
  // Effects: none.
  const titleOf = (id: UniqueIdentifier) => byId.get(String(id))?.title ?? String(id)

  // describeTarget
  // In: the id of a list or a book, and of the book dragged. Out: its French
  // name for the announcements; a book already in its place is in its list.
  // Effects: none.
  function describeTarget(id: UniqueIdentifier, dragged: UniqueIdentifier): string {
    const slot = slotOfTarget(columns, id)
    const list = slot === undefined || slot === UNDATED ? 'la liste des livres sans mois' : `${monthName(slot)} ${slot.slice(0, 4)}`
    return Object.hasOwn(columns, id) || id === dragged ? list : `${titleOf(id)}, dans ${list}`
  }

  // Screen reader messages, in French (dnd-kit's own are in English).
  const announcements: Announcements = {
    onDragStart: ({ active }) => `${titleOf(active.id)} est attrapé.`,
    onDragOver: ({ active, over }) =>
      over ? `${titleOf(active.id)} est au-dessus de ${describeTarget(over.id, active.id)}.` : `${titleOf(active.id)} n’est plus au-dessus d’une liste.`,
    onDragEnd: ({ active, over }) =>
      over ? `${titleOf(active.id)} est déposé sur ${describeTarget(over.id, active.id)}.` : `${titleOf(active.id)} est lâché hors des listes.`,
    onDragCancel: ({ active }) => `Déplacement de ${titleOf(active.id)} annulé.`,
  }

  // start
  // In: a book. Out: nothing. Effects: database: sets it to « en_cours »,
  // starting today; closes its panel.
  function start(book: Book) {
    setSelection(null)
    void save(() => updateBook(book.id, { status: 'en_cours' }))
  }

  // booksOf
  // In: a slot. Out: its covers, in display order. Effects: none.
  const booksOf = (slot: PlanSlot) =>
    (columns[slot] ?? []).flatMap((id) => {
      const book = byId.get(id)
      return book
        ? [
            <PlanBook
              key={id}
              book={book}
              selected={selection?.id === id}
              onSelect={({ id: chosen }, at) => setSelection({ id: chosen, at })}
            />,
          ]
        : []
    })

  return (
    <Plan aria-labelledby="plan-title">
      <Header>
        <SectionTitle id="plan-title">TBR</SectionTitle>
        <div>
          <Arrow type="button" aria-label="Mois précédent" title="Mois précédent" onClick={() => scrollMonths(-1)}>
            <Icon name="back" />
          </Arrow>
          <Arrow type="button" aria-label="Mois suivant" title="Mois suivant" onClick={() => scrollMonths(1)}>
            <Icon name="forward" />
          </Arrow>
        </div>
      </Header>
      {saveFailed && <ErrorText role="alert">La modification a échoué. Réessayer.</ErrorText>}
      <DndContext
        sensors={sensors}
        collisionDetection={aim}
        // Books change list during a drag: their places are always measured again.
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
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
              'Pour déplacer un livre, appuyer sur Espace, puis utiliser les flèches. Appuyer de nouveau sur Espace pour le déposer, ou sur Échap pour annuler.',
          },
        }}
      >
        <Lists>
          <Band ref={band} role="group" aria-label="Mois à venir" onScroll={() => setSelection(null)}>
            {Object.keys(columns)
              .filter((slot) => slot !== UNDATED)
              .map((month) => (
                <PlanMonth key={month} month={month} ids={columns[month] ?? []}>
                  {booksOf(month)}
                </PlanMonth>
              ))}
          </Band>
          <Undated aria-label="Livres sans mois">
            <PlanList slot={UNDATED} ids={columns[UNDATED] ?? []}>
              {booksOf(UNDATED)}
              {!books.some((b) => b.status === 'a_lire') && <EmptyItem>Aucun livre TBR pour l’instant.</EmptyItem>}
            </PlanList>
          </Undated>
        </Lists>
        <DragOverlay>{activeBook && <DraggedPlanBook book={activeBook} />}</DragOverlay>
      </DndContext>
      {selection && selectedBook && (
        <FloatingPanel at={selection.at} label={selectedBook.title} onClose={() => setSelection(null)}>
          <Details>
            <strong>{selectedBook.title}</strong>
            <Muted>{selectedBook.authors.join(', ') || 'Auteur inconnu'}</Muted>
            <TextButton type="button" onClick={() => start(selectedBook)}>
              Commencer
            </TextButton>
          </Details>
        </FloatingPanel>
      )}
    </Plan>
  )
}

/** Tells whether a point is in a rectangle. In: both, in pixels of the
 * window. Out: true or false. Effects: none. */
function inside(point: { x: number; y: number }, rect: Pick<ClientRect, 'left' | 'right' | 'top' | 'bottom'>): boolean {
  return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom
}

// PlanMonth
// Inputs: month, 'YYYY-MM'; ids, its book ids in display order; children,
// its covers.
// Output: one month of the band: its name and year, dimmed without any
// book, above its list.
// Effects: none.
function PlanMonth({ month, ids, children }: { month: string; ids: readonly string[]; children: ReactNode }) {
  return (
    <Month aria-label={`${monthName(month)} ${month.slice(0, 4)}`}>
      <MonthTitle $dimmed={ids.length === 0}>
        {monthName(month)} <small>{month.slice(0, 4)}</small>
      </MonthTitle>
      <PlanList slot={month} ids={ids}>
        {children}
      </PlanList>
    </Month>
  )
}

// PlanList
// Inputs: slot, the list; ids, its book ids in display order; children, its
// covers.
// Output: a list that accepts dropped books, even when empty, tinted while
// a book is dragged over it. It scrolls when its books do not fit.
// Effects: none (registers the list as a drop target with dnd-kit).
function PlanList({ slot, ids, children }: { slot: PlanSlot; ids: readonly string[]; children: ReactNode }) {
  const { setNodeRef, over, active } = useDroppable({ id: slot })
  const isOver = active !== null && over !== null && (over.id === slot || ids.includes(String(over.id)))
  return (
    <SortableContext id={slot} items={[...ids]} strategy={rectSortingStrategy}>
      <List ref={setNodeRef} $over={isOver}>
        {children}
      </List>
    </SortableContext>
  )
}

const Plan = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
`

const Lists = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) ${({ theme }) => theme.layout.planTbrWidth};
  gap: ${({ theme }) => theme.spacing.lg};
`

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`

const Arrow = styled(IconButton)`
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
`

const Band = styled.div`
  display: flex;
  flex-shrink: 0;
  overflow-x: auto;
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.notebook};
  background: ${({ theme }) => theme.surface.control};
`

const Month = styled.section`
  display: flex;
  flex: 0 0 ${({ theme }) => theme.layout.planMonthWidth}px;
  flex-direction: column;
  height: fit-content;

  & + & {
    border-left: 1px solid ${({ theme }) => theme.line.soft};
  }

  & > ul {
    height: ${({ theme }) => theme.layout.planMonthHeight};
  }
`

const MonthTitle = styled.h3<{ $dimmed: boolean }>`
  ${serifTitle}
  margin: 0;
  padding: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.md} 0`};
  font-size: ${({ theme }) => theme.fontSizes.month};
  opacity: ${({ theme, $dimmed }) => ($dimmed ? theme.opacity.emptyMonth : 1)};

  & small {
    color: ${({ theme }) => theme.text.muted};
    font-size: ${({ theme }) => theme.fontSizes.body};
  }
`

// As tall as the months, whatever its books: it scrolls by itself. Its darker
// ground shows its place even without any book.
const Undated = styled.section`
  display: flex;
  flex-direction: column;
  height: 0;
  min-height: 100%;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.notebook};
  background: ${({ theme }) => theme.surface.planUndated};
  box-sizing: border-box;

  & > ul {
    flex: 1;
    min-height: 0;
  }
`

const SectionTitle = styled.h2`
  ${serifTitle}
  margin: 0;
  border-bottom: 1px solid ${({ theme }) => theme.line.soft};
  font-size: ${({ theme }) => theme.fontSizes.month};
`

const List = styled.ul<{ $over: boolean }>`
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: ${({ theme }) => theme.spacing.sm} ${({ theme }) => theme.spacing.md};
  box-sizing: border-box;
  overflow-y: auto;
  margin: 0;
  padding: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.md}`};
  background: ${({ theme, $over }) => ($over ? theme.surface.dropZone : 'none')};
  list-style: none;
`

const EmptyItem = styled.li`
  color: ${({ theme }) => theme.text.muted};
`

const Details = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.xs};
`

const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.error};
`
