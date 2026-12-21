// Gives styled-components the exact type of our theme, so that
// `props.theme.colors.text` is type-checked everywhere.
import 'styled-components'
import type { AppTheme } from './theme'

declare module 'styled-components' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface DefaultTheme extends AppTheme {}
}
