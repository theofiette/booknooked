import { NavLink } from 'react-router'
import styled from 'styled-components'
import { addNav, bottomNav, mainNav, paths, type NavItem, type TabTint } from '../app/routes'
import { serifTitle } from '../theme/mixins'

// Sidebar
// Inputs: none (reads the route table).
// Output: the always-visible navigation on the right: the name of the app
// on the wool, then one folder tab per page, sticking out of the window,
// with « + Ajouter » a little below the others and « Réglages » apart at
// the bottom. The tab of the current page looks
// like an open folder: color of the window, longer, in bold.
// Effects: navigation when a link is clicked.
export function Sidebar() {
  return (
    <Nav aria-label="Navigation principale">
      <Brand to={paths.home}>BookNooked</Brand>
      <TabList items={mainNav} />
      <AddTab>
        <TabList items={addNav} />
      </AddTab>
      <Spacer />
      <TabList items={bottomNav} small />
    </Nav>
  )
}

// TabList
// Inputs: items, the links to render; small, true for shorter tabs.
// Output: a vertical list of folder tabs.
// Effects: navigation when a link is clicked.
function TabList({ items, small = false }: { items: readonly NavItem[]; small?: boolean }) {
  return (
    <List>
      {items.map((item) => (
        <li key={item.path}>
          {/* `end` on "/" so that Accueil is not active on every page. */}
          <Tab to={item.path} end={item.path === paths.home} $tint={item.tint} $small={small}>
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
`

const Brand = styled(NavLink)`
  ${serifTitle}
  align-self: flex-start;
  margin: ${({ theme }) => `${theme.layout.navTop} ${theme.spacing.md} ${theme.spacing.lg}`};
  color: ${({ theme }) => theme.text.onPlaid};
  font-size: ${({ theme }) => theme.fontSizes.brand};
  text-decoration: none;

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

const AddTab = styled.div`
  margin-top: ${({ theme }) => theme.layout.addTabGap};
`

const Tab = styled(NavLink)<{ $tint: TabTint; $small: boolean }>`
  display: block;
  width: ${({ theme, $small }) => ($small ? theme.layout.tabSmallWidth : theme.layout.tabWidth)};
  padding: ${({ theme }) => theme.layout.tabPadding};
  border-radius: ${({ theme }) => theme.radii.tab};
  background: ${({ theme, $tint }) => theme.tabTint[$tint]};
  box-shadow: ${({ theme }) => theme.shadows.tab};
  color: ${({ theme }) => theme.text.main};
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
`

// Pushes « Réglages » down, but keeps it above the rounded corner of the
// window: the tab must come out of a straight edge.
const Spacer = styled.div`
  flex: 1;
`
