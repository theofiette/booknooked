import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { theme } from './src/theme/theme.ts'

// Vite + Vitest configuration.
// `base` is the sub-path GitHub Pages serves the app from:
// https://theofiette.github.io/booknooked/
//
// VitePWA writes two files at build time:
// - the manifest, which lets the browser install the app;
// - the service worker, a script that runs beside the pages and serves the
//   app's own files from a local copy, so that it opens offline. Google
//   Books searches and covers are not copied: they need the network.
export default defineConfig({
  base: '/booknooked/',
  plugins: [
    react(),
    VitePWA({
      // 'prompt' without any prompt: a new version is downloaded silently and
      // waits until every window of the app is closed. 'autoUpdate' would
      // reload the page, and could lose what is being typed.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      includeManifestIcons: false, // already in globPatterns
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,glb,woff2,mp3}'],
      },
      manifest: {
        name: 'BookNooked',
        short_name: 'BookNooked',
        description: 'Suivi de lecture',
        lang: 'fr',
        display: 'standalone',
        theme_color: theme.surface.app,
        background_color: theme.surface.app,
        // The icon is the illuminated initial of the page titles, simplified:
        // see src/theme/whimsical/look.ts. It is drawn in public/icon.svg, and
        // the PNG files are copies of it. The background fills the square and
        // the letter stays in the center, so the system can round the corners
        // ('maskable').
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
