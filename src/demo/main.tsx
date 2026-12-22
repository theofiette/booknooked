import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '../app/App'
import { readLibrary, replaceLibrary } from '../db/library'
import { parseBackup } from '../services/backup'
import { theme } from '../theme/theme'
import sample from './library.json?raw'
import '../theme/fonts.css'

// Entry point of the test version (branch claude/test-tapisserie only):
// the same app, with sample books at the first launch, and no service worker.

/**
 * Shrinks the page on screens narrower than the app supports (phones).
 * In: none. Out: none. Effects: sets the zoom of the document.
 */
function fitToScreen(): void {
  const ratio = window.innerWidth / Number.parseInt(theme.layout.appMinWidth, 10)
  document.documentElement.style.zoom = String(Math.min(1, ratio))
}

/**
 * Fills an empty library with the sample books.
 * In: none. Out: resolves when done. Effects: reads, may write the database.
 */
async function addSampleBooks(): Promise<void> {
  const library = await readLibrary()
  if (library.books.length === 0) await replaceLibrary(parseBackup(sample))
}

fitToScreen()
window.addEventListener('resize', fitToScreen)

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Missing #root element in demo.html')
const root = createRoot(rootElement)

addSampleBooks()
  .catch((error: unknown) => console.error('Could not add the sample books', error))
  .finally(() =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
