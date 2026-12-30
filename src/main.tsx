import { StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { App } from './app/App'
import { CopyFailedScreen } from './app/CopyFailedScreen'
import { openDatabase } from './db/database'
import { restoreDrafts } from './db/drafts'
import { copyBeforeUpgrade } from './db/safetyCopy'
import { loadDrafts } from './services/drafts'
import { requestPersistentStorage } from './services/persistence'
import { forgetWhimsicalChoice } from './services/whimsical'
import './theme/fonts.css'

// Entry point: mounts <App /> into the #root element of index.html.
const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Missing #root element in index.html')
}

// Asks the browser to keep the data, at each launch until it agrees.
requestPersistentStorage(navigator.storage).catch((error: unknown) => {
  console.error('Could not ask for persistent storage', error)
})

forgetWhimsicalChoice()

// launch
// In: the React root. Out: a promise resolved once something is shown.
// Effects: copies the library if it is about to be upgraded, opens it
// (creating it on first launch), then shows the app. If the copy fails, the
// library stays closed, hence as it was, and a screen offers to try again.
async function launch(root: Root): Promise<void> {
  try {
    await copyBeforeUpgrade()
  } catch (error) {
    console.error('Could not copy the library before its upgrade', error)
    root.render(
      <StrictMode>
        <CopyFailedScreen onRetry={() => void launch(root)} />
      </StrictMode>,
    )
    return
  }
  // Opened now, so the starting tags exist from the first launch. A failure
  // is only logged: pages will retry when they read data.
  openDatabase().catch((error: unknown) => {
    console.error('Could not open the database', error)
  })
  // A text typed just before the app was closed goes back in its book first:
  // a page already open would not show it.
  if (loadDrafts().length > 0) {
    await restoreDrafts().catch((error: unknown) => console.error('Could not put the drafts back', error))
  }
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void launch(createRoot(rootElement))
