import styled, { css } from 'styled-components'
import { nextFastener } from '../domain/sheetLayout'
import type { Fastener } from '../domain/types'
import { pickAt } from '../domain/variety'

/** French name of each fastener, read by screen readers. */
const FASTENER_NAMES: Readonly<Record<Fastener, string>> = {
  tape: 'scotch',
  ribbon: 'ruban',
  pin: 'punaise',
}

// Fastening
// Inputs: fastener, what holds the paper; position, the rank that gives
// its side and tilt; onChange, called with the next fastener on a click.
// Output: a piece of tape, a ribbon or a drawing pin on the top edge of the
// paper. A click replaces it with the next one, in a loop.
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
      $position={position}
      aria-label={`Attache : ${FASTENER_NAMES[fastener]}. Remplacer par : ${FASTENER_NAMES[next]}`}
      title={`Remplacer par : ${FASTENER_NAMES[next]}`}
      onClick={() => onChange(next)}
    >
      <Shape $fastener={fastener} $position={position} />
    </Holder>
  )
}

const Holder = styled.button<{ $position: number }>`
  position: absolute;
  z-index: 1;
  top: ${({ theme }) => theme.layout.tapeTop};
  left: ${({ theme, $position }) => pickAt(theme.layout.tapeLefts, $position)};
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${({ theme }) => theme.layout.tapeWidth};
  height: ${({ theme }) => theme.layout.tapeHeight};
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
`

const shapes: Readonly<Record<Fastener, ReturnType<typeof css>>> = {
  tape: css`
    width: 100%;
    height: 100%;
    background: ${({ theme }) => theme.paper.tape};
    box-shadow: ${({ theme }) => theme.shadows.tape};
  `,
  ribbon: css`
    width: 100%;
    height: ${({ theme }) => theme.layout.ribbonHeight};
    background: ${({ theme }) => theme.paper.ribbon};
    clip-path: ${({ theme }) => theme.edges.ribbon};
  `,
  pin: css`
    width: ${({ theme }) => theme.layout.pinSize};
    height: ${({ theme }) => theme.layout.pinSize};
    border-radius: ${({ theme }) => theme.radii.pill};
    background: ${({ theme }) => theme.paper.pin};
    box-shadow: ${({ theme }) => theme.shadows.pin};
  `,
}

const Shape = styled.span<{ $fastener: Fastener; $position: number }>`
  display: block;
  transform: ${({ theme, $position }) => pickAt(theme.transforms.tapes, $position)};
  ${({ $fastener }) => shapes[$fastener]}
`
