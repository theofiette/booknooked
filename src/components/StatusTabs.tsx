import styled, { css } from 'styled-components'
import { BOOK_LIST_TABS, type BookListTab } from '../domain/bookList'
import { statusRow } from '../theme/whimsical/look'

// StatusTabs
// Inputs: current, the selected tab; counts, the number of books in each
// tab; onChange, called with the tab the user picks.
// Output: the row of status tabs (Tous, En cours, Lus, DNF, Voulus,
// TBR), each with its number of books.
// Effects: none besides calling onChange.
export function StatusTabs({
  current,
  counts,
  onChange,
}: {
  current: BookListTab
  counts: Readonly<Record<BookListTab, number>>
  onChange: (tab: BookListTab) => void
}) {
  return (
    <Row role="tablist" aria-label="Statut">
      {BOOK_LIST_TABS.map(({ tab, label }) => (
        <Tab key={tab} type="button" role="tab" aria-selected={tab === current} onClick={() => onChange(tab)}>
          {label} <Count>{counts[tab]}</Count>
        </Tab>
      ))}
    </Row>
  )
}

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-self: flex-start;
  gap: ${({ theme }) => theme.spacing.xs};
  padding: ${({ theme }) => theme.spacing.xs};
  border-radius: ${({ theme }) => theme.radii.segmented};
  background: ${({ theme }) => theme.surface.segmented};
  /* Between two golden lines, on the page itself. */
  ${({ theme }) =>
    theme.whimsical &&
    css`
      gap: ${theme.spacing.md};
      border: solid ${statusRow.line};
      border-width: ${statusRow.lineWidth};
      border-radius: 0;
      background: none;
    `}
`

const Tab = styled.button`
  padding: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.md}`};
  border: none;
  border-radius: ${({ theme }) => theme.radii.control};
  background: none;
  color: ${({ theme }) => theme.text.main};
  font: inherit;
  font-size: ${({ theme }) => theme.fontSizes.small};
  cursor: pointer;
  transition: background ${({ theme }) => theme.motion.fade};

  &[aria-selected='true'] {
    background: ${({ theme }) => theme.surface.segment};
    box-shadow: ${({ theme }) => theme.shadows.segment};
    font-weight: ${({ theme }) => theme.fontWeights.bold};
  }

  /* Old printed letters; the chosen one is highlighted with a marker. */
  ${({ theme }) =>
    theme.whimsical &&
    css`
      padding: ${statusRow.padding};
      border-radius: 0;
      font-family: ${theme.fonts.title};
      font-size: ${statusRow.fontSize};

      &[aria-selected='true'] {
        background: ${statusRow.marker};
        box-shadow: none;
      }
    `}
`

const Count = styled.span`
  color: ${({ theme }) => theme.text.muted};
  font-weight: ${({ theme }) => theme.fontWeights.regular};
`
