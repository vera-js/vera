import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-textarea]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const textareaSurface = {
  description: 'A look for the <textarea> you write, and a height that grows with its text by CSS alone. It stays the form\'s own.',
  attributes: [
    { name: 'data-vera-textarea', on: 'the <textarea>', values: ['sm', 'lg'], description: 'Marks the textarea. Its value is the scale, around the size of the page.' },
    { name: 'data-vera-autosize', on: 'the <textarea>', description: 'Present: it grows with its text, from its rows up. A max-block-size of yours is the cap. It holds with the look off.' },
    { name: 'aria-invalid', on: 'the <textarea>', values: ['true'], description: 'A red edge, as once the user has left it invalid.' },
    { name: 'data-vera-look', on: 'the <textarea>, or anything around it', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
