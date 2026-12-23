import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref } from 'react'
import styled, { useTheme } from 'styled-components'
import { bandMonths, bandSpan, booksInTheWay, edgeScroll, monthLabel, placeOnRows, spanLabel, type BandSpan, type PlacedSpan } from '../domain/readingBand'
import { dayToNumber, numberToDay } from '../domain/readingDates'
import { STATUS_LABELS } from '../domain/status'
import type { Book, BookStatus } from '../domain/types'
import { BookCover } from './BookCover'
import { TextButton } from './Button'
import { DayTag } from './DayTag'
import { Icon } from './Icon'
import { IconButton } from './IconButton'

/** dnd-kit id of the timeline as a drop target. */
export const BAND_ID = 'band'

/** What the page can ask the timeline during a drag. */
export interface ReadingBandHandle {
  /** In: a horizontal position in the browser window, in pixels.
   * Out: the day drawn there, 'YYYY-MM-DD'. Effects: none. */
  dayAt: (clientX: number) => string | undefined
  /** In: a vertical position in the window. Out: the row drawn there, the
   * closest one if it is outside. Effects: none. */
  rowAt: (clientY: number) => number
  /** In: a book's days and a row. Out: the ids of the books that must leave
   * this row for it. Effects: none. */
  inTheWay: (span: BandSpan, row: number) => string[]
  /** In: a horizontal position in the window and the seconds since the last
   * call. Out: true if the position is near an edge. Effects: scrolls the
   * timeline towards that edge. */
  scrollNear: (clientX: number, seconds: number) => boolean
  /** In: nothing. Out: nothing. Effects: remembers the days shown, for the
   * next time the timeline appears. */
  keepPlace: () => void
}

/** Where a dragged book would land. */
export interface BandDrop {
  span: BandSpan
  row: number
  movesDates: boolean // false for a book already started: only its row changes
}

/** Left edge to show again when the timeline comes back, in days since
 * 1970; null = show today. Lives as long as the window. */
let keptPlace: number | null = null

/** Gives the kept place, only once. In: nothing. Out: the left edge to
 * show, or null. Effects: forgets it. */
function takeKeptPlace(): number | null {
  const place = keptPlace
  keptPlace = null
  return place
}

/** Keeps the place. In: the left edge, in days. Out: nothing. Effects:
 * replaces the kept place. */
function setKeptPlace(day: number): void {
  keptPlace = day
}

/** End of a planned reading being dragged, or being saved. */
interface Resize {
  book: Book
  grabX: number // where the pointer took the handle
  end: string // last day aimed at
  saving?: readonly Book[] // after the drop: the books before the save
}

// ReadingBand
// Inputs: books, the whole library; today, the current day; drop, where
// the book being dragged would land, if it is over the timeline; onOpen, called when the user
// clicks a book; onPlanEnd, called with a planned book and its new last
// day, gives false if the save failed; onStatus, called by « Commencer »
// and « Terminer » with the new status; ref, see ReadingBandHandle.
// Output: the horizontal timeline (« frise »): the months side by side,
// scrolled with the mouse or with the buttons above, a red line on today,
// and each dated book from its first to its last day, on as many rows as
// needed. A book can be dragged to another row, which it then keeps; a
// planned one, also to other days. The end of a planned book's bar is pulled to choose its last day (Échap to cancel).
// Effects: scrolls itself when it appears, to today or to the place kept
// before a book was opened, and registers itself
// as a drop target with dnd-kit; the page saves the drops.
export function ReadingBand({
  books,
  today,
  drop,
  onOpen,
  onPlanEnd,
  onStatus,
  ref,
}: {
  books: readonly Book[]
  today: string
  drop: BandDrop | undefined
  onOpen: (book: Book) => void
  onPlanEnd: (book: Book, end: string) => Promise<boolean>
  onStatus: (book: Book, status: BookStatus) => void
  ref?: Ref<ReadingBandHandle>
}) {
  const theme = useTheme()
  const dayWidth = theme.layout.bandDayWidth
  const scroller = useRef<HTMLDivElement | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const rowList = useRef<HTMLUListElement>(null)
  const { setNodeRef, isOver } = useDroppable({ id: BAND_ID })
  const [resize, setResize] = useState<Resize | null>(null)
  const [cutMonth, setCutMonth] = useState<number | null>(null)

  const spans = books.map((b) => bandSpan(b, today)).filter((s): s is BandSpan => s !== undefined)
  const months = bandMonths(spans, today)
  const minDays = Math.ceil(theme.layout.bandBookMinWidth / dayWidth)
  const placed = placeOnRows(spans, minDays)
  const firstDay = months[0]?.start ?? dayToNumber(today)
  const dayCount = months.reduce((sum, m) => sum + m.length, 0)
  const usedRows = placed.reduce((max, p) => Math.max(max, p.row + 1), 0)
  // One more row during a drag, to put a book under all the others.
  const rowCount = Math.max(theme.layout.bandMinRows, usedRows + (drop ? 1 : 0))
  const todayLeft = (dayToNumber(today) - firstDay) * dayWidth
  // The book whose end is dragged, with the end aimed at. It keeps its row,
  // so that nothing jumps under the pointer; dropped once the save shows.
  const aimed =
    resize && (resize.saving === undefined || resize.saving === books)
      ? bandSpan({ ...resize.book, endDate: resize.end }, today)
      : undefined

  // Tells the page which day is drawn at a position: the track moves with
  // the scroll, so its own place on screen is enough.
  const handle: ReadingBandHandle = {
    dayAt(clientX) {
      if (!track.current) {
        return undefined
      }
      const index = Math.floor((clientX - track.current.getBoundingClientRect().left) / dayWidth)
      return numberToDay(firstDay + Math.max(0, Math.min(index, dayCount - 1)))
    },
    rowAt(clientY) {
      const top = rowList.current?.getBoundingClientRect().top ?? 0
      return Math.max(0, Math.min(Math.floor((clientY - top) / theme.layout.bandRowHeight), rowCount - 1))
    },
    inTheWay: (span, row) => booksInTheWay(spans, span, row, minDays),
    scrollNear(clientX, seconds) {
      const element = scroller.current
      if (!element) {
        return false
      }
      const { left, right } = element.getBoundingClientRect()
      const speed = edgeScroll(clientX, left, right, theme.layout.dragScrollEdge)
      element.scrollLeft += speed * theme.layout.bandScrollSpeed * seconds
      return speed !== 0
    },
    keepPlace() {
      setKeptPlace(firstDay + (scroller.current?.scrollLeft ?? 0) / dayWidth)
    },
  }
  useImperativeHandle(ref, () => handle)

  // The end of a bar follows the pointer, also while the timeline scrolls
  // under a pointer held at its edge. The latest functions are read through
  // a ref: listeners stay the same during the whole gesture.
  const latest = useRef({ handle, resize, books, onPlanEnd })
  useLayoutEffect(() => {
    latest.current = { handle, resize, books, onPlanEnd }
  })
  const pulling = resize !== null && resize.saving === undefined
  useEffect(() => {
    if (!pulling) {
      return
    }
    let x: number | null = null // unknown until the pointer moves
    let grabbedDay: number | null = null
    const aim = () => {
      const { resize: current, handle: band } = latest.current
      if (!current || x === null) {
        return
      }
      const first = dayToNumber(current.book.startDate ?? today)
      if (grabbedDay === null) {
        grabbedDay = dayToNumber(band.dayAt(current.grabX) ?? today)
      }
      const moved = dayToNumber(band.dayAt(x) ?? today) - grabbedDay
      const end = numberToDay(Math.max(first, dayToNumber(current.book.endDate ?? numberToDay(first)) + moved))
      if (end !== current.end) {
        setResize({ ...current, end })
      }
    }
    const follow = (e: PointerEvent) => {
      x = e.clientX
      aim()
    }
    const drop = () => {
      const { resize: current, books: before, onPlanEnd: save } = latest.current
      if (!current || current.end === (current.book.endDate ?? current.book.startDate)) {
        setResize(null)
        return
      }
      setResize({ ...current, saving: before })
      void save(current.book, current.end).then((saved) => {
        if (!saved) {
          setResize(null)
        }
      })
    }
    const cancel = () => setResize(null)
    const cancelWithKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancel()
      }
    }
    const stop = everyFrame((seconds) => {
      if (x !== null && latest.current.handle.scrollNear(x, seconds)) {
        aim()
      }
    })
    window.addEventListener('pointermove', follow)
    window.addEventListener('pointerup', drop)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', cancelWithKey)
    return () => {
      stop()
      window.removeEventListener('pointermove', follow)
      window.removeEventListener('pointerup', drop)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', cancelWithKey)
    }
  }, [pulling, today])

  // When the timeline appears, shows the kept place, or today. Later, if an older book adds
  // months on the left, shifts the scroll so that nothing seems to move.
  const shownFirstDay = useRef<number | null>(null)
  useLayoutEffect(() => {
    const element = scroller.current
    if (!element) {
      return
    }
    if (shownFirstDay.current === null) {
      const kept = takeKeptPlace()
      element.scrollLeft = kept === null ? todayLeft - element.clientWidth / 3 : (kept - firstDay) * dayWidth
    } else {
      element.scrollLeft += (shownFirstDay.current - firstDay) * dayWidth
    }
    shownFirstDay.current = firstDay
  }, [firstDay, todayLeft, dayWidth])

  // hideCutMonth
  // In: nothing. Out: nothing. Effects: hides the name of the month at the
  // left edge once too few of its days are left to show it whole.
  function hideCutMonth() {
    const element = scroller.current
    const names = track.current?.querySelectorAll<HTMLElement>('[data-month]')
    if (!element || !names) {
      return
    }
    const index = months.findIndex((m) => (m.start + m.length - firstDay) * dayWidth > element.scrollLeft)
    const month = months[index]
    const name = names[index]
    if (month && name) {
      const room = (month.start + month.length - firstDay) * dayWidth - element.scrollLeft
      setCutMonth(room < name.offsetWidth ? month.start : null)
    }
  }

  // scrollTo
  // In: the wanted horizontal scroll. Out: nothing. Effects: scrolls the
  // timeline, smoothly unless the system asks to reduce motion.
  function scrollTo(left: number) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scroller.current?.scrollTo({ left, behavior: still ? 'auto' : 'smooth' })
  }

  // scrollToMonth
  // In: -1 for the previous month, 1 for the next one. Out: nothing.
  // Effects: scrolls the first day of that month to the left edge.
  function scrollToMonth(step: -1 | 1) {
    const left = scroller.current?.scrollLeft ?? 0
    const starts = months.map((m) => (m.start - firstDay) * dayWidth)
    // One pixel of margin: browsers may round the scroll.
    const target = step === 1 ? starts.find((x) => x > left + 1) : starts.findLast((x) => x < left - 1)
    if (target !== undefined) {
      scrollTo(target)
    }
  }

  return (
    <section aria-label="Frise des lectures">
      <Controls>
        <IconButton type="button" aria-label="Mois précédent" title="Mois précédent" onClick={() => scrollToMonth(-1)}>
          <Icon name="back" />
        </IconButton>
        <TextButton type="button" onClick={() => scrollTo(todayLeft - (scroller.current?.clientWidth ?? 0) / 3)}>
          Aujourd’hui
        </TextButton>
        <IconButton type="button" aria-label="Mois suivant" title="Mois suivant" onClick={() => scrollToMonth(1)}>
          <Icon name="forward" />
        </IconButton>
      </Controls>
      <Scroller
        ref={(element) => {
          scroller.current = element
          setNodeRef(element)
        }}
        $over={isOver}
        onScroll={hideCutMonth}
      >
        <Track ref={track} style={{ width: dayCount * dayWidth }}>
          <Months>
            {months.map((month) => (
              <Month key={month.start} style={{ width: month.length * dayWidth }}>
                <MonthName data-month $hidden={cutMonth === month.start}>
                  {monthLabel(month.start)}
                </MonthName>
                {theme.layout.bandTicks.map((day) => (
                  <Tick key={day} aria-hidden="true" style={{ left: (day - 1) * dayWidth }}>
                    {day}
                  </Tick>
                ))}
              </Month>
            ))}
          </Months>
          {months.slice(1).map((month) => (
            <MonthLine key={month.start} style={{ left: (month.start - firstDay) * dayWidth }} />
          ))}
          <Today style={{ left: todayLeft }} title="Aujourd’hui" />
          {drop?.movesDates && <DropMark style={{ left: (drop.span.start - firstDay) * dayWidth }} />}
          <Rows ref={rowList} style={{ height: rowCount * theme.layout.bandRowHeight }}>
            {placed.map((span) => (
              <BandBook
                key={span.book.id}
                span={aimed?.book.id === span.book.id ? { ...span, ...aimed } : span}
                firstDay={firstDay}
                pulling={pulling && aimed?.book.id === span.book.id}
                onOpen={onOpen}
                onStatus={onStatus}
                onPull={(e) => setResize({ book: span.book, grabX: e.clientX, end: numberToDay(span.end) })}
              />
            ))}
            {drop && (
              <Landing
                aria-hidden="true"
                style={{
                  left: (drop.span.start - firstDay) * dayWidth,
                  top: drop.row * theme.layout.bandRowHeight,
                  width: Math.max(drop.span.end - drop.span.start + 1, minDays) * dayWidth,
                }}
              />
            )}
          </Rows>
        </Track>
      </Scroller>
    </section>
  )
}

// BandBook
// Inputs: span, the book, its days and its row; firstDay, the first day
// drawn; pulling, true while the end of its bar is dragged; onOpen, called
// on a click; onStatus, called by « Commencer » (planned book) or
// « Terminer » (book being read), shown under the mouse or with the
// keyboard; onPull, called when the pointer takes the end of the bar.
// Output: the cover, title and dates of the book on plain paper, and under
// them a thin bar as long as the reading, in the color of its status. It can be
// dragged to another row, but only a planned book (« TBR ») to other days:
// moving a real date by accident would falsify the past. With the
// keyboard, the dates are changed in the book page.
// Effects: none besides calling the callbacks.
function BandBook({
  span,
  firstDay,
  pulling,
  onOpen,
  onStatus,
  onPull,
}: {
  span: PlacedSpan
  firstDay: number
  pulling: boolean
  onOpen: (book: Book) => void
  onStatus: (book: Book, status: BookStatus) => void
  onPull: (event: ReactPointerEvent) => void
}) {
  const theme = useTheme()
  const { book, start, end, row } = span
  const planned = book.status === 'a_lire'
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: bandBookId(book.id), data: { bandOnly: !planned } })
  const { bandDayWidth, bandRowHeight } = theme.layout
  const next = NEXT_STEP[book.status]
  return (
    <Item
      style={{
        left: (start - firstDay) * bandDayWidth,
        top: row * bandRowHeight,
        width: (end - start + 1) * bandDayWidth,
      }}
      $faded={isDragging}
    >
      <Strip $status={book.status} />
      <BookButton
        ref={setNodeRef}
        type="button"
        $planned={planned}
        title={book.title}
        aria-label={`${book.title}, ${STATUS_LABELS[book.status]}, ${spanLabel(span)}`}
        onPointerDown={listeners?.onPointerDown as React.PointerEventHandler | undefined}
        onClick={() => onOpen(book)}
      >
        <BookCover url={book.coverUrl} title={book.title} size="band" />
        <Text $withAction={next !== undefined}>
          <Name>{book.title}</Name>
          <Dates>{spanLabel(span)}</Dates>
        </Text>
      </BookButton>
      {next && (
        <Action type="button" aria-label={`${next.label} ${book.title}`} onClick={() => onStatus(book, next.status)}>
          {next.label}
        </Action>
      )}
      {planned && (
        <EndHandle
          aria-hidden="true"
          onPointerDown={(e) => {
            if (e.button === 0) {
              e.preventDefault() // no text selection during the drag
              onPull(e)
            }
          }}
        >
          {pulling && <DayTag day={numberToDay(end)} />}
        </EndHandle>
      )}
    </Item>
  )
}

/** Next step of a book, offered on the timeline. */
const NEXT_STEP: Partial<Record<BookStatus, { label: string; status: BookStatus }>> = {
  a_lire: { label: 'Commencer', status: 'en_cours' },
  en_cours: { label: 'Terminer', status: 'lu' },
}

/**
 * Runs a function on every frame drawn by the browser.
 * In: the function, called with the seconds since the previous frame.
 * Out: a function that stops it. Effects: starts the loop.
 */
export function everyFrame(run: (seconds: number) => void): () => void {
  let before = performance.now()
  let frame = requestAnimationFrame(function step(now) {
    run(Math.max(0, now - before) / 1000)
    before = now
    frame = requestAnimationFrame(step)
  })
  return () => cancelAnimationFrame(frame)
}

/**
 * Gives the dnd-kit id of a book on the timeline, different from its id in
 * the lists below.
 * In: the book id. Out: the dnd-kit id. Effects: none.
 */
function bandBookId(id: string): string {
  return `${BAND_ID}:${id}`
}

/**
 * Reads back the book of a dnd-kit id.
 * In: a dnd-kit id. Out: the book id if it is a book on the timeline,
 * undefined otherwise. Effects: none.
 */
export function bookOfBandId(id: string): string | undefined {
  return id.startsWith(`${BAND_ID}:`) ? id.slice(BAND_ID.length + 1) : undefined
}

const Controls = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing.sm};
  margin-bottom: ${({ theme }) => theme.spacing.xs};
`

const Scroller = styled.div<{ $over: boolean }>`
  overflow-x: auto;
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.notebook};
  background: ${({ theme, $over }) => ($over ? theme.surface.dropZone : theme.surface.control)};
`

const Track = styled.div`
  position: relative;
  padding-bottom: ${({ theme }) => theme.spacing.sm};
`

const Months = styled.div`
  display: flex;
`

const Month = styled.div`
  position: relative;
  flex-shrink: 0;
  height: ${({ theme }) => theme.layout.bandHeaderHeight};
  border-bottom: 1px solid ${({ theme }) => theme.line.soft};
`

// Line at the start of a month, over the whole height.
const MonthLine = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 1px solid ${({ theme }) => theme.line.soft};
`

// Stays visible while its month is on screen, as long as it fits whole.
const MonthName = styled.span<{ $hidden: boolean }>`
  visibility: ${({ $hidden }) => ($hidden ? 'hidden' : 'visible')};
  position: sticky;
  left: 0;
  display: inline-block;
  padding: ${({ theme }) => theme.spacing.xs} ${({ theme }) => theme.spacing.sm};
  font-family: ${({ theme }) => theme.fonts.title};
  font-size: ${({ theme }) => theme.fontSizes.month};
`

const Tick = styled.span`
  position: absolute;
  bottom: 0;
  padding-left: ${({ theme }) => theme.spacing.xs};
  border-left: 1px solid ${({ theme }) => theme.line.soft};
  color: ${({ theme }) => theme.text.muted};
  font-size: ${({ theme }) => theme.fontSizes.label};
`

const Today = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: ${({ theme }) => theme.layout.bandMarkWidth} solid ${({ theme }) => theme.line.today};
`

const DropMark = styled.div`
  position: absolute;
  z-index: 1;
  top: 0;
  bottom: 0;
  border-left: ${({ theme }) => theme.layout.bandMarkWidth} dashed ${({ theme }) => theme.line.strong};
  pointer-events: none;
`

const Rows = styled.ul`
  position: relative;
  margin: ${({ theme }) => theme.spacing.sm} 0 0;
  padding: 0;
  list-style: none;
`

const Item = styled.li<{ $faded: boolean }>`
  position: absolute;
  height: ${({ theme }) => theme.layout.bandBookHeight};
  opacity: ${({ theme, $faded }) => ($faded ? theme.opacity.dragSource : 1)};
`

// The bar covers the exact days of the reading; the title above may go past it.
const Strip = styled.span<{ $status: Book['status'] }>`
  position: absolute;
  inset: auto 0 0;
  height: ${({ theme }) => theme.layout.bandBarHeight};
  border: 1px ${({ $status }) => ($status === 'a_lire' ? 'dashed' : 'solid')}
    ${({ theme, $status }) => ($status === 'a_lire' ? theme.line.planned : theme.line.soft)};
  border-radius: ${({ theme }) => theme.radii.pill};
  background: ${({ theme, $status }) => theme.bandTint[$status]};
`

// Its plain paper hides the month lines and the line of today behind the text.
const BookButton = styled.button<{ $planned: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
  min-width: 100%;
  width: ${({ theme }) => theme.layout.bandBookMinWidth}px;
  height: ${({ theme }) => theme.layout.bandCardHeight};
  padding: ${({ theme }) => theme.spacing.xs};
  border: none;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.surface.bandCard};
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: grab;
  /* A book already started only moves up and down: a finger still scrolls sideways. */
  touch-action: ${({ $planned }) => ($planned ? 'none' : 'pan-x')};
`

// With an action, the text goes to the top to leave a line for it.
const Text = styled.span<{ $withAction: boolean }>`
  display: flex;
  flex-direction: column;
  align-self: ${({ $withAction }) => ($withAction ? 'flex-start' : 'center')};
  min-width: 0;
  line-height: ${({ theme }) => theme.lineHeights.band};
`

const Name = styled.span`
  overflow: hidden;
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  text-overflow: ellipsis;
  white-space: nowrap;

  ${BookButton}:hover & {
    text-decoration: underline;
  }
`

const Dates = styled.span`
  overflow: hidden;
  font-size: ${({ theme }) => theme.fontSizes.small};
  text-overflow: ellipsis;
  white-space: nowrap;
`

// Shown under the mouse, with the keyboard, and always on a touch screen.
const Action = styled(TextButton)`
  position: absolute;
  bottom: ${({ theme }) => theme.layout.bandActionBottom};
  left: ${({ theme }) => theme.layout.bandActionLeft};
  font-size: ${({ theme }) => theme.fontSizes.small};
  line-height: ${({ theme }) => theme.lineHeights.band};

  @media (hover: hover) {
    opacity: 0;

    ${Item}:hover &,
    ${Item}:focus-within & {
      opacity: 1;
    }
  }
`

// Centered on the end of the bar; larger than its visible grip.
const EndHandle = styled.span`
  position: absolute;
  right: calc(${({ theme }) => theme.layout.bandHandleSize} / -2);
  bottom: calc((${({ theme }) => theme.layout.bandBarHeight} - ${({ theme }) => theme.layout.bandHandleSize}) / 2);
  display: grid;
  place-items: center;
  width: ${({ theme }) => theme.layout.bandHandleSize};
  height: ${({ theme }) => theme.layout.bandHandleSize};
  cursor: ew-resize;
  touch-action: none;

  &::after {
    width: ${({ theme }) => theme.layout.bandGripWidth};
    height: ${({ theme }) => theme.layout.bandGripHeight};
    border-radius: ${({ theme }) => theme.radii.pill};
    background: ${({ theme }) => theme.line.planned};
    content: '';
  }
`

// Place where the dragged book would land.
const Landing = styled.li`
  position: absolute;
  z-index: 1;
  height: ${({ theme }) => theme.layout.bandBookHeight};
  border: ${({ theme }) => theme.layout.dropZoneBorderWidth} dashed ${({ theme }) => theme.line.strong};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.surface.dropZone};
  pointer-events: none;
`
