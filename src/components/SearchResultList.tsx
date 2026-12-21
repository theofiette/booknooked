import styled from 'styled-components'
import { publicationYear } from '../domain/book'
import type { BookSearchResult } from '../services/googleBooks'
import { BookCover } from './BookCover'

// SearchResultList
// Inputs: results, the books found; onSelect, called with the book the
// user clicks.
// Output: one row per book: cover, title, authors and year.
// Effects: none besides calling onSelect.
export function SearchResultList({
  results,
  onSelect,
}: {
  results: readonly BookSearchResult[]
  onSelect: (result: BookSearchResult) => void
}) {
  return (
    <List>
      {results.map((result) => (
        <li key={result.googleBooksId}>
          <Row type="button" onClick={() => onSelect(result)}>
            <BookCover url={result.coverUrl} title={result.title} size="thumb" />
            <Text>
              <Title>{result.title}</Title>
              <Muted>{result.authors.join(', ') || 'Auteur inconnu'}</Muted>
              {publicationYear(result.publishedDate) && (
                <Muted>{publicationYear(result.publishedDate)}</Muted>
              )}
            </Text>
          </Row>
        </li>
      ))}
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

const Row = styled.button`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.md};
  width: 100%;
  padding: ${({ theme }) => theme.spacing.sm};
  border: none;
  border-radius: ${({ theme }) => theme.radii.md};
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: ${({ theme }) => theme.colors.surface};
  }
`

const Text = styled.span`
  display: flex;
  flex-direction: column;
`

const Title = styled.span`
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Muted = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`
