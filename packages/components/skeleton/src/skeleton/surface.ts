import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-skeleton]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const skeletonSurface = {
  description: 'A placeholder the shape of what is loading, on the markup you write: a block, a line of text or a circle, pulsing only where motion is allowed.',
  attributes: [
    {
      name: 'data-vera-skeleton',
      on: 'any element',
      values: ['text', 'circle'],
      description: 'Marks the placeholder: a block as wide as its box, a line of text, or a circle. Around real content it takes its size and hides it. Put aria-hidden="true" on it and aria-busy="true" on what is loading.',
    },
    { name: 'data-vera-look', on: 'the placeholder, or anything around it', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-skeleton-size', '--vera-skeleton-width', '--vera-border', '--vera-radius'],
} as const satisfies AttributeSurface;
