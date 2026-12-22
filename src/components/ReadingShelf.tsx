import { Link } from 'react-router'
import styled from 'styled-components'
import { bookPath } from '../app/routes'
import type { Book } from '../domain/types'
import { BookCover } from './BookCover'

// ReadingShelf
// Inputs: books, the books being read, in display order.
// Output: the books side by side, each with a large cover, its title and
// its authors; the whole card is a link to the book page.
// Effects: navigation to the book page when a card is clicked.
export function ReadingShelf({ books }: { books: readonly Book[] }) {
  return (
    <List>
      {books.map((book) => (
        <li key={book.id}>
          <Card to={bookPath(book.id)}>
            <BookCover url={book.coverUrl} title={book.title} size="modal" />
            <Title>{book.title}</Title>
            <Authors>{book.authors.join(', ') || 'Auteur inconnu'}</Authors>
          </Card>
        </li>
      ))}
    </List>
  )
}

const List = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.lg};
  margin: 0;
  padding: 0;
  list-style: none;
`

// The card is as wide as its cover plus its own padding.
const Card = styled(Link)`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
  box-sizing: content-box;
  width: ${({ theme }) => theme.layout.coverModalWidth};
  padding: ${({ theme }) => theme.spacing.sm};
  border-radius: ${({ theme }) => theme.radii.md};
  color: inherit;
  text-decoration: none;

  &:hover,
  &:focus-visible {
    background: ${({ theme }) => theme.colors.surface};
  }
`

const Title = styled.span`
  overflow-wrap: anywhere;
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Authors = styled.span`
  overflow-wrap: anywhere;
  color: ${({ theme }) => theme.colors.textMuted};
`
