import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-disclosure]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const disclosureSurface = {
  description: "A look for your own <details>: one disclosure, or an accordion of them. The browser opens and closes it; there is no script after the sheet.",
  attributes: [
    { name: 'data-vera-disclosure', on: 'a <details>', values: ['box'], description: 'Marks one disclosure. "box" draws an edge around it.' },
    { name: 'data-vera-accordion', on: 'what holds several <details>', description: 'Marks an accordion: its direct <details> children take the look. Give them one name to keep one open at a time.' },
    { name: 'data-vera-look', on: 'a <details>, or the accordion', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-border', '--vera-fg', '--vera-focus', '--vera-hover', '--vera-radius'],
} as const satisfies AttributeSurface;
