import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import styled, { css, useTheme } from 'styled-components'
import { keepOnPage, removePlace, resizePlace, setPlaces, topLevel } from '../domain/sheetLayout'
import type { PiecePlace, ReadingSheet } from '../domain/types'
import { pickAt, stableIndex } from '../domain/variety'

/** Something glued on the page. */
export interface BoardPiece {
  key: string // see domain/sheetLayout.ts
  kind: 'paper' | 'picture' | 'sticker'
  label: string // its French name, for screen readers and the resize button
  content: ReactNode
}

/** Places shown before the database answers. */
interface Draft {
  sheet: ReadingSheet // the sheet they were computed from
  places: Record<string, PiecePlace>
}

/** A move or a resize in progress. */
interface Gesture {
  key: string
  action: 'move' | 'resize'
  startX: number // pointer at the start, to tell a drag from a click
  startY: number
  grabX: number // pointer relative to the piece's top left corner (move)
  grabY: number // or to its bottom right corner (resize)
  width: number // of the piece, in pixels
  places: Record<string, PiecePlace> | null // null until it really moves
  offPage: boolean // a sticker held above the page: dropped there, it goes back to the row
}

type Places = Readonly<Record<string, PiecePlace>>

/** Distance from which a press becomes a drag, in pixels. */
const DRAG_DISTANCE = 4

/** Step of the arrow keys, in pixels. */
const KEY_STEP = 10

// SheetBoard
// Inputs: sheet, the reading sheet (for the places); pieces, what is glued
// on it; added, the piece the user has just added, scrolled into view;
// onSave, called with a change of the sheet when a piece was moved
// or resized.
// Output: the free page of the notebook. A piece is dragged by any part
// that is not a text or a button, and resized by its bottom right corner;
// the arrow keys do the same on the piece itself and on the corner. Papers not
// placed yet follow each other down the page; stickers not placed yet wait
// in a row above it, and go back there when they are dropped above the
// page. The piece last touched is on top.
// Effects: listens to the pointer during a drag, and scrolls to follow it;
// calls onSave.
export function SheetBoard({
  sheet,
  pieces,
  added,
  onSave,
}: {
  sheet: ReadingSheet
  pieces: readonly BoardPiece[]
  added: string | null
  onSave: (change: (sheet: ReadingSheet) => ReadingSheet) => void
}) {
  const theme = useTheme()
  const board = useRef<HTMLDivElement>(null)
  const elements = useRef(new Map<string, HTMLElement>())
  const [draft, setDraft] = useState<Draft | null>(null)
  const [gesture, setGesture] = useState<Gesture | null>(null)
  // The sticker moved with the keyboard: leaving the waiting row recreates
  // its elements, so it must take the focus again.
  const refocus = useRef<string | null>(null)

  const saved: Places = sheet.places ?? {}
  const places: Places = gesture?.places ?? (draft?.sheet === sheet ? draft.places : saved)
  const papers = pieces.filter((p) => p.kind !== 'sticker')
  const waiting = pieces.filter((p) => p.kind === 'sticker' && !places[p.key])
  const glued = pieces.filter((p) => p.kind === 'sticker' && places[p.key])

  // allPlaces
  // In: nothing. Out: the current places, plus those of the papers that
  // the page still laid out by itself, measured where they are now: once
  // one of them leaves, the others must not move up. Effects: none (reads
  // the page).
  function allPlaces(): Record<string, PiecePlace> {
    const all: Record<string, PiecePlace> = { ...places }
    const pageWidth = board.current?.clientWidth ?? 0
    for (const { key } of papers) {
      const element = elements.current.get(key)
      if (!all[key] && element && pageWidth > 0) {
        all[key] = {
          x: element.offsetLeft / pageWidth,
          y: element.offsetTop,
          width: element.offsetWidth / pageWidth,
          level: topLevel(all, key),
        }
      }
    }
    return all
  }

  // moved
  // In: the piece, the wanted left and top in pixels, its width and the
  // starting places. Out: the places with this one moved, on top of the
  // others. Effects: none (reads the page).
  function moved(key: string, left: number, top: number, width: number, from: Places): Record<string, PiecePlace> {
    const pageWidth = board.current?.clientWidth ?? 1
    const place = { ...from[key], x: left / pageWidth, y: top, level: topLevel(from, key) }
    return { ...from, [key]: keepOnPage(place, width / pageWidth) }
  }

  // resized
  // In: the piece, the wanted size in pixels and the starting places.
  // Out: the places with this one resized, on top. Effects: none (reads
  // the page).
  function resized(key: string, width: number, height: number, from: Places): Record<string, PiecePlace> {
    const place = from[key]
    if (!place) {
      return { ...from }
    }
    const page = { width: board.current?.clientWidth ?? 1, minPieceWidth: theme.layout.pieceMinWidth }
    return { ...from, [key]: { ...resizePlace(place, width, height, page), level: topLevel(from, key) } }
  }

  // save
  // In: the new places. Out: nothing. Effects: shows them at once and
  // saves those that changed.
  function save(next: Record<string, PiecePlace>) {
    const changed = Object.fromEntries(Object.entries(next).filter(([key, place]) => saved[key] !== place))
    setDraft({ sheet, places: next })
    onSave((current) => setPlaces(current, changed))
  }

  // isSticker
  // In: a piece key. Out: true for a tag sticker. Effects: none.
  function isSticker(key: string): boolean {
    return pieces.some((p) => p.key === key && p.kind === 'sticker')
  }

  // unstick
  // In: the key of a sticker. Out: nothing. Effects: puts it back in the
  // waiting row at once, and saves.
  function unstick(key: string) {
    setDraft({ sheet, places: Object.fromEntries(Object.entries(places).filter(([k]) => k !== key)) })
    onSave((current) => removePlace(current, key))
  }

  // startGesture
  // In: the press, the piece and what it does. Out: nothing.
  // Effects: starts following the pointer.
  function startGesture(event: PointerEvent, key: string, action: Gesture['action']) {
    const element = elements.current.get(key)
    if (event.button !== 0 || !element) {
      return
    }
    // The pieces are tilted around their center: only the center of the
    // tilted box is where it would be without the tilt.
    const box = element.getBoundingClientRect()
    const width = element.offsetWidth
    const height = element.offsetHeight
    const left = box.left + box.width / 2 - width / 2
    const top = box.top + box.height / 2 - height / 2
    const corner = action === 'resize'
    setGesture({
      key,
      action,
      startX: event.clientX,
      startY: event.clientY,
      grabX: event.clientX - left - (corner ? width : 0),
      grabY: event.clientY - top - (corner ? height : 0),
      width,
      places: null,
      offPage: false,
    })
  }

  // Follows the pointer in the whole window during a gesture. The effect
  // runs again at each move: it only swaps the three listeners.
  useEffect(() => {
    if (!gesture) {
      return
    }
    const follow = (event: globalThis.PointerEvent) => {
      const page = board.current?.getBoundingClientRect()
      const far = Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) >= DRAG_DISTANCE
      if (!page || (!gesture.places && !far)) {
        return
      }
      const from = gesture.places ?? allPlaces()
      const x = event.clientX - page.left - gesture.grabX
      const y = event.clientY - page.top - gesture.grabY
      if (gesture.action === 'move') {
        const next = moved(gesture.key, x, y, gesture.width, from)
        const place = next[gesture.key]
        const offPage = isSticker(gesture.key) && event.clientY < page.top
        // Above the page, the sticker still follows the pointer.
        setGesture({ ...gesture, offPage, places: offPage && place ? { ...next, [gesture.key]: { ...place, y } } : next })
      } else {
        const place = from[gesture.key]
        const left = (place?.x ?? 0) * page.width
        setGesture({ ...gesture, places: resized(gesture.key, x - left, y - (place?.y ?? 0), from) })
      }
      scrollNear(board.current, event.clientY, theme.layout.dragScrollEdge)
    }
    const drop = () => {
      if (gesture.places && gesture.offPage) {
        unstick(gesture.key)
      } else if (gesture.places) {
        save(gesture.places)
      }
      setGesture(null)
    }
    const cancel = () => setGesture(null)
    window.addEventListener('pointermove', follow)
    window.addEventListener('pointerup', drop)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', follow)
      window.removeEventListener('pointerup', drop)
      window.removeEventListener('pointercancel', cancel)
    }
  })

  // handleKey
  // In: the key press, the piece and what the arrows do. Out: nothing.
  // Effects: on an arrow, moves or resizes the piece by a step and saves;
  // a sticker moved up from the top of the page goes back to the row.
  function handleKey(event: KeyboardEvent, piece: BoardPiece, action: Gesture['action']) {
    const steps: Partial<Record<string, readonly [number, number]>> = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    }
    const step = steps[event.key]
    const element = elements.current.get(piece.key)
    if (!step || !element) {
      return
    }
    event.preventDefault()
    const [dx, dy] = step
    const from = allPlaces()
    if (action === 'resize') {
      save(resized(piece.key, element.offsetWidth + dx, element.offsetHeight + dy, from))
      return
    }
    const pageWidth = board.current?.clientWidth ?? 1
    const place = from[piece.key]
    if (piece.kind === 'sticker' && step[1] < 0 && (!place || place.y === 0)) {
      if (place) {
        refocus.current = piece.key
        unstick(piece.key)
      }
      return
    }
    if (!place) {
      refocus.current = piece.key
    }
    save(moved(piece.key, (place?.x ?? 0) * pageWidth + dx, (place?.y ?? 0) + dy, element.offsetWidth, from))
  }

  useEffect(() => {
    if (refocus.current) {
      elements.current.get(refocus.current)?.focus()
      refocus.current = null
    }
  }, [places])

  // Shows the piece just added, once it is on the page.
  const shown = useRef<string | null>(null)
  useEffect(() => {
    const element = added === null ? undefined : elements.current.get(added)
    if (element && shown.current !== added) {
      shown.current = added
      element.scrollIntoView({ block: 'center' })
    }
  }, [added, pieces])

  // usualWidth
  // In: the kind of a piece not placed yet and its rank among the papers.
  // Out: its width, as a CSS value; nothing for a sticker, as wide as its
  // name. Effects: none.
  function usualWidth(kind: BoardPiece['kind'], rank: number): string | undefined {
    if (kind === 'sticker') {
      return undefined
    }
    return kind === 'picture' ? theme.layout.newPictureWidth : pickAt(theme.layout.paperWidths, rank)
  }

  // renderPiece
  // In: the piece and its rank among the papers. Out: the piece, at its
  // place if it has one. Effects: none.
  function renderPiece(piece: BoardPiece, rank: number) {
    const place = places[piece.key]
    const style: CSSProperties = place
      ? {
          gridRow: 1,
          marginLeft: `${place.x * 100}%`,
          marginTop: place.y,
          width: place.width === undefined ? undefined : `${place.width * 100}%`,
          minHeight: piece.kind === 'paper' ? place.height : undefined,
          zIndex: place.level,
        }
      : {
          gridRow: rank + 2, // the first row holds every placed piece
          width: usualWidth(piece.kind, rank),
        }
    return (
      <Piece
        key={piece.key}
        ref={(element) => {
          if (element) {
            elements.current.set(piece.key, element)
          } else {
            elements.current.delete(piece.key)
          }
        }}
        aria-label={piece.label}
        data-piece
        tabIndex={0}
        style={style}
        $placed={place !== undefined}
        $right={rank % 2 === 1}
        $sticker={piece.kind === 'sticker'}
        $tilt={piece.kind === 'paper' ? rank : stableIndex(piece.key, theme.transforms.papers.length)}
        $dragged={gesture?.key === piece.key && gesture.places !== null}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget) {
            handleKey(e, piece, 'move')
          }
        }}
        onPointerDown={(e) => {
          if (!isControl(e.target)) {
            startGesture(e, piece.key, 'move')
          }
        }}
      >
        {piece.content}
        {piece.kind !== 'sticker' && (
          <Corner
            type="button"
            aria-label={`Changer la taille de ${piece.label} (flèches du clavier)`}
            title="Changer la taille"
            onPointerDown={(e) => {
              e.stopPropagation()
              startGesture(e, piece.key, 'resize')
            }}
            onKeyDown={(e) => handleKey(e, piece, 'resize')}
          />
        )}
      </Piece>
    )
  }

  return (
    <>
      {/* Kept while every sticker is on the page: it is where they come back. */}
      {waiting.length + glued.length > 0 && (
        <WaitingRow $over={gesture?.offPage === true}>{waiting.map((piece) => renderPiece(piece, 0))}</WaitingRow>
      )}
      <Board ref={board}>
        {papers.map(renderPiece)}
        {glued.map((piece) => renderPiece(piece, 0))}
      </Board>
    </>
  )
}

/**
 * Tells whether a press is meant for a control rather than for the paper.
 * In: the element pressed. Out: true for a text field, a button, a link….
 * Effects: none.
 */
function isControl(target: EventTarget): boolean {
  return target instanceof Element && target.closest('textarea, input, button, a, select') !== null
}

/**
 * Scrolls the page a little when the pointer drags something near its top
 * or bottom edge.
 * In: an element of the page, the pointer's height and the size of the
 * edge. Out: nothing. Effects: scrolls the closest scrolling parent.
 */
function scrollNear(element: HTMLElement | null, clientY: number, edge: number): void {
  const scroller = element?.closest('main')
  if (!scroller) {
    return
  }
  const box = scroller.getBoundingClientRect()
  if (clientY > box.bottom - edge) {
    scroller.scrollBy(0, edge / 4)
  } else if (clientY < box.top + edge) {
    scroller.scrollBy(0, -edge / 4)
  }
}

// Every placed piece is in the same cell of the grid, moved by its
// margins: the page grows by itself down to the lowest piece. The papers
// not placed yet have a row each, below.
const Board = styled.div`
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
`

const WaitingRow = styled.div<{ $over: boolean }>`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.sm} ${({ theme }) => theme.spacing.md};
  min-height: ${({ theme }) => theme.layout.stickerRowMinHeight};
  margin-bottom: ${({ theme }) => theme.spacing.lg};
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme, $over }) => ($over ? theme.surface.dropZone : 'none')};
`

const Corner = styled.button`
  position: absolute;
  z-index: 1;
  right: 0;
  bottom: 0;
  width: ${({ theme }) => theme.layout.cornerSize};
  height: ${({ theme }) => theme.layout.cornerSize};
  padding: 0;
  border: none;
  background: ${({ theme }) => theme.paper.corner};
  opacity: 0;
  cursor: nwse-resize;
  touch-action: none;

  &:focus-visible {
    opacity: 1;
  }
`

const Piece = styled.section<{
  $placed: boolean
  $right: boolean
  $sticker: boolean
  $tilt: number
  $dragged: boolean
}>`
  position: relative;
  display: flex;
  flex-direction: column;
  grid-column: 1;
  justify-self: ${({ $placed, $right }) => (!$placed && $right ? 'end' : 'start')};
  max-width: 100%;
  filter: ${({ theme, $dragged }) => ($dragged ? theme.shadows.paperLifted : theme.shadows.paper)};
  cursor: ${({ $dragged }) => ($dragged ? 'grabbing' : 'grab')};
  /* The pointer selects no text while it drags a paper. */
  user-select: none;
  ${({ $sticker, $tilt }) =>
    $sticker
      ? css`
          touch-action: none;
        `
      : css`
          transform: ${({ theme }) => pickAt(theme.transforms.papers, $tilt)};
        `}

  &:hover > ${Corner} {
    opacity: 1;
  }

  /* The paper being written on, or whose panel is open, comes to the front. */
  &:has([data-paper-panel]),
  &:focus-visible,
  &:has(:focus-visible) {
    z-index: ${({ theme }) => theme.layout.frontLevel} !important;
  }
`
