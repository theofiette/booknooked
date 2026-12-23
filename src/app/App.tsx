import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { ThemeProvider } from 'styled-components'
import { useWhimsicalChoice, WhimsicalContext } from '../hooks/useWhimsical'
import { AddBookPage } from '../pages/AddBookPage'
import { BookListPage } from '../pages/BookListPage'
import { BookPage } from '../pages/BookPage'
import { HomePage } from '../pages/HomePage'
import { SettingsPage } from '../pages/SettingsPage'
import { TimelinePage } from '../pages/TimelinePage'
import { GlobalStyle } from '../theme/GlobalStyle'
import { theme } from '../theme/theme'
import { whimsicalTheme } from '../theme/whimsical/theme'
import { AppLayout } from './AppLayout'
import { paths } from './routes'

// App
// Inputs: none.
// Output: the whole app: theme (the usual or the whimsical one, as chosen in
// the settings), global styles and the router with every page.
// Effects: reads and writes the URL hash (#/livres…); unknown addresses
// redirect to the home page. Reads and writes the chosen look (localStorage).
export function App() {
  const choice = useWhimsicalChoice()
  return (
    <WhimsicalContext value={choice}>
      <ThemeProvider theme={choice.whimsical ? whimsicalTheme : theme}>
        <GlobalStyle />
        <HashRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path={paths.home} element={<HomePage />} />
              <Route path={paths.books} element={<BookListPage />} />
              <Route path={paths.book} element={<BookPage />} />
              <Route path={paths.timeline} element={<TimelinePage />} />
              <Route path={paths.addBook} element={<AddBookPage />} />
              <Route path={paths.settings} element={<SettingsPage />} />
              <Route path="*" element={<Navigate to={paths.home} replace />} />
            </Route>
          </Routes>
        </HashRouter>
      </ThemeProvider>
    </WhimsicalContext>
  )
}
