// Route table of the app (HashRouter addresses, from the project file).
// Pure data, no React: used by the router and by the sidebar.

export const paths = {
  home: '/',
  books: '/livres',
  book: '/livres/:id',
  timeline: '/chronologie',
  addBook: '/ajouter',
  settings: '/reglages',
} as const

export type AppPath = (typeof paths)[keyof typeof paths]

export interface NavItem {
  path: AppPath
  label: string
}

// Main sidebar links, in display order.
export const mainNav: readonly NavItem[] = [
  { path: paths.home, label: 'Accueil' },
  { path: paths.books, label: 'Liste des livres' },
  { path: paths.timeline, label: 'Chronologie' },
  { path: paths.addBook, label: '+ Ajouter un livre' },
]

// Link shown apart, at the bottom of the sidebar.
export const bottomNav: readonly NavItem[] = [
  { path: paths.settings, label: 'Réglages' },
]

// bookPath
// Input: a book id.
// Output: the address of that book's page, e.g. "/livres/abc".
// Effects: none.
export function bookPath(id: string): string {
  return paths.book.replace(':id', encodeURIComponent(id))
}
