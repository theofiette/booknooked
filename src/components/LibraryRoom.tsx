import { useEffect, useEffectEvent, useRef, useState } from 'react'
import styled, { css } from 'styled-components'
import { tagLines } from '../domain/shelves'
import type { Fabric } from '../domain/fabric'
import type { Book } from '../domain/types'
import { serifTitle } from '../theme/mixins'
import { bookTag, overlay } from '../theme/room/look'
import type { Room } from '../theme/room/room'
import { Bookcase } from './Bookcase'

// LibraryRoom
// Inputs: books, the books of one year in reading order; label, their name
// for screen readers; onOpen, called when the user chooses a book; onNear,
// called when the view comes close to the shelves (true) or moves away; rug,
// the fabric of the rug; onRug, called by a click on it. Nothing on screen
// tells that the rug can be clicked: it is a surprise.
// Output: a 3D room on a winter night, the books on its shelves. The view
// comes closer when the mouse is on the bookcase, and a paper tag tells
// about the book under it. The books are also buttons that only the
// keyboard and screen readers find. Without 3D: the plain bookcase.
// Effects: loads the room (network) and draws it on the graphics card, 30
// times per second.
export function LibraryRoom({
  books,
  label,
  onOpen,
  onNear,
  rug,
  onRug,
}: {
  books: readonly Book[]
  label: string
  onOpen: (book: Book) => void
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

  // Always the latest props, without starting the room again.
  const open = useEffectEvent((index: number) => {
    const book = books[index]
    if (book) {
      onOpen(book)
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
        place.append(taken.canvas)
        taken.start({
          tag,
          onHover: setHovered,
          onNear: near,
          onOpen: open,
          onRug: clickRug,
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
      shown?.canvas.remove()
      leave?.()
    }
  }, [])

  useEffect(() => {
    room?.showBooks(books)
  }, [room, books])

  useEffect(() => {
    room?.showRug(rug)
  }, [room, rug])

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
              onBlur={() => room?.pointAt(null)}
              onClick={() => onOpen(b)}
            >
              {[b.title, ...b.authors].join(', ')}
            </button>
          </li>
        ))}
      </Books>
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
