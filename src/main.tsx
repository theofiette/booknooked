import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { openDatabase } from './db/database'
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

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
