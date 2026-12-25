import { useEffect, useId, useState } from 'react'
import styled from 'styled-components'
import { useFireSound, useSound } from '../hooks/useSound'
import { Field } from './Field'
import { SettingsSection } from './SettingsSection'

/** How long the fire is heard after the volume was changed, in milliseconds. */
const PREVIEW = 2500

// SoundSettings
// Inputs: none.
// Output: the « Son » section: the volume, from 0 to 100 %. Moving it turns
// the sound on again, and lets the fire be heard for a moment.
// Effects: localStorage (the volume); sound.
export function SoundSettings() {
  const inputId = useId()
  const [{ on, volume }, change] = useSound()
  const [moved, setMoved] = useState(0) // counts the changes, 0 = no preview
  useFireSound(moved > 0)

  useEffect(() => {
    if (moved > 0) {
      const timer = setTimeout(() => setMoved(0), PREVIEW)
      return () => clearTimeout(timer)
    }
  }, [moved])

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
            onChange={(e) => {
              change({ on: true, volume: Number(e.target.value) })
              setMoved((count) => count + 1)
            }}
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
