import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import styled from 'styled-components'
import { parseScrollPlace, type ScrollPlace, type StatisticsBookPageState } from '../app/listReturn'
import { bookPath, paths } from '../app/routes'
import { monthName } from '../domain/readingPlan'
import { firstYearRead, withoutDateSentence, yearSentence, yearStatistics, type Share } from '../domain/statistics'
import type { Book } from '../domain/types'
import { useTags } from '../hooks/useTags'
import { serifTitle } from '../theme/mixins'
import { CoverButton } from './CoverButton'
import { Icon } from './Icon'
import { IconButton } from './IconButton'

// ReadingStatistics
// Inputs: title, the heading shown beside the year; books, the whole library;
// year, the year asked for; currentYear; onYear, called with the year picked.
// How far the page was scrolled is read from the router's state.
// Output: the statistics of one year, whose arrows go from the first book read
// to the current year: a sentence, a line per month with the covers of the
// books read, faded without any, then the languages and the most frequent
// tags; at last, the number of books read without an end date. A click on a
// cover opens the page of the book.
// Effects: database (live read of the tags); navigation to the book page;
// scrolls the page when coming back.
export function ReadingStatistics({
  title,
  books,
  year: asked,
  currentYear,
  onYear,
}: {
  title: ReactNode
  books: readonly Book[]
  year: number
  currentYear: number
  onYear: (year: number) => void
}) {
  const tags = useTags()
  const navigate = useNavigate()
  const location = useLocation()
  const [place] = useState(() => parseScrollPlace(location.state))
  const root = useRef<HTMLDivElement>(null)
  const restored = useRef(false)
  const loaded = tags !== undefined

  const firstYear = firstYearRead(books, currentYear)
  const year = Math.min(currentYear, Math.max(firstYear, asked))
  const statistics = yearStatistics(books, tags ?? [], year)
  const withoutDate = withoutDateSentence(books)

  // Scrolls to where the page was, once, as soon as everything is there. The
  // window (<main>), shared by every page, scrolls, not the page itself.
  useLayoutEffect(() => {
    const scroller = root.current?.closest('main')
    if (!loaded || restored.current || !scroller) {
      return
    }
    restored.current = true
    scroller.scrollTop = place?.scroll ?? 0
  }, [loaded, place])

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
      <Header>
        {title}
        <Years>
          <IconButton
            type="button"
            aria-label="Année précédente"
            title="Année précédente"
            disabled={year <= firstYear}
            onClick={() => onYear(year - 1)}
          >
            <Icon name="back" />
          </IconButton>
          <Year aria-live="polite">{year}</Year>
          <IconButton
            type="button"
            aria-label="Année suivante"
            title="Année suivante"
            disabled={year >= currentYear}
            onClick={() => onYear(year + 1)}
          >
            <Icon name="forward" />
          </IconButton>
        </Years>
      </Header>
      {loaded ? (
        <>
          <Sentence>{yearSentence(statistics)}</Sentence>
          <Columns>
            <Months>
              {statistics.months.map(({ month, books: read }) => (
                <Month key={month}>
                  <MonthName $faded={read.length === 0}>{monthName(month)}</MonthName>
                  <Covers>
                    {read.map((book) => (
                      <CoverButton key={book.id} book={book} size="band" onOpen={openBook} />
                    ))}
                  </Covers>
                </Month>
              ))}
            </Months>
            <Shares>
              <ShareList title="Langues" shares={statistics.languages} total={statistics.books} />
              <ShareList title="Tags" shares={statistics.tags} total={statistics.books} />
            </Shares>
          </Columns>
          {withoutDate && <Note>{withoutDate}</Note>}
        </>
      ) : (
        <Note role="status">Chargement…</Note>
      )}
    </Statistics>
  )
}

// ShareList
// Inputs: title; shares, the languages or the tags; total, the number of
// books of the year.
// Output: each name with its number of books, over a bar as long as its part
// of the year; nothing without any share.
// Effects: none.
function ShareList({ title, shares, total }: { title: string; shares: readonly Share[]; total: number }) {
  if (shares.length === 0) {
    return null
  }
  return (
    <section aria-label={title}>
      <ShareTitle>{title}</ShareTitle>
      <ShareRows>
        {shares.map(({ key, name, count }) => (
          <li key={key}>
            <ShareLine>
              <span>{name}</span>
              <span>{count}</span>
            </ShareLine>
            <Bar style={{ width: `${(count / total) * 100}%` }} />
          </li>
        ))}
      </ShareRows>
    </section>
  )
}

const Statistics = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
`

const Header = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Years = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Year = styled.span`
  ${serifTitle}
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
`

const Sentence = styled.p`
  ${serifTitle}
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
`

const Columns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) ${({ theme }) => theme.layout.planTbrWidth};
  align-items: start;
  gap: ${({ theme }) => theme.spacing.lg};

  @media ${({ theme }) => theme.narrow.window} {
    grid-template-columns: minmax(0, 1fr);
  }
`

const Months = styled.ol`
  margin: 0;
  padding: 0;
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.notebook};
  background: ${({ theme }) => theme.surface.control};
  list-style: none;
`

const Month = styled.li`
  display: grid;
  grid-template-columns: ${({ theme }) => theme.layout.statisticsMonthWidth} minmax(0, 1fr);
  align-items: center;
  padding: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.md}`};

  & + & {
    border-top: 1px solid ${({ theme }) => theme.line.soft};
  }
`

const MonthName = styled.span<{ $faded: boolean }>`
  ${serifTitle}
  font-size: ${({ theme }) => theme.fontSizes.cover};
  opacity: ${({ theme, $faded }) => ($faded ? theme.opacity.emptyMonth : 1)};
`

const Covers = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Shares = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.lg};
`

const ShareTitle = styled.h2`
  ${serifTitle}
  margin: 0 0 ${({ theme }) => theme.spacing.sm};
  font-size: ${({ theme }) => theme.fontSizes.month};
`

const ShareRows = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  margin: 0;
  padding: 0;
  list-style: none;
`

const ShareLine = styled.div`
  display: flex;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.md};
  overflow-wrap: anywhere;
`

const Bar = styled.div`
  height: ${({ theme }) => theme.layout.bandBarHeight};
  border-radius: ${({ theme }) => theme.radii.pill};
  background: ${({ theme }) => theme.bandTint.lu};
`

const Note = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`
