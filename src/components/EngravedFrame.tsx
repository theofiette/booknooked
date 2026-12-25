import styled from 'styled-components'
import { engraving, frame } from '../theme/whimsical/look'

// EngravedFrame
// Inputs: none.
// Output: the border of the window of the pages, of engraved foliage with a flower in each corner,
// between two golden lines. It fills its parent and never catches the
// mouse. The pattern is stretched a little, so that it is never cut.
// Effects: none.
export function EngravedFrame() {
  return (
    <Frame aria-hidden="true">
      <Corner />
      <Row />
      <Corner />
      <Side />
      <Middle />
      <Side $mirrored />
      <Corner />
      <Row $mirrored />
      <Corner />
    </Frame>
  )
}

const Frame = styled.div`
  position: absolute;
  isolation: isolate; /* its inner line stays under the stickers */
  inset: ${frame.margin};
  display: grid;
  grid-template: ${frame.band} minmax(0, 1fr) ${frame.band} / ${frame.band} minmax(0, 1fr) ${frame.band};
  border-radius: ${engraving.radius};
  outline: ${engraving.outerLine};
  overflow: hidden;
  pointer-events: none;
`

const Corner = styled.div`
  background: ${engraving.corner};
`

const Row = styled.div<{ $mirrored?: boolean }>`
  background: ${engraving.row};
  transform: ${({ $mirrored }) => ($mirrored ? 'scaleY(-1)' : 'none')};
`

const Side = styled.div<{ $mirrored?: boolean }>`
  background: ${engraving.side};
  transform: ${({ $mirrored }) => ($mirrored ? 'scaleX(-1)' : 'none')};
`

const Middle = styled.div`
  z-index: 1;
  outline: ${engraving.innerLine};
`
