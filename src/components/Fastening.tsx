import styled, { css } from 'styled-components'
import { nextFastener } from '../domain/sheetLayout'
import type { Fastener } from '../domain/types'
import { pickAt } from '../domain/variety'

/** French name of each fastener, read by screen readers. */
const FASTENER_NAMES: Readonly<Record<Fastener, string>> = {
  tape: 'scotch',
  pin: 'punaise',
  clip: 'trombone',
  binder: 'pince',
  staple: 'agrafe',
}

// Fastening
// Inputs: fastener, what holds the paper; position, the rank that gives
// its side and tilt; onChange, called with the next fastener on a click.
// Output: a piece of tape, a push pin, a paper clip, a binder clip or a
// staple on the top edge of the paper. A click replaces it with the next one, in a loop.
// Effects: none besides calling onChange.
export function Fastening({
  fastener,
  position,
  onChange,
}: {
  fastener: Fastener
  position: number
  onChange: (fastener: Fastener) => void
}) {
  const next = nextFastener(fastener)
  return (
    <Holder
      type="button"
      $fastener={fastener}
      $position={position}
      aria-label={`Attache : ${FASTENER_NAMES[fastener]}. Remplacer par : ${FASTENER_NAMES[next]}`}
      title={`Remplacer par : ${FASTENER_NAMES[next]}`}
      onClick={() => onChange(next)}
    >
      <Shape $fastener={fastener} $position={position} />
    </Holder>
  )
}

const Holder = styled.button<{ $fastener: Fastener; $position: number }>`
  position: absolute;
  z-index: 1;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  ${({ theme, $fastener, $position }) => {
    if ($fastener === 'tape') {
      return css`
        top: ${theme.layout.tapeTop};
        left: ${pickAt(theme.layout.tapeLefts, $position)};
        width: ${theme.layout.tapeWidth};
        height: ${theme.layout.tapeHeight};
      `
    }
    const { top, width, height } = theme.paper.fasteners[$fastener]
    const lefts = $fastener === 'clip' ? theme.layout.clipLefts : theme.layout.tapeLefts
    return css`
      top: ${top}px;
      left: ${pickAt(lefts, $position)};
      width: ${width}px;
      height: ${height}px;
    `
  }}
`

const Shape = styled.span<{ $fastener: Fastener; $position: number }>`
  display: block;
  width: 100%;
  height: 100%;
  transform: ${({ theme, $position }) => pickAt(theme.transforms.tapes, $position)};
  ${({ theme, $fastener, $position }) =>
    $fastener === 'tape'
      ? css`
          background: ${pickAt(theme.paper.tapes, $position)};
          box-shadow: ${theme.shadows.tape};
          clip-path: ${theme.edges.tape};
        `
      : css`
          background: ${theme.paper.fasteners[$fastener].image} center / 100% 100% no-repeat;
        `}
`
