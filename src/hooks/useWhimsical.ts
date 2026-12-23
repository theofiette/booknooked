import { createContext, useContext, useState } from 'react'
import { loadWhimsical, saveWhimsical } from '../services/whimsical'

/** The chosen look, and how to change it. */
export interface WhimsicalChoice {
  whimsical: boolean
  setWhimsical: (whimsical: boolean) => void
}

/** Shares the choice, held by <App />, with the settings page. */
export const WhimsicalContext = createContext<WhimsicalChoice>({
  whimsical: false,
  setWhimsical: () => undefined,
})

// useWhimsicalChoice
// In: nothing. Out: the choice, read once when the app starts, and its
// setter. For <App /> only. Effects: reads and writes localStorage.
export function useWhimsicalChoice(): WhimsicalChoice {
  const [whimsical, setWhimsical] = useState(() => loadWhimsical())
  return {
    whimsical,
    setWhimsical: (next) => {
      saveWhimsical(next)
      setWhimsical(next)
    },
  }
}

// useWhimsical
// In: nothing. Out: the choice shared by <App />, and its setter.
// Effects: none (the setter writes localStorage).
export function useWhimsical(): WhimsicalChoice {
  return useContext(WhimsicalContext)
}
