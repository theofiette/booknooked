import { Outlet } from 'react-router'
import styled from 'styled-components'
import { Sidebar } from '../components/Sidebar'

// AppLayout
// Inputs: none; the current page comes from the router through <Outlet />.
// Output: the current page on the left and the sidebar on the right.
// Effects: none.
export function AppLayout() {
  return (
    <Shell>
      <Main>
        <Outlet />
      </Main>
      <Sidebar />
    </Shell>
  )
}

const Shell = styled.div`
  display: flex;
  height: 100%;
`

const Main = styled.main`
  flex: 1;
  overflow-y: auto;
  padding: ${({ theme }) => theme.spacing.xl};
`
