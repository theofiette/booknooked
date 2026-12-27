import { useEffect, useId, useRef } from 'react'
import styled from 'styled-components'
import { playGesture, useSound } from '../hooks/useSound'
import { Field } from './Field'
import { SettingsSection } from './SettingsSection'

// SoundSettings
// Inputs: none.
// Output: the « Son » section: the volume, from 0 to 100 %. Moving it turns
// the sound on again; a short sound lets it be judged once it is released.
// Effects: localStorage (the volume); sound.
export function SoundSettings() {
  const inputId = useId()
  const slider = useRef<HTMLInputElement>(null)
  const [{ on, volume }, change] = useSound()
  // React's onChange follows every move; the browser's own `change` event
  // comes once, when the slider is released, or after a key.
  useEffect(() => {
    const input = slider.current
    const release = () => playGesture('pick')
    input?.addEventListener('change', release)
    return () => input?.removeEventListener('change', release)
  }, [])

  const shown = on ? volume : 0
  return (
    <SettingsSection title="Son">
      <Field label="Volume" htmlFor={inputId}>
        <Row>
          <Slider
            ref={slider}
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
