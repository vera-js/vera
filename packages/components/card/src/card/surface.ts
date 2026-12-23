import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-card]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const cardSurface = {
  description: 'A surface with an edge on the markup you write, its header, media and footer by data-vera-part, and, if you like, the whole card as one link.',
  attributes: [
    { name: 'data-vera-card', on: 'an <article>, <section> or <div>', values: ['raised'], description: 'Marks the card. "raised" adds a shadow.' },
    { name: 'data-vera-look', on: 'the card, or anything around it', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [
    { name: 'header', description: "The title and the description, stacked. The card's child." },
    { name: 'title', description: "The card's heading, at the level your page needs." },
    { name: 'description', description: 'Muted text under the title.' },
    { name: 'media', description: "An image or a video that runs to the card's edges. The card's child; as its first or last it takes the corners too." },
    { name: 'footer', description: "A row of actions at the card's end. Its child." },
    { name: 'link', description: "The title's link, whose hit area is the whole card. Other links and buttons in the card stay above it." },
  ],
  states: [],
  tokens: ['--vera-card-padding', '--vera-border', '--vera-fg-muted', '--vera-focus', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies AttributeSurface;
