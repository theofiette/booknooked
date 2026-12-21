import { createGlobalStyle } from 'styled-components'

// GlobalStyle
// Inputs: the theme (through ThemeProvider).
// Output: a component with no visible content that injects global CSS
// (box-sizing reset, page background, base font).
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
    background: ${({ theme }) => theme.colors.background};
    color: ${({ theme }) => theme.colors.text};
    font-family: ${({ theme }) => theme.fonts.body};
    font-size: ${({ theme }) => theme.fontSizes.body};
    line-height: ${({ theme }) => theme.lineHeights.body};
  }
`
