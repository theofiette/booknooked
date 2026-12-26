import styled from 'styled-components'
import { playGesture } from '../hooks/useSound'
import { goalSheet } from '../theme/whimsical/look'

// GoalTick
// Inputs: done, whether the box is ticked; label, read by screen readers;
// onChange, called with the new value on a click (absent = the app ticks the
// box itself, and it cannot be clicked).
// Output: a checkbox drawn in ink, ticked with a red pen.
// Effects: calls onChange; sound of a pen when the user ticks the box, none
// when the tick is taken off or comes from the app.
export function GoalTick({
  done,
  label,
  onChange,
}: {
  done: boolean
  label: string
  onChange?: (done: boolean) => void
}) {
  return (
    <Box
      type="checkbox"
      aria-label={label}
      checked={done}
      disabled={!onChange}
      onChange={(e) => {
        if (e.target.checked) {
          playGesture('tickBox')
        }
        onChange?.(e.target.checked)
      }}
    />
  )
}

const Box = styled.input`
  appearance: none;
  flex: none;
  width: ${goalSheet.tick.size};
  height: ${goalSheet.tick.size};
  margin: 0;
  background: ${goalSheet.tick.box};

  &:checked {
    background: ${goalSheet.tick.boxTicked};
  }

  &:enabled {
    cursor: pointer;
  }
`
