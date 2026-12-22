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

/** Color of a folder tab: a key of theme.tabTint. */
export type TabTint = 'burgundy' | 'sage' | 'mustard' | 'slate'

export interface NavItem {
  path: AppPath
  label: string
  number?: string // typed before the label; absent on « + Ajouter »
  tint: TabTint
}

// Main sidebar links, in display order.
export const mainNav: readonly NavItem[] = [
  { path: paths.home, label: 'Accueil', number: '001', tint: 'burgundy' },
  { path: paths.books, label: 'Mes livres', number: '002', tint: 'slate' },
  { path: paths.timeline, label: 'Chronologie', number: '003', tint: 'sage' },
  { path: paths.addBook, label: '+ Ajouter', tint: 'mustard' },
]

// Link shown apart, at the bottom of the sidebar.
export const bottomNav: readonly NavItem[] = [
  { path: paths.settings, label: 'Réglages', number: '004', tint: 'slate' },
]

// bookPath
// Input: a book id.
// Output: the address of that book's page, e.g. "/livres/abc".
// Effects: none.
export function bookPath(id: string): string {
  return paths.book.replace(':id', encodeURIComponent(id))
}
