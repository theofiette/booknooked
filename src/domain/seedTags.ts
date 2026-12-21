import type { TagShape } from './types'

/** A starting category and its tags, created on first launch. */
export interface SeedCategory {
  name: string
  color: string // key of theme.tagPalette
  shape: TagShape
  tags: readonly string[]
}

/** The two starting categories and their 30 tags, from the project file. */
export const SEED_CATEGORIES: readonly SeedCategory[] = [
  {
    name: 'Genre',
    color: 'pink',
    shape: 'circle',
    tags: [
      'Romance',
      'Fantasy',
      'Romantasy',
      'Young Adult',
      'New Adult',
      'Dark romance',
      'Classique',
      'Contemporain',
      'Science-fiction',
      'Dystopie',
      'Thriller',
      'Historique',
    ],
  },
  {
    name: 'Trope',
    color: 'lavender',
    shape: 'star',
    tags: [
      'Enemies to lovers',
      'Friends to lovers',
      'Slow burn',
      'Forced proximity',
      'Fake dating',
      'Grumpy × sunshine',
      'Second chance',
      'Forbidden love',
      'Love triangle',
      'Only one bed',
      'Morally grey',
      'Found family',
      'Chosen one',
      'Fae',
      'Royauté',
      'Académie de magie',
      'Who did this to you',
      'Touch her and die',
    ],
  },
]
