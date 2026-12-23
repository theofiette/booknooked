import styled from 'styled-components'
import { useWhimsical } from '../hooks/useWhimsical'
import { SettingsSection } from './SettingsSection'

// AppearanceSettings
// Inputs: none.
// Output: the « Apparence » section: the « Mode whimsical » box.
// Effects: changes the look of the whole app at once; writes the choice in
// this browser (localStorage).
export function AppearanceSettings() {
  const { whimsical, setWhimsical } = useWhimsical()
  return (
    <SettingsSection title="Apparence">
      <Choice>
        <Box type="checkbox" checked={whimsical} onChange={(e) => setWhimsical(e.target.checked)} />
        Mode whimsical
      </Choice>
    </SettingsSection>
  )
}

const Choice = styled.label`
  display: flex;
  align-items: center;
  align-self: flex-start;
  gap: ${({ theme }) => theme.spacing.sm};
  cursor: pointer;
`

const Box = styled.input`
  width: ${({ theme }) => theme.layout.checkboxSize};
  height: ${({ theme }) => theme.layout.checkboxSize};
  margin: 0;
  accent-color: ${({ theme }) => theme.action.background};
  cursor: inherit;
`
