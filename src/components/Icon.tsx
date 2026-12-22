import styled, { useTheme } from 'styled-components'
import { iconPaths, type IconName } from '../theme/icons'

// Icon
// Inputs: name, one of the icons of src/theme/icons.ts; filled, true to
// paint its inside (favorite heart, rating star).
// Output: a thin-line icon, in the color and size of the text around it.
// Hidden from screen readers: the button or text next to it names it.
// Effects: none.
export function Icon({ name, filled = false }: { name: IconName; filled?: boolean }) {
  const theme = useTheme()
  return (
    <Svg viewBox="0 0 24 24" aria-hidden="true" fill={filled ? 'currentColor' : 'none'} strokeWidth={theme.layout.iconStroke}>
      <path d={iconPaths[name]} />
    </Svg>
  )
}

const Svg = styled.svg`
  display: inline-block;
  flex-shrink: 0;
  width: 1.2em;
  height: 1.2em;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  vertical-align: -0.25em;
`
