import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react'
import styled, { useTheme } from 'styled-components'
import { bandMonths, bandSpan, dayLabel, monthLabel, placeOnRows, spanLabel, type BandSpan, type PlacedSpan } from '../domain/readingBand'
import { dayToNumber, numberToDay } from '../domain/readingDates'
import { STATUS_LABELS } from '../domain/status'
import type { Book } from '../domain/types'
import { BookCover } from './BookCover'
import { TextButton } from './Button'
import { Icon } from './Icon'
import { IconButton } from './IconButton'

/** dnd-kit id of the timeline as a drop target. */
export const BAND_ID = 'band'

/** What the page can ask the timeline during a drag. */
export interface ReadingBandHandle {
  /** In: a horizontal position in the browser window, in pixels.
   * Out: the day drawn there, 'YYYY-MM-DD'. Effects: none. */
  dayAt: (clientX: number) => string | undefined
}

// ReadingBand
// Inputs: books, the whole library; today, the current day; dropDay, the
// day under the book being dragged, if any; onOpen, called when the user
// clicks a book; ref, gives the page the day at a position (dayAt).
// Output: the horizontal timeline (« frise »): the months side by side,
// scrolled with the mouse or with the buttons above, a red line on today,
// and each dated book from its first to its last day, on as many rows as
// needed. A planned book can be dragged to other days.
// Effects: scrolls itself to today when it appears, and registers itself
// as a drop target with dnd-kit; the page saves the drops.
export function ReadingBand({
  books,
  today,
  dropDay,
  onOpen,
  ref,
}: {
  books: readonly Book[]
  today: string
  dropDay: string | undefined
  onOpen: (book: Book) => void
  ref?: Ref<ReadingBandHandle>
}) {
  const theme = useTheme()
  const dayWidth = theme.layout.bandDayWidth
  const scroller = useRef<HTMLDivElement | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const { setNodeRef, isOver } = useDroppable({ id: BAND_ID })

  const spans = books.map((b) => bandSpan(b, today)).filter((s): s is BandSpan => s !== undefined)
  const months = bandMonths(spans, today)
  const placed = placeOnRows(spans, Math.ceil(theme.layout.bandBookMinWidth / dayWidth))
  const firstDay = months[0]?.start ?? dayToNumber(today)
  const dayCount = months.reduce((sum, m) => sum + m.length, 0)
  const rowCount = placed.reduce<number>((max, p) => Math.max(max, p.row + 1), theme.layout.bandMinRows)
  const todayLeft = (dayToNumber(today) - firstDay) * dayWidth

  // Tells the page which day is drawn at a position: the track moves with
  // the scroll, so its own place on screen is enough.
  useImperativeHandle(ref, () => ({
    dayAt(clientX) {
      if (!track.current) {
        return undefined
      }
      const index = Math.floor((clientX - track.current.getBoundingClientRect().left) / dayWidth)
      return numberToDay(firstDay + Math.max(0, Math.min(index, dayCount - 1)))
    },
  }))

  // When the timeline appears, shows today. Later, if an older book adds
  // months on the left, shifts the scroll so that nothing seems to move.
  const shownFirstDay = useRef<number | null>(null)
  useLayoutEffect(() => {
    const element = scroller.current
    if (!element) {
      return
    }
    if (shownFirstDay.current === null) {
      element.scrollLeft = todayLeft - element.clientWidth / 3
    } else {
      element.scrollLeft += (shownFirstDay.current - firstDay) * dayWidth
    }
    shownFirstDay.current = firstDay
  }, [firstDay, todayLeft, dayWidth])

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
      >
        <Track ref={track} style={{ width: dayCount * dayWidth }}>
          <Months>
            {months.map((month) => (
              <Month key={month.start} style={{ width: month.length * dayWidth }}>
                <MonthName>{monthLabel(month.start)}</MonthName>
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
          {dropDay && (
            <DropMark style={{ left: (dayToNumber(dropDay) - firstDay) * dayWidth }}>{dayLabel(dayToNumber(dropDay))}</DropMark>
          )}
          <Rows style={{ height: rowCount * theme.layout.bandRowHeight }}>
            {placed.map((span) => (
              <BandBook key={span.book.id} span={span} firstDay={firstDay} onOpen={onOpen} />
            ))}
          </Rows>
        </Track>
      </Scroller>
    </section>
  )
}

// BandBook
// Inputs: span, the book, its days and its row; firstDay, the first day
// drawn; onOpen, called on a click.
// Output: a strip of paper as long as the reading, with the cover, title
// and dates of the book. Only a planned book (« à lire ») can be dragged:
// moving a real date by accident would falsify the past. With the
// keyboard, the dates are changed in the book preview.
// Effects: none besides calling onOpen.
function BandBook({ span, firstDay, onOpen }: { span: PlacedSpan; firstDay: number; onOpen: (book: Book) => void }) {
  const theme = useTheme()
  const { book, start, end, row } = span
  const planned = book.status === 'a_lire'
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: bandBookId(book.id), disabled: !planned })
  const { bandDayWidth, bandRowHeight } = theme.layout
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
        $movable={planned}
        title={book.title}
        aria-label={`${book.title}, ${STATUS_LABELS[book.status]}, ${spanLabel(span)}`}
        onPointerDown={listeners?.onPointerDown as React.PointerEventHandler | undefined}
        onClick={() => onOpen(book)}
      >
        <BookCover url={book.coverUrl} title={book.title} size="band" />
        <Text>
          <Name>{book.title}</Name>
          <Dates>{spanLabel(span)}</Dates>
        </Text>
      </BookButton>
    </Item>
  )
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

// Stays visible while its month is on screen.
const MonthName = styled.span`
  position: sticky;
  left: 0;
  display: inline-block;
  padding: ${({ theme }) => theme.spacing.xs} ${({ theme }) => theme.spacing.sm};
  font-family: ${({ theme }) => theme.fonts.title};
  font-size: ${({ theme }) => theme.fontSizes.icon};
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
  padding: ${({ theme }) => theme.spacing.xs};
  border-left: ${({ theme }) => theme.layout.bandMarkWidth} dashed ${({ theme }) => theme.line.strong};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  white-space: nowrap;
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

// The paper covers the exact days of the reading; the title may go past it.
const Strip = styled.span<{ $status: Book['status'] }>`
  position: absolute;
  inset: 0;
  border: 1px ${({ $status }) => ($status === 'a_lire' ? 'dashed' : 'solid')} ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $status }) => theme.bandTint[$status]};
`

const BookButton = styled.button<{ $movable: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
  min-width: 100%;
  width: ${({ theme }) => theme.layout.bandBookMinWidth}px;
  height: 100%;
  padding: ${({ theme }) => theme.spacing.xs};
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: ${({ $movable }) => ($movable ? 'grab' : 'pointer')};
  touch-action: ${({ $movable }) => ($movable ? 'none' : 'auto')};
`

const Text = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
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
