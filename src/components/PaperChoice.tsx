import styled, { css } from 'styled-components'
import { PAPER_KINDS, type PaperKind } from '../domain/types'

/** French name of each paper. */
const PAPER_LABELS: Readonly<Record<PaperKind, string>> = {
  tint: 'Uni',
  ruled: 'Ligné',
  grid: 'Quadrillé',
  kraft: 'Kraft',
}

// PaperChoice
// Inputs: chosen, the current kind of paper; onChoose, called with the
// kind clicked.
// Output: a row of buttons, one per kind of paper, each printed like it;
// the current one is outlined.
// Effects: none besides calling onChoose.
export function PaperChoice({ chosen, onChoose }: { chosen: PaperKind; onChoose: (kind: PaperKind) => void }) {
  return (
    <Row role="group" aria-label="Type de papier">
      {PAPER_KINDS.map((kind) => (
        <Sample key={kind} type="button" $kind={kind} aria-pressed={kind === chosen} onClick={() => onChoose(kind)}>
          {PAPER_LABELS[kind]}
        </Sample>
      ))}
    </Row>
  )
}

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.xs};
`

const Sample = styled.button<{ $kind: PaperKind }>`
  padding: ${({ theme }) => `${theme.spacing.xs} ${theme.spacing.sm}`};
  border: ${({ theme }) => theme.layout.swatchBorderWidth} solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.sm};
  background-color: ${({ theme, $kind }) => theme.paper.colorOf[$kind]};
  color: ${({ theme }) => theme.text.main};
  font: inherit;
  font-size: ${({ theme }) => theme.fontSizes.small};
  cursor: pointer;
  ${({ theme, $kind }) =>
    $kind !== 'tint' &&
    css`
      background-image: ${theme.paper.samples[$kind]};
      background-size: ${$kind === 'grid' ? theme.paper.sampleGridSize : 'auto'};
    `}

  &[aria-pressed='true'] {
    border-color: ${({ theme }) => theme.action.background};
  }
`
