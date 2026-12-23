import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Build of the test version: relative addresses, no service worker, no
// Google Books key. Command: npx vite build --config vite.demo.config.ts
export default defineConfig({
  base: './',
  publicDir: false,
  envDir: false,
  plugins: [react()],
  build: { outDir: 'dist-demo', rolldownOptions: { input: 'index-demo.html' } },
})
