import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '../app/App'
import { readLibrary, replaceLibrary } from '../db/library'
import { parseBackup } from '../services/backup'
import { ambience, type Ambience } from '../theme/ambience'
import { theme } from '../theme/theme'
import { TrialPanel } from './TrialPanel'
import sample from './library.json?raw'
import '../theme/fonts.css'

// Entry point of the test version (never part of the published app):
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

const STORAGE_KEY = 'booknooked-essai'

/**
 * Reads the last trial looked at.
 * In: none. Out: the ambience. Effects: reads localStorage.
 */
function savedTrial(): Ambience {
  try {
    return { ...ambience, ...(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Ambience>) }
  } catch {
    return ambience
  }
}

// Trial
// Inputs: none. Output: the app and the panel that changes its ambience.
// Effects: remembers the choice in localStorage.
function Trial() {
  const [value, setValue] = useState(savedTrial)
  return (
    <>
      <App ambience={value} />
      <TrialPanel
        value={value}
        onChange={(next) => {
          setValue(next)
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
          } catch {
            // The choice is simply not remembered.
          }
        }}
      />
    </>
  )
}

fitToScreen()
window.addEventListener('resize', fitToScreen)

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Missing #root element in index-demo.html')
const root = createRoot(rootElement)

addSampleBooks()
  .catch((error: unknown) => console.error('Could not add the sample books', error))
  .finally(() =>
    root.render(
      <StrictMode>
        <Trial />
      </StrictMode>,
    ),
  )
