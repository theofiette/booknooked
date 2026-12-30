import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import styled, { css } from 'styled-components'
import { Backdrop } from '../components/Backdrop'
import { EMBER_FREE, Embers } from '../components/Embers'
import { EngravedFrame } from '../components/EngravedFrame'
import { PageStickers } from '../components/PageStickers'
import { Sidebar } from '../components/Sidebar'
import { useOpeningSound, useSoundPermission } from '../hooks/useSound'
import { fadeIn } from '../theme/mixins'
import { overlay } from '../theme/room/look'
import { frame, topStickersLeave } from '../theme/whimsical/look'
import { isBookPage, paths } from './routes'

// AppLayout
// Inputs: none; the current page comes from the router through <Outlet />.
// Output: the light window that holds the current page, laid on the
// wool, the folder tabs of the navigation sticking out on its right, and
// the embers around it. The home page gets all of it like the others. An
// engraved border runs inside the window, except on a book's page, with a
// few stickers.
// Effects: sound (allowed from the first click, paused while the window is hidden; a page
// turned when a book is opened).
export function AppLayout() {
  useSoundPermission()
  useOpeningSound()
  const { pathname } = useLocation()
  const framed = !isBookPage(pathname)
  const [scrolled, setScrolled] = useState(false)
  const [seen, setSeen] = useState(pathname) // the page last shown
  if (pathname !== seen) {
    setSeen(pathname)
    setScrolled(false)
  }
  return (
    <Shell>
      <Backdrop />
      <Window {...EMBER_FREE} $framed={framed}>
        {framed && <EngravedFrame />}
        {/* A new page: it starts at its top and fades in. */}
        <Main
          key={pathname}
          $framed={framed}
          onScroll={({ target, currentTarget }) =>
            target === currentTarget && setScrolled(currentTarget.scrollTop > topStickersLeave)
          }
        >
          <Outlet />
        </Main>
        <PageStickers page={framed ? pathname : paths.book} scrolled={scrolled} />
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
      inset: ${frame.content};
      height: auto;
      padding: ${theme.layout.framedPadding};
      border-radius: 0;
    `}
`
