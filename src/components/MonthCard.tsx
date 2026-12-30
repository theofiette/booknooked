import styled from 'styled-components'
import { monthsOf } from '../domain/goals'
import { dayLabel } from '../domain/readingBand'
import { dayToNumber } from '../domain/readingDates'
import { monthName } from '../domain/readingPlan'
import type { MonthStatistics } from '../domain/statistics'
import { effectiveRating } from '../domain/status'
import type { Book } from '../domain/types'
import { capsLabel } from '../theme/mixins'
import { BookCover } from './BookCover'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { CardHalves, CardLink, CardStamp, LibraryCard, MarginRows, ShareFacts, TotalFacts } from './LibraryCard'
import { RatingStars } from './RatingStars'

// MonthCard
// Inputs: month, 'YYYY-MM'; statistics, of this month; onMonth, called with
// another month of the year; onYear, called to go back to the whole year;
// onOpen, called with the book clicked.
// Output: the library card of the month: its totals and tags, then its books
// as a loan slip: the day each one was finished, stamped in the margin, its
// cover, title and author, and its rating; « Le mieux noté » is stamped on the
// best rated one.
// Effects: none besides calling onMonth, onYear and onOpen.
export function MonthCard({
  month,
  statistics,
  onMonth,
  onYear,
  onOpen,
}: {
  month: string
  statistics: MonthStatistics
  onMonth: (month: string) => void
  onYear: () => void
  onOpen: (book: Book) => void
}) {
  const { books, pages, rating, best, tags } = statistics
  const year = month.slice(0, 4)
  const months = monthsOf(Number(year))
  const previous = months[months.indexOf(month) - 1]
  const next = months[months.indexOf(month) + 1]
  return (
    <LibraryCard
      call={[year, month.slice(5)]}
      title={`${monthName(month)} ${year}`}
      aside={
        <Nav>
          <IconButton
            type="button"
            aria-label="Mois précédent"
            title="Mois précédent"
            disabled={previous === undefined}
            onClick={() => previous !== undefined && onMonth(previous)}
          >
            <Icon name="back" />
          </IconButton>
          <CardLink type="button" onClick={onYear}>
            Toute l’année
          </CardLink>
          <IconButton
            type="button"
            aria-label="Mois suivant"
            title="Mois suivant"
            disabled={next === undefined}
            onClick={() => next !== undefined && onMonth(next)}
          >
            <Icon name="forward" />
          </IconButton>
        </Nav>
      }
    >
      {books.length === 0 ? (
        <Empty>Aucun livre lu.</Empty>
      ) : (
        <>
          <CardHalves>
            <TotalFacts books={books.length} pages={pages} rating={rating} />
            <ShareFacts title="Tags" shares={tags} />
          </CardHalves>
          <Labels aria-hidden="true">
            <span>Fini le</span>
            <span>Livre</span>
            <span>Note</span>
          </Labels>
          <MarginRows>
            {books.map((book, index) => {
              const stars = effectiveRating(book)
              return (
                <li key={book.id}>
                  <DateStamp $index={index}>{book.endDate && dayLabel(dayToNumber(book.endDate))}</DateStamp>
                  <Loan>
                    <BookButton type="button" onClick={() => onOpen(book)}>
                      <BookCover url={book.coverUrl} title={book.title} size="band" />
                      <span>
                        <BookTitle>{book.title}</BookTitle>
                        <Authors>{book.authors.join(', ')}</Authors>
                      </span>
                    </BookButton>
                    <Rating>
                      {book.id === best?.id && <CardStamp>Le mieux noté</CardStamp>}
                      {stars !== undefined && <RatingStars rating={stars} />}
                    </Rating>
                  </Loan>
                </li>
              )
            })}
          </MarginRows>
        </>
      )}
    </LibraryCard>
  )
}

const Nav = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Empty = styled.p`
  margin: ${({ theme }) => theme.spacing.md} 0 0;
`

// Names of the columns, laid out like the rows below.
const Labels = styled.div`
  ${capsLabel}
  display: grid;
  grid-template-columns: ${({ theme }) => theme.layout.cardMarginWidth} minmax(0, 1fr) auto;
  column-gap: ${({ theme }) => theme.layout.cardGutter};
  margin: ${({ theme }) => `${theme.spacing.lg} 0 0 calc(-1 * (${theme.layout.cardMarginWidth} + ${theme.layout.cardGutter}))`};
  padding-bottom: ${({ theme }) => theme.spacing.xs};
  border-bottom: 1px solid ${({ theme }) => theme.libraryCard.rule};

  & > :first-child {
    text-align: center;
  }
`

const DateStamp = styled.span<{ $index: number }>`
  color: ${({ theme }) => theme.libraryCard.date};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  text-align: center;
  text-transform: uppercase;
  white-space: nowrap;
  transform: ${({ theme, $index }) => theme.transforms.cardDates[$index % theme.transforms.cardDates.length]};
`

const Loan = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => `${theme.spacing.xs} ${theme.spacing.md}`};
`

const BookButton = styled.button`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  overflow-wrap: anywhere;
  cursor: pointer;
`

const BookTitle = styled.span`
  display: block;
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Authors = styled.span`
  display: block;
  color: ${({ theme }) => theme.text.muted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const Rating = styled.span`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};
  margin-left: auto;
`
