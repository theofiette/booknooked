import styled from 'styled-components'

// ColorSwatches
// Inputs: colors, the CSS color of each key stored in the data; chosen, the
// current key, if any; onChoose, called with the key clicked.
// Output: a row of color swatches; the chosen one is outlined.
// Effects: none besides calling onChoose.
export function ColorSwatches<K extends string>({
  colors,
  chosen,
  onChoose,
}: {
  colors: Readonly<Record<K, string>>
  chosen: string | undefined
  onChoose: (key: K) => void
}) {
  const keys = Object.keys(colors) as K[]
  return (
    <Row role="group" aria-label="Couleur">
      {keys.map((key, index) => (
        <Swatch
          key={key}
          type="button"
          $color={colors[key]}
          aria-label={`Couleur ${index + 1}`}
          aria-pressed={key === chosen}
          onClick={() => onChoose(key)}
        />
      ))}
    </Row>
  )
}

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.xs};
`

const Swatch = styled.button<{ $color: string }>`
  width: ${({ theme }) => theme.layout.colorSwatchSize};
  height: ${({ theme }) => theme.layout.colorSwatchSize};
  padding: 0;
  border: ${({ theme }) => theme.layout.swatchBorderWidth} solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ $color }) => $color};
  cursor: pointer;

  &[aria-pressed='true'] {
    border-color: ${({ theme }) => theme.action.background};
  }
`
