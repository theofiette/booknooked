import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { openDatabase } from './db/database'
import { restoreDrafts } from './db/drafts'
import { loadDrafts } from './services/drafts'
import { requestPersistentStorage } from './services/persistence'
import './theme/fonts.css'

// Entry point: mounts <App /> into the #root element of index.html.
const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Missing #root element in index.html')
}

// Opens the local database now, so the starting tags exist from the first
// launch. A failure is only logged: pages will retry when they read data.
openDatabase().catch((error: unknown) => {
  console.error('Could not open the database', error)
})

// Asks the browser to keep the data, at each launch until it agrees.
requestPersistentStorage(navigator.storage).catch((error: unknown) => {
  console.error('Could not ask for persistent storage', error)
})

// renderApp
// In: the #root element. Out: nothing. Effects: shows the app in it.
function renderApp(root: HTMLElement) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

// A text typed just before the app was closed goes back in its book first:
// a page already open would not show it.
if (loadDrafts().length > 0) {
  void restoreDrafts().finally(() => renderApp(rootElement))
} else {
  renderApp(rootElement)
}
