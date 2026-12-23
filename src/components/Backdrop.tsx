import styled from 'styled-components'
import { backdropLayers } from '../theme/ambience'

// Backdrop
// Inputs: none.
// Output: the wool behind the whole app, with its soft folds and the warm
// light on it.
// Effects: none.
export function Backdrop() {
  return <Fabric aria-hidden="true" />
}

const Fabric = styled.div`
  position: fixed;
  inset: 0;
  z-index: -1;
  background-image: ${backdropLayers.map((layer) => layer.image).join(', ')};
  background-size: ${backdropLayers.map((layer) => layer.size).join(', ')};
  background-blend-mode: ${backdropLayers.map((layer) => layer.blend).join(', ')};
`
