import { useId, type ReactNode } from 'react'
import styled from 'styled-components'

// SettingsSection
// Inputs: title, the section's heading; children, its content.
// Output: a titled block of the settings page.
// Effects: none.
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId()
  return (
    <Section aria-labelledby={titleId}>
      <Title id={titleId}>{title}</Title>
      {children}
    </Section>
  )
}

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Title = styled.h2`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

// SettingsText
// Inputs: the usual <p> props; $error, true for an error message.
// Output: a line of explanation, or the result of an action.
// Effects: none.
export const SettingsText = styled.p<{ $error?: boolean }>`
  margin: 0;
  color: ${({ theme, $error }) => ($error ? theme.colors.error : theme.colors.textMuted)};
`

// SettingsActions
// Inputs: children, the buttons. Output: a row of buttons. Effects: none.
export const SettingsActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};
`
