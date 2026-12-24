import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import styled from 'styled-components'
import { parseScrollPlace, type ScrollPlace, type StatisticsBookPageState } from '../app/listReturn'
import { bookPath, paths } from '../app/routes'
import { monthStatistics, parseMonth, withoutDateSentence, yearsRead, yearStatistics } from '../domain/statistics'
import type { Book } from '../domain/types'
import { useTags } from '../hooks/useTags'
import { MonthCard } from './MonthCard'
import { YearCard } from './YearCard'

// ReadingStatistics
// Inputs: title, the heading shown above the cards; books, the whole library;
// year, the year asked for, the current one when it has no card; month, the
// month asked for ('01' to '12'), else the whole year; currentYear; onShow,
// called with the year and, to open it, the month ('YYYY-MM') picked.
// How far the page was scrolled is read from the router's state.
// Output: the reading statistics as library cards: a tab per year, then the
// card of the year (see YearCard) or of the month (see MonthCard); at last,
// the number of books read without an end date. A click on a book opens its
// page.
// Effects: database (live read of the tags); navigation to the book page;
// scrolls the page: to its top for another card, to where it was when coming
// back.
export function ReadingStatistics({
  title,
  books,
  year: asked,
  month: askedMonth,
  currentYear,
  onShow,
}: {
  title: ReactNode
  books: readonly Book[]
  year: number
  month: string | null
  currentYear: number
  onShow: (year: number, month?: string) => void
}) {
  const tags = useTags()
  const navigate = useNavigate()
  const location = useLocation()
  const [place] = useState(() => parseScrollPlace(location.state))
  const root = useRef<HTMLDivElement>(null)
  const shown = useRef<string>(undefined) // the card on screen
  const loaded = tags !== undefined

  const years = yearsRead(books, currentYear)
  const year = years.includes(asked) ? asked : currentYear
  const month = parseMonth(askedMonth, year)
  const card = month ?? String(year)
  const withoutDate = withoutDateSentence(books)

  // Scrolls to where the page was, as soon as everything is there, then to the
  // top at each new card. The window (<main>), shared by every page, scrolls,
  // not the page itself.
  useLayoutEffect(() => {
    const scroller = root.current?.closest('main')
    if (!loaded || shown.current === card || !scroller) {
      return
    }
    scroller.scrollTop = shown.current === undefined ? (place?.scroll ?? 0) : 0
    shown.current = card
  }, [loaded, card, place])

  // openBook
  // In: the book clicked. Out: nothing.
  // Effects: navigation to its page, whose « Retour » leads back here. Notes
  // the place of this page on its own history entry first, for the browser's
  // « back ».
  function openBook(book: Book) {
    const left: ScrollPlace = { scroll: root.current?.closest('main')?.scrollTop ?? 0 }
    const state: StatisticsBookPageState = { timelineSearch: location.search, timelinePlace: left }
    void navigate(paths.timeline + location.search, { replace: true, state: left })
    void navigate(bookPath(book.id), { state })
  }

  return (
    <Statistics ref={root}>
      {title}
      {loaded ? (
        <>
          <div>
            <Guides role="group" aria-label="Année">
              {years.map((y) => (
                <Guide key={y} type="button" aria-pressed={y === year} onClick={() => onShow(y)}>
                  {y}
                </Guide>
              ))}
            </Guides>
            {month === undefined ? (
              <YearCard
                year={year}
                finished={year < currentYear}
                statistics={yearStatistics(books, tags, year)}
                onMonth={(m) => onShow(year, m)}
                onOpen={openBook}
              />
            ) : (
              <MonthCard
                month={month}
                statistics={monthStatistics(books, tags, month)}
                onMonth={(m) => onShow(year, m)}
                onYear={() => onShow(year)}
                onOpen={openBook}
              />
            )}
          </div>
          {withoutDate && <Note>{withoutDate}</Note>}
        </>
      ) : (
        <Note role="status">Chargement…</Note>
      )}
    </Statistics>
  )
}

const Statistics = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
`

const Guides = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacing.sm};
  padding-left: ${({ theme }) => `calc(${theme.layout.cardMarginWidth} + ${theme.layout.cardGutter})`};
`

// Tab standing out of a card: the one of the card shown is in front of its
// edge, as if both were cut in the same paper.
const Guide = styled.button`
  position: relative;
  margin-bottom: -1px;
  padding: ${({ theme }) => theme.layout.cardGuidePadding};
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-bottom: none;
  border-radius: ${({ theme }) => theme.radii.cardGuide};
  background: ${({ theme }) => theme.libraryCard.guide};
  color: ${({ theme }) => theme.text.main};
  font: inherit;
  cursor: pointer;

  &[aria-pressed='true'] {
    z-index: 2;
    border-bottom: ${({ theme }) => `${theme.layout.cardGuideLift} solid ${theme.libraryCard.paper}`};
    background: ${({ theme }) => theme.libraryCard.paper};
    font-weight: ${({ theme }) => theme.fontWeights.bold};
  }
`

const Note = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`
