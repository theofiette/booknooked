import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import { capitalizedLanguage, languageChoices, languageKey, languageName } from './languages'

describe('languageKey', () => {
  it('forgets the country, the case and the spaces', () => {
    expect([' en-US ', 'EN', 'pt_BR'].map(languageKey)).toEqual(['en', 'en', 'pt'])
    expect([undefined, '', '  '].map(languageKey)).toEqual([undefined, undefined, undefined])
  })
})

describe('languageName', () => {
  it('names a code in French, and leaves what is not one', () => {
    expect(languageName('en')).toBe('anglais')
    expect(languageName('une langue')).toBe('une langue')
  })
})

describe('capitalizedLanguage', () => {
  it('names a language at the start of a line', () => {
    expect(['fr', 'en', 'une langue'].map(capitalizedLanguage)).toEqual(['Français', 'Anglais', 'Une langue'])
  })
})

describe('languageChoices', () => {
  it('offers French, English and the languages of the library, by name', () => {
    const books = ['es', 'en-GB', undefined].map((language, i) => createBook({ title: 'A', authors: [], language }, String(i), ''))
    expect(languageChoices(books).map((c) => c.name)).toEqual(['anglais', 'espagnol', 'français'])
  })
})
