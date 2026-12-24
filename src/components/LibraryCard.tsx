import type { ReactNode } from 'react'
import styled from 'styled-components'
import { formatRating } from '../domain/bookList'
import type { Share } from '../domain/statistics'
import { capsLabel } from '../theme/mixins'

// LibraryCard
// Inputs: call, the two lines of the call number; title; aside, shown at the
// right of the title; children, the content.
// Output: a library index card: the call number left of the red line, the
// title over a double rule, the content, and the punched hole at the bottom.
// Effects: none.
export function LibraryCard({
  call,
  title,
  aside,
  children,
}: {
  call: readonly [string, string]
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <Punched>
      <Call aria-hidden="true">
        {call[0]}
        <br />
        {call[1]}
      </Call>
      <Head>
        <Title>{title}</Title>
        {aside}
      </Head>
      {children}
      <Hole />
    </Punched>
  )
}

// Facts
// Inputs: rows, names and values. Output: a ruled line for each one.
// Effects: none.
export function Facts({ rows }: { rows: readonly { key: string; name: string; value: string }[] }) {
  return (
    <Lines>
      {rows.map(({ key, name, value }) => (
        <Line key={key}>
          <dt>{name}</dt>
          <Value>{value}</Value>
        </Line>
      ))}
    </Lines>
  )
}

// TotalFacts
// Inputs: books, pages and rating, the totals of a year or a month; more,
// lines added below. Output: a line for each total that is known. Effects: none.
export function TotalFacts({
  books,
  pages,
  rating,
  more = [],
}: {
  books: number
  pages: number
  rating?: number
  more?: readonly { key: string; name: string; value: string }[]
}) {
  return (
    <Facts
      rows={[
        { key: 'books', name: 'Livres lus', value: String(books) },
        ...(pages > 0 ? [{ key: 'pages', name: 'Pages', value: pages.toLocaleString('fr-FR') }] : []),
        ...(rating !== undefined ? [{ key: 'rating', name: 'Note moyenne', value: formatRating(rating) }] : []),
        ...more,
      ]}
    />
  )
}

// ShareFacts
// Inputs: title; shares, the languages, the authors or the tags.
// Output: each name with its number of books; nothing without any share.
// Effects: none.
export function ShareFacts({ title, shares }: { title: string; shares: readonly Share[] }) {
  if (shares.length === 0) {
    return null
  }
  return (
    <section aria-label={title}>
      <CardLabel>{title}</CardLabel>
      <Facts rows={shares.map(({ key, name, count }) => ({ key, name, value: String(count) }))} />
    </section>
  )
}

/** Paper of a card, with its red line. Inputs: none. Output: the box; its
 * content starts right of the line. Effects: none. */
export const CardPaper = styled.div`
  position: relative;
  padding: ${({ theme }) =>
    `${theme.spacing.lg} ${theme.spacing.lg} ${theme.spacing.lg} calc(${theme.layout.cardMarginWidth} + ${theme.layout.cardGutter})`};
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.libraryCard};
  background: ${({ theme }) => {
    const x = theme.layout.cardMarginWidth
    const { margin, paper } = theme.libraryCard
    return `linear-gradient(90deg, transparent ${x}, ${margin} ${x} calc(${x} + 1px), transparent calc(${x} + 1px)), ${paper}`
  }};
  box-shadow: ${({ theme }) => theme.shadows.libraryCard};
`

/** Ruled rows that also use the margin, left of the red line. Inputs: none.
 * Output: a list; the first cell of a row goes in the margin. Effects: none. */
export const MarginRows = styled.ol`
  margin: 0 0 0 ${({ theme }) => `calc(-1 * (${theme.layout.cardMarginWidth} + ${theme.layout.cardGutter}))`};
  padding: 0;
  list-style: none;

  & > li {
    display: grid;
    grid-template-columns: ${({ theme }) => theme.layout.cardMarginWidth} minmax(0, 1fr);
    align-items: center;
    column-gap: ${({ theme }) => theme.layout.cardGutter};
    min-height: ${({ theme }) => theme.layout.cardRowMinHeight};
    padding: ${({ theme }) => theme.spacing.sm} 0;
    border-bottom: 1px solid ${({ theme }) => theme.libraryCard.rule};
  }

  & > li:last-child {
    border-bottom: none;
  }
`

/** Two halves side by side, or stacked in a narrow card. Inputs: none.
 * Output: the grid. Effects: none. */
export const CardHalves = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(${({ theme }) => theme.layout.cardFactsMinWidth}, 1fr));
  gap: ${({ theme }) => `${theme.spacing.md} ${theme.spacing.xl}`};
  margin-top: ${({ theme }) => theme.spacing.md};
`

/** Name of a part of a card. Inputs: none. Output: the heading. Effects: none. */
export const CardLabel = styled.h3`
  ${capsLabel}
  margin: 0 0 ${({ theme }) => theme.spacing.xs};
`

/** Ink stamp. Inputs: $large, for the date of a year. Output: the tilted,
 * framed text. Effects: none. */
export const CardStamp = styled.span<{ $large?: boolean }>`
  flex: none;
  padding: ${({ theme, $large }) => ($large ? theme.layout.cardDatePadding : theme.layout.cardStampPadding)};
  border: ${({ theme }) => theme.layout.cardStampBorder} solid currentColor;
  border-radius: ${({ theme }) => theme.radii.libraryCard};
  color: ${({ theme }) => theme.libraryCard.stamp};
  font-size: ${({ theme, $large }) => ($large ? theme.fontSizes.cardDate : theme.fontSizes.cardStamp)};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  letter-spacing: ${({ theme }) => theme.letterSpacing.card};
  text-transform: uppercase;
  transform: ${({ theme }) => theme.transforms.cardStamp};
`

/** Text of a card that can be clicked, underlined. Inputs: none. Output: the
 * button. Effects: none. */
export const CardLink = styled.button`
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: ${({ theme }) => theme.spacing.xs};
  cursor: pointer;
`

const Punched = styled(CardPaper)`
  padding-bottom: ${({ theme }) => theme.layout.cardFootHeight};
`

const Call = styled.span`
  position: absolute;
  top: ${({ theme }) => theme.spacing.lg};
  left: 0;
  width: ${({ theme }) => theme.layout.cardMarginWidth};
  letter-spacing: ${({ theme }) => theme.letterSpacing.card};
  text-align: center;
`

const Head = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.sm};
  min-height: ${({ theme }) => theme.layout.cardHeadMinHeight};
  padding-bottom: ${({ theme }) => theme.spacing.sm};
  border-bottom: 3px double ${({ theme }) => theme.line.soft};
`

const Title = styled.h2`
  margin: 0;
  font-family: ${({ theme }) => theme.fonts.body};
  font-size: ${({ theme }) => theme.fontSizes.cardTitle};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  letter-spacing: ${({ theme }) => theme.letterSpacing.label};
  text-transform: uppercase;
`

const Hole = styled.span`
  position: absolute;
  bottom: ${({ theme }) => theme.layout.cardHoleBottom};
  left: 50%;
  width: ${({ theme }) => theme.layout.cardHoleSize};
  height: ${({ theme }) => theme.layout.cardHoleSize};
  border-radius: 50%;
  background: ${({ theme }) => theme.surface.windowSolid};
  box-shadow: ${({ theme }) => theme.shadows.cardHole};
  transform: translateX(-50%);
`

const Lines = styled.dl`
  margin: 0;
`

const Line = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.sm};
  padding: ${({ theme }) => theme.spacing.xs} 0;
  border-bottom: 1px solid ${({ theme }) => theme.libraryCard.rule};
  overflow-wrap: anywhere;
`

const Value = styled.dd`
  flex: none;
  max-width: 70%;
  margin: 0;
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  text-align: right;
`
