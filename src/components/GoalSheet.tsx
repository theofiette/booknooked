import {
  closestCenter,
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DraggableSyntheticListeners,
  type DragOverEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import styled from 'styled-components'
import { moveGoal, wideGoals } from '../domain/goals'
import { outOfSight } from '../theme/mixins'
import { goalSheet } from '../theme/whimsical/look'

/** What a goal needs to be moved. */
export interface GoalDrag {
  listeners: DraggableSyntheticListeners // on what is dragged with the mouse
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void // on the handle
}

/** One goal of the sheet. */
export interface GoalSheetItem {
  id: string
  name: string // for screen readers
  wide: boolean // takes the whole width, instead of half of it
  content: (drag: GoalDrag | undefined) => ReactNode
}

/** Order shown while a drag runs or its save is pending, with the version it
 * was made from: once the database sends new goals, it is dropped. */
interface PendingOrder {
  version: unknown
  ids: readonly string[]
}

const KEY_STEPS: Readonly<Partial<Record<string, number>>> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }

// GoalSheet
// Inputs: items, the goals to lay out, in order; version, any value that
// changes when the database sends new goals; onMove, called with the ids in their new order, which
// gives back a promise of true once it is saved.
// Output: a sheet of old paper with a drawn frame. A wide goal takes the
// whole width; the others go two by two, one without a neighbor taking the
// whole width. In a narrow window, there is one column. When there are
// several goals, each one is dragged by its top, the others making room for it,
// or moved with the arrow keys from its handle.
// Effects: calls onMove; keeps the focus on the handle after a key.
export function GoalSheet({
  items,
  version,
  onMove,
}: {
  items: readonly GoalSheetItem[]
  version: unknown
  onMove: (ids: readonly string[]) => Promise<boolean>
}) {
  const [pending, setPending] = useState<PendingOrder>()
  const [activeId, setActiveId] = useState<string>()
  const [said, setSaid] = useState('') // read aloud after a key
  const focused = useRef<HTMLElement>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  const saved = items.map((item) => item.id)
  const ids = pending && (activeId !== undefined || pending.version === version) ? pending.ids : saved
  const byId = new Map(items.map((item) => [item.id, item]))
  const shown = ids.flatMap((id) => byId.get(id) ?? [])
  const wide = wideGoals(shown.map((item) => item.wide))
  const active = activeId === undefined ? undefined : byId.get(activeId)

  // The browser drops the focus when it moves the handle in the page.
  useLayoutEffect(() => {
    focused.current?.focus()
    focused.current = null
  }, [ids])

  // nameOf
  // In: the id of a goal. Out: its name. Effects: none.
  const nameOf = (id: UniqueIdentifier) => byId.get(String(id))?.name ?? ''

  // commit
  // In: the ids in their new order. Out: nothing. Effects: shows this order,
  // calls onMove; goes back to the saved order if it fails.
  async function commit(next: readonly string[]) {
    setPending({ version, ids: next })
    if (!(await onMove(next))) {
      setPending(undefined)
    }
  }

  // moveWithKey
  // In: a goal and the key pressed on its handle. Out: nothing. Effects: on an
  // arrow, moves the goal by one place and saves; says its new place.
  function moveWithKey(id: string, event: KeyboardEvent<HTMLElement>) {
    const step = KEY_STEPS[event.key]
    if (step === undefined) {
      return
    }
    event.preventDefault()
    const target = ids[ids.indexOf(id) + step]
    if (target !== undefined) {
      focused.current = event.currentTarget
      const next = moveGoal(ids, id, target)
      setSaid(`${nameOf(id)} : place ${next.indexOf(id) + 1} sur ${next.length}.`)
      void commit(next)
    }
  }

  // moveOver
  // In: the drag, over another goal. Out: nothing. Effects: shows the goal
  // at this place. It runs once each time the mouse enters a goal, so two
  // goals of different sizes do not keep swapping.
  function moveOver({ active: dragged, over }: DragOverEvent) {
    if (over) {
      setPending({ version, ids: moveGoal(ids, String(dragged.id), String(over.id)) })
    }
  }

  // endDrag
  // In: nothing. Out: nothing. Effects: saves the order shown, if it changed.
  function endDrag() {
    setActiveId(undefined)
    if (ids.some((id, i) => id !== saved[i])) {
      void commit(ids)
    }
  }

  // Screen reader messages, in French (dnd-kit's own are in English).
  const announcements: Announcements = {
    onDragStart: ({ active: { id } }) => `${nameOf(id)} est attrapé.`,
    onDragOver: () => undefined,
    onDragEnd: ({ active: { id } }) => `${nameOf(id)} est déposé, place ${ids.indexOf(String(id)) + 1} sur ${ids.length}.`,
    onDragCancel: ({ active: { id } }) => `Déplacement de ${nameOf(id)} annulé.`,
  }

  return (
    <Sheet>
      <DndContext
        sensors={sensors}
        // Outside every goal, the nearest one.
        collisionDetection={(args) => {
          const under = pointerWithin(args)
          return under.length > 0 ? under : closestCenter(args)
        }}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        accessibility={{ announcements }}
        onDragStart={({ active: { id } }) => setActiveId(String(id))}
        onDragOver={moveOver}
        onDragEnd={endDrag}
        onDragCancel={() => {
          setActiveId(undefined)
          setPending(undefined)
        }}
      >
        <List>
          {shown.map((item, i) => (
            <SheetItem
              key={item.id}
              item={item}
              wide={wide[i] ?? true}
              movable={shown.length > 1}
              onKeyDown={(event) => moveWithKey(item.id, event)}
            />
          ))}
        </List>
        <DragOverlay dropAnimation={null}>{active && <Dragged>{active.content(undefined)}</Dragged>}</DragOverlay>
      </DndContext>
      <Said role="status">{said}</Said>
    </Sheet>
  )
}

// SheetItem
// Inputs: item, the goal; wide, whether it takes the whole width; movable,
// false when it is alone; onKeyDown, called on a key pressed on its handle.
// Output: its place on the sheet, faded while the goal is dragged.
// Effects: none besides calling onKeyDown.
function SheetItem({
  item,
  wide,
  movable,
  onKeyDown,
}: {
  item: GoalSheetItem
  wide: boolean
  movable: boolean
  onKeyDown: GoalDrag['onKeyDown']
}) {
  const { listeners, setNodeRef: setDragged, isDragging } = useDraggable({ id: item.id, disabled: !movable })
  const { setNodeRef: setTarget } = useDroppable({ id: item.id })
  return (
    <Item
      ref={(node) => {
        setDragged(node)
        setTarget(node)
      }}
      $wide={wide}
      $dragged={isDragging}
    >
      {item.content(movable ? { listeners, onKeyDown } : undefined)}
    </Item>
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

const List = styled.ul`
  position: relative;
  z-index: 1; /* above the frame */
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${goalSheet.gap};
  margin: 0;
  padding: 0;
  list-style: none;

  @media ${({ theme }) => theme.narrow.window} {
    grid-template-columns: minmax(0, 1fr);
  }
`

const Item = styled.li<{ $wide: boolean; $dragged: boolean }>`
  min-width: 0;
  opacity: ${({ theme, $dragged }) => ($dragged ? theme.opacity.dragSource : 1)};
  grid-column: ${({ $wide }) => ($wide ? '1 / -1' : 'auto')};

  &:not(:first-child) {
    padding-top: ${goalSheet.ruleGap};
    border-top: ${goalSheet.rule};
  }

  @media ${({ theme }) => theme.narrow.window} {
    grid-column: auto;
  }
`

// The goal under the mouse: a piece of the same paper.
const Dragged = styled.div`
  padding: ${goalSheet.dragged.padding};
  background: ${goalSheet.background};
  box-shadow: ${goalSheet.dragged.shadow};
  color: ${goalSheet.ink};
  transform: ${goalSheet.dragged.tilt};
  cursor: grabbing;
`

const Said = styled.p`
  ${outOfSight}
`
