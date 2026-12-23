import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-separator]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const separatorSurface = {
  description: 'A line between things on the markup you write: an <hr> across, a rule up a line, or a line with words in it.',
  attributes: [
    {
      name: 'data-vera-separator',
      on: 'an <hr>, or any element',
      values: ['vertical'],
      description: 'Marks the line. On an <hr> it runs across; on another element it runs either side of the words in it; "vertical" is a rule up the line it stands in. Any role but an <hr>\'s is yours to write.',
    },
    { name: 'data-vera-look', on: 'the line, or anything around it', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-border', '--vera-fg-muted'],
} as const satisfies AttributeSurface;
