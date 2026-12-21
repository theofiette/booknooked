import { NavLink } from 'react-router'
import styled from 'styled-components'
import { bottomNav, mainNav, paths, type NavItem } from '../app/routes'

// Sidebar
// Inputs: none (reads the route table).
// Output: the always-visible side navigation, main links on top and
// "Réglages" apart at the bottom. The link of the current page is highlighted.
// Effects: navigation when a link is clicked.
export function Sidebar() {
  return (
    <Nav aria-label="Navigation principale">
      <Brand to={paths.home}>BookNooked</Brand>
      <LinkList items={mainNav} />
      <Spacer />
      <LinkList items={bottomNav} />
    </Nav>
  )
}

// LinkList
// Inputs: items, the links to render.
// Output: a vertical list of navigation links.
// Effects: navigation when a link is clicked.
function LinkList({ items }: { items: readonly NavItem[] }) {
  return (
    <List>
      {items.map((item) => (
        <li key={item.path}>
          {/* `end` on "/" so that Accueil is not active on every page. */}
          <Link to={item.path} end={item.path === paths.home}>
            {item.label}
          </Link>
        </li>
      ))}
    </List>
  )
}

const Nav = styled.nav`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: ${({ theme }) => theme.layout.sidebarWidth};
  height: 100%;
  padding: ${({ theme }) => theme.spacing.md};
  background: ${({ theme }) => theme.colors.surface};
  border-right: 1px solid ${({ theme }) => theme.colors.border};
`

const Brand = styled(NavLink)`
  display: block;
  margin-bottom: ${({ theme }) => theme.spacing.lg};
  padding: ${({ theme }) => theme.spacing.sm};
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizes.brand};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  text-decoration: none;
`

const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
  margin: 0;
  padding: 0;
  list-style: none;
`

const Link = styled(NavLink)`
  display: block;
  padding: ${({ theme }) => theme.spacing.sm};
  border-radius: ${({ theme }) => theme.radii.sm};
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;

  &:hover {
    background: ${({ theme }) => theme.colors.border};
  }

  /* NavLink adds the "active" class on the link of the current page. */
  &.active {
    background: ${({ theme }) => theme.colors.accent};
    color: ${({ theme }) => theme.colors.accentText};
  }
`

const Spacer = styled.div`
  flex: 1;
`
