// Route table of the app (HashRouter addresses, from the project file).
// Pure data, no React: used by the router and by the sidebar.

export const paths = {
  home: '/',
  books: '/livres',
  book: '/livres/:id',
  plan: '/tbr',
  goals: '/objectifs',
  timeline: '/chronologie',
  addBook: '/ajouter',
  settings: '/reglages',
} as const

/** Address parameter of a page with several views, such as ?vue=sagas. */
export const VIEW_PARAM = 'vue'

/** Its value for the sagas, a view of the book list page. */
export const SAGAS_VIEW = 'sagas'

/** Address of the sagas. */
export const sagasPath = `${paths.books}?${VIEW_PARAM}=${SAGAS_VIEW}`

export type AppPath = (typeof paths)[keyof typeof paths]

/** Color of a folder tab: a key of theme.tabTint. */
export type TabTint = 'burgundy' | 'sage' | 'mustard' | 'slate' | 'blue' | 'pink'

export interface NavItem {
  path: AppPath
  label: string
  tint: TabTint
}

// Main sidebar links, in display order.
export const mainNav: readonly NavItem[] = [
  { path: paths.home, label: 'Accueil', tint: 'burgundy' },
  { path: paths.books, label: 'Mes livres', tint: 'mustard' },
  { path: paths.plan, label: 'TBR', tint: 'pink' },
  { path: paths.goals, label: 'Objectifs', tint: 'blue' },
  { path: paths.timeline, label: 'Chronologie', tint: 'sage' },
]

// Tab of the add-a-book page, a little below the main ones. It only shows
// a « + »; the label is its name for the mouse and for screen readers.
export const addNav: NavItem = { path: paths.addBook, label: 'Ajouter un livre', tint: 'blue' }

// Link shown apart, at the bottom of the sidebar.
export const bottomNav: readonly NavItem[] = [
  { path: paths.settings, label: 'Réglages', tint: 'slate' },
]

// bookPath
// Input: a book id.
// Output: the address of that book's page, e.g. "/livres/abc".
// Effects: none.
export function bookPath(id: string): string {
  return paths.book.replace(':id', encodeURIComponent(id))
}

// isBookPage
// Input: an address without its parameters, e.g. "/livres/abc".
// Output: true for the page of one book, the only page under another.
// Effects: none.
export function isBookPage(pathname: string): boolean {
  return pathname.startsWith(`${paths.books}/`)
}
