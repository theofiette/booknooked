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
// Output: a sheet of old paper with an engraved frame. The first goal takes
// the whole width, beside a heron; the others take the width they need, two
// halves side by side. A griffin and an elephant fill the end of the sheet.
// In a narrow window, there is one column and only the griffin stays.
// Effects: none.
export function GoalSheet({ items }: { items: readonly GoalSheetItem[] }) {
  const isWide = (item: GoalSheetItem, i: number) => i === 0 || item.wide
  const halves = items.filter((item, i) => !isWide(item, i)).length
  return (
    <Sheet>
      <List>
        {items.map((item, i) => (
          <Item key={item.id} $wide={isWide(item, i)}>
            {item.content}
          </Item>
        ))}
        {/* Fills the place left beside the last half, or a row of its own. */}
        <Ending aria-hidden="true" $wide={halves % 2 === 0}>
          <Elephant src={goalSheet.elephant.image} alt="" />
          <Griffin src={goalSheet.griffin.image} alt="" />
        </Ending>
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

  &:first-child {
    position: relative;
    min-height: ${goalSheet.heron.room.height};
    padding-right: ${goalSheet.heron.room.width};
  }

  &:first-child::after {
    content: '';
    position: absolute;
    top: ${goalSheet.heron.top};
    right: ${goalSheet.heron.right};
    width: ${goalSheet.heron.width};
    aspect-ratio: ${goalSheet.heron.ratio};
    background: url('${goalSheet.heron.image}') 0 0 / 100% 100%;
    pointer-events: none;
  }

  @media ${({ theme }) => theme.narrow.window} {
    grid-column: auto;

    &:first-child {
      min-height: 0;
      padding-right: 0;
    }

    &:first-child::after {
      display: none;
    }
  }
`

const Ending = styled.li<{ $wide: boolean }>`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  min-width: 0;
  margin: ${goalSheet.endingMargin};
  grid-column: ${({ $wide }) => ($wide ? '1 / -1' : 'auto')};
  pointer-events: none;

  @media ${({ theme }) => theme.narrow.window} {
    justify-content: flex-end;
    grid-column: auto;
    margin: ${goalSheet.narrowEndingMargin};
  }
`

const Elephant = styled.img`
  width: ${goalSheet.elephant.width};
  min-width: 0;

  @media ${({ theme }) => theme.narrow.window} {
    display: none;
  }
`

const Griffin = styled.img`
  width: ${goalSheet.griffin.width};
  min-width: 0;

  @media ${({ theme }) => theme.narrow.window} {
    width: ${goalSheet.griffin.narrowWidth};
  }
`
