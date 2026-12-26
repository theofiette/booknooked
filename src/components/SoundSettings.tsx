import { useId } from 'react'
import styled from 'styled-components'
import { useSound } from '../hooks/useSound'
import { Field } from './Field'
import { SettingsSection } from './SettingsSection'

// SoundSettings
// Inputs: none.
// Output: the « Son » section: the volume, from 0 to 100 %. Moving it turns
// the sound on again.
// Effects: localStorage (the volume).
export function SoundSettings() {
  const inputId = useId()
  const [{ on, volume }, change] = useSound()
  const shown = on ? volume : 0
  return (
    <SettingsSection title="Son">
      <Field label="Volume" htmlFor={inputId}>
        <Row>
          <Slider
            id={inputId}
            type="range"
            min={0}
            max={100}
            step={5}
            value={shown}
            aria-valuetext={`${shown} %`}
            onChange={(e) => change({ on: true, volume: Number(e.target.value) })}
          />
          <span aria-hidden="true">{shown} %</span>
        </Row>
      </Field>
    </SettingsSection>
  )
}

const Row = styled.span`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};
`

const Slider = styled.input`
  width: ${({ theme }) => theme.layout.sliderWidth};
  margin: 0;
  accent-color: ${({ theme }) => theme.action.background};
  cursor: pointer;
`
