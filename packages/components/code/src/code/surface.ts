import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-code]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const codeSurface = {
  description: 'A look for the <code>, <samp> and <pre> you write, one at a time or everywhere in a box of prose.',
  attributes: [
    { name: 'data-vera-code', on: 'a <code>, <samp> or <pre>, or a box around them', description: 'Marks the element. On a box, every code, samp and pre in it takes the look.' },
    { name: 'data-vera-look', on: 'the marked element, or anything around it', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-fg', '--vera-radius'],
} as const satisfies AttributeSurface;
