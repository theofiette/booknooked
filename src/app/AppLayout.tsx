import { Outlet, useLocation } from 'react-router'
import styled from 'styled-components'
import { Backdrop } from '../components/Backdrop'
import { PARTICLE_FREE, Particles } from '../components/Particles'
import { Sidebar } from '../components/Sidebar'
import { fadeIn } from '../theme/mixins'
import { ambience as appAmbience, type Ambience } from '../theme/ambience'

// AppLayout
// Inputs: ambience, the fabric, light and particles around the pages (the
// app's own by default); the current page comes from the router through
// <Outlet />.
// Output: the light window that holds the current page, laid on the
// fabric, and the folder tabs of the navigation sticking out on its right.
// Effects: none.
export function AppLayout({ ambience = appAmbience }: { ambience?: Ambience }) {
  const { pathname } = useLocation()
  return (
    <Shell>
      <Backdrop fabric={ambience.fabric} light={ambience.light} />
      <Window {...PARTICLE_FREE}>
        {/* A new page: it starts at its top and fades in. */}
        <Main key={pathname}>
          <Outlet />
        </Main>
      </Window>
      <Sidebar />
      {ambience.particles !== 'none' && <Particles name={ambience.particles} />}
    </Shell>
  )
}

const Shell = styled.div`
  display: flex;
  height: 100%;
  padding-left: ${({ theme }) => theme.layout.windowMargin};
`

const Window = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
  margin: ${({ theme }) => theme.layout.windowMargin} 0;
  border: 1px solid ${({ theme }) => theme.surface.windowEdge};
  border-radius: ${({ theme }) => theme.radii.window};
  background: ${({ theme }) => theme.surface.windowSolid};
  box-shadow: ${({ theme }) => theme.shadows.window};
`

const Main = styled.main`
  position: relative;
  animation: ${fadeIn} ${({ theme }) => theme.motion.fade};
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => theme.layout.windowPadding};
  border-radius: inherit;
`
