import styled, { css } from 'styled-components'
import { paths, type AppPath } from '../app/routes'
import { gingham, pageStickers, sticker, tapeTops, type StickerPlace } from '../theme/whimsical/look'

// PageStickers
// Inputs: page, the address of the page shown (paths.book for any book).
// Output: the stickers of this page, each page with its own places, glued on
// the edges of the window and on the wool beside it, and a piece of gingham
// tape, except on a book's page. They never catch the mouse; in a small
// window they shrink, and those that would hide something disappear.
// Effects: none.
export function PageStickers({ page }: { page: string }) {
  const places = Object.hasOwn(pageStickers, page) ? pageStickers[page as AppPath] : undefined
  if (!places) {
    return null
  }
  return (
    <Layer aria-hidden="true">
      {page !== paths.book && <Tape $top={tapeTops[page as AppPath]} />}
      {places.map((place) => (
        <Sticker key={place.image} src={place.image} alt="" $place={place} />
      ))}
    </Layer>
  )
}

const Layer = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
`

const Sticker = styled.img<{ $place: StickerPlace }>`
  position: absolute;
  filter: ${sticker.shadow};
  ${({ theme, $place }) => css`
    top: ${$place.top};
    right: ${$place.right};
    bottom: ${$place.bottom};
    left: ${$place.left};
    width: ${$place.width}px;
    max-width: ${$place.maxWidth};
    max-height: ${$place.maxHeight};
    object-fit: contain;
    object-position: left;
    transform: ${$place.transform};

    ${$place.narrow &&
    css`
      @media ${theme.narrow.window} {
        top: ${$place.narrow.top ?? $place.top};
        bottom: ${$place.narrow.bottom ?? $place.bottom};
        left: ${$place.narrow.left ?? $place.left};
        width: ${$place.narrow.width}px;
      }
    `}

    @media not all and ${$place.needs} {
      display: none;
    }
  `}
`

const Tape = styled.div<{ $top?: string }>`
  position: absolute;
  top: ${({ $top }) => $top};
  left: ${gingham.left};
  width: ${gingham.width};
  height: ${gingham.height};
  background: ${gingham.background};
  clip-path: ${gingham.edges};
  transform: ${gingham.tilt};
`
