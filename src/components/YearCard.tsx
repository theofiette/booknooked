import styled from 'styled-components'
import { monthName } from '../domain/readingPlan'
import { busiestLabel, type YearStatistics } from '../domain/statistics'
import type { Book } from '../domain/types'
import { CoverButton } from './CoverButton'
import { CardHalves, CardLabel, CardLink, CardPaper, CardStamp, LibraryCard, MarginRows, ShareFacts, TotalFacts } from './LibraryCard'

// YearCard
// Inputs: year; finished, whether the year is over; statistics, of this year;
// onMonth, called with the month picked ('YYYY-MM'); onOpen, called with the
// book clicked.
// Output: the library card of the year, stamped « 31 déc. » once it is over:
// its totals, its best rated books, its languages, authors and tags; then a
// second card, a line per month with the covers of the books read, faded
// without any.
// Effects: none besides calling onMonth and onOpen.
export function YearCard({
  year,
  finished,
  statistics,
  onMonth,
  onOpen,
}: {
  year: number
  finished: boolean
  statistics: YearStatistics
  onMonth: (month: string) => void
  onOpen: (book: Book) => void
}) {
  const { books, pages, rating, busiest, best, languages, authors, tags, months } = statistics
  return (
    <Cards>
      <LibraryCard
        call={['LEC', String(year)]}
        title={`Lectures de l’année ${year}`}
        aside={finished && <CardStamp $large>31 déc. {year}</CardStamp>}
      >
        {books === 0 ? (
          <Empty>Aucun livre lu.</Empty>
        ) : (
          <>
            <CardHalves>
              <TotalFacts
                books={books}
                pages={pages}
                rating={rating}
                more={busiest && [{ key: 'busiest', name: 'Mois le plus lu', value: busiestLabel(busiest) }]}
              />
              {best.length > 0 && (
                <section aria-label="Les mieux notés">
                  <CardLabel>Les mieux notés</CardLabel>
                  <Covers>
                    {best.map((book) => (
                      <CoverButton key={book.id} book={book} size="plan" onOpen={onOpen} />
                    ))}
                  </Covers>
                </section>
              )}
            </CardHalves>
            <Lists>
              <ShareFacts title="Langues" shares={languages} />
              <ShareFacts title="Auteurs" shares={authors} />
              <ShareFacts title="Tags" shares={tags} />
            </Lists>
          </>
        )}
      </LibraryCard>
      <MonthsPaper>
        <MarginRows>
          {months.map(({ month, books: read }) => (
            <li key={month}>
              <MonthLink type="button" $faded={read.length === 0} onClick={() => onMonth(month)}>
                {monthName(month)}
              </MonthLink>
              <Covers>
                {read.map((book) => (
                  <CoverButton key={book.id} book={book} size="band" onOpen={onOpen} />
                ))}
              </Covers>
            </li>
          ))}
        </MarginRows>
      </MonthsPaper>
    </Cards>
  )
}

const Cards = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
`

const Empty = styled.p`
  margin: ${({ theme }) => theme.spacing.md} 0 0;
`

const Lists = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(${({ theme }) => theme.layout.cardListMinWidth}, 1fr));
  gap: ${({ theme }) => `${theme.spacing.md} ${theme.spacing.lg}`};
  margin-top: ${({ theme }) => theme.spacing.lg};
`

const Covers = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.sm};
`

const MonthsPaper = styled(CardPaper)`
  padding-top: ${({ theme }) => theme.spacing.sm};
  padding-bottom: ${({ theme }) => theme.spacing.sm};
`

const MonthLink = styled(CardLink)<{ $faded: boolean }>`
  justify-self: start;
  margin-left: ${({ theme }) => theme.spacing.md};
  opacity: ${({ theme, $faded }) => ($faded ? theme.opacity.emptyMonth : 1)};
`
