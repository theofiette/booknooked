import styled from 'styled-components'

// GoalTick
// Inputs: done, whether the box is ticked; label, read by screen readers;
// onChange, called with the new value on a click (absent = the app ticks the
// box itself, and it cannot be clicked).
// Output: a plain checkbox. Effects: none besides calling onChange.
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
      onChange={(e) => onChange?.(e.target.checked)}
    />
  )
}

const Box = styled.input`
  flex: none;
  width: ${({ theme }) => theme.layout.checkboxSize};
  height: ${({ theme }) => theme.layout.checkboxSize};
  margin: 0;
  accent-color: ${({ theme }) => theme.text.main};
`
