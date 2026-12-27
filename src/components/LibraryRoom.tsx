import { useEffect, useEffectEvent, useId, useRef, useState, type KeyboardEvent } from 'react'
import styled, { css } from 'styled-components'
import { describePlace, tagLines, type Pose } from '../domain/shelves'
import type { Fabric } from '../domain/fabric'
import type { Book } from '../domain/types'
import { playGesture } from '../hooks/useSound'
import { serifTitle } from '../theme/mixins'
import { bookTag, overlay } from '../theme/room/look'
import type { Room } from '../theme/room/room'
import type { ChosenPlace } from '../theme/room/space'
import { Bookcase } from './Bookcase'

/** Arrows: steps to the right, shelves down. */
const STEPS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** Shown when a book cannot be turned. */
const NO_ROOM = 'Pas assez de place sur cette étagère pour tourner ce livre.'

/** How a book is put, for screen readers. */
const POSES: Readonly<Record<Pose, string>> = { standing: 'debout', lying: 'allongé', facing: 'de face' }

// LibraryRoom
// Inputs: books, the books of one year that have room, in reading order; label, their name
// for screen readers; onOpen, called when the user chooses a book;
// onArrange, called with the place of every book when one was moved, or of
// all the others when one was taken out, which tells if it was saved; onNear,
// called when the view comes close to the shelves (true) or moves away; rug,
// the fabric of the rug; onRug, called by a click on it. Nothing on screen
// tells that the rug can be clicked: it is a surprise.
// Output: a 3D room on a winter night, the books on its shelves. The view
// comes closer when the mouse is on the bookcase, then only moves along the
// shelves when the mouse is at the top or at the bottom of the window. A
// paper tag tells about the book under the mouse. A book can be dragged to
// another place, or out of the bookcase, and a right click turns it:
// standing, lying, cover out. While it is dragged, the right button or T turns it too. When
// its shelf is too full for that, a message says so until the user does
// something else. The
// books are also buttons that only the keyboard and screen readers find:
// Space takes a book, the arrows move it, Space puts it down, T turns it. Without 3D: the plain bookcase.
// Effects: loads the room (network) and draws it on the graphics card, 30
// times per second; the short sounds of the books taken, put down or turned.
export function LibraryRoom({
  books,
  label,
  onOpen,
  onArrange,
  onNear,
  rug,
  onRug,
}: {
  books: readonly Book[]
  label: string
  onOpen: (book: Book) => void
  onArrange: (places: ChosenPlace[]) => Promise<boolean>
  onNear: (near: boolean) => void
  rug: Fabric
  onRug: () => void
}) {
  const placeRef = useRef<HTMLDivElement>(null)
  const tagRef = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState<Room | null>(null)
  const [progress, setProgress] = useState(0)
  const [failed, setFailed] = useState(false)
  const [hovered, setHovered] = useState<number | null>(null)
  const [held, setHeld] = useState<string | null>(null) // by the keyboard: id of the book
  const [noRoom, setNoRoom] = useState(false) // the last turn was not possible
  const [spoken, setSpoken] = useState('') // for screen readers
  const helpId = useId()

  // Always the latest props, without starting the room again.
  const open = useEffectEvent((index: number) => {
    const book = books[index]
    if (book) {
      onOpen(book)
    }
  })
  const hover = useEffectEvent((index: number | null) => {
    setHovered(index)
    setNoRoom(false)
  })
  const refuseTurn = useEffectEvent((full: boolean) => {
    setNoRoom(full)
    if (full) {
      setSpoken(NO_ROOM)
    }
  })
  const arrange = useEffectEvent(async (places: ChosenPlace[]) => {
    setNoRoom(false)
    if (!(await onArrange(places))) {
      room?.showBooks(books) // back where they were
    }
  })
  const near = useEffectEvent((value: boolean) => onNear(value))
  const clickRug = useEffectEvent(() => onRug())

  useEffect(() => {
    let here = true
    let shown: Room | null = null
    let leave: ((now?: boolean) => void) | undefined
    const fail = (error: unknown) => {
      console.error('Could not show the 3D room', error)
      if (here) {
        setRoom(null)
        setFailed(true)
        near(false)
      }
    }
    // Apart from the rest of the app: three.js is only loaded here.
    import('../theme/room/keeper')
      .then(async ({ takeRoom, leaveRoom }) => {
        if (!here) {
          return
        }
        leave = leaveRoom
        const taken = await takeRoom((percent) => here && setProgress(percent))
        const place = placeRef.current
        const tag = tagRef.current
        if (!here || !place || !tag) {
          return
        }
        shown = taken
        place.append(taken.view)
        taken.start({
          tag,
          onHover: hover,
          onNoRoom: refuseTurn,
          onNear: near,
          onOpen: open,
          onArrange: (places) => void arrange(places),
          onRug: clickRug,
          onGesture: playGesture,
          onLost: () => {
            leaveRoom(true)
            fail('The graphics card stopped')
          },
        })
        setRoom(taken)
      })
      .catch(fail)
    return () => {
      here = false
      shown?.stop()
      shown?.view.remove()
      leave?.()
    }
  }, [])

  useEffect(() => {
    room?.showBooks(books)
  }, [room, books])

  useEffect(() => {
    room?.showRug(rug)
  }, [room, rug])

  // letGo
  // In: the book held by the keyboard, and whether it stays there. Out:
  // nothing. Effects: puts it down in the room (saved by onArrange), or back.
  function letGo(book: Book, keep: boolean) {
    const places = room?.putDown(keep)
    setHeld(null)
    if (places) {
      const where = describePlace(places, books.map((b) => b.title), books.indexOf(book))
      setSpoken(keep ? `${book.title} est déposé sur ${where}.` : `Déplacement de ${book.title} annulé.`)
    }
  }

  // moveByKey
  // In: a key pressed on a book, the book and its place in the list. Out:
  // nothing. Effects: takes, moves, puts down or puts back the book.
  function moveByKey(event: KeyboardEvent, book: Book, index: number) {
    if (!room) {
      return
    }
    setNoRoom(false)
    if (event.key === ' ') {
      event.preventDefault() // Space would open the book
      if (event.repeat) {
        return
      }
      if (held === book.id) {
        letGo(book, true)
      } else {
        room.pointAt(index)
        room.take(index)
        setHeld(book.id)
        setSpoken(`${book.title} est attrapé.`)
      }
      return
    }
    if (event.key.toLowerCase() === 't' && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const turned = room.turn(index)
      if (turned) {
        setSpoken(`${book.title} est ${POSES[turned[index]?.pose ?? 'standing']}.`)
      }
      return
    }
    if (held !== book.id) {
      return
    }
    const [right, down] = STEPS[event.key] ?? []
    if (right !== undefined && down !== undefined) {
      event.preventDefault()
      const places = room.carry(right, down)
      if (places) {
        setSpoken(`${book.title} est sur ${describePlace(places, books.map((b) => b.title), index)}.`)
      }
    } else if (event.key === 'Escape') {
      letGo(book, false)
    } else if (event.key === 'Enter') {
      event.preventDefault() // not while a book is in hand
    }
  }

  if (failed) {
    return (
      <Flat>
        <Bookcase books={books} label={label} onOpen={onOpen} />
      </Flat>
    )
  }

  const book = hovered === null ? undefined : books[hovered]
  return (
    <>
      <Place ref={placeRef} $ready={room !== null} aria-hidden="true" />
      {!room && <Wait role="status">Chargement… {progress} %</Wait>}
      <Books aria-label={label}>
        {books.map((b, i) => (
          <li key={b.id}>
            <button
              type="button"
              onFocus={(event) => event.target.matches(':focus-visible') && room?.pointAt(i)}
              onBlur={() => {
                setNoRoom(false)
                room?.pointAt(null)
                if (held === b.id) {
                  letGo(b, false)
                }
              }}
              onKeyDown={(event) => moveByKey(event, b, i)}
              onKeyUp={(event) => event.key === ' ' && event.preventDefault()}
              aria-describedby={helpId}
              onClick={() => onOpen(b)}
            >
              {[b.title, ...b.authors].join(', ')}
            </button>
          </li>
        ))}
      </Books>
      <Unseen id={helpId}>
        Pour déplacer un livre, appuyer sur Espace, puis utiliser les flèches. Appuyer de nouveau sur Espace pour le
        déposer, ou sur Échap pour annuler. Appuyer sur T pour le tourner : debout, allongé ou de face.
      </Unseen>
      <Unseen role="status">{spoken}</Unseen>
      {noRoom && <NoRoom aria-hidden="true">{NO_ROOM}</NoRoom>}
      {/* For the keyboard. It has no name on purpose: the rug is a surprise. */}
      <Hidden type="button" onClick={onRug} />
      <Tag ref={tagRef} $shown={book !== undefined} aria-hidden="true">
        {book && (
          <>
            <strong>{book.title}</strong>
            {tagLines(book).map((line) => (
              <small key={line}>{line}</small>
            ))}
          </>
        )}
      </Tag>
    </>
  )
}

const Place = styled.div<{ $ready: boolean }>`
  position: absolute;
  inset: 0;
  opacity: ${({ $ready }) => ($ready ? 1 : 0)};
  transition: opacity ${overlay.reveal};

  & canvas {
    display: block;
    width: 100%;
    height: 100%;
    outline: none;
  }
`

const Wait = styled.p`
  position: absolute;
  inset: 0;
  height: fit-content;
  margin: auto;
  text-align: center;
`

// Out of sight, but still there for the keyboard and for screen readers.
const outOfSight = css`
  position: absolute;
  overflow: hidden;
  width: 1px;
  height: 1px;
  margin: 0;
  padding: 0;
  clip-path: inset(50%);
  white-space: nowrap;
`

const Books = styled.ul`
  ${outOfSight}
  list-style: none;
`

const Unseen = styled.p`
  ${outOfSight}
`

// On the same paper as the tag of a book: readable over the spines.
const NoRoom = styled.p`
  position: absolute;
  right: 0;
  bottom: ${overlay.top};
  left: 0;
  width: fit-content;
  margin: 0 auto;
  padding: ${bookTag.padding};
  border-top: ${bookTag.border};
  background: ${bookTag.background};
  color: ${bookTag.text};
  filter: ${bookTag.shadow};
  pointer-events: none;
`

const Hidden = styled.button`
  ${outOfSight}
  border: none;
`

const Tag = styled.div<{ $shown: boolean }>`
  position: absolute;
  top: 0;
  left: 0;
  width: max-content;
  max-width: ${bookTag.maxWidth};
  padding: ${bookTag.padding};
  border-top: ${bookTag.border};
  background: ${bookTag.background};
  color: ${bookTag.text};
  filter: ${bookTag.shadow};
  opacity: ${({ $shown }) => ($shown ? 1 : 0)};
  transition: opacity ${bookTag.fade};
  pointer-events: none;

  & strong {
    ${serifTitle}
    display: block;
    font-size: ${bookTag.titleSize};
  }

  & small {
    display: block;
    margin-top: ${({ theme }) => theme.spacing.xs};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
`

const Flat = styled.div`
  position: absolute;
  inset: 0;
  overflow-y: auto;
  padding: ${overlay.flatPadding};
`
