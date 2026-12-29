import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import styled from 'styled-components'
import type { HomeBookPageState } from '../app/listReturn'
import { bookPath } from '../app/routes'
import { Icon } from '../components/Icon'
import { IconButton } from '../components/IconButton'
import { LibraryRoom } from '../components/LibraryRoom'
import { PageTitle } from '../components/PageTitle'
import { placeInBookcase } from '../db/books'
import { fabricOfYear } from '../domain/fabric'
import { lastShelfYear, parseYear, yearShelves } from '../domain/home'
import { roomOfYear } from '../domain/room'
import { DEFAULT_SOUND } from '../domain/sound'
import type { Book } from '../domain/types'
import { useBooks } from '../hooks/useBooks'
import { useFabric } from '../hooks/useFabric'
import { useSound } from '../hooks/useSound'
import { overlay } from '../theme/room/look'
import { booksInCase, type ChosenPlace } from '../theme/room/space'

// HomePage
// Inputs: the year, read from the address (#/?annee=2025), so that « back »
// and « Retour » from a book find it again; absent = the current year.
// Output: the home page (#/), the first one shown: a 3D reading room, which
// depends on the year, that fills the window, its shelves holding the books finished during one
// year, as long as there is room, without those taken out on their page. The arrows go through the years since 2026; an arrow only shows
// when there is a year on its side. A click on a book opens its page, a
// book can be dragged to another place on the shelves, or out of them,
// and a click on the rug puts its fabric behind all the pages. A button in
// the corner cuts the sound or puts it back; it shows the sound as off until
// the first click, which is when the browser lets it be heard.
// Effects: database (live reads; the places of the books); navigation (address updates, book page);
// localStorage (the chosen fabric, the sound).
export function HomePage() {
  const books = useBooks()
  const navigate = useNavigate()
  const location = useLocation()
  const [currentYear] = useState(() => new Date().getFullYear())
  const [params, setParams] = useSearchParams()
  const chosenYear = parseYear(params.get('annee')) ?? currentYear
  const [near, setNear] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [, setFabric] = useFabric()
  const [{ audible, volume }, changeSound] = useSound()
  const shelves = useMemo(() => yearShelves(books ?? [], lastShelfYear(currentYear)), [books, currentYear])

  const soundAction = audible ? 'Couper le son' : 'Activer le son'

  // The address may hold a year without a bookcase.
  const found = shelves.findIndex((s) => s.year === chosenYear)
  const index = found >= 0 ? found : shelves.findIndex((s) => s.year === currentYear)
  const shelf = shelves[index]
  const room = roomOfYear(shelf?.year ?? currentYear)
  const shown = useMemo(() => booksInCase(shelf?.books ?? [], room), [shelf, room])
  const before = shelves[index - 1]
  const after = shelves[index + 1]

  // showYear
  // In: a year. Out: nothing. Effects: writes the year in the address, in
  // place of the last one: « back » does not go through the years.
  function showYear(year: number) {
    setParams(year === currentYear ? {} : { annee: String(year) }, { replace: true })
  }

  // openBook
  // In: the book clicked. Out: nothing.
  // Effects: navigation to its page, whose « Retour » leads back to this year.
  function openBook(book: Book) {
    const state: HomeBookPageState = { homeSearch: location.search }
    void navigate(bookPath(book.id), { state })
  }

  // arrange
  // In: the place of every book to keep in the bookcase. Out: a promise: true if they
  // were saved. The other books of the year stay out. Effects: database; shows an error if it fails.
  async function arrange(places: ChosenPlace[]): Promise<boolean> {
    setSaveFailed(false)
    try {
      const inside = new Set(places.map(({ id }) => id))
      const out = (shelf?.books ?? []).map(({ id }) => id).filter((id) => !inside.has(id))
      await placeInBookcase(places, out)
      return true
    } catch (error) {
      console.error('Could not save the bookcase', error)
      setSaveFailed(true)
      return false
    }
  }

  return (
    <Frame data-full-window>
      {books && shelf && (
        <LibraryRoom
          key={room} // another room is built from the start
          room={room}
          books={shown}
          label={`Livres lus en ${shelf.year}`}
          onOpen={openBook}
          onArrange={arrange}
          onNear={setNear}
          rug={fabricOfYear(shelf.year)}
          onRug={() => setFabric(fabricOfYear(shelf.year))}
        />
      )}
      {saveFailed && <Failed role="alert">La modification a échoué. Réessayer.</Failed>}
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
      <SoundButton
        type="button"
        aria-label={soundAction}
        title={soundAction}
        onClick={() => changeSound(audible ? { on: false } : { on: true, volume: volume || DEFAULT_SOUND.volume })}
      >
        <Icon name={audible ? 'soundOn' : 'soundOff'} />
      </SoundButton>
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

const Failed = styled.p`
  position: absolute;
  right: 0;
  bottom: ${overlay.top};
  left: 0;
  margin: 0;
  text-align: center;
  text-shadow: ${overlay.textShadow};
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

  /* No year on this side: hidden, but its room is kept so that the title
     stays in the center. */
  &:disabled {
    visibility: hidden;
  }
`

const SoundButton = styled(YearButton)`
  position: absolute;
  top: ${overlay.top};
  left: ${overlay.soundLeft};

  /* In a small window, the arrow of the year and the books take this corner. */
  @media ${({ theme }) => theme.narrow.window} {
    top: auto;
    right: ${overlay.soundLeft};
    bottom: ${overlay.top};
    left: auto;
  }
`
