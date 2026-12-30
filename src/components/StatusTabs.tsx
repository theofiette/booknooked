import styled from 'styled-components'
import { BOOK_LIST_TABS, type BookListTab } from '../domain/bookList'
import { playGesture } from '../hooks/useSound'
import { statusRow } from '../theme/whimsical/look'

// StatusTabs
// Inputs: current, the selected tab; counts, the number of books in each
// tab; onChange, called with the tab the user picks.
// Output: the row of status tabs (Tous, En cours, Lus, DNF, À acheter,
// TBR), each with its number of books.
// Effects: sound; calls onChange.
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
        <Tab
          key={tab}
          type="button"
          role="tab"
          aria-selected={tab === current}
          onClick={() => {
            if (tab !== current) {
              playGesture('pick')
            }
            onChange(tab)
          }}
        >
          {label} <Count>{counts[tab]}</Count>
        </Tab>
      ))}
    </Row>
  )
}

/** A row of tabs, also used by the timeline page. */
export const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-self: flex-start;
  gap: ${({ theme }) => theme.spacing.md};
  padding: ${({ theme }) => theme.spacing.xs};
  /* Between two golden lines, on the page itself. */
  border: solid ${statusRow.line};
  border-width: ${statusRow.lineWidth};
`

// Old printed letters; the chosen one is highlighted with a marker.
export const Tab = styled.button`
  padding: ${statusRow.padding};
  border: none;
  border-radius: 0;
  background: none;
  color: ${({ theme }) => theme.text.main};
  font: inherit;
  font-family: ${({ theme }) => theme.fonts.title};
  font-size: ${statusRow.fontSize};
  cursor: pointer;
  transition: background ${({ theme }) => theme.motion.fade};

  &[aria-selected='true'] {
    background: ${statusRow.marker};
    font-weight: ${({ theme }) => theme.fontWeights.bold};
  }
`

const Count = styled.span`
  color: ${({ theme }) => theme.text.muted};
  font-weight: ${({ theme }) => theme.fontWeights.regular};
`
