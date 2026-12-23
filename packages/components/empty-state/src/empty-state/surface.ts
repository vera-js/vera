import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-empty-state]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const emptyStateSurface = {
  description: 'What a view says when it has nothing yet, on the markup you write: an icon, your heading, a line of text and what to do.',
  attributes: [
    { name: 'data-vera-empty-state', on: 'a <section> or <div>', description: 'Marks it. Its heading (h2, h3 or h4) and its <p> are its direct children.' },
    { name: 'data-vera-card', on: "the card it is directly in, @vera-components/card's", description: "It adds no padding there: the card's is enough." },
    { name: 'data-vera-look', on: 'it, or anything around it', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [
    { name: 'icon', description: 'A symbol or an inline SVG in a tinted tile, or an <img> shown bare. Its direct child, with aria-hidden="true" or an empty alt.' },
    { name: 'actions', description: 'A row of what to do next. Its direct child.' },
  ],
  states: [],
  tokens: ['--vera-fg', '--vera-fg-muted', '--vera-radius'],
} as const satisfies AttributeSurface;
