import styled from 'styled-components'
import type { Ambience } from '../theme/ambience'

const FABRICS: readonly [Ambience['fabric'], string][] = [
  ['current', 'Tartan actuel'],
  ['forest', 'Tartan vert, tissé'],
  ['night', 'Tartan bleu nuit, tissé'],
  ['burgundy', 'Tartan bordeaux, tissé'],
  ['herringbone', 'Laine verte à chevrons'],
]
const PARTICLES: readonly [Ambience['particles'], string][] = [
  ['none', 'Aucune'],
  ['dust', 'Poussière dorée'],
  ['snow', 'Neige'],
  ['embers', 'Braises'],
]

// TrialPanel
// Inputs: value, the ambience shown; onChange, called with the new one.
// Output: a small folding panel to compare the trials (test version only).
// Effects: none besides calling onChange.
export function TrialPanel({ value, onChange }: { value: Ambience; onChange: (next: Ambience) => void }) {
  return (
    <Panel open>
      <summary>Essais</summary>
      <label>
        Fond
        <select value={value.fabric} onChange={(e) => onChange({ ...value, fabric: pick(FABRICS, e.target.value) })}>
          {FABRICS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Particules
        <select
          value={value.particles}
          onChange={(e) => onChange({ ...value, particles: pick(PARTICLES, e.target.value) })}
        >
          {PARTICLES.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="check">
        <input type="checkbox" checked={value.light} onChange={(e) => onChange({ ...value, light: e.target.checked })} />
        Lumière chaude
      </label>
    </Panel>
  )
}

/**
 * Finds the choice that has a given key.
 * In: the choices and the key. Out: the typed key (the first choice's when
 * unknown). Effects: none.
 */
function pick<Key extends string>(choices: readonly [Key, string][], key: string): Key {
  const found = choices.find(([k]) => k === key) ?? choices[0]
  if (!found) throw new Error('No choice')
  return found[0]
}

const Panel = styled.details`
  position: fixed;
  z-index: 2;
  right: 16px;
  bottom: 190px;
  width: 200px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fffdf8;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
  font-size: 13px;

  & summary {
    font-weight: 700;
    cursor: pointer;
  }

  & label {
    display: block;
    margin-top: 8px;
  }

  & select {
    width: 100%;
    font: inherit;
  }
`
