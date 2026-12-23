import styled from 'styled-components'
import { fabricPosition, fabrics, foldsImage, lightLayers, type Ambience } from '../theme/ambience'

// Backdrop
// Inputs: fabric and light, see Ambience.
// Output: the fabric behind the whole app, with its soft folds and the
// light on it. With 'current', the tartan of the document shows instead.
// Effects: none.
export function Backdrop({ fabric, light }: Pick<Ambience, 'fabric' | 'light'>) {
  if (fabric === 'current') {
    return null
  }
  const { image, size } = fabrics[fabric]
  // From front to back: picture, size, position, and blending with what is
  // behind. 'overlay' multiplies dark colors, so the wool stays deep.
  const folds = [`url(${foldsImage})`, '100% 100%', '0 0', 'overlay']
  const wool = [`url(${image})`, size, fabricPosition, 'normal']
  const lit = [
    [lightLayers.shade, '100% 100%', '0 0', 'normal'],
    [lightLayers.lamp, '100% 100%', '0 0', 'overlay'],
  ]
  const layers = [...(light ? lit : []), folds, wool]
  const list = (index: number) => layers.map((layer) => layer[index]).join(', ')
  return (
    <Fabric
      aria-hidden="true"
      style={{
        backgroundImage: list(0),
        backgroundSize: list(1),
        backgroundPosition: list(2),
        backgroundBlendMode: list(3),
      }}
    />
  )
}

const Fabric = styled.div`
  position: fixed;
  inset: 0;
  z-index: -1;
`
