import { useId, useState } from 'react'
import styled from 'styled-components'
import { BookPreviewModal } from '../components/BookPreviewModal'
import { FavoriteList } from '../components/FavoriteList'
import { PageTitle } from '../components/PageTitle'
import { ReadingShelf } from '../components/ReadingShelf'
import { homeSections } from '../domain/home'
import { useBooks } from '../hooks/useBooks'
import { useTagCategories, useTags } from '../hooks/useTags'

// HomePage
// Inputs: none.
// Output: the home page (#/), the first one shown. « En cours »: the
// books being read, in large; a click opens their page. The section is
// hidden when there is none. Then « Favoris »: the read books with a
// heart, as a simple list, or a message when there is none; a click opens
// the book preview.
// Effects: database (live reads; the preview saves status and favorite);
// navigation to a book page.
export function HomePage() {
  const books = useBooks()
  const tags = useTags()
  const categories = useTagCategories()
  const [openBookId, setOpenBookId] = useState<string | null>(null)
  const readingId = useId()
  const favoritesId = useId()

  if (!books || !tags || !categories) {
    return (
      <Page>
        <PageTitle>Accueil</PageTitle>
        <Muted role="status">Chargement…</Muted>
      </Page>
    )
  }

  const { reading, favorites } = homeSections(books)
  // Looked up in every book, not only in the favorites: removing the heart
  // inside the preview must not close it.
  const openBook = books.find((b) => b.id === openBookId)

  return (
    <Page>
      <PageTitle>Accueil</PageTitle>
      {reading.length > 0 && (
        <Section aria-labelledby={readingId}>
          <SectionTitle id={readingId}>En cours</SectionTitle>
          <ReadingShelf books={reading} />
        </Section>
      )}
      <Section aria-labelledby={favoritesId}>
        <SectionTitle id={favoritesId}>Favoris</SectionTitle>
        {favorites.length > 0 ? (
          <FavoriteList books={favorites} onSelect={(book) => setOpenBookId(book.id)} />
        ) : (
          <Muted>Aucun favori pour l’instant. Mets un cœur sur un livre lu pour le retrouver ici.</Muted>
        )}
      </Section>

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
  max-width: ${({ theme }) => theme.layout.contentMaxWidth};

  /* The title's own margin is replaced by the gap above. */
  & h1 {
    margin-bottom: 0;
  }
`

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const SectionTitle = styled.h2`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.textMuted};
`
