// Link to the catalog of the Paris libraries. Their site does not let
// another web page read its answers: the app can only open its search.

const SEARCH_ADDRESS = 'https://bibliotheques.paris.fr/search.aspx?query='

/**
 * Builds the address that searches a book in the catalog.
 * In: the title of the book. Out: the address. Effects: none.
 */
export function parisCatalogUrl(title: string): string {
  return SEARCH_ADDRESS + encodeURIComponent(title)
}
