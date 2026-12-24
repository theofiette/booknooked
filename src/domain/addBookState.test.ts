import { describe, expect, it } from 'vitest'
import { parseAddBookState, serializeAddBookState, type AddBookState } from './addBookState'

describe('add page address', () => {
  it('starts with an empty search and the status a_lire', () => {
    expect(parseAddBookState(new URLSearchParams())).toEqual({ title: '', author: '', status: 'a_lire' })
  })

  it('round-trips a full state', () => {
    const state: AddBookState = { title: 'Orgueil & préjugés', author: 'Jane Austen', status: 'lu' }
    expect(parseAddBookState(new URLSearchParams(serializeAddBookState(state).toString()))).toEqual(state)
  })

  it('leaves default values out of the address', () => {
    expect(serializeAddBookState({ title: '', author: '', status: 'a_lire' }).toString()).toBe('')
  })

  it('ignores an unknown status', () => {
    expect(parseAddBookState(new URLSearchParams('titre=Dune&statut=perdu'))).toEqual({
      title: 'Dune',
      author: '',
      status: 'a_lire',
    })
  })
})
