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
import { useNavigate, useSearchParams } from 'react-router'
import styled from 'styled-components'
import { bookPath } from '../app/routes'
import { BookCover } from '../components/BookCover'
import { PageTitle } from '../components/PageTitle'
import { BAND_ID, ReadingBand, type ReadingBandHandle } from '../components/ReadingBand'
import { ReadingPlan } from '../components/ReadingPlan'
import { ReadingStatistics } from '../components/ReadingStatistics'
import { Row, Tab } from '../components/StatusTabs'
import { placeOnBand, updateBook } from '../db/books'
import { bandSpan } from '../domain/readingBand'
import { parseYear } from '../domain/home'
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

/** The two views of the page. */
type View = 'band' | 'statistics'

/** Names of the address parameters (#/chronologie?vue=statistiques&annee=2025&mois=07). */
const VIEW_PARAM = 'vue'
const YEAR_PARAM = 'annee'
const MONTH_PARAM = 'mois'
const STATISTICS = 'statistiques'

// TimelinePage
// Inputs: the view, the year and the month of the statistics, read from the
// address; absent = the timeline, the current year, the whole year.
// Output: the reading timeline page (#/chronologie), in two views chosen
// beside its title: « Statistiques » (see ReadingStatistics) and « Frise »: the horizontal timeline
// of the books read, abandoned or being read. A book is dragged to another
// row; planned books show through on it; the end of the bar of a book being read is dragged to plan its last day. « Terminer » sets
// it to « lu ». A click on a book opens its page, where dates can be typed.
// Under it, the reading plan (see ReadingPlan).
// Effects: database (live reads; saves each drop and « Terminer »);
// navigation (address updates, book page).
export function TimelinePage() {
  const books = useBooks()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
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

  const view: View = params.get(VIEW_PARAM) === STATISTICS ? 'statistics' : 'band'
  const title = <TimelineTitle view={view} onChange={showView} />

  // showView
  // In: the view chosen. Out: nothing. Effects: writes it in the address, in
  // place of the last one: « back » does not go through the views. The
  // timeline will show the same days on the way back.
  function showView(next: View) {
    band.current?.keepPlace()
    setParams(next === 'band' ? {} : { [VIEW_PARAM]: STATISTICS }, { replace: true })
  }

  if (!books) {
    return (
      <Page>
        {title}
        <Muted role="status">Chargement…</Muted>
      </Page>
    )
  }

  if (view === 'statistics') {
    const currentYear = Number(today.slice(0, 4))
    return (
      <Page>
        <ReadingStatistics
          title={title}
          books={books}
          year={parseYear(params.get(YEAR_PARAM)) ?? currentYear}
          month={params.get(MONTH_PARAM)}
          currentYear={currentYear}
          onShow={(year, month) =>
            setParams(
              {
                [VIEW_PARAM]: STATISTICS,
                ...(year === currentYear ? {} : { [YEAR_PARAM]: String(year) }),
                ...(month === undefined ? {} : { [MONTH_PARAM]: month.slice(5) }),
              },
              { replace: true },
            )
          }
        />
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
          title={title}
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

// TimelineTitle
// Inputs: view, the view shown; onChange, called with the view picked.
// Output: the title of the page and, beside it, the tabs « Frise » and
// « Statistiques ».
// Effects: none besides calling onChange.
function TimelineTitle({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return (
    <TitleRow>
      <PageTitle>Chronologie</PageTitle>
      <Row role="tablist" aria-label="Vue">
        <Tab type="button" role="tab" aria-selected={view === 'band'} onClick={() => onChange('band')}>
          Frise
        </Tab>
        <Tab type="button" role="tab" aria-selected={view === 'statistics'} onClick={() => onChange('statistics')}>
          Statistiques
        </Tab>
      </Row>
    </TitleRow>
  )
}

const TitleRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.xl}`};

  & > [role='tablist'] {
    align-self: center;
  }
`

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
