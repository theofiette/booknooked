import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import styled, { css, useTheme } from 'styled-components'
import { keepOnPage, resizePlace, topLevel, type PageSpot } from '../domain/sheetLayout'
import type { PiecePlace } from '../domain/types'
import { pickAt, stableIndex } from '../domain/variety'
import { OutlineButton } from './Button'
import type { WindowPoint } from './FloatingPanel'

/** Something placed freely: a piece on the page, or a text on a paper. */
export interface BoardPiece {
  key: string // its key in the saved places
  kind: 'paper' | 'picture' | 'sticker' | 'text'
  label: string // its French name, for screen readers and the resize button
  content: ReactNode
}

/** Places shown before the database answers. */
interface Draft {
  source: object // the saved data they were computed from
  places: Record<string, PiecePlace>
}

/** A move or a resize in progress. */
interface Gesture {
  key: string
  action: 'move' | 'resize'
  // At the start, in pixels: the pointer (from the top left corner of the
  // board, which may scroll meanwhile), then the piece.
  pointerX: number
  pointerY: number
  left: number
  top: number
  width: number
  height: number
  places: Record<string, PiecePlace> | null // null until it really moves
  offPage: boolean // a sticker held above the page: dropped there, it goes back to the row
}

type Places = Readonly<Record<string, PiecePlace>>

const NO_PLACES: Places = {}

/** Distance from which a press becomes a drag, in pixels. */
const DRAG_DISTANCE = 4

/** Step of the arrow keys, in pixels. */
const KEY_STEP = 10

// FreeBoard
// Inputs: source, the saved data the places come from (the sheet or the
// paper): a new object means that a save has arrived; saved, the places
// of the pieces; pieces, what is on the board; added, the piece the user
// has just added, scrolled into view; lineHeight, the distance between the
// printed lines the pieces settle on, in pixels, if any; onPlace, called
// with the places that changed after a move or a resize; onUnstick, called
// with the key of a sticker dropped above the board; onEmptyClick, called
// with an empty place the user clicked, and where that is in the window.
// The page has both, a paper has neither.
// Output: a free surface: the page of the notebook, with its papers,
// pictures and stickers, or a paper with its texts. A piece is dragged by
// any part that is not a text or a button (a text alone on its paper moves
// with it, until it is resized), and resized by its bottom right corner; the arrow keys do the same on the piece itself and on the corner.
// Pieces not placed yet follow each other down the board; stickers not
// placed yet wait in a row above it, and go back there when they are
// dropped above the board. The piece last touched is on top. A click that
// closes a panel or leaves a text does nothing else. A button, only seen
// with the keyboard, stands for the click on an empty place.
// Effects: listens to the pointer during a drag, and scrolls to follow it;
// calls onPlace, onUnstick
// and onEmptyClick.
export function FreeBoard({
  source,
  saved = NO_PLACES,
  pieces,
  added = null,
  lineHeight,
  onPlace,
  onUnstick,
  onEmptyClick,
}: {
  source: object
  saved?: Places
  pieces: readonly BoardPiece[]
  added?: string | null
  lineHeight?: number
  onPlace: (places: Places) => void
  onUnstick?: (key: string) => void
  onEmptyClick?: (spot: PageSpot, at: WindowPoint) => void
}) {
  const theme = useTheme()
  const board = useRef<HTMLDivElement>(null)
  const elements = useRef(new Map<string, HTMLElement>())
  const [draft, setDraft] = useState<Draft | null>(null)
  const [gesture, setGesture] = useState<Gesture | null>(null)
  // The sticker moved with the keyboard: leaving the waiting row recreates
  // its elements, so it must take the focus again.
  const refocus = useRef<string | null>(null)

  const places: Places = gesture?.places ?? (draft?.source === source ? draft.places : saved)
  const laidOut = pieces.filter((p) => p.kind !== 'sticker')
  const waiting = pieces.filter((p) => p.kind === 'sticker' && !places[p.key])
  const glued = pieces.filter((p) => p.kind === 'sticker' && places[p.key])

  // allPlaces
  // In: nothing. Out: the current places, plus those of the pieces that
  // the board still laid out by itself, measured where they are now: once
  // one of them leaves, the others must not move up. Effects: none (reads
  // the page).
  function allPlaces(): Record<string, PiecePlace> {
    const all: Record<string, PiecePlace> = { ...places }
    const pageWidth = board.current?.clientWidth ?? 0
    for (const { key } of laidOut) {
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
    const isText = pieces.some((p) => p.key === key && p.kind === 'text')
    const page = {
      width: board.current?.clientWidth ?? 1,
      minPieceWidth: isText ? theme.layout.blockMinWidth : theme.layout.pieceMinWidth,
    }
    return { ...from, [key]: { ...resizePlace(place, width, height, page), level: topLevel(from, key) } }
  }

  // save
  // In: the new places. Out: nothing. Effects: shows them at once and
  // saves those that changed.
  function save(next: Record<string, PiecePlace>) {
    const changed = Object.fromEntries(Object.entries(next).filter(([key, place]) => saved[key] !== place))
    setDraft({ source, places: next })
    onPlace(changed)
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
    setDraft({ source, places: Object.fromEntries(Object.entries(places).filter(([k]) => k !== key)) })
    onUnstick?.(key)
  }

  // startGesture
  // In: the press, the piece and what it does. Out: nothing.
  // Effects: starts following the pointer.
  function startGesture(event: PointerEvent, key: string, action: Gesture['action']) {
    const element = elements.current.get(key)
    if (event.button !== 0 || !element || !board.current) {
      return
    }
    // Inside the board, the offsets ignore the tilt of the piece and of the
    // paper around it. A waiting sticker, outside, is not tilted itself.
    const page = board.current.getBoundingClientRect()
    const box = element.getBoundingClientRect()
    const inside = board.current.contains(element)
    setGesture({
      key,
      action,
      pointerX: event.clientX - page.left,
      pointerY: event.clientY - page.top,
      left: inside ? element.offsetLeft : box.left - page.left,
      top: inside ? element.offsetTop : box.top - page.top,
      width: element.offsetWidth,
      height: element.offsetHeight,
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
      if (!page) {
        return
      }
      const dx = event.clientX - page.left - gesture.pointerX
      const dy = event.clientY - page.top - gesture.pointerY
      if (!gesture.places && Math.hypot(dx, dy) < DRAG_DISTANCE) {
        return
      }
      const from = gesture.places ?? allPlaces()
      if (gesture.action === 'move') {
        const y = gesture.top + dy
        const next = moved(gesture.key, gesture.left + dx, y, gesture.width, from)
        const place = next[gesture.key]
        const offPage = isSticker(gesture.key) && event.clientY < page.top
        // Above the page, the sticker still follows the pointer.
        setGesture({ ...gesture, offPage, places: offPage && place ? { ...next, [gesture.key]: { ...place, y } } : next })
      } else {
        setGesture({ ...gesture, places: resized(gesture.key, gesture.width + dx, gesture.height + dy, from) })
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
      element.scrollIntoView({ block: 'nearest' })
    }
  }, [added, pieces])

  // True when the current press may open the menu of the page: it started
  // on an empty place, with nothing to close or to leave first. Listens
  // before the open panels do, while they can still be seen.
  const emptyPress = useRef(false)
  const listens = onEmptyClick !== undefined
  useEffect(() => {
    if (!listens) {
      return
    }
    const press = (event: globalThis.PointerEvent) => {
      const busy = document.querySelector('[data-panel]') !== null || document.activeElement?.matches('textarea, input')
      emptyPress.current = !busy && isEmpty(event.target)
    }
    window.addEventListener('pointerdown', press, true)
    return () => window.removeEventListener('pointerdown', press, true)
  }, [listens])

  // clickEmpty
  // In: the click. Out: nothing. Effects: on an empty place, calls
  // onEmptyClick.
  function clickEmpty(event: MouseEvent) {
    const page = board.current?.getBoundingClientRect()
    if (page && emptyPress.current && isEmpty(event.target)) {
      const x = (event.clientX - page.left) / page.width
      const at = { x: event.clientX, y: event.clientY }
      onEmptyClick?.({ x, y: Math.max(0, event.clientY - page.top), places: allPlaces() }, at)
    }
  }

  // addBelow
  // In: the button pressed. Out: nothing. Effects: calls
  // onEmptyClick with the place below every piece.
  function addBelow(button: HTMLElement) {
    const bottoms = laidOut.map(({ key }) => {
      const element = elements.current.get(key)
      return element ? element.offsetTop + element.offsetHeight : 0
    })
    const { left, bottom } = button.getBoundingClientRect()
    onEmptyClick?.({ x: 0, y: Math.max(0, ...bottoms), places: allPlaces() }, { x: left, y: bottom })
  }

  // usualWidth
  // In: the kind of a piece not placed yet and its rank among the pieces.
  // Out: its width, as a CSS value; nothing for a sticker, as wide as its
  // name. Effects: none.
  function usualWidth(kind: BoardPiece['kind'], rank: number): string | undefined {
    if (kind === 'sticker') {
      return undefined
    }
    if (kind === 'text') {
      return '100%'
    }
    return kind === 'picture' ? `${theme.layout.newPieceWidth * 100}%` : pickAt(theme.layout.paperWidths, rank)
  }

  // renderPiece
  // In: the piece and its rank among the papers. Out: the piece, at its
  // place if it has one. Effects: none.
  function renderPiece(piece: BoardPiece, rank: number) {
    const place = places[piece.key]
    // Alone and never moved, a text fills its paper: a click anywhere
    // writes, and its edges move the paper itself.
    const fills = piece.kind === 'text' && !place && laidOut.length === 1
    const top = place && lineHeight ? Math.round(place.y / lineHeight) * lineHeight : place?.y
    const style: CSSProperties = place
      ? {
          gridRow: 1,
          marginLeft: `${place.x * 100}%`,
          marginTop: top,
          width: place.width === undefined ? undefined : `${place.width * 100}%`,
          minHeight: piece.kind === 'picture' ? undefined : place.height,
          zIndex: place.level,
        }
      : {
          gridRow: rank + 2, // the first row holds every placed piece
          alignSelf: fills ? 'stretch' : undefined,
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
        $kind={piece.kind}
        $fills={fills}
        $tilt={piece.kind === 'paper' ? rank : stableIndex(piece.key, theme.transforms.papers.length)}
        $dragged={gesture?.key === piece.key && gesture.places !== null}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget) {
            handleKey(e, piece, 'move')
          }
        }}
        onPointerDown={(e) => {
          if (fills) {
            return
          }
          // A text moves on its paper, without moving the paper.
          e.stopPropagation()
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

  const surface = (
    <>
      {/* Kept while every sticker is on the page: it is where they come back. */}
      {onUnstick && (
        <WaitingRow $over={gesture?.offPage === true}>{waiting.map((piece) => renderPiece(piece, 0))}</WaitingRow>
      )}
      <Board ref={board} $onPaper={!onUnstick}>
        {laidOut.map(renderPiece)}
        {glued.map((piece) => renderPiece(piece, 0))}
      </Board>
    </>
  )
  if (!onEmptyClick) {
    return surface
  }
  return (
    <Page data-page onClick={clickEmpty}>
      <AddButton type="button" onClick={(e) => addBelow(e.currentTarget)}>
        Ajouter sur la page
      </AddButton>
      {surface}
    </Page>
  )
}

/**
 * Tells whether an element is an empty place of the page.
 * In: the element pressed or clicked. Out: true inside the page, but not on
 * a piece nor on a button. Effects: none.
 */
function isEmpty(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[data-page]') !== null && !target.closest('[data-piece], button')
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
const Board = styled.div<{ $onPaper: boolean }>`
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  align-content: start;
  flex: 1;
  ${({ $onPaper }) =>
    $onPaper
      ? css`
      /* The frames of the texts go past the board, so that the texts
         themselves stay in line with the title of the paper. */
      align-content: stretch;
      margin: -${({ theme }) => theme.layout.blockFrame};
      isolation: isolate;
    `
      : css`
      padding-bottom: ${({ theme }) => theme.layout.pageFreeSpace};
    `}
`

// The whole page of the notebook, edges included.
const Page = styled.div`
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: ${({ theme }) => theme.layout.pagePadding};
  cursor: pointer;
`

// Always there: nothing else tells that the page can be clicked.
const AddButton = styled(OutlineButton)`
  align-self: flex-start;
  margin-bottom: ${({ theme }) => theme.spacing.sm};

  /* No room beside the stamp: it goes below it. */
  @media ${({ theme }) => theme.narrow.window} {
    margin-top: ${({ theme }) => theme.narrow.stampSpace};
  }
`

const WaitingRow = styled.div<{ $over: boolean }>`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.sm} ${({ theme }) => theme.spacing.md};
  min-height: ${({ theme }) => theme.layout.stickerRowMinHeight};
  align-content: flex-start;
  margin: 0 ${({ theme }) => `${theme.layout.stampSpace} ${theme.spacing.lg}`} 0;
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme, $over }) => ($over ? theme.surface.dropZone : 'none')};

  /* The button above is already below the stamp. */
  @media ${({ theme }) => theme.narrow.window} {
    margin: ${({ theme }) => `0 0 ${theme.spacing.lg}`};
  }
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
  /* Only the triangle: the corner of a text comes close to its paper's. */
  clip-path: ${({ theme }) => theme.edges.corner};
  opacity: 0;
  cursor: nwse-resize;
  touch-action: none;

  &:focus-visible {
    opacity: 1;
  }
`

// Tags are close to each other: the one under the pointer comes to the
// front, so that its « remove » button is never behind another tag.
const stickerStyles = css`
  touch-action: none;

  &:hover {
    z-index: ${({ theme }) => theme.layout.frontLevel} !important;
  }
`

const Piece = styled.section<{
  $placed: boolean
  $right: boolean
  $kind: BoardPiece['kind']
  $fills: boolean
  $tilt: number
  $dragged: boolean
}>`
  position: relative;
  display: flex;
  flex-direction: column;
  grid-column: 1;
  justify-self: ${({ $placed, $right }) => (!$placed && $right ? 'end' : 'start')};
  max-width: 100%;
  cursor: ${({ $dragged }) => ($dragged ? 'grabbing' : 'grab')};
  /* The pointer selects no text while it drags a paper. */
  user-select: none;
  ${({ theme, $kind, $fills, $tilt, $dragged }) =>
    $kind === 'text'
      ? css`
          padding: ${theme.layout.blockFrame};
          border-radius: ${theme.radii.sm};
          outline: 1px dashed ${$dragged ? theme.line.soft : 'transparent'};
          outline-offset: -4px;

          &:hover,
          &:focus-within {
            outline-color: ${$fills ? 'transparent' : theme.line.soft};
          }

          &:focus-visible {
            outline: ${theme.layout.focusWidth} solid ${theme.line.strong};
          }
        `
      : css`
          filter: ${$dragged ? theme.shadows.paperLifted : theme.shadows.paper};
          ${$kind === 'sticker' ? stickerStyles : `transform: ${pickAt(theme.transforms.papers, $tilt)};`}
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
