import styled from 'styled-components'
import type { Book } from '../domain/types'
import { BookCover } from './BookCover'

// FavoriteList
// Inputs: books, the favorites, in display order; onSelect, called with
// the book the user clicks.
// Output: a simple list, one row per book: small cover, title, authors.
// Effects: none besides calling onSelect.
export function FavoriteList({ books, onSelect }: { books: readonly Book[]; onSelect: (book: Book) => void }) {
  return (
    <List>
      {books.map((book) => (
        <li key={book.id}>
          <Row type="button" onClick={() => onSelect(book)}>
            <BookCover url={book.coverUrl} title={book.title} size="thumb" />
            <Text>
              <Title title={book.title}>{book.title}</Title>
              <Authors>{book.authors.join(', ') || 'Auteur inconnu'}</Authors>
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
  align-items: center;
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
  flex: 1;
  flex-direction: column;
  min-width: 0;
`

const Title = styled.span`
  overflow: hidden;
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  text-overflow: ellipsis;
  white-space: nowrap;
`

const Authors = styled.span`
  overflow: hidden;
  color: ${({ theme }) => theme.colors.textMuted};
  text-overflow: ellipsis;
  white-space: nowrap;
`
