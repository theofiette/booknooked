import { Outlet, useLocation } from 'react-router'
import styled, { css, useTheme } from 'styled-components'
import { Backdrop } from '../components/Backdrop'
import { EMBER_FREE, Embers } from '../components/Embers'
import { EngravedFrame } from '../components/EngravedFrame'
import { PageStickers } from '../components/PageStickers'
import { Sidebar } from '../components/Sidebar'
import { fadeIn } from '../theme/mixins'
import { overlay } from '../theme/room/look'
import { frames } from '../theme/whimsical/look'
import { paths } from './routes'

// AppLayout
// Inputs: none; the current page comes from the router through <Outlet />.
// Output: the light window that holds the current page, laid on the
// wool, the folder tabs of the navigation sticking out on its right, and
// the embers around it. The home page gets all of it like the others. In
// the whimsical look, an engraved border runs inside the window, except
// around a book's page (its notebook has the border), with a few stickers.
// Effects: none.
export function AppLayout() {
  const { pathname } = useLocation()
  const { whimsical } = useTheme()
  // A book's page is the only one under another: #/livres/:id.
  const framed = whimsical && !pathname.startsWith(`${paths.books}/`)
  return (
    <Shell>
      <Backdrop />
      <Window {...EMBER_FREE} $framed={framed}>
        {framed && <EngravedFrame of="window" />}
        {/* A new page: it starts at its top and fades in. */}
        <Main key={pathname} $framed={framed}>
          <Outlet />
        </Main>
        {framed && <PageStickers page={pathname} />}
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

  @media ${({ theme }) => theme.narrow.window} {
    padding-left: ${({ theme }) => theme.narrow.windowMargin};
  }
`

const Window = styled.div<{ $framed: boolean }>`
  position: relative;
  flex: 1;
  min-width: 0;
  margin: ${({ theme }) => theme.layout.windowMargin} 0;
  border: 1px solid ${({ theme }) => theme.surface.windowEdge};
  border-radius: ${({ theme }) => theme.radii.window};
  background: ${({ theme }) => theme.surface.windowSolid};
  box-shadow: ${({ theme }) => theme.shadows.window};

  @media ${({ theme }) => theme.narrow.window} {
    margin: ${({ theme }) => theme.narrow.windowMargin} 0;
  }

  /* The room of the home page goes up to the edge, without a light line. */
  ${({ $framed }) =>
    !$framed &&
    css`
      &:has([data-full-window]) {
        border-color: ${overlay.background};
        background: ${overlay.background};
      }
    `}
`

const Main = styled.main<{ $framed: boolean }>`
  position: relative;
  animation: ${fadeIn} ${({ theme }) => theme.motion.fade};
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => theme.layout.windowPadding};
  border-radius: inherit;

  @media ${({ theme }) => theme.narrow.window} {
    padding: ${({ theme }) => theme.narrow.windowPadding};
  }

  ${({ theme, $framed }) =>
    $framed &&
    css`
      position: absolute;
      inset: ${frames.window.content};
      height: auto;
      padding: ${theme.layout.framedPadding};
      border-radius: 0;
    `}
`
