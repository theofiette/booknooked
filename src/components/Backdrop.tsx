import styled from 'styled-components'
import type { Fabric as FabricName } from '../domain/fabric'
import { useFabric } from '../hooks/useFabric'
import { backdropLayers } from '../theme/ambience'

// Backdrop
// Inputs: none.
// Output: the fabric behind the whole app, with its soft folds and the warm
// light on it: the green wool, or the one of a rug chosen in the 3D room.
// Effects: reads the chosen fabric (localStorage).
export function Backdrop() {
  const [fabric] = useFabric()
  return <Cloth $fabric={fabric} aria-hidden="true" />
}

const Cloth = styled.div<{ $fabric: FabricName }>`
  position: fixed;
  inset: 0;
  z-index: -1;
  background-image: ${({ $fabric }) => list($fabric, 'image')};
  background-size: ${({ $fabric }) => list($fabric, 'size')};
  background-blend-mode: ${({ $fabric }) => list($fabric, 'blend')};
`

/** In: a fabric and a property of the layers. Out: the CSS list of its
 * values, from front to back. Effects: none. */
function list(fabric: FabricName, property: 'image' | 'size' | 'blend'): string {
  return backdropLayers(fabric)
    .map((layer) => layer[property])
    .join(', ')
}
