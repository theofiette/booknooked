import styled, { css } from 'styled-components'
import { paths, type AppPath } from '../app/routes'
import { gingham, pageStickers, sticker, tapeTops, type StickerPlace } from '../theme/whimsical/look'

// PageStickers
// Inputs: page, the address of the page shown (paths.book for any book);
// scrolled, true once the page is no longer at its top.
// Output: the stickers of this page, glued on the edges of the window and
// on the wool beside it, and a piece of gingham tape,
// except on a book's page. They never catch the
// mouse; in a small window they shrink, and those that would hide something
// disappear, as do those of the top when the content goes under them.
// Effects: none.
export function PageStickers({ page, scrolled }: { page: string; scrolled: boolean }) {
  const places = Object.hasOwn(pageStickers, page) ? pageStickers[page as AppPath] : undefined
  if (!places) {
    return null
  }
  return (
    <Layer aria-hidden="true">
      {page !== paths.book && <Tape $top={tapeTops[page as AppPath]} />}
      {places.map((place) => (
        <Sticker key={place.image} src={place.image} alt="" $place={place} $gone={scrolled && place.atTop === true} />
      ))}
    </Layer>
  )
}

const Layer = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
`

const Sticker = styled.img<{ $place: StickerPlace; $gone: boolean }>`
  position: absolute;
  opacity: ${({ $gone }) => ($gone ? 0 : 1)};
  transition: opacity ${({ theme }) => theme.motion.fade};
  filter: ${sticker.shadow};
  ${({ $place }) => css`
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
