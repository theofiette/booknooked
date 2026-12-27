// Groups of styles shared by several components.
import { css, keyframes } from 'styled-components'

/** Name of a field, in spaced capitals: STATUT, NOTE, RÉSUMÉ. */
export const capsLabel = css`
  color: ${({ theme }) => theme.text.muted};
  font-family: ${({ theme }) => theme.fonts.body};
  font-size: ${({ theme }) => theme.fontSizes.label};
  font-weight: ${({ theme }) => theme.fontWeights.regular};
  letter-spacing: ${({ theme }) => theme.letterSpacing.label};
  text-transform: uppercase;
`

/** Title in the serif font (which only exists in regular weight). */
export const serifTitle = css`
  font-family: ${({ theme }) => theme.fonts.title};
  font-weight: ${({ theme }) => theme.fontWeights.regular};
  line-height: ${({ theme }) => theme.lineHeights.title};
`

/** What appears: a page, a dialog. */
export const fadeIn = keyframes`
  from { opacity: 0; }
`

/** Window over the page: same look as the main window, but opaque. */
export const dialogWindow = css`
  width: 100%;
  padding: 0;
  border: 1px solid ${({ theme }) => theme.surface.windowEdge};
  border-radius: ${({ theme }) => theme.radii.window};
  background: ${({ theme }) => theme.surface.windowSolid};
  box-shadow: ${({ theme }) => theme.shadows.window};
  color: ${({ theme }) => theme.text.main};
  animation: ${fadeIn} ${({ theme }) => theme.motion.fade};

  &::backdrop {
    background: ${({ theme }) => theme.surface.backdrop};
  }
`

/** Out of sight, but still read by screen readers. */
export const outOfSight = css`
  position: absolute;
  overflow: hidden;
  width: 1px;
  height: 1px;
  margin: 0;
  padding: 0;
  clip-path: inset(50%);
  white-space: nowrap;
`
