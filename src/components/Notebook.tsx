import type { ReactNode } from 'react'
import styled, { css, keyframes } from 'styled-components'
import { pickAt } from '../domain/variety'
import { capsLabel, serifTitle } from '../theme/mixins'

/** Papers glued in the notebook: squared and torn, ruled with a red
 * margin, kraft ticket, plain cream, or plain pastel. */
export type PaperKind = 'grid' | 'ruled' | 'kraft' | 'card' | 'tint'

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
// Inputs: kind, the paper; position, its rank on the page, which gives its
// width, side, tilt and tape; tint, the rank of a pastel (kind 'tint');
// label, its name for screen readers; children, its content.
// Output: a piece of paper glued on the page, tilted, overlapping the
// previous one. The one being edited comes to the front.
// Effects: none.
export function NotebookPaper({
  kind,
  position,
  tint = 0,
  label,
  children,
}: {
  kind: PaperKind
  position: number
  tint?: number
  label: string
  children: ReactNode
}) {
  return (
    <Piece aria-label={label} $position={position} $above={kind === 'grid'}>
      {kind !== 'grid' && kind !== 'kraft' && <Tape aria-hidden="true" $position={position} />}
      <Paper $kind={kind} $tint={tint}>
        {children}
      </Paper>
    </Piece>
  )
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

// $above: laid over the next paper, so that its torn edge shows.
const Piece = styled.section<{ $position: number; $above: boolean }>`
  position: relative;
  z-index: ${({ $above }) => ($above ? 1 : 0)};
  align-self: ${({ $position }) => ($position % 2 === 0 ? 'flex-start' : 'flex-end')};
  width: ${({ theme, $position }) => pickAt(theme.layout.paperWidths, $position)};
  filter: ${({ theme }) => theme.shadows.paper};
  transform: ${({ theme, $position }) => pickAt(theme.transforms.papers, $position)};

  & + & {
    margin-top: ${({ theme }) => theme.layout.paperOverlap};
  }

  &:focus-within {
    z-index: 2;
  }
`

const Tape = styled.span<{ $position: number }>`
  position: absolute;
  z-index: 1;
  top: ${({ theme }) => theme.layout.tapeTop};
  left: ${({ theme, $position }) => pickAt(theme.layout.tapeLefts, $position)};
  width: ${({ theme }) => theme.layout.tapeWidth};
  height: ${({ theme }) => theme.layout.tapeHeight};
  background: ${({ theme }) => theme.paper.tape};
  box-shadow: ${({ theme }) => theme.shadows.tape};
  transform: ${({ theme, $position }) => pickAt(theme.transforms.tapes, $position)};
`

/** Background, edges and margins of each paper. */
const paperStyles: Readonly<Record<PaperKind, ReturnType<typeof css>>> = {
  grid: css`
    background: ${({ theme }) => theme.paper.grid};
    clip-path: ${({ theme }) => theme.edges.tornBottom};
  `,
  ruled: css`
    padding: ${({ theme }) => theme.layout.ruledPadding};
    background: ${({ theme }) => theme.paper.ruled};
  `,
  kraft: css`
    padding: ${({ theme }) => theme.layout.kraftPadding};
    background: ${({ theme }) => theme.paper.kraft};
    -webkit-mask: ${({ theme }) => theme.edges.ticket};
    mask: ${({ theme }) => theme.edges.ticket};
  `,
  card: css`
    background: ${({ theme }) => theme.paper.card};
  `,
  tint: css``,
}

const Paper = styled.div<{ $kind: PaperKind; $tint: number }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  padding: ${({ theme }) => theme.layout.paperPadding};
  background: ${({ theme, $tint }) => pickAt(theme.paper.tints, $tint)};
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
