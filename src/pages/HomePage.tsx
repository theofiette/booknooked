import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import styled from 'styled-components'
import { bookPath } from '../app/routes'
import { Icon } from '../components/Icon'
import { IconButton } from '../components/IconButton'
import { LibraryRoom } from '../components/LibraryRoom'
import { PageTitle } from '../components/PageTitle'
import { parseYear, yearShelves } from '../domain/home'
import { useBooks } from '../hooks/useBooks'
import { overlay } from '../theme/room/look'

// HomePage
// Inputs: the year, read from the address (#/?annee=2025), so that « back »
// from a book finds it again; absent = the current year.
// Output: the home page (#/), the first one shown: a 3D reading room that
// fills the window, its shelves holding the books finished during one
// year. The arrows go through the years with books. A click on a book opens
// its page.
// Effects: database (live reads); navigation (address updates, book page).
export function HomePage() {
  const books = useBooks()
  const navigate = useNavigate()
  const [currentYear] = useState(() => new Date().getFullYear())
  const [params, setParams] = useSearchParams()
  const chosenYear = parseYear(params.get('annee')) ?? currentYear
  const [near, setNear] = useState(false)
  const shelves = useMemo(() => yearShelves(books ?? [], currentYear), [books, currentYear])

  // The chosen year can disappear when its last book changes date.
  const found = shelves.findIndex((s) => s.year === chosenYear)
  const index = found >= 0 ? found : shelves.findIndex((s) => s.year === currentYear)
  const shelf = shelves[index]
  const before = shelves[index - 1]
  const after = shelves[index + 1]

  // showYear
  // In: a year. Out: nothing. Effects: writes the year in the address, in
  // place of the last one: « back » does not go through the years.
  function showYear(year: number) {
    setParams(year === currentYear ? {} : { annee: String(year) }, { replace: true })
  }

  return (
    <Frame data-full-window>
      {books && shelf && (
        <LibraryRoom
          books={shelf.books}
          label={`Livres lus en ${shelf.year}`}
          onOpen={(book) => void navigate(bookPath(book.id))}
          onNear={setNear}
        />
      )}
      <Header $near={near}>
        <YearButton
          type="button"
          aria-label="Année précédente"
          title="Année précédente"
          disabled={!before}
          onClick={() => before && showYear(before.year)}
        >
          <Icon name="back" />
        </YearButton>
        <Title>{`Bibliothèque ${shelf?.year ?? ''}`.trim()}</Title>
        <YearButton
          type="button"
          aria-label="Année suivante"
          title="Année suivante"
          disabled={!after}
          onClick={() => after && showYear(after.year)}
        >
          <Icon name="forward" />
        </YearButton>
      </Header>
      {books && shelf?.books.length === 0 && (
        <Empty>Aucun livre terminé en {shelf.year} pour l’instant.</Empty>
      )}
    </Frame>
  )
}

// Fills the whole window of the pages, over its margins.
const Frame = styled.div`
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: ${overlay.background};
  color: ${overlay.text};

  & :focus-visible {
    outline-color: ${overlay.text};
  }
`

const Header = styled.header<{ $near: boolean }>`
  position: absolute;
  top: ${overlay.top};
  right: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${overlay.gap};
  isolation: isolate;
  text-shadow: ${overlay.textShadow};
  pointer-events: none;

  /* Keeps the title readable when the books come under it. */
  &::before {
    content: '';
    position: absolute;
    inset: ${overlay.veilInset};
    z-index: -1;
    background: ${overlay.veil};
    opacity: ${({ $near }) => ($near ? 1 : 0)};
    transition: opacity ${overlay.veilFade};
  }
`

const Title = styled(PageTitle)`
  min-width: ${overlay.titleMinWidth};
  margin: 0;
  font-size: ${overlay.titleSize};
  text-align: center;
`

const YearButton = styled(IconButton)`
  width: ${overlay.buttonSize};
  height: ${overlay.buttonSize};
  border-radius: ${({ theme }) => theme.radii.pill};
  background: ${overlay.button};
  color: inherit;
  font-size: ${overlay.iconSize};
  pointer-events: auto;

  &:hover:not(:disabled) {
    background: ${overlay.buttonHover};
    color: inherit;
  }

  &:disabled {
    opacity: ${overlay.buttonOff};
  }
`

const Empty = styled.p`
  position: absolute;
  top: ${overlay.emptyTop};
  right: 0;
  left: 0;
  max-width: ${overlay.emptyMaxWidth};
  margin: 0 auto;
  text-align: center;
  text-shadow: ${overlay.textShadow};
  pointer-events: none;
`
