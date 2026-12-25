import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-hover-card]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const hoverCardSurface = {
  description: 'A preview of where a link goes, shown when the pointer rests on it or a keyboard user stops there. Touch opens nothing and follows the link.',
  attributes: [
    { name: 'data-vera-hover-card', on: 'the link, and the card', description: "On the link, the card's id. On the card, with no value, its mark." },
    { name: 'popover', on: 'the card', values: ['manual'], description: 'Hides the card before any script runs. Without it the package writes it, and development warns.' },
    { name: 'data-vera-placement', on: 'the card', values: ['block-start', 'inline-start', 'inline-end'], description: 'The side it opens on; below the link without it. It flips when there is no room.' },
    { name: 'data-vera-delay', on: 'the card', description: 'Its own wait before it opens, in milliseconds. Default 600.' },
    { name: 'data-vera-look', on: 'the card, or anything around it', values: ['none'], description: 'Drops the look and keeps the placement.' },
  ],
  functions: [{ name: 'adopt', description: 'Adopts the look into a shadow root and listens there, once. The document has both from the import.' }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-border', '--vera-fg', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies AttributeSurface;
