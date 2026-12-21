// Design tokens for BookNooked.
// This is the ONLY place where visual values (colors, fonts, sizes, spacing,
// radii) may appear. V1 uses a deliberately neutral look; the real aesthetic
// will replace these values later without touching components.

export const theme = {
  colors: {
    background: '#ffffff',
    surface: '#f5f5f5',
    border: '#e0e0e0',
    text: '#1f1f1f',
    textMuted: '#6b6b6b',
    accent: '#3d3d3d',
    accentText: '#ffffff',
  },
  fonts: {
    body: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  fontSizes: {
    small: '0.875rem',
    body: '1rem',
    title: '1.5rem',
    brand: '1.25rem',
  },
  fontWeights: {
    regular: 400,
    bold: 600,
  },
  lineHeights: {
    body: 1.5,
  },
  spacing: {
    xs: '0.25rem',
    sm: '0.5rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2rem',
  },
  radii: {
    sm: '4px',
    md: '8px',
  },
  layout: {
    sidebarWidth: '240px',
  },
} as const

export type AppTheme = typeof theme
