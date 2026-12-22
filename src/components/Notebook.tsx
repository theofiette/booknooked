import type { ReactNode } from 'react'
import styled, { css, keyframes, useTheme } from 'styled-components'
import { pickAt } from '../domain/variety'
import { capsLabel, serifTitle } from '../theme/mixins'
import type { AppTheme } from '../theme/theme'

/** Papers glued in the notebook: squared and torn, ruled with a red
 * margin, kraft ticket, or plain pastel. */
export type PaperKind = 'grid' | 'ruled' | 'kraft' | 'tint'

// Notebook
// Inputs: children, the papers; read, true when the book is « lu »: the
// « LU » stamp is on the title card; justRead, true when it has just been
// finished: the stamp is then put down with a short movement.
// Output: a ring-bound page with small dots, opened by the title card
// « Fiche de lecture » with its double rule.
// Effects: none.
export function Notebook({ read, justRead, children }: { read: boolean; justRead: boolean; children: ReactNode }) {
  return (
    <Binding>
      <Rings aria-hidden="true" />
      <Page>
        <TitleCard>
          <SheetTitle>Fiche de lecture</SheetTitle>
          {read && (
            <Stamp $animated={justRead} aria-hidden="true">
              LU
            </Stamp>
          )}
        </TitleCard>
        {children}
      </Page>
    </Binding>
  )
}

// NotebookPaper
// Inputs: kind, the paper; color, the key of the color chosen by the user,
// if any; tint, the rank of the usual pastel (kind 'tint'); children, its
// content.
// Output: a piece of paper that fills its place on the page, with the
// print and edges of its kind.
// Effects: none.
export function NotebookPaper({
  kind,
  color,
  tint = 0,
  children,
}: {
  kind: PaperKind
  color?: string
  tint?: number
  children: ReactNode
}) {
  const theme = useTheme()
  return (
    <Paper $kind={kind} $color={paperColor(theme, kind, color, tint)}>
      {children}
    </Paper>
  )
}

/**
 * Finds the color of a paper.
 * In: the theme, the kind of paper, the color key chosen by the user (may
 * be missing or unknown) and the rank of the usual pastel. Out: a CSS
 * color. Effects: none.
 */
function paperColor(theme: AppTheme, kind: PaperKind, key: string | undefined, tint: number): string {
  if (key !== undefined && Object.hasOwn(theme.paper.colors, key)) {
    return theme.paper.colors[key as keyof AppTheme['paper']['colors']]
  }
  return kind === 'tint' ? pickAt(theme.paper.tints, tint) : theme.paper.colorOf[kind]
}

const Binding = styled.section`
  display: flex;
  flex: 1;
  align-self: stretch;
  min-width: 0;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.notebook};
  box-shadow: ${({ theme }) => theme.shadows.notebook};
`

const Rings = styled.div`
  flex-shrink: 0;
  width: ${({ theme }) => theme.layout.ringsWidth};
  background: ${({ theme }) => theme.paper.rings};
`

const Page = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  padding: ${({ theme }) => theme.layout.pagePadding};
  background: ${({ theme }) => theme.paper.page};
`

const TitleCard = styled.div`
  position: relative;
  z-index: 1;
  margin-bottom: ${({ theme }) => theme.spacing.lg};
  padding: ${({ theme }) => theme.layout.sheetTitlePadding};
  border: ${({ theme }) => theme.layout.doubleRuleWidth} solid ${({ theme }) => theme.line.strong};
  outline: ${({ theme }) => theme.layout.doubleRuleWidth} solid ${({ theme }) => theme.line.strong};
  outline-offset: ${({ theme }) => theme.layout.doubleRuleGap};
  background: ${({ theme }) => theme.paper.card};
  transform: ${({ theme }) => theme.transforms.sheetTitle};
`

const SheetTitle = styled.h2`
  ${serifTitle}
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
  letter-spacing: ${({ theme }) => theme.letterSpacing.sheetTitle};
  text-transform: uppercase;
`

const Stamp = styled.span<{ $animated: boolean }>`
  position: absolute;
  top: ${({ theme }) => theme.layout.stampTop};
  right: ${({ theme }) => theme.layout.stampRight};
  padding: ${({ theme }) => theme.layout.stampPadding};
  border: ${({ theme }) => theme.layout.stampBorderWidth} solid currentColor;
  border-radius: ${({ theme }) => theme.radii.sm};
  color: ${({ theme }) => theme.text.error};
  font-size: ${({ theme }) => theme.fontSizes.bookTitle};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  letter-spacing: ${({ theme }) => theme.letterSpacing.sheetTitle};
  line-height: ${({ theme }) => theme.lineHeights.title};
  mix-blend-mode: multiply;
  transform: ${({ theme }) => theme.transforms.stamp};
  ${({ theme, $animated }) =>
    $animated &&
    css`
      animation: ${keyframes`
        from { opacity: 0; transform: ${theme.transforms.stampStart}; }
      `} ${theme.motion.stamp};
    `}
`

/** Print, edges and margins of each paper. */
const paperStyles: Readonly<Record<PaperKind, ReturnType<typeof css>>> = {
  grid: css`
    background-image: ${({ theme }) => theme.paper.prints.grid};
    background-size: ${({ theme }) => theme.paper.gridSize};
    clip-path: ${({ theme }) => theme.edges.tornBottom};
  `,
  ruled: css`
    padding: ${({ theme }) => theme.layout.ruledPadding};
    background-image: ${({ theme }) => theme.paper.prints.ruled};
  `,
  kraft: css`
    padding: ${({ theme }) => theme.layout.kraftPadding};
    background-image: ${({ theme }) => theme.paper.prints.kraft};
    -webkit-mask: ${({ theme }) => theme.edges.ticket};
    mask: ${({ theme }) => theme.edges.ticket};
  `,
  tint: css``,
}

const Paper = styled.div<{ $kind: PaperKind; $color: string }>`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  padding: ${({ theme }) => theme.layout.paperPadding};
  background-color: ${({ $color }) => $color};
  line-height: ${({ theme }) => theme.lineHeights.paper};
  ${({ $kind }) => paperStyles[$kind]}
`

// PaperHeading
// Inputs: children, the name of the section. Output: a heading written as
// a field name, in spaced capitals. Effects: none.
export const PaperHeading = styled.h3`
  ${capsLabel}
  flex: 1;
  margin: 0;
  color: ${({ theme }) => theme.text.main};
  overflow-wrap: anywhere;
`
