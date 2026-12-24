// What the book list, or the add-a-book page, hands over to a book's page,
// so that coming back (browser's « back » or « Retour ») finds it as it was.
// Kept in the router's `state`: data attached to one entry of the browser
// history, invisible in the address. Pure functions, no React.

import { paths } from './routes'

/** What the list looked like, besides what its address already says. */
export interface ListPlace {
  scroll: number // how far the page was scrolled, in pixels
  tagsOpen: boolean // whether the tag filter was unfolded
}

/** State of a book's page opened from the list. */
export interface BookPageState {
  listSearch: string // query of the list's address, e.g. '?statut=lu'; may be ''
  place: ListPlace
}

/** State of a book's page opened from the add-a-book page. */
export interface AddedBookPageState {
  addSearch: string // query of that page's address, e.g. '?titre=dune'; may be ''
}

/** What the Sagas page looked like. */
export interface SagasPlace {
  search: string // text typed in the search field; may be ''
  scroll: number // how far the page was scrolled, in pixels
}

/** State of a book's page opened from the Sagas page. */
export interface SagaBookPageState {
  sagasPlace: SagasPlace
}

/** What the Objectifs page looked like, besides what its address says. */
export interface GoalsPlace {
  scroll: number // how far the page was scrolled, in pixels
}

/** State of a book's page opened from the Objectifs page. */
export interface GoalBookPageState {
  goalsSearch: string // query of that page's address, e.g. '?annee=2026'; may be ''
  goalsPlace: GoalsPlace
}

/** State of the Sagas page opened from « Voir la saga », on a book's page. */
export interface SagaTargetState {
  sagaId: string // the saga to scroll to
}

/**
 * Names the place of a saga in the Sagas page.
 * In: the id of the saga. Out: the id of its HTML element. Effects: none.
 */
export function sagaAnchor(sagaId: string): string {
  return `saga-${sagaId}`
}

/**
 * Tells whether a value is an object whose fields can be read.
 * In: any value. Out: true for a non-null object. Effects: none.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Reads the place of the list from the router's state.
 * In: the state, of unknown origin. Out: the place, or undefined when
 * there is none (list opened from the navigation). Effects: none.
 */
export function parseListPlace(state: unknown): ListPlace | undefined {
  if (!isRecord(state) || typeof state.scroll !== 'number' || typeof state.tagsOpen !== 'boolean') {
    return undefined
  }
  return { scroll: state.scroll, tagsOpen: state.tagsOpen }
}

/**
 * Reads the place of the Sagas page from the router's state.
 * In: the state, of unknown origin. Out: the place, or undefined when
 * there is none (page opened from the navigation). Effects: none.
 */
export function parseSagasPlace(state: unknown): SagasPlace | undefined {
  if (!isRecord(state) || typeof state.scroll !== 'number' || typeof state.search !== 'string') {
    return undefined
  }
  return { search: state.search, scroll: state.scroll }
}

/**
 * Reads the place of the Objectifs page from the router's state.
 * In: the state, of unknown origin. Out: the place, or undefined when
 * there is none (page opened from the navigation). Effects: none.
 */
export function parseGoalsPlace(state: unknown): GoalsPlace | undefined {
  return isRecord(state) && typeof state.scroll === 'number' ? { scroll: state.scroll } : undefined
}

/**
 * Reads the saga to scroll to from the router's state.
 * In: the state, of unknown origin. Out: the id of the saga, or undefined.
 * Effects: none.
 */
export function parseSagaTarget(state: unknown): string | undefined {
  return isRecord(state) && typeof state.sagaId === 'string' ? state.sagaId : undefined
}

/**
 * Computes where « Retour » leads.
 * In: the state of the book's page, of unknown origin. Out: the address of
 * the add-a-book page with its search, when the book was opened from it;
 * the Sagas or the Objectifs page as it was left, when it was opened from
 * there; else the address and the state of the list as it was left, or the plain
 * list when the book was opened from elsewhere. Effects: none.
 */
export function listReturn(state: unknown): { to: string; state?: ListPlace | SagasPlace | GoalsPlace } {
  if (isRecord(state) && typeof state.addSearch === 'string') {
    return { to: paths.addBook + state.addSearch }
  }
  const sagasPlace = isRecord(state) ? parseSagasPlace(state.sagasPlace) : undefined
  if (sagasPlace) {
    return { to: paths.sagas, state: sagasPlace }
  }
  if (isRecord(state) && typeof state.goalsSearch === 'string') {
    return { to: paths.goals + state.goalsSearch, state: parseGoalsPlace(state.goalsPlace) }
  }
  if (!isRecord(state) || typeof state.listSearch !== 'string') {
    return { to: paths.books }
  }
  return { to: paths.books + state.listSearch, state: parseListPlace(state.place) }
}
