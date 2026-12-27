import { NavLink } from 'react-router'
import styled from 'styled-components'
import { addNav, bottomNav, mainNav, paths, type NavItem, type TabTint } from '../app/routes'
import { useTabSound } from '../hooks/useSound'
import { Icon } from './Icon'
import { serifTitle } from '../theme/mixins'

// Sidebar
// Inputs: none (reads the route table).
// Output: the always-visible navigation on the right: the name of the app
// on the wool, then one folder tab per page, sticking out of the window,
// with a small round « + » (add a book) a little below the others and
// « Réglages » apart at the bottom. The tab of the current page looks
// like an open folder: color of the window, longer, in bold.
// Effects: navigation and sound when a link is clicked.
export function Sidebar() {
  const tabSound = useTabSound()
  return (
    <Nav aria-label="Navigation principale">
      <Brand to={paths.home} onClick={() => tabSound(paths.home)}>
        BookNooked
      </Brand>
      <TabList items={mainNav} />
      <AddTab
        to={addNav.path}
        $tint={addNav.tint}
        $small
        aria-label={addNav.label}
        title={addNav.label}
        onClick={() => tabSound(addNav.path)}
      >
        <Icon name="add" />
      </AddTab>
      <Spacer />
      <TabList items={bottomNav} small />
    </Nav>
  )
}

// TabList
// Inputs: items, the links to render; small, true for shorter tabs.
// Output: a vertical list of folder tabs.
// Effects: navigation and sound when a link is clicked.
function TabList({ items, small = false }: { items: readonly NavItem[]; small?: boolean }) {
  const tabSound = useTabSound()
  return (
    <List>
      {items.map((item) => (
        <li key={item.path}>
          {/* `end` on "/" so that Accueil is not active on every page. */}
          <Tab
            to={item.path}
            end={item.path === paths.home}
            $tint={item.tint}
            $small={small}
            onClick={() => tabSound(item.path)}
          >
            {item.label}
          </Tab>
        </li>
      ))}
    </List>
  )
}

// Positioned, so that the tabs are drawn above the shadow of the window.
const Nav = styled.nav`
  position: relative;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: ${({ theme }) => theme.layout.navWidth};
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => `${theme.layout.windowMargin} 0 calc(${theme.layout.windowMargin} + ${theme.layout.navBottom})`};

  @media ${({ theme }) => theme.narrow.window} {
    width: ${({ theme }) => theme.narrow.navWidth};
    padding: ${({ theme }) => `${theme.narrow.windowMargin} 0 calc(${theme.narrow.windowMargin} + ${theme.layout.navBottom})`};
  }
`

const Brand = styled(NavLink)`
  ${serifTitle}
  align-self: flex-start;
  margin: ${({ theme }) => `${theme.layout.navTop} ${theme.spacing.md} ${theme.spacing.lg}`};
  color: ${({ theme }) => theme.text.onPlaid};
  font-size: ${({ theme }) => theme.fontSizes.brand};
  text-decoration: none;

  @media ${({ theme }) => theme.narrow.window} {
    margin: ${({ theme }) => theme.narrow.brandMargin};
    font-size: ${({ theme }) => theme.narrow.brandSize};
  }

  &:focus-visible {
    outline-color: currentColor;
  }
`

const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  margin: 0;
  padding: 0;
  list-style: none;
`

const Tab = styled(NavLink)<{ $tint: TabTint; $small: boolean }>`
  display: block;
  width: ${({ theme, $small }) => ($small ? theme.layout.tabSmallWidth : theme.layout.tabWidth)};
  padding: ${({ theme }) => theme.layout.tabPadding};
  border-radius: ${({ theme }) => theme.radii.tab};
  background: ${({ theme, $tint }) => theme.tabTint[$tint]};
  box-shadow: ${({ theme }) => theme.shadows.tab};
  color: ${({ theme }) => theme.text.main};
  font-family: ${({ theme }) => theme.fonts.tab};
  font-size: ${({ theme }) => theme.fontSizes.tab};
  text-decoration: none;
  white-space: nowrap;
  transition: width ${({ theme }) => theme.motion.fade};

  /* The folder comes out a little under the mouse. */
  &:hover {
    width: ${({ theme, $small }) => ($small ? theme.layout.tabSmallHoverWidth : theme.layout.tabHoverWidth)};
  }

  /* Drawn inside: the tab touches the window on its left. */
  &:focus-visible {
    outline-offset: calc(-2 * ${({ theme }) => theme.layout.focusWidth});
  }

  /* NavLink adds the "active" class on the link of the current page. */
  &.active {
    width: ${({ theme }) => theme.layout.tabActiveWidth};
    background: ${({ theme }) => theme.surface.windowSolid};
    font-weight: ${({ theme }) => theme.fontWeights.bold};
  }

  @media ${({ theme }) => theme.narrow.window} {
    width: ${({ theme, $small }) => ($small ? theme.narrow.tabSmallWidth : theme.narrow.tabWidth)};
    padding: ${({ theme }) => theme.narrow.tabPadding};

    &:hover {
      width: ${({ theme, $small }) => ($small ? theme.narrow.tabSmallHoverWidth : theme.narrow.tabHoverWidth)};
    }

    &.active {
      width: ${({ theme }) => theme.narrow.tabActiveWidth};
    }
  }
`

// Half a circle that sticks out of the window, with a large « + ».
const AddTab = styled(Tab)`
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${({ theme }) => theme.layout.addTabWidth};
  height: ${({ theme }) => theme.layout.addTabHeight};
  margin-top: ${({ theme }) => theme.layout.addTabGap};
  padding: 0;
  border-radius: ${({ theme }) => theme.radii.addTab};
  font-size: ${({ theme }) => theme.fontSizes.addTab};

  &:hover,
  &.active {
    width: ${({ theme }) => theme.layout.addTabActiveWidth};
  }

  /* The same size in a narrow window, unlike the other tabs. */
  @media ${({ theme }) => theme.narrow.window} {
    width: ${({ theme }) => theme.layout.addTabWidth};
    padding: 0;

    &:hover,
    &.active {
      width: ${({ theme }) => theme.layout.addTabActiveWidth};
    }
  }
`

// Pushes « Réglages » down, but keeps it above the rounded corner of the
// window: the tab must come out of a straight edge.
const Spacer = styled.div`
  flex: 1;
`
