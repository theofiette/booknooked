import styled, { css, useTheme } from 'styled-components'
import type { TagAppearance } from '../domain/tagAppearance'
import type { AppTheme } from '../theme/theme'

/**
 * Finds the pastel color of a palette key.
 * In: the theme and a key stored in the database (e.g. 'pink').
 * Out: the color; the surface color if the key is unknown. Effects: none.
 */
function paletteColor(theme: AppTheme, key: string): string {
  return Object.hasOwn(theme.tagPalette, key)
    ? theme.tagPalette[key as keyof AppTheme['tagPalette']]
    : theme.colors.surface
}

// TagChip
// Inputs: name, the tag's name; appearance, its color key and shape;
// selected (optional), for chips used as toggles; onClick (optional): when
// given, the chip is a toggle button, else plain text.
// Output: a small pastel pill with the shape symbol and the name.
// Effects: none besides calling onClick.
export function TagChip({
  name,
  appearance,
  selected,
  onClick,
}: {
  name: string
  appearance: TagAppearance
  selected?: boolean
  onClick?: () => void
}) {
  const theme = useTheme()
  const content = (
    <>
      <Glyph aria-hidden="true">{theme.tagShapeGlyphs[appearance.shape]}</Glyph>
      {name}
    </>
  )
  if (onClick) {
    return (
      <ChipButton type="button" $color={appearance.color} aria-pressed={selected ?? false} onClick={onClick}>
        {content}
      </ChipButton>
    )
  }
  return <Chip $color={appearance.color}>{content}</Chip>
}

const Glyph = styled.span`
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const chipStyle = css<{ $color: string }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs};
  padding: ${({ theme }) => theme.spacing.xs} ${({ theme }) => theme.spacing.sm};
  border: 1px solid transparent;
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme, $color }) => paletteColor(theme, $color)};
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const Chip = styled.span<{ $color: string }>`
  ${chipStyle}
`

const ChipButton = styled.button<{ $color: string }>`
  ${chipStyle}
  font-family: inherit;
  cursor: pointer;

  &[aria-pressed='false'] {
    background: ${({ theme }) => theme.colors.background};
    border-color: ${({ theme, $color }) => paletteColor(theme, $color)};
  }

  &[aria-pressed='true'] {
    border-color: ${({ theme }) => theme.colors.accent};
  }
`
