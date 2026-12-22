import styled, { useTheme } from 'styled-components'
import { TAG_SHAPES, type TagShape } from '../domain/types'
import { ColorSwatches } from './ColorSwatches'
import { TagPaper } from './TagChip'

/** French name of each shape, read by screen readers. */
const SHAPE_NAMES: Readonly<Record<TagShape, string>> = {
  circle: 'Pastille',
  triangle: 'Étiquette à œillet',
  star: 'Papier déchiré',
  square: 'Ticket',
}

// ColorShapePicker
// Inputs: color, the chosen palette key; shape, the chosen shape;
// onChange, called with the new color and shape.
// Output: a row of color swatches (the theme's palette) and a row of
// the four paper shapes, drawn in the chosen color; the chosen ones are outlined.
// Effects: none besides calling onChange.
export function ColorShapePicker({
  color,
  shape,
  onChange,
}: {
  color: string
  shape: TagShape
  onChange: (color: string, shape: TagShape) => void
}) {
  const theme = useTheme()
  return (
    <Wrapper>
      <ColorSwatches colors={theme.tagPalette} chosen={color} onChoose={(key) => onChange(key, shape)} />
      <Row role="group" aria-label="Forme">
        {TAG_SHAPES.map((s) => (
          <ShapeButton
            key={s}
            type="button"
            aria-label={SHAPE_NAMES[s]}
            title={SHAPE_NAMES[s]}
            aria-pressed={s === shape}
            onClick={() => onChange(color, s)}
          >
            <Sample $color={color} $shape={s} />
          </ShapeButton>
        ))}
      </Row>
    </Wrapper>
  )
}

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.xs};
`

// A blank tag, of the chosen color.
const Sample = styled(TagPaper)`
  width: ${({ theme }) => theme.layout.shapeSampleWidth};
  height: ${({ theme }) => theme.layout.colorSwatchSize};
  padding: 0;
`

const ShapeButton = styled.button`
  display: inline-flex;
  padding: ${({ theme }) => theme.spacing.xs};
  border: ${({ theme }) => theme.layout.swatchBorderWidth} solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.surface.control};
  color: ${({ theme }) => theme.text.main};
  font: inherit;
  cursor: pointer;

  &[aria-pressed='true'] {
    border-color: ${({ theme }) => theme.action.background};
  }
`
