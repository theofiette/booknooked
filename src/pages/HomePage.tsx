import { useState } from 'react'
import styled from 'styled-components'
import { Bookcase } from '../components/Bookcase'
import { BookPreviewModal } from '../components/BookPreviewModal'
import { Icon } from '../components/Icon'
import { IconButton } from '../components/IconButton'
import { PageTitle } from '../components/PageTitle'
import { yearShelves } from '../domain/home'
import { useBooks } from '../hooks/useBooks'
import { useTagCategories, useTags } from '../hooks/useTags'

// HomePage
// Inputs: none.
// Output: the home page (#/), the first one shown: the user's library for
// one year, as a bookcase holding the books finished that year. It opens
// on the current year; the arrows go through the years with books. A click
// on a book opens its preview.
// Effects: database (live reads; the preview saves its own changes).
export function HomePage() {
  const books = useBooks()
  const tags = useTags()
  const categories = useTagCategories()
  const [currentYear] = useState(() => new Date().getFullYear())
  const [chosenYear, setChosenYear] = useState(currentYear)
  const [openBookId, setOpenBookId] = useState<string | null>(null)

  if (!books || !tags || !categories) {
    return <Muted role="status">Chargement…</Muted>
  }

  const shelves = yearShelves(books, currentYear)
  // The chosen year can disappear when its last book changes date.
  const found = shelves.findIndex((s) => s.year === chosenYear)
  const index = found >= 0 ? found : shelves.findIndex((s) => s.year === currentYear)
  const shelf = shelves[index]
  const before = shelves[index - 1]
  const after = shelves[index + 1]
  const openBook = books.find((b) => b.id === openBookId)

  return (
    <Page>
      <Header>
        <PageTitle>Bibliothèque {shelf?.year}</PageTitle>
        <Years>
          <IconButton
            type="button"
            aria-label="Année précédente"
            title="Année précédente"
            disabled={!before}
            onClick={() => before && setChosenYear(before.year)}
          >
            <Icon name="back" />
          </IconButton>
          <IconButton
            type="button"
            aria-label="Année suivante"
            title="Année suivante"
            disabled={!after}
            onClick={() => after && setChosenYear(after.year)}
          >
            <Icon name="forward" />
          </IconButton>
        </Years>
      </Header>
      {shelf && (
        <Bookcase
          key={shelf.year}
          books={shelf.books}
          label={`Livres lus en ${shelf.year}`}
          onOpen={(book) => setOpenBookId(book.id)}
        />
      )}
      {shelf?.books.length === 0 && <Muted>Aucun livre terminé en {shelf.year} pour l’instant.</Muted>}

      {openBook && (
        <BookPreviewModal book={openBook} tags={tags} categories={categories} onClose={() => setOpenBookId(null)} />
      )}
    </Page>
  )
}

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.lg};

  /* The title's own margin is replaced by the gap above. */
  & h1 {
    margin-bottom: 0;
  }
`

const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.md};
`

const Years = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.sm};
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
`

const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`
