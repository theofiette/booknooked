import styled from 'styled-components'
import { dayLabel } from '../domain/readingBand'
import { dayToNumber } from '../domain/readingDates'

// DayTag
// Inputs: day, 'YYYY-MM-DD'.
// Output: a small label with the day aimed at (« 14 janv. »), just above
// the element that holds it, which must be positioned.
// Effects: none.
export function DayTag({ day }: { day: string }) {
  return <Tag>{dayLabel(dayToNumber(day))}</Tag>
}

const Tag = styled.span`
  position: absolute;
  z-index: 2;
  bottom: 100%;
  left: 0;
  margin-bottom: ${({ theme }) => theme.spacing.xs};
  padding: 0 ${({ theme }) => theme.spacing.sm};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.action.background};
  color: ${({ theme }) => theme.action.text};
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  white-space: nowrap;
  pointer-events: none;
`
