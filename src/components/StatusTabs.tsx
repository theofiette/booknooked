import styled from 'styled-components'
import { BOOK_LIST_TABS, type BookListTab } from '../domain/bookList'

// StatusTabs
// Inputs: current, the selected tab; counts, the number of books in each
// tab; onChange, called with the tab the user picks.
// Output: the row of status tabs (Tous, En cours, Lus, DNF, Voulus,
// À lire), each with its number of books.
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
  gap: ${({ theme }) => theme.spacing.xs};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
`

const Tab = styled.button`
  padding: ${({ theme }) => theme.spacing.sm} ${({ theme }) => theme.spacing.md};
  border: none;
  border-bottom: 2px solid transparent;
  background: none;
  color: ${({ theme }) => theme.colors.textMuted};
  font: inherit;
  cursor: pointer;

  &[aria-selected='true'] {
    border-bottom-color: ${({ theme }) => theme.colors.accent};
    color: ${({ theme }) => theme.colors.text};
    font-weight: ${({ theme }) => theme.fontWeights.bold};
  }
`

const Count = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: ${({ theme }) => theme.fontWeights.regular};
`
