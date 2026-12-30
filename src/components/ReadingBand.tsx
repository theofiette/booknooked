import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type Ref } from 'react'
import styled, { useTheme } from 'styled-components'
import {
  bandMonths,
  bandSpan,
  booksInTheWay,
  dayAfter,
  edgeScroll,
  monthLabel,
  placeOnRows,
  placePlanned,
  plannedSpans,
  pulledDays,
  roomOnRow,
  spanLabel,
  type BandRoom,
  type BandSpan,
  type PlacedSpan,
  type PulledPart,
} from '../domain/readingBand'
import { dayToNumber, numberToDay, type ReadingDates } from '../domain/readingDates'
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
  /** In: a vertical position in the window. Out: the row drawn there, the
   * closest one if it is outside. Effects: none. */
  rowAt: (clientY: number) => number
  /** In: a book's days and a row. Out: the ids of the books that must leave
   * this row for it. Effects: none. */
  inTheWay: (span: BandSpan, row: number) => string[]
  /** In: nothing. Out: nothing. Effects: remembers the days shown, for the
   * next time the timeline appears. */
  keepPlace: () => void
}

/** Where a dragged book would land. */
export interface BandDrop {
  span: BandSpan
  row: number
}

/** The same, with what the timeline itself needs to follow the pointer on a bar. */
interface BandGestures extends ReadingBandHandle {
  /** In: a horizontal position in the browser window, in pixels.
   * Out: the day drawn there, 'YYYY-MM-DD'. Effects: none. */
  dayAt: (clientX: number) => string | undefined
  /** In: a horizontal position in the window and the seconds since the last
   * call. Out: true if the position is near an edge. Effects: scrolls the
   * timeline towards that edge. */
  scrollNear: (clientX: number, seconds: number) => boolean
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

/** Bar being pulled, or being saved. */
interface Pull {
  book: Book
  part: PulledPart
  grabX: number // where the pointer took the bar
  from: Days // before the gesture
  to: Days // aimed at
  saving?: readonly Book[] // after the drop: the books before the save
}

/** First and last days of a bar. */
type Days = Pick<BandSpan, 'start' | 'end'>

/** Pixels the pointer moves before a bar follows it, so a click stays a click. */
const PULL_DISTANCE = 4

// ReadingBand
// Inputs: title, the heading shown beside the buttons; books, the whole library; today, the current day; drop, where
// the book being dragged would land, if it is over the timeline; onOpen, called when the user
// clicks a book; onDates, called with a book being read and its new planned last
// day, or with a planned book and its two new days, gives false if the save failed; onStatus, called by « Terminer »
// with the new status; ref, see ReadingBandHandle.
// Output: the horizontal timeline (« frise »): the months side by side,
// scrolled with the mouse or with the buttons above, a red line on today,
// and each book started or finished from its first to its last day, on as many rows as
// needed. A title gives way to the next book of its row, and shows under the mouse.
// A book can be dragged to another row, which it then keeps.
// Planned books are see-through covers over a dashed bar, on their days or
// in their month (see plannedSpans). They are pulled sideways, or by one end
// of their bar, to plan their days.
// The end of the bar of a book being read is pulled to plan its last day (Échap to cancel).
// Effects: scrolls itself when it appears, to today or to the place kept
// before a book was opened, and registers itself
// as a drop target with dnd-kit; the page saves the drops.
export function ReadingBand({
  title,
  books,
  today,
  drop,
  onOpen,
  onDates,
  onStatus,
  ref,
}: {
  title: ReactNode
  books: readonly Book[]
  today: string
  drop: BandDrop | undefined
  onOpen: (book: Book) => void
  onDates: (book: Book, dates: ReadingDates) => Promise<boolean>
  onStatus: (book: Book, status: BookStatus) => void
  ref?: Ref<ReadingBandHandle>
}) {
  const theme = useTheme()
  const dayWidth = theme.layout.bandDayWidth
  const scroller = useRef<HTMLDivElement | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const rowList = useRef<HTMLUListElement>(null)
  const { setNodeRef, isOver } = useDroppable({ id: BAND_ID })
  const [pull, setPull] = useState<Pull | null>(null)
  const moved = useRef(false) // the last gesture moved a bar: it was not a click
  const [cutMonth, setCutMonth] = useState<number | null>(null)

  const spans = books.map((b) => bandSpan(b, today)).filter((s): s is BandSpan => s !== undefined)
  const plans = plannedSpans(books, today)
  const months = bandMonths([...spans, ...plans], today)
  const room: BandRoom = {
    cover: Math.ceil(theme.layout.bandCoverRoom / dayWidth),
    title: Math.ceil(theme.layout.bandBookMinWidth / dayWidth),
  }
  const placed = placeOnRows(spans, room)
  const planned = placePlanned(placed, plans, room)
  const all = [...placed, ...planned]
  const firstDay = months[0]?.start ?? dayToNumber(today)
  const dayCount = months.reduce((sum, m) => sum + m.length, 0)
  const usedRows = all.reduce((max, p) => Math.max(max, p.row + 1), 0)
  // One more row during a drag, to put a book under all the others.
  const rowCount = Math.max(theme.layout.bandMinRows, usedRows + (drop ? 1 : 0))
  const todayLeft = (dayToNumber(today) - firstDay) * dayWidth
  // The bar pulled, on the days aimed at. It keeps its row, so that nothing
  // jumps under the pointer; dropped once the save shows.
  const aimed = pull && (pull.saving === undefined || pull.saving === books) ? pull : null

  // withAim
  // In: a book of the timeline. Out: the same, on the days aimed at if it is
  // the one pulled. Effects: none.
  const withAim = (span: PlacedSpan): PlacedSpan =>
    aimed?.book.id === span.book.id ? { ...span, ...aimed.to, book: { ...span.book, ...datesOf(aimed) } } : span

  // startPull
  // In: the book, the part of its bar taken and the event. Out: nothing.
  // Effects: starts the gesture, with the main button only.
  function startPull(span: PlacedSpan, part: PulledPart, event: ReactPointerEvent) {
    if (event.button !== 0) {
      return
    }
    event.preventDefault() // no text selection during the gesture
    moved.current = false
    const days = { start: span.start, end: span.end }
    setPull({ book: span.book, part, grabX: event.clientX, from: days, to: days })
  }

  // Tells the page which day is drawn at a position: the track moves with
  // the scroll, so its own place on screen is enough.
  const handle: BandGestures = {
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
    inTheWay: (span, row) => booksInTheWay(spans, span, row, room),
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

  // A pulled bar follows the pointer, also while the timeline scrolls
  // under a pointer held at its edge. The latest functions are read through
  // a ref: listeners stay the same during the whole gesture.
  const latest = useRef({ handle, pull, books, onDates })
  useLayoutEffect(() => {
    latest.current = { handle, pull, books, onDates }
  })
  const pulling = pull !== null && pull.saving === undefined
  useEffect(() => {
    if (!pulling) {
      return
    }
    let x: number | null = null // unknown until the pointer moves
    let grabbedDay: number | null = null
    const aim = () => {
      const { pull: current, handle: band } = latest.current
      if (!current || x === null) {
        return
      }
      if (grabbedDay === null) {
        grabbedDay = dayToNumber(band.dayAt(current.grabX) ?? today)
      }
      const days = dayToNumber(band.dayAt(x) ?? today) - grabbedDay
      const to = pulledDays(current.from, current.part, days, dayToNumber(today))
      if (to.start !== current.to.start || to.end !== current.to.end) {
        setPull({ ...current, to })
      }
    }
    const follow = (e: PointerEvent) => {
      if (x === null && Math.abs(e.clientX - (latest.current.pull?.grabX ?? 0)) < PULL_DISTANCE) {
        return
      }
      moved.current = true
      x = e.clientX
      aim()
    }
    const drop = () => {
      const { pull: current, books: before, onDates: save } = latest.current
      if (!current || (current.to.start === current.from.start && current.to.end === current.from.end)) {
        setPull(null)
        return
      }
      setPull({ ...current, saving: before })
      void save(current.book, datesOf(current)).then((saved) => {
        if (!saved) {
          setPull(null)
        }
      })
    }
    const cancel = () => setPull(null)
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
      <Header>
        {title}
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
      </Header>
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
          <Rows ref={rowList} style={{ height: rowCount * theme.layout.bandRowHeight }}>
            {planned.map((span) => (
              <PlannedBook
                key={span.book.id}
                span={withAim(span)}
                firstDay={firstDay}
                pulling={pulling && aimed?.book.id === span.book.id}
                onOpen={(book, byPointer) => {
                  // The click that ends a gesture does not open the book.
                  if (!byPointer || !moved.current) {
                    onOpen(book)
                  }
                }}
                onPull={(part, e) => startPull(span, part, e)}
              />
            ))}
            {placed.map((span) => (
              <BandBook
                key={span.book.id}
                span={withAim(span)}
                room={roomOnRow(span, all) * dayWidth}
                firstDay={firstDay}
                pulling={pulling && aimed?.book.id === span.book.id}
                onOpen={onOpen}
                onStatus={onStatus}
                onPull={(e) => startPull(span, 'end', e)}
              />
            ))}
            {drop && (
              <Landing
                aria-hidden="true"
                style={{
                  left: (drop.span.start - firstDay) * dayWidth,
                  top: drop.row * theme.layout.bandRowHeight,
                  width: (dayAfter(drop.span, room) - drop.span.start) * dayWidth,
                }}
              />
            )}
          </Rows>
        </Track>
      </Scroller>
    </section>
  )
}

// datesOf
// In: a bar being pulled. Out: the dates to save: both for a planned book,
// the end for a book being read, whose start is real. Effects: none.
function datesOf({ book, to }: Pull): ReadingDates {
  const endDate = numberToDay(to.end)
  return book.status === 'a_lire' ? { startDate: numberToDay(to.start), endDate } : { endDate }
}

// BandBook
// Inputs: span, the book, its days and its row; room, the pixels left for it
// before the next book of its row; firstDay, the first day
// drawn; pulling, true while the end of its bar is dragged; onOpen, called
// on a click; onStatus, called by « Terminer » (book being read), shown under the mouse or with the
// keyboard; onPull, called when the pointer takes the end of the bar.
// Output: the cover, title and dates of the book on plain paper, and under
// them a thin bar as long as the reading, in the color of its status. The
// paper stops at the next book; without enough room, only the cover shows, and
// the title comes over the next books under the mouse or with the keyboard. It can be
// dragged to another row, never to other days:
// moving a real date by accident would falsify the past. With the
// keyboard, the dates are changed in the book page.
// Effects: none besides calling the callbacks.
function BandBook({
  span,
  room,
  firstDay,
  pulling,
  onOpen,
  onStatus,
  onPull,
}: {
  span: PlacedSpan
  room: number
  firstDay: number
  pulling: boolean
  onOpen: (book: Book) => void
  onStatus: (book: Book, status: BookStatus) => void
  onPull: (event: ReactPointerEvent) => void
}) {
  const theme = useTheme()
  const { book, start, end, row } = span
  const reading = book.status === 'en_cours'
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: book.id })
  const { bandDayWidth, bandRowHeight, bandBookMinWidth, bandCoverRoom, bandTitleRoom } = theme.layout
  const width = (end - start + 1) * bandDayWidth
  const covered = Math.min(room, Math.max(width, bandBookMinWidth)) < bandTitleRoom
  const paper = covered ? Math.max(width, bandCoverRoom) : Math.min(room, Math.max(width, bandBookMinWidth))
  return (
    <Item
      style={{
        left: (start - firstDay) * bandDayWidth,
        top: row * bandRowHeight,
        width,
      }}
      $faded={isDragging}
    >
      <Strip $status={book.status} />
      <BookButton
        ref={setNodeRef}
        type="button"
        title={covered ? undefined : book.title}
        style={{ width: paper }}
        aria-label={`${book.title}, ${spanLabel(span)}, ${STATUS_LABELS[book.status]}`}
        onPointerDown={listeners?.onPointerDown as React.PointerEventHandler | undefined}
        onClick={() => onOpen(book)}
      >
        <BookCover url={book.coverUrl} title={book.title} size="band" />
        {!covered && (
          <Text $withAction={reading}>
            <Name>{book.title}</Name>
            <Dates>{spanLabel(span)}</Dates>
          </Text>
        )}
      </BookButton>
      {covered && !isDragging && <Reveal title={book.title} dates={spanLabel(span)} />}
      {reading && (
        <Action type="button" aria-label={`Terminer ${book.title}`} onClick={() => onStatus(book, 'lu')}>
          Terminer
        </Action>
      )}
      {reading && (
        <EndHandle
          aria-hidden="true"
          onPointerDown={onPull}
        >
          {pulling && <DayTag day={numberToDay(end)} />}
        </EndHandle>
      )}
    </Item>
  )
}

// PlannedBook
// Inputs: span, the planned book, the days given to it and its row;
// firstDay, the first day drawn; pulling, true while its bar is pulled;
// onOpen, called on a click, with true if it comes from a pointer; onPull,
// called when the pointer takes the cover (whole bar) or one end of the bar.
// Output: its cover, see-through, over a dashed bar. Its title and its days,
// or its month when it has no days yet, show under the mouse, with the
// keyboard and while it is pulled. With the keyboard, the days are changed
// in the book page.
// Effects: none besides calling the callbacks.
function PlannedBook({
  span: { book, start, end, row },
  firstDay,
  pulling,
  onOpen,
  onPull,
}: {
  span: PlacedSpan
  firstDay: number
  pulling: boolean
  onOpen: (book: Book, byPointer: boolean) => void
  onPull: (part: PulledPart, event: ReactPointerEvent) => void
}) {
  const { bandDayWidth, bandRowHeight } = useTheme().layout
  const dated = book.startDate !== undefined || book.endDate !== undefined
  const when = dated ? spanLabel({ book, start, end }) : monthLabel(start)
  return (
    <Item
      $faded={false}
      $raised={pulling}
      style={{
        left: (start - firstDay) * bandDayWidth,
        top: row * bandRowHeight,
        width: (end - start + 1) * bandDayWidth,
      }}
    >
      <PlannedBar />
      <PlannedButton
        type="button"
        aria-label={`${book.title}, ${when}, ${STATUS_LABELS[book.status]}`}
        onPointerDown={(e) => onPull('both', e)}
        // A click from the keyboard counts no press.
        onClick={(e) => onOpen(book, e.detail !== 0)}
      >
        <BookCover url={book.coverUrl} title={book.title} size="band" />
      </PlannedButton>
      <Reveal title={book.title} dates={when} open={pulling} />
      <PlannedHandle aria-hidden="true" $side="left" onPointerDown={(e) => onPull('start', e)} />
      <PlannedHandle aria-hidden="true" $side="right" onPointerDown={(e) => onPull('end', e)} />
    </Item>
  )
}

// Reveal
// Inputs: title and dates of a book; open, true to show them at all times.
// Output: a paper beside its cover, over the next books, under the mouse or
// with the keyboard. The pointer goes through it, to reach these books.
// Hidden from screen readers: the button of the book says the same.
// Effects: none.
function Reveal({ title, dates, open = false }: { title: string; dates: string; open?: boolean }) {
  return (
    <Revealed aria-hidden="true" $open={open}>
      <Name>{title}</Name>
      <Dates>{dates}</Dates>
    </Revealed>
  )
}

/**
 * Runs a function on every frame drawn by the browser.
 * In: the function, called with the seconds since the previous frame.
 * Out: a function that stops it. Effects: starts the loop.
 */
function everyFrame(run: (seconds: number) => void): () => void {
  let before = performance.now()
  let frame = requestAnimationFrame(function step(now) {
    run(Math.max(0, now - before) / 1000)
    before = now
    frame = requestAnimationFrame(step)
  })
  return () => cancelAnimationFrame(frame)
}

const Header = styled.div`
  display: flex;
  flex-wrap: wrap; /* in a narrow window, the buttons go under the title */
  align-items: flex-end;
  justify-content: space-between;
  row-gap: ${({ theme }) => theme.spacing.sm};
  margin-bottom: ${({ theme }) => theme.spacing.xs};
`

const Controls = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.sm};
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

const Rows = styled.ul`
  position: relative;
  margin: ${({ theme }) => theme.spacing.sm} 0 0;
  padding: 0;
  list-style: none;
`

// Above the next books when its title comes over them.
const Item = styled.li<{ $faded: boolean; $raised?: boolean }>`
  position: absolute;
  z-index: ${({ $raised }) => ($raised ? 2 : 'auto')};
  height: ${({ theme }) => theme.layout.bandBookHeight};
  opacity: ${({ theme, $faded }) => ($faded ? theme.opacity.dragSource : 1)};

  &:hover,
  &:has(:focus-visible) {
    z-index: 2;
  }
`

// Dashed bar over the planned days.
const PlannedBar = styled.span`
  position: absolute;
  box-sizing: border-box;
  inset: auto 0 0;
  height: ${({ theme }) => theme.layout.bandBarHeight};
  border: 1px dashed ${({ theme }) => theme.text.muted};
  border-radius: ${({ theme }) => theme.radii.pill};
  opacity: ${({ theme }) => theme.opacity.planned};
`

// The cover sits where the one of a reading does, inside its padding.
const PlannedButton = styled.button`
  position: relative;
  display: flex;
  align-items: center;
  width: ${({ theme }) => theme.layout.bandCoverRoom}px;
  height: ${({ theme }) => theme.layout.bandCardHeight};
  padding: ${({ theme }) => theme.spacing.xs};
  border: none;
  background: none;
  opacity: ${({ theme }) => theme.opacity.planned};
  cursor: grab;
  touch-action: none;
`

const Revealed = styled.span<{ $open: boolean }>`
  position: absolute;
  top: 0;
  left: ${({ theme }) => theme.layout.bandCoverRoom}px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  box-sizing: border-box;
  width: max-content;
  max-width: ${({ theme }) => theme.layout.bandBookMinWidth}px;
  height: ${({ theme }) => theme.layout.bandCardHeight};
  padding: 0 ${({ theme }) => theme.spacing.sm};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.surface.bandCard};
  box-shadow: ${({ theme }) => theme.shadows.peek};
  line-height: ${({ theme }) => theme.lineHeights.band};
  visibility: ${({ $open }) => ($open ? 'visible' : 'hidden')};
  pointer-events: none;

  ${Item}:hover &,
  ${Item}:has(:focus-visible) & {
    visibility: visible;
  }
`

// The bar covers the exact days of the reading; the title above may go past it.
const Strip = styled.span<{ $status: Book['status'] }>`
  position: absolute;
  inset: auto 0 0;
  height: ${({ theme }) => theme.layout.bandBarHeight};
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.pill};
  background: ${({ theme, $status }) => theme.bandTint[$status]};
`

// Its plain paper hides the month lines and the line of today behind the text.
const BookButton = styled.button`
  position: relative;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
  overflow: hidden;
  height: ${({ theme }) => theme.layout.bandCardHeight};
  padding: ${({ theme }) => theme.spacing.xs};
  border: none;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.surface.bandCard};
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: grab;
  /* A book only moves up and down: a finger still scrolls sideways. */
  touch-action: pan-x;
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

// Inside the bar: the next planned book often starts right after it. Shown
// under the mouse, and always on a touch screen.
const PlannedHandle = styled(EndHandle)<{ $side: 'left' | 'right' }>`
  right: ${({ $side }) => ($side === 'right' ? 0 : 'auto')};
  left: ${({ $side }) => ($side === 'left' ? 0 : 'auto')};
  max-width: 50%;

  @media (hover: hover) {
    opacity: 0;

    ${Item}:hover & {
      opacity: 1;
    }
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
