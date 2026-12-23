import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-chip]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const chipSurface = {
  description: 'A chip on the markup you write: a tag with your own button that removes it, or a <label> around a checkbox or a radio, as a filter.',
  attributes: [
    { name: 'data-vera-chip', on: 'a <span> or <li>, or a <label>', description: 'Marks the chip. Its button, or its input, is its direct child.' },
    { name: 'data-vera-look', on: 'the chip', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [{ name: 'start', description: "A glyph or an avatar at the chip's start, its direct child." }],
  states: [],
  tokens: ['--vera-accent', '--vera-border-control', '--vera-fg', '--vera-focus', '--vera-hover', '--vera-surface'],
} as const satisfies AttributeSurface;
