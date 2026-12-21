import type { ReactNode } from 'react'
import styled from 'styled-components'
import { publicationYear } from '../domain/book'
import type { BookSearchResult } from '../services/googleBooks'
import { BookCover } from './BookCover'

// SearchResultList
// Inputs: results, the books found; canSelect, tells whether a result can
// still be clicked (not when it is already in the library or being
// saved); renderStatus, the line shown under a result (e.g. « Ajouté ✓ »,
// or nothing); onSelect, called with the book the user clicks.
// Output: one row per book: cover, title, authors, year and status line.
// Effects: none besides calling onSelect.
export function SearchResultList({
  results,
  canSelect,
  renderStatus,
  onSelect,
}: {
  results: readonly BookSearchResult[]
  canSelect: (result: BookSearchResult) => boolean
  renderStatus: (result: BookSearchResult) => ReactNode
  onSelect: (result: BookSearchResult) => void
}) {
  return (
    <List>
      {results.map((result) => {
        const status = renderStatus(result)
        return (
          <Item key={result.googleBooksId}>
            <Row type="button" disabled={!canSelect(result)} onClick={() => onSelect(result)}>
              <BookCover url={result.coverUrl} title={result.title} size="thumb" />
              <Text>
                <Title>{result.title}</Title>
                <Muted>{result.authors.join(', ') || 'Auteur inconnu'}</Muted>
                {publicationYear(result.publishedDate) && (
                  <Muted>{publicationYear(result.publishedDate)}</Muted>
                )}
              </Text>
            </Row>
            {status && <Status>{status}</Status>}
          </Item>
        )
      })}
    </List>
  )
}

const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
  margin: 0;
  padding: 0;
  list-style: none;
`

const Item = styled.li`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};
`

const Row = styled.button`
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.md};
  min-width: 0;
  padding: ${({ theme }) => theme.spacing.sm};
  border: none;
  border-radius: ${({ theme }) => theme.radii.md};
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:enabled:hover,
  &:enabled:focus-visible {
    background: ${({ theme }) => theme.colors.surface};
  }

  &:disabled {
    cursor: default;
  }
`

const Text = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
`

const Title = styled.span`
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Muted = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const Status = styled.span`
  flex-shrink: 0;
  font-size: ${({ theme }) => theme.fontSizes.small};
`
