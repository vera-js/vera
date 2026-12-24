import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-spinner]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const spinnerPlainSurface = {
  description: 'A turning arc on an empty element of yours, whose words are said once if the wait lasts.',
  attributes: [
    { name: 'data-vera-spinner', on: 'an empty <span>', description: 'Marks the spinner. It only has to be there.' },
    { name: 'data-vera-wait', on: 'the spinner', description: 'What is busy, said once if it lasts: any text; empty or "true" says "Loading". Without it, or with "false", nothing is said.' },
    { name: 'data-vera-done', on: 'the spinner', description: 'Said as a wait that was said ends: any text. Without it, nothing.' },
    { name: 'data-vera-look', on: 'the spinner', values: ['none'], description: 'Drops the look: no arc, and its words are said. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-spinner-size', '--vera-spinner-width', '--vera-spinner-color', '--vera-spinner-track', '--vera-spinner-speed'],
} as const satisfies AttributeSurface;
