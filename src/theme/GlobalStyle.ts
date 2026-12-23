import { createGlobalStyle } from 'styled-components'

// GlobalStyle
// Inputs: the theme (through ThemeProvider).
// Output: a component with no visible content that injects global CSS:
// box-sizing reset, tartan behind the whole app, base font, visible
// keyboard focus, links, and no animation at all when the system asks to
// reduce motion.
// Effects: none besides styling the document.
export const GlobalStyle = createGlobalStyle`
  *, *::before, *::after {
    box-sizing: border-box;
  }

  html, body, #root {
    height: 100%;
    margin: 0;
  }

  body {
    min-width: ${({ theme }) => theme.layout.appMinWidth};
    background: ${({ theme }) => theme.surface.plaid};
    color: ${({ theme }) => theme.text.main};
    font-family: ${({ theme }) => theme.fonts.body};
    font-size: ${({ theme }) => theme.fontSizes.body};
    line-height: ${({ theme }) => theme.lineHeights.body};
  }

  ::selection {
    background: ${({ theme }) => theme.surface.selection};
  }

  * {
    scrollbar-color: ${({ theme }) => theme.line.soft} transparent;
    scrollbar-width: thin;
  }

  a {
    color: inherit;
  }

  :focus-visible {
    outline: ${({ theme }) => theme.layout.focusWidth} solid ${({ theme }) => theme.line.strong};
    outline-offset: ${({ theme }) => theme.layout.focusOffset};
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after, ::backdrop {
      animation: none !important;
      transition: none !important;
    }
  }
`
