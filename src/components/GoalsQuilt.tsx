import type { ReactNode } from 'react'
import styled, { css } from 'styled-components'
import { QUILT_COLUMNS, quiltPatches } from '../domain/goals'
import type { Goal } from '../domain/types'
import { pickAt } from '../domain/variety'
import { quilt } from '../theme/quilt/look'

// GoalsQuilt
// Inputs: goals, those to show, in order; children, which draws the window of
// one goal.
// Output: a quilt of winter wools with one patch per goal, its window laid on
// it, and a row of plain pieces at the bottom. In a narrow window, the patches
// go one under the other.
// Effects: none.
export function GoalsQuilt({ goals, children }: { goals: readonly Goal[]; children: (goal: Goal) => ReactNode }) {
  const patches = quiltPatches(goals)
  // Each goal takes the next wool; a plain piece takes none.
  const order = patches.flatMap(({ goal }) => goal?.id ?? [])
  return (
    <Frame>
      <Quilt>
        {patches.map(({ goal, columns }) =>
          goal ? (
            <Patch key={goal.id} $columns={columns} $fabric={pickAt(quilt.wools, order.indexOf(goal.id))}>
              {children(goal)}
            </Patch>
          ) : (
            <Piece key="plain" $columns={columns} $fabric={quilt.plain} aria-hidden="true" />
          ),
        )}
        {quilt.scraps.map((scrap, i) => (
          <Scrap key={i} $columns={scrap.columns} $fabric={scrap.fabric} aria-hidden="true" />
        ))}
      </Quilt>
    </Frame>
  )
}

// A container: the patches follow the width of the quilt, not of the screen.
const Frame = styled.div`
  container-type: inline-size;
`

const Quilt = styled.div`
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: repeat(${QUILT_COLUMNS}, minmax(0, 1fr));
  padding: ${quilt.bindingWidth};
  border-radius: ${quilt.radius};
  background: ${quilt.binding};
  box-shadow: ${quilt.shadow};

  /* Soft folds over the wools, under the windows. */
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: ${quilt.folds};
    mix-blend-mode: soft-light;
    opacity: ${quilt.foldsOpacity};
    pointer-events: none;
  }
`

/** Place and fabric of a piece. */
interface PieceProps {
  $columns: number
  $fabric: string
}

const piece = css<PieceProps>`
  position: relative;
  grid-column: span ${({ $columns }) => $columns};
  background: ${({ $fabric }) => $fabric};

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border: ${quilt.seamWidth} solid transparent;
    border-image: ${quilt.seam};
    pointer-events: none;
  }
`

const Patch = styled.div<PieceProps>`
  ${piece}
  display: flex;
  min-width: 0;
  padding: ${quilt.patchPadding};

  @container ${quilt.oneColumn} {
    grid-column: 1 / -1;
  }
`

const Piece = styled.div<PieceProps>`
  ${piece}

  @container ${quilt.oneColumn} {
    display: none;
  }
`

const Scrap = styled.div<PieceProps>`
  ${piece}
  height: ${quilt.scrapHeight};
`
