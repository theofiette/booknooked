import styled, { useTheme } from 'styled-components'
import { TAG_SHAPES, type TagShape } from '../domain/types'
import type { AppTheme } from '../theme/theme'

/** French name of each shape, read by screen readers. */
const SHAPE_NAMES: Readonly<Record<TagShape, string>> = {
  circle: 'Rond',
  triangle: 'Triangle',
  star: 'Étoile',
  square: 'Carré',
}

/** Key of a color of the pastel palette. */
type PaletteKey = keyof AppTheme['tagPalette']

// ColorShapePicker
// Inputs: color, the chosen palette key; shape, the chosen shape;
// onChange, called with the new color and shape.
// Output: a row of pastel color swatches (the theme's palette) and a row
// of the four shapes; the chosen ones are outlined.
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
  const keys = Object.keys(theme.tagPalette) as PaletteKey[]
  return (
    <Wrapper>
      <Row role="group" aria-label="Couleur">
        {keys.map((key, index) => (
          <Swatch
            key={key}
            type="button"
            $color={theme.tagPalette[key]}
            aria-label={`Couleur ${index + 1}`}
            aria-pressed={key === color}
            onClick={() => onChange(key, shape)}
          />
        ))}
      </Row>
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
            {theme.tagShapeGlyphs[s]}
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

const Swatch = styled.button<{ $color: string }>`
  width: ${({ theme }) => theme.layout.colorSwatchSize};
  height: ${({ theme }) => theme.layout.colorSwatchSize};
  padding: 0;
  border: ${({ theme }) => theme.layout.swatchBorderWidth} solid transparent;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ $color }) => $color};
  cursor: pointer;

  &[aria-pressed='true'] {
    border-color: ${({ theme }) => theme.colors.accent};
  }
`

const ShapeButton = styled.button`
  width: ${({ theme }) => theme.layout.colorSwatchSize};
  height: ${({ theme }) => theme.layout.colorSwatchSize};
  padding: 0;
  border: ${({ theme }) => theme.layout.swatchBorderWidth} solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.text};
  font: inherit;
  cursor: pointer;

  &[aria-pressed='true'] {
    border-color: ${({ theme }) => theme.colors.accent};
  }
`
