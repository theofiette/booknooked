import { Outlet, useLocation } from 'react-router'
import styled from 'styled-components'
import { Backdrop } from '../components/Backdrop'
import { EMBER_FREE, Embers } from '../components/Embers'
import { Sidebar } from '../components/Sidebar'
import { fadeIn } from '../theme/mixins'
import { overlay } from '../theme/room/look'

// AppLayout
// Inputs: none; the current page comes from the router through <Outlet />.
// Output: the light window that holds the current page, laid on the
// wool, the folder tabs of the navigation sticking out on its right, and
// the embers around it. The home page gets all of it like the others.
// Effects: none.
export function AppLayout() {
  const { pathname } = useLocation()
  return (
    <Shell>
      <Backdrop />
      <Window {...EMBER_FREE}>
        {/* A new page: it starts at its top and fades in. */}
        <Main key={pathname}>
          <Outlet />
        </Main>
      </Window>
      <Sidebar />
      <Embers />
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

  /* The room of the home page goes up to the edge, without a light line. */
  &:has([data-full-window]) {
    border-color: ${overlay.background};
    background: ${overlay.background};
  }
`

const Main = styled.main`
  position: relative;
  animation: ${fadeIn} ${({ theme }) => theme.motion.fade};
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => theme.layout.windowPadding};
  border-radius: inherit;
`
