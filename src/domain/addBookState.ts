// What the add-a-book page keeps in its address, so that « back » from a
// book's page finds the search again.
// Pure functions: no dependency on React or on the database.

import { DEFAULT_STATUS } from './book'
import { isBookStatus } from './status'
import type { BookStatus } from './types'

/** The last search and the status given to the books added from it. */
export interface AddBookState {
  title: string
  author: string
  status: BookStatus
}

/** Names of the address parameters (#/ajouter?titre=dune&statut=lu…). */
const PARAMS = {
  title: 'titre',
  author: 'auteur',
  status: 'statut',
} as const

/**
 * Reads the page state from the address.
 * In: the query parameters. Out: the state; a missing text is empty, a
 * missing or unknown status is « a_lire ». Effects: none.
 */
export function parseAddBookState(params: URLSearchParams): AddBookState {
  const status = params.get(PARAMS.status) ?? ''
  return {
    title: params.get(PARAMS.title) ?? '',
    author: params.get(PARAMS.author) ?? '',
    status: isBookStatus(status) ? status : DEFAULT_STATUS,
  }
}

/**
 * Writes the page state into query parameters; default values are left
 * out, so a fresh page has a clean address.
 * In: the state. Out: the parameters. Effects: none.
 */
export function serializeAddBookState(state: AddBookState): URLSearchParams {
  const params = new URLSearchParams()
  if (state.title !== '') {
    params.set(PARAMS.title, state.title)
  }
  if (state.author !== '') {
    params.set(PARAMS.author, state.author)
  }
  if (state.status !== DEFAULT_STATUS) {
    params.set(PARAMS.status, state.status)
  }
  return params
}
