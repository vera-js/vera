import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-rating]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const ratingPlainSurface = {
  description: 'Your own words as a rating, with stars before them.',
  attributes: [
    { name: 'data-vera-rating', on: 'any element with the words', description: 'Marks it. It only has to be there.' },
    { name: 'data-vera-value', on: 'the rating', description: 'The rating: a number, drawn to a tenth of a star. Without it every star is empty.' },
    { name: 'data-vera-max', on: 'the rating', description: 'The highest one, and how many stars: a number, 20 at most. Without it, 5.' },
    { name: 'data-vera-look', on: 'the rating', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [
    { name: 'stars', description: 'The stars, put before your words and hidden from a screen reader.' },
  ],
  states: [],
  tokens: ['--vera-accent', '--vera-fg-muted', '--vera-rating-glyph', '--vera-surface'],
} as const satisfies AttributeSurface;
