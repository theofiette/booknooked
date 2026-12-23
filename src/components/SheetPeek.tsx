import styled, { css, useTheme } from 'styled-components'
import type { SheetPreview } from '../domain/sheetPreview'
import type { PaperKind } from '../domain/types'
import { stablePick } from '../domain/variety'
import { useImage } from '../hooks/useImages'
import { paperColor } from './Notebook'

// SheetPeek
// Inputs: preview, the piece at the top of the reading sheet; bookId, which
// gives the paper its fixed tilt; load, true once a picture is needed (it
// is not read before, the grid may hold many).
// Output: a small paper with the first lines of the text, on the same
// paper and color as in the sheet, or the top of the picture. It is hidden
// behind the cover: the card slides it out (see BookGrid). Decorative, so
// it is hidden from screen readers and lets the pointer through.
// Effects: database (reads the picture).
export function SheetPeek({ preview, bookId, load }: { preview: SheetPreview; bookId: string; load: boolean }) {
  const theme = useTheme()
  const picture = useImage(load && preview.kind === 'picture' ? preview.imageId : undefined)
  const tilt = stablePick(bookId, theme.transforms.papers)
  return (
    <PeekFrame aria-hidden="true">
      {preview.kind === 'picture' ? (
        <Photo $tilt={tilt}>{picture && <img src={picture} alt="" />}</Photo>
      ) : (
        <Paper
          $tilt={tilt}
          $kind={preview.paper}
          $color={paperColor(theme, preview.paper, preview.color, preview.tint)}
        >
          {preview.text}
        </Paper>
      )}
    </PeekFrame>
  )
}

// PeekFrame
// Inputs: children, the paper. Output: its place behind the cover.
// Exported so that the card can slide it. Effects: none.
export const PeekFrame = styled.span`
  position: absolute;
  z-index: -1;
  top: 0;
  right: ${({ theme }) => theme.layout.peekInset};
  left: ${({ theme }) => theme.layout.peekInset};
  height: ${({ theme }) => theme.layout.peekPaperHeight};
  visibility: hidden;
  pointer-events: none;
`

const sheetShape = css<{ $tilt: string }>`
  display: block;
  height: 100%;
  overflow: hidden;
  box-shadow: ${({ theme }) => theme.shadows.peek};
  transform: ${({ $tilt }) => $tilt};
`

const Photo = styled.span<{ $tilt: string }>`
  ${sheetShape}
  padding: ${({ theme }) => theme.layout.peekPhotoPadding};
  background: ${({ theme }) => theme.paper.photo};

  & > img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top;
  }
`

/** Print of each paper, at the size of the preview. */
const prints: Readonly<Record<PaperKind, ReturnType<typeof css>>> = {
  tint: css``,
  grid: css`
    background-image: ${({ theme }) => theme.paper.samples.grid};
    background-size: ${({ theme }) => theme.paper.sampleGridSize};
  `,
  ruled: css`
    padding-left: ${({ theme }) => theme.layout.peekRuledMargin};
    background-image: ${({ theme }) => theme.paper.peekRuled};
  `,
  kraft: css`
    background-image: ${({ theme }) => theme.paper.samples.kraft};
  `,
}

const Paper = styled.span<{ $tilt: string; $kind: PaperKind; $color: string }>`
  ${sheetShape}
  padding: ${({ theme }) => theme.layout.peekPadding};
  background-color: ${({ $color }) => $color};
  color: ${({ theme }) => theme.text.main};
  font-size: ${({ theme }) => theme.fontSizes.label};
  line-height: ${({ theme }) => theme.lineHeights.peek};
  overflow-wrap: anywhere;
  white-space: pre-line;
  ${({ $kind }) => prints[$kind]}
`
