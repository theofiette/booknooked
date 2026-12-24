import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { ThemeProvider } from 'styled-components'
import { AddBookPage } from '../pages/AddBookPage'
import { BookListPage } from '../pages/BookListPage'
import { BookPage } from '../pages/BookPage'
import { GoalsPage } from '../pages/GoalsPage'
import { HomePage } from '../pages/HomePage'
import { SagasPage } from '../pages/SagasPage'
import { SettingsPage } from '../pages/SettingsPage'
import { TimelinePage } from '../pages/TimelinePage'
import { GlobalStyle } from '../theme/GlobalStyle'
import { theme } from '../theme/theme'
import { AppLayout } from './AppLayout'
import { paths } from './routes'

// App
// Inputs: none.
// Output: the whole app: theme, global styles and the router with every page.
// Effects: reads and writes the URL hash (#/livres…); unknown addresses
// redirect to the home page.
export function App() {
  return (
    <ThemeProvider theme={theme}>
      <GlobalStyle />
      <HashRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path={paths.home} element={<HomePage />} />
            <Route path={paths.books} element={<BookListPage />} />
            <Route path={paths.book} element={<BookPage />} />
            <Route path={paths.sagas} element={<SagasPage />} />
            <Route path={paths.goals} element={<GoalsPage />} />
            <Route path={paths.timeline} element={<TimelinePage />} />
            <Route path={paths.addBook} element={<AddBookPage />} />
            <Route path={paths.settings} element={<SettingsPage />} />
            <Route path="*" element={<Navigate to={paths.home} replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </ThemeProvider>
  )
}
