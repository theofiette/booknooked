import type { ReactNode } from 'react'
import styled from 'styled-components'
import { goalSheet } from '../theme/whimsical/look'

/** One goal of the sheet. */
export interface GoalSheetItem {
  id: string
  wide: boolean // takes the whole width, instead of half of it
  content: ReactNode
}

// GoalSheet
// Inputs: items, the goals to lay out, in order.
// Output: a sheet of old paper with a drawn frame. A wide goal takes the
// whole width; the others go two by two, the last one alone taking the whole
// width. In a narrow window, there is one column.
// Effects: none.
export function GoalSheet({ items }: { items: readonly GoalSheetItem[] }) {
  const halves = items.filter((item) => !item.wide)
  const alone = halves.length % 2 === 1 ? halves.at(-1) : undefined
  return (
    <Sheet>
      <List>
        {items.map((item) => (
          <Item key={item.id} $wide={item.wide || item === alone}>
            {item.content}
          </Item>
        ))}
      </List>
    </Sheet>
  )
}

// The frame is two lines: a thick one, then a thin one inside.
const Sheet = styled.div`
  position: relative;
  padding: ${goalSheet.padding};
  background: ${goalSheet.background};
  box-shadow: ${goalSheet.shadow};
  color: ${goalSheet.ink};

  &::before,
  &::after {
    content: '';
    position: absolute;
    pointer-events: none;
  }

  &::before {
    inset: ${goalSheet.frame.outerInset};
    border: ${goalSheet.frame.outer};
  }

  &::after {
    inset: ${goalSheet.frame.innerInset};
    border: ${goalSheet.frame.inner};
  }

  @media ${({ theme }) => theme.narrow.window} {
    padding: ${goalSheet.narrowPadding};
  }
`

// 'dense' lets a half go up beside another one, past a wide goal.
const List = styled.ul`
  position: relative;
  z-index: 1; /* above the frame */
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-flow: row dense;
  gap: ${goalSheet.gap};
  margin: 0;
  padding: 0;
  list-style: none;

  @media ${({ theme }) => theme.narrow.window} {
    grid-template-columns: minmax(0, 1fr);
  }
`

const Item = styled.li<{ $wide: boolean }>`
  min-width: 0;
  grid-column: ${({ $wide }) => ($wide ? '1 / -1' : 'auto')};

  &:not(:first-child) {
    padding-top: ${goalSheet.ruleGap};
    border-top: ${goalSheet.rule};
  }

  @media ${({ theme }) => theme.narrow.window} {
    grid-column: auto;
  }
`
