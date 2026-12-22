import { Outlet } from 'react-router'
import styled from 'styled-components'
import { Sidebar } from '../components/Sidebar'

// AppLayout
// Inputs: none; the current page comes from the router through <Outlet />.
// Output: the light window that holds the current page, laid on the
// tartan, and the folder tabs of the navigation sticking out on its right.
// Effects: none.
export function AppLayout() {
  return (
    <Shell>
      <Window>
        <Glass />
        <Main>
          <Outlet />
        </Main>
      </Window>
      <Sidebar />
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
  border-radius: ${({ theme }) => theme.radii.window};
  box-shadow: ${({ theme }) => theme.shadows.window};
`

// The blur is on its own layer, beside the page and not around it: an
// element with backdrop-filter would become the reference of every
// "position: fixed" inside it, and misplace the book dragged in the timeline.
const Glass = styled.div`
  position: absolute;
  inset: 0;
  border: 1px solid ${({ theme }) => theme.surface.windowEdge};
  border-radius: inherit;
  background: ${({ theme }) => theme.surface.window};
  -webkit-backdrop-filter: ${({ theme }) => theme.blur.window};
  backdrop-filter: ${({ theme }) => theme.blur.window};
`

const Main = styled.main`
  position: relative;
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => theme.layout.windowPadding};
  border-radius: inherit;
`
