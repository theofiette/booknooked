import styled from 'styled-components'
import { engraving, frames, type FrameKind } from '../theme/whimsical/look'

// EngravedFrame
// Inputs: of, what it borders: the window of the pages or the notebook.
// Output: a border of engraved foliage with a flower in each corner,
// between two golden lines. It fills its parent and never catches the
// mouse. The pattern is stretched a little, so that it is never cut.
// Effects: none.
export function EngravedFrame({ of }: { of: FrameKind }) {
  return (
    <Frame $kind={of} aria-hidden="true">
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

const Frame = styled.div<{ $kind: FrameKind }>`
  position: absolute;
  isolation: isolate; /* its inner line stays under the stickers */
  inset: ${({ $kind }) => frames[$kind].margin};
  display: grid;
  grid-template: ${({ $kind }) => `${frames[$kind].band} minmax(0, 1fr) ${frames[$kind].band} / ${frames[$kind].band} minmax(0, 1fr) ${frames[$kind].band}`};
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
