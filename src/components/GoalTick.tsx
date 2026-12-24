import styled from 'styled-components'
import { tickBox } from '../theme/quilt/look'

// GoalTick
// Inputs: done, whether the box is ticked; label, read by screen readers;
// onChange, called with the new value on a click (absent = the app ticks the
// box itself, and it cannot be clicked).
// Output: a small box drawn with a pen, with its tick.
// Effects: none besides calling onChange.
export function GoalTick({
  done,
  label,
  onChange,
}: {
  done: boolean
  label: string
  onChange?: (done: boolean) => void
}) {
  const pen = done && (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={tickBox.drawing} />
    </svg>
  )
  if (!onChange) {
    return (
      <Box role="img" aria-label={label}>
        {pen}
      </Box>
    )
  }
  return (
    <Box>
      <input type="checkbox" aria-label={label} checked={done} onChange={(e) => onChange(e.target.checked)} />
      {pen}
    </Box>
  )
}

const Box = styled.span`
  position: relative;
  display: inline-block;
  flex: none;
  box-sizing: border-box;
  width: ${tickBox.size};
  height: ${tickBox.size};
  border: ${tickBox.line};
  border-radius: ${tickBox.radius};
  transform: ${tickBox.tilt};

  & > svg {
    position: absolute;
    bottom: 0;
    left: 0;
    width: ${tickBox.penSize};
    height: ${tickBox.penSize};
    fill: none;
    stroke: ${tickBox.pen};
    stroke-width: ${tickBox.penWidth};
    stroke-linecap: round;
    pointer-events: none;
  }

  /* The real checkbox covers the drawing, invisible. */
  & > input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  &:has(:focus-visible) {
    outline: ${({ theme }) => theme.layout.focusWidth} solid ${({ theme }) => theme.text.main};
    outline-offset: ${({ theme }) => theme.layout.focusOffset};
  }
`
