import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Vite + Vitest configuration.
// `base` is the sub-path GitHub Pages serves the app from:
// https://theofiette.github.io/booknooked/
export default defineConfig({
  base: '/booknooked/',
  plugins: [react()],
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
